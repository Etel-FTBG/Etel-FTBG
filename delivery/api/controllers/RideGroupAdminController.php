<?php
// ============================================================
// Admin -> Ride -> Group trips (api/lib/ride_group.php explains the rules).
//   admin_ride_groups        { filter: live|finished|cancelled|all, q? }  -> { settings, counts, groups }   (rides.view)
//   admin_ride_group_cancel  { group_id, reason? }                        -> cancels a group that has not started   (rides.manage)
//   admin_ride_groups_save   { ride_group_on, ride_group_radius_km }      -> the two switches                       (rides.manage)
// ============================================================
require_once __DIR__ . '/../push.php';
require_once __DIR__ . '/../lib/ride_fare.php';
require_once __DIR__ . '/../lib/ride_group.php';
require_once __DIR__ . '/../lib/ride_group_pay.php';
require_once __DIR__ . '/../lib/ride_group_safety.php';

function rga_settings($pdo) {
    $l = ride_group_limits($pdo);
    return array('ride_group_on' => ride_group_enabled($pdo) ? 1 : 0, 'ride_group_radius_km' => ride_group_radius_km($pdo), 'seats_max' => $l['seats_max'], 'max_total' => $l['max_total']);
}
function rga_row($pdo, $g) {
    $ride = ride_group_ride($pdo, $g);
    $state = ride_group_state($g, $ride);
    $mem = ride_group_members($pdo, $g['id']);
    $total = ride_group_total($g, $ride);
    $n = count($mem);
    $walletPaid = round(array_sum(ride_group_paid_map($pdo, $g['id'])));
    $people = array();
    foreach ($mem as $i => $m) {
        $people[] = array('user_id' => intval($m['user_id']), 'blocked' => ride_group_is_blocked($pdo, $m['user_id']), 'name' => $m['name'], 'phone' => $m['phone'], 'share' => $i === 0 ? ride_group_lead_share($total, $n) : ride_group_share($total, $n), 'pickup_address' => $m['pickup_address']);
    }
    $names = array();
    foreach (array(intval($g['creator_id']), intval($g['driver_id'] ? $g['driver_id'] : ($ride ? $ride['driver_id'] : 0))) as $uid) {
        if (!$uid) { $names[] = null; continue; }
        $q = $pdo->prepare("SELECT name, phone FROM users WHERE id=? LIMIT 1");
        $q->execute(array($uid));
        $names[] = $q->fetch(PDO::FETCH_ASSOC);
    }
    $dpos = null; $dId = intval($g['driver_id'] ? $g['driver_id'] : ($ride ? $ride['driver_id'] : 0));
    if ($dId && ride_group_is_live($state)) {
        try { $dq = $pdo->prepare('SELECT lat, lng, last_seen FROM ride_drivers WHERE user_id=? LIMIT 1'); $dq->execute(array($dId)); $dr = $dq->fetch(PDO::FETCH_ASSOC);
              if ($dr && $dr['lat']) $dpos = array('lat' => floatval($dr['lat']), 'lng' => floatval($dr['lng']), 'seen' => $dr['last_seen']); } catch (Exception $e) { $dpos = null; }
    }
    return array('sos_open' => ride_group_open_sos($pdo, $g['id']), 'driver_pos' => $dpos, 'driver_id' => $dId, 'id' => intval($g['id']), 'kind' => $g['kind'], 'state' => $state, 'created_at' => $g['created_at'], 'vehicle_type' => $g['vehicle_type'],
        'seats_total' => intval($g['seats_total']), 'riders' => $n, 'total_fare' => round($total), 'distance_km' => floatval($g['distance_km']),
        'pickup_address' => $g['pickup_address'], 'dropoff_address' => $g['dropoff_address'], 'pickup_lat' => floatval($g['pickup_lat']), 'pickup_lng' => floatval($g['pickup_lng']),
        'wallet_paid' => $walletPaid, 'refund_due' => ($walletPaid > 0 && ($state === 'cancelled' || $state === 'expired')),
        'organiser' => $names[0], 'driver' => $names[1], 'people' => $people, 'ride_id' => $ride ? intval($ride['id']) : null, 'ride_status' => $ride ? $ride['status'] : null,
        'can_cancel' => in_array($state, array('open', 'finding', 'driver_coming'), true));
}

switch ($action) {

case 'admin_ride_groups': {
    $pdo = db(); require_admin($pdo, 'rides.view');
    ride_group_ensure($pdo);
    $filter = isset($body['filter']) ? (string)$body['filter'] : 'live';
    $q = isset($body['q']) ? mb_strtolower(trim((string)$body['q'])) : '';
    $rows = $pdo->query("SELECT * FROM ride_groups ORDER BY id DESC LIMIT 300")->fetchAll(PDO::FETCH_ASSOC);
    $counts = array('live' => 0, 'done_7d' => 0, 'cancelled_7d' => 0, 'rider_made_7d' => 0, 'driver_posted_7d' => 0, 'riders_in_done' => 0, 'done_all' => 0);
    $week = time() - 7 * 86400;
    $out = array();
    foreach ($rows as $g) {
        $v = rga_row($pdo, $g);
        $recent = strtotime($g['created_at']) >= $week;
        if (ride_group_is_live($v['state'])) $counts['live']++;
        if ($v['state'] === 'done') { $counts['done_all']++; $counts['riders_in_done'] += $v['riders']; if ($recent) $counts['done_7d']++; }
        if (($v['state'] === 'cancelled' || $v['state'] === 'expired') && $recent) $counts['cancelled_7d']++;
        if ($recent) { if ($g['kind'] === 'driver') $counts['driver_posted_7d']++; else $counts['rider_made_7d']++; }
        $isLive = ride_group_is_live($v['state']);
        $keep = $filter === 'all' || ($filter === 'live' && $isLive) || ($filter === 'finished' && $v['state'] === 'done') || ($filter === 'cancelled' && ($v['state'] === 'cancelled' || $v['state'] === 'expired'));
        if ($keep && $q !== '') {
            $hay = mb_strtolower($v['pickup_address'] . ' ' . $v['dropoff_address'] . ' ' . json_encode($v['people']) . ' ' . json_encode($v['driver']) . ' ' . json_encode($v['organiser']) . ' #' . $v['id']);
            $keep = strpos($hay, $q) !== false;
        }
        if ($keep && count($out) < 80) $out[] = $v;
    }
    $counts['avg_riders'] = $counts['done_all'] ? round($counts['riders_in_done'] / $counts['done_all'], 1) : 0;
    ok(array('settings' => rga_settings($pdo), 'counts' => $counts, 'groups' => $out, 'looked_at' => count($rows)));
    break;
}

case 'admin_ride_group_cancel': {
    $pdo = db(); $u = require_admin($pdo, 'rides.manage');
    ride_group_ensure($pdo);
    $g = ride_group_get($pdo, isset($body['group_id']) ? intval($body['group_id']) : 0);
    if (!$g) fail('Group trip not found', 404);
    $ride = ride_group_ride($pdo, $g);
    $state = ride_group_state($g, $ride);
    if (!in_array($state, array('open', 'finding', 'driver_coming'), true)) fail('Only a group that has not started can be cancelled here. For a trip on the road use Rides.', 409);
    $reason = isset($body['reason']) ? mb_substr(trim((string)$body['reason']), 0, 160) : '';
    $pdo->beginTransaction();
    $pdo->prepare("UPDATE ride_groups SET status='cancelled' WHERE id=?")->execute(array(intval($g['id'])));
    if ($ride) $pdo->prepare("UPDATE rides SET status='cancelled' WHERE id=? AND status IN ('searching','accepted')")->execute(array(intval($ride['id'])));
    $pdo->commit();
    $who = array();
    foreach (ride_group_members($pdo, $g['id']) as $m) $who[] = intval($m['user_id']);
    $drv = $g['driver_id'] ? intval($g['driver_id']) : ($ride ? intval($ride['driver_id']) : 0);
    if ($drv) $who[] = $drv;
    foreach (array_unique($who) as $uid) {
        etel_push_send_async($pdo, $uid, 'Group trip cancelled', 'Etel cancelled this group trip.' . ($reason !== '' ? ' ' . $reason : ''), array('url' => 'https://ride.etel.et/'));
    }
    error_log('[ETEL][ride-group] group ' . intval($g['id']) . ' cancelled by admin ' . intval($u['id']) . ($reason !== '' ? ' (' . $reason . ')' : ''));
    ok(array('cancelled' => true));
    break;
}

case 'admin_ride_groups_save': {
    $pdo = db(); $u = require_admin($pdo, 'rides.manage');
    $on = (isset($body['ride_group_on']) && $body['ride_group_on'] && $body['ride_group_on'] !== '0') ? 1 : 0;
    $km = isset($body['ride_group_radius_km']) ? floatval($body['ride_group_radius_km']) : 3;
    if ($km < 0.5 || $km > 15) fail('The pick-up distance must be from 0.5 to 15 km.', 400);
    $st = $pdo->prepare("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE rule_value=VALUES(rule_value)");
    $st->execute(array('ride_group_on', $on, 'Group trips on (1) or paused (0)'));
    $st->execute(array('ride_group_radius_km', $km, 'Group trips: how far from the start a rider can join (km)'));
    error_log('[ETEL][ride-group] settings changed by admin ' . intval($u['id']));
    $r = array('ride_group_on' => $on, 'ride_group_radius_km' => $km);
    ok(array('message' => 'Saved. It applies at once.', 'settings' => $r));
    break;
}

default:
    fail('Unknown action: ' . $action, 404);
}
