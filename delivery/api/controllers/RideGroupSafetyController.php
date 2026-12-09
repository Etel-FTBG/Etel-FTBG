<?php
// ============================================================
// Group trips: safety and admin control (rules and tables in api/lib/ride_group_safety.php).
//   ride_group_sos              { group_id, lat?, lng? }   rider or driver of a group trip on the way: tells ETEL staff AND everyone else in the group
//   admin_ride_group_limits_save { seats_max, max_total }  admin (rides.manage): seat cap (0 or 2..4) and most ETB for a whole group (0 = none)
//   admin_ride_group_blocks     {}                         admin (rides.view): limits, blocked users and open group SOS alerts
//   admin_ride_group_block      { user_id, reason? }       admin (rides.manage): this user cannot start, join or post group trips
//   admin_ride_group_unblock    { user_id }                admin (rides.manage)
//   admin_ride_group_sos_resolve { sos_id }                admin (rides.manage): mark one group SOS as dealt with
// ============================================================
if (!defined('APP_VER')) { http_response_code(403); exit; }
require_once __DIR__ . '/../push.php';
require_once __DIR__ . '/../lib/ride_fare.php';
require_once __DIR__ . '/../lib/ride_group.php';
require_once __DIR__ . '/../lib/sos_alert.php';

$pdo = db();
$u = require_auth($pdo);
ride_group_ensure($pdo);
ride_group_safety_ensure($pdo);
$uid = intval($u['id']);

try {
switch ($action) {

case 'ride_group_sos': {
    rate_limit_check($pdo, 'rgsos:' . $uid, 4, 300, 300);
    rate_limit_fail($pdo, 'rgsos:' . $uid);
    $g = ride_group_get($pdo, isset($body['group_id']) ? intval($body['group_id']) : 0);
    if (!$g) fail('Group trip not found', 404);
    $ride = ride_group_ride($pdo, $g);
    $state = ride_group_state($g, $ride);
    $members = ride_group_members($pdo, $g['id']);
    $drv = $g['driver_id'] ? intval($g['driver_id']) : ($ride ? intval($ride['driver_id']) : 0);
    $isMember = false;
    foreach ($members as $m) { if (intval($m['user_id']) === $uid) $isMember = true; }
    if (!$isMember && $drv !== $uid) fail('This is not your group trip', 403);
    if (!in_array($state, array('driver_coming', 'on_trip'), true)) fail('The SOS button works while the driver is coming or the trip is on the way.', 409);
    $lat = (isset($body['lat']) && is_numeric($body['lat'])) ? floatval($body['lat']) : null;
    $lng = (isset($body['lng']) && is_numeric($body['lng'])) ? floatval($body['lng']) : null;
    $role = ($drv === $uid) ? 'driver' : 'rider';
    $msg = 'GROUP TRIP #' . intval($g['id']) . ' (' . count($members) . ' riders)';
    $pdo->prepare("INSERT INTO sos_alerts (ride_id, reporter_id, role, lat, lng, message, status) VALUES (?, ?, ?, ?, ?, ?, 'open')")
        ->execute(array($ride ? intval($ride['id']) : null, $uid, $role, $lat, $lng, $msg));
    $sosId = intval($pdo->lastInsertId());
    $pdo->prepare("INSERT INTO ride_group_sos (group_id, user_id, sos_id, lat, lng, created_at) VALUES (?,?,?,?,?, NOW())")->execute(array(intval($g['id']), $uid, $sosId, $lat, $lng));
    sos_notify($pdo, $sosId, false);
    $name = isset($u['name']) && $u['name'] !== '' ? mb_substr((string)$u['name'], 0, 40) : 'Someone';
    $told = 0;
    $others = array();
    foreach ($members as $m) { if (intval($m['user_id']) !== $uid) $others[] = intval($m['user_id']); }
    if ($drv && $drv !== $uid) $others[] = $drv;
    foreach (array_unique($others) as $o) {
        etel_push_send_async($pdo, $o, 'SOS in your group trip', $name . ' pressed the SOS button. ETEL support was told. Please check on them.', array('type' => 'ride_group_sos', 'url' => 'https://ride.etel.et/'));
        $told++;
    }
    error_log('[ETEL][ride-group] SOS in group ' . intval($g['id']) . ' by user ' . $uid);
    ok(array('sent' => true, 'sos_id' => $sosId, 'told_group' => $told, 'message' => 'ETEL support and the people in your trip were told.'));
    break;
}

case 'admin_ride_group_limits_save': {
    $a = require_admin($pdo, 'rides.manage');
    $seats = isset($body['seats_max']) ? intval($body['seats_max']) : 0;
    $total = isset($body['max_total']) ? intval($body['max_total']) : 0;
    if ($seats !== 0 && ($seats < 2 || $seats > 4)) fail('Seats must be 0 (vehicle default) or from 2 to 4.', 400);
    if ($total < 0 || $total > 1000000) fail('The most a group trip may cost must be 0 (no limit) or a sensible amount.', 400);
    $st = $pdo->prepare("INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE rule_value=VALUES(rule_value)");
    $st->execute(array('ride_group_seats_max', $seats, 'Group trips: most seats a group may offer (0 = vehicle default)'));
    $st->execute(array('ride_group_max_total', $total, 'Group trips: most ETB the whole fare of a group may be (0 = no limit)'));
    error_log('[ETEL][ride-group] limits changed by admin ' . intval($a['id']));
    ok(array('message' => 'Saved. It applies at once.', 'limits' => ride_group_limits($pdo)));
    break;
}

case 'admin_ride_group_blocks': {
    require_admin($pdo, 'rides.view');
    $b = $pdo->query("SELECT b.user_id, b.reason, b.created_at, u.name, u.phone FROM ride_group_blocks b LEFT JOIN users u ON u.id = b.user_id ORDER BY b.created_at DESC LIMIT 200")->fetchAll(PDO::FETCH_ASSOC);
    $s = $pdo->query("SELECT s.id, s.group_id, s.user_id, s.lat, s.lng, s.created_at, a.id AS sos_id, a.status, u.name, u.phone
                      FROM ride_group_sos s JOIN sos_alerts a ON a.id = s.sos_id LEFT JOIN users u ON u.id = s.user_id
                      WHERE a.status='open' OR s.created_at >= DATE_SUB(NOW(), INTERVAL 2 DAY) ORDER BY s.id DESC LIMIT 50")->fetchAll(PDO::FETCH_ASSOC);
    ok(array('limits' => ride_group_limits($pdo), 'blocks' => $b, 'sos' => $s));
    break;
}

case 'admin_ride_group_block': {
    $a = require_admin($pdo, 'rides.manage');
    $t = isset($body['user_id']) ? intval($body['user_id']) : 0;
    if (!$t) fail('user_id is required');
    $q = $pdo->prepare("SELECT id, role FROM users WHERE id=? LIMIT 1");
    $q->execute(array($t));
    $row = $q->fetch(PDO::FETCH_ASSOC);
    if (!$row) fail('User not found', 404);
    if ($row['role'] === 'admin') fail('An admin account cannot be blocked from group trips.', 400);
    $reason = isset($body['reason']) ? mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]+/', ' ', (string)$body['reason'])), 0, 160) : '';
    $pdo->prepare("INSERT INTO ride_group_blocks (user_id, reason, blocked_by, created_at) VALUES (?,?,?, NOW()) ON DUPLICATE KEY UPDATE reason=VALUES(reason), blocked_by=VALUES(blocked_by)")
        ->execute(array($t, $reason, intval($a['id'])));
    etel_push_send_async($pdo, $t, 'Group trips are not available for you', 'ETEL stopped group trips for your account. You can still book a normal ride. Contact support to ask why.', array('url' => 'https://ride.etel.et/'));
    error_log('[ETEL][ride-group] user ' . $t . ' blocked from group trips by admin ' . intval($a['id']));
    ok(array('blocked' => true));
    break;
}

case 'admin_ride_group_unblock': {
    $a = require_admin($pdo, 'rides.manage');
    $t = isset($body['user_id']) ? intval($body['user_id']) : 0;
    if (!$t) fail('user_id is required');
    $pdo->prepare("DELETE FROM ride_group_blocks WHERE user_id=?")->execute(array($t));
    error_log('[ETEL][ride-group] user ' . $t . ' unblocked by admin ' . intval($a['id']));
    ok(array('blocked' => false));
    break;
}

case 'admin_ride_group_sos_resolve': {
    $a = require_admin($pdo, 'rides.manage');
    $sid = isset($body['sos_id']) ? intval($body['sos_id']) : 0;
    $q = $pdo->prepare("SELECT 1 FROM ride_group_sos WHERE sos_id=? LIMIT 1");
    $q->execute(array($sid));
    if (!$q->fetchColumn()) fail('SOS alert not found', 404);
    $pdo->prepare("UPDATE sos_alerts SET status='resolved', resolved_at=NOW(), resolved_by=? WHERE id=? AND status='open'")->execute(array(intval($a['id']), $sid));
    ok(array('resolved' => true));
    break;
}

default:
    fail('Unknown action', 404);
}
} catch (Exception $e) {
    fail_ex($e, 'Group safety failed', 500);
}
