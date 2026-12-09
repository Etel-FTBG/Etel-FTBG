<?php
// ============================================================
// Rider tools for a group trip (rules in api/lib/ride_group.php, tables in api/lib/ride_group_rider.php).
//   ride_group_chat_list   { group_id, after_id }            the chat of the group (riders and the driver only)
//   ride_group_chat_send   { group_id, text }                one chat line (200 characters), push to the others
//   ride_group_change_drop { group_id, dropoff_lat/lng/addr } change my own drop-off before the trip starts; the fare is shared again
//   ride_group_to_rate     {}                                 the last finished group I did not rate yet (or null)
//   ride_group_rate        { group_id, stars }                rate the driver (1-5) once, after the trip is done
// ============================================================
if (!defined('APP_VER')) { http_response_code(403); exit; }
require_once __DIR__ . '/../push.php';
require_once __DIR__ . '/../lib/schema_helpers.php';
require_once __DIR__ . '/../lib/ride_fare.php';
require_once __DIR__ . '/../lib/ride_group.php';
require_once __DIR__ . '/../lib/ride_group_stops.php';
require_once __DIR__ . '/../lib/ride_group_pay.php';
require_once __DIR__ . '/../lib/ride_group_rider.php';

$pdo = db();
$u = require_auth($pdo);
ride_group_ensure($pdo);
ride_group_pay_ensure($pdo);
ride_group_rider_ensure($pdo);   // DDL: before any transaction
require_once __DIR__ . '/../lib/ride_price_offer.php';
rides_offer_price_ensure($pdo);
if ($action === 'ride_group_change_drop') {   // the fare and area code may create tables on first use: warm them up before the transaction
    require_once __DIR__ . '/../lib/service_areas.php';
    rides_calc_fare($pdo, 1, 'car');
    etel_area_check_trip($pdo, 7.05, 38.49, 7.06, 38.5);
}
$uid = intval($u['id']);
$gid = isset($body['group_id']) ? intval($body['group_id']) : 0;

try {
switch ($action) {

case 'ride_group_chat_list': {
    $g = $gid ? ride_group_get($pdo, $gid) : null;
    if (!$g || ride_group_role($pdo, $g, $uid) === '') fail('Group trip not found', 404);
    $after = isset($body['after_id']) ? intval($body['after_id']) : 0;
    $q = $pdo->prepare("SELECT c.id, c.user_id, c.body, c.created_at, u.name FROM ride_group_chat c LEFT JOIN users u ON u.id = c.user_id WHERE c.group_id=? AND c.id>? ORDER BY c.id DESC LIMIT 60");
    $q->execute(array($gid, $after));
    $rows = array_reverse($q->fetchAll(PDO::FETCH_ASSOC));
    $drv = ride_group_driver_id($pdo, $g);
    $out = array();
    foreach ($rows as $r) {
        $first = trim(strtok((string)$r['name'], ' '));
        $out[] = array('id' => intval($r['id']), 'me' => intval($r['user_id']) === $uid, 'driver' => intval($r['user_id']) === $drv,
                       'name' => $first !== '' ? $first : 'Rider', 'text' => $r['body'], 'at' => $r['created_at']);
    }
    ok(array('messages' => $out));
    break;
}

case 'ride_group_chat_send': {
    rate_limit_check($pdo, 'rgchat:' . $uid, 30, 600, 600);
    rate_limit_fail($pdo, 'rgchat:' . $uid);
    $g = $gid ? ride_group_get($pdo, $gid) : null;
    if (!$g || ride_group_role($pdo, $g, $uid) === '') fail('Group trip not found', 404);
    $state = ride_group_state($g, ride_group_ride($pdo, $g));
    if (!ride_group_is_live($state)) fail('This trip is over.', 409);
    $text = isset($body['text']) ? (string)$body['text'] : '';
    $text = trim(preg_replace('/[\x00-\x1F\x7F]+/', ' ', $text));
    if ($text === '') fail('Write a short message first.');
    $text = mb_substr($text, 0, 200);
    $pdo->prepare("INSERT INTO ride_group_chat (group_id, user_id, body, created_at) VALUES (?,?,?, NOW())")->execute(array($gid, $uid, $text));
    $newId = intval($pdo->lastInsertId());
    $who = trim(strtok((string)$u['name'], ' ')); if ($who === '') $who = 'A rider';
    $drv = ride_group_driver_id($pdo, $g);
    $to = array();
    foreach (ride_group_members($pdo, $gid) as $m) { if (intval($m['user_id']) !== $uid) $to[intval($m['user_id'])] = 'https://ride.etel.et/'; }
    if ($drv && $drv !== $uid) $to[$drv] = 'https://ride.etel.et/driver/';
    foreach ($to as $tid => $url) {
        etel_push_send_async($pdo, $tid, 'Group chat: ' . $who, mb_substr($text, 0, 80), array('type' => 'ride_group_chat', 'group_id' => $gid, 'url' => $url));
    }
    ok(array('id' => $newId));
    break;
}

case 'ride_group_change_drop': {
    rate_limit_check($pdo, 'rgdrop:' . $uid, 10, 600, 600);
    rate_limit_fail($pdo, 'rgdrop:' . $uid);
    $dlat = isset($body['dropoff_lat']) ? floatval($body['dropoff_lat']) : 0;
    $dlng = isset($body['dropoff_lng']) ? floatval($body['dropoff_lng']) : 0;
    $daddr = isset($body['dropoff_addr']) ? mb_substr(trim((string)$body['dropoff_addr']), 0, 255) : '';
    if (!$gid || !$dlat || !$dlng) fail('Choose your new drop-off place first.');
    $pdo->beginTransaction();
    $lk = $pdo->prepare("SELECT * FROM ride_groups WHERE id=? FOR UPDATE");
    $lk->execute(array($gid));
    $g = $lk->fetch(PDO::FETCH_ASSOC);
    if (!$g) { $pdo->rollBack(); fail('Group trip not found', 404); }
    $state = ride_group_state($g, ride_group_ride($pdo, $g));
    if ($state !== 'open' && $state !== 'driver_coming') { $pdo->rollBack(); fail('You can only change your drop-off before the trip starts.', 409); }
    $mm = $pdo->prepare("SELECT * FROM ride_group_members WHERE group_id=? AND user_id=? AND status='joined' LIMIT 1");
    $mm->execute(array($gid, $uid));
    $me = $mm->fetch(PDO::FETCH_ASSOC);
    if (!$me) { $pdo->rollBack(); fail('You are not in this group trip.', 409); }
    $paid = ride_group_paid_map($pdo, $gid);
    if (isset($paid[$uid])) { $pdo->rollBack(); fail('You already paid your share from the wallet. Leave the trip and join again to change the drop-off.', 409); }
    $bad = ride_group_check_stop($pdo, $g, $dlat, $dlng);
    if ($bad !== null) { $pdo->rollBack(); fail($bad, 422); }
    require_once __DIR__ . '/../lib/service_areas.php';
    $chk = etel_area_check_trip($pdo, floatval($me['pickup_lat']), floatval($me['pickup_lng']), $dlat, $dlng);
    if (!$chk['ok']) { $pdo->rollBack(); fail($chk['message'], 409, array('reason' => $chk['reason'])); }
    ride_group_stops_backfill($pdo, $g);
    $dkm = ride_group_stop_km($g, $dlat, $dlng);
    if ($g['kind'] === 'driver') $dkm = min($dkm, floatval($g['distance_km']));
    $pdo->prepare("UPDATE ride_group_members SET dropoff_lat=?, dropoff_lng=?, dropoff_address=?, dropoff_km=? WHERE group_id=? AND user_id=?")
        ->execute(array($dlat, $dlng, $daddr, $dkm, $gid, $uid));
    $fareRes = ride_group_recalc($pdo, $g);
    $pdo->commit();
    ride_group_push_fare_change($pdo, ride_group_get($pdo, $gid), $fareRes, $uid);
    ok(array('group' => ride_group_view($pdo, ride_group_get($pdo, $gid), $uid)));
    break;
}

case 'ride_group_rate': {
    rate_limit_check($pdo, 'rgrate:' . $uid, 10, 600, 600);
    rate_limit_fail($pdo, 'rgrate:' . $uid);
    $stars = isset($body['stars']) ? intval($body['stars']) : 0;
    if ($stars < 1 || $stars > 5) fail('Choose from 1 to 5 stars.');
    $g = $gid ? ride_group_get($pdo, $gid) : null;
    if (!$g) fail('Group trip not found', 404);
    $was = $pdo->prepare("SELECT 1 FROM ride_group_members WHERE group_id=? AND user_id=? AND status='joined' LIMIT 1");
    $was->execute(array($gid, $uid));
    if (!$was->fetchColumn()) fail('Only riders of this trip can rate it.', 403);
    $state = ride_group_state($g, ride_group_ride($pdo, $g));
    if ($state !== 'done') fail('You can rate the driver when the trip is done.', 409);
    $drv = ride_group_driver_id($pdo, $g);
    if (!$drv) fail('This trip had no driver.', 409);
    $ins = $pdo->prepare("INSERT IGNORE INTO ride_group_ratings (group_id, user_id, stars, created_at) VALUES (?,?,?, NOW())");
    $ins->execute(array($gid, $uid, $stars));
    if (!$ins->rowCount()) fail('You already rated this trip.', 409);
    $pdo->prepare("UPDATE ride_drivers SET rating_sum=rating_sum+?, rating_count=rating_count+1 WHERE user_id=?")->execute(array($stars, $drv));
    ok(array('rated' => true, 'stars' => $stars));
    break;
}

case 'ride_group_to_rate': {   // the last finished group (within 2 days) this rider has not rated yet
    $q = $pdo->prepare("SELECT g.* FROM ride_groups g JOIN ride_group_members m ON m.group_id = g.id AND m.user_id=? AND m.status='joined'
                        LEFT JOIN ride_group_ratings r ON r.group_id = g.id AND r.user_id = m.user_id
                        WHERE r.user_id IS NULL AND g.status <> 'cancelled' AND g.created_at > DATE_SUB(NOW(), INTERVAL 2 DAY) ORDER BY g.id DESC LIMIT 3");
    $q->execute(array($uid));
    $found = null;
    foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $g) {
        if (ride_group_state($g, ride_group_ride($pdo, $g)) === 'done' && ride_group_driver_id($pdo, $g)) { $found = $g; break; }
    }
    if (!$found) ok(array('group' => null));
    $v = ride_group_view($pdo, $found, $uid);
    ok(array('group' => array('id' => $v['id'], 'pickup_address' => $v['pickup_address'], 'dropoff_address' => $v['dropoff_address'],
                              'my_share' => $v['my_share'], 'driver' => isset($v['driver']) ? $v['driver'] : null)));
    break;
}

default:
    fail('Unknown action', 404);
}
} catch (Exception $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    fail_ex($e, 'Group trip action failed', 500);
}
