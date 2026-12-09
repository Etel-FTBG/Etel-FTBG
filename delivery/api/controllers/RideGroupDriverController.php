<?php
// ============================================================
// Driver tools for the group trip he posted (rules in api/lib/ride_group.php).
//   driver_group_lock          { group_id, locked: 0|1 }   close or open the seats (no more riders can join while closed)
//   driver_group_remove_rider  { group_id, user_id }       remove a rider before the trip starts; the fare is shared again among the rest
//   driver_group_message       { group_id, text }          one short message (140 characters) to every rider in the group (push)
// Only the driver who posted the trip. Removing and messaging never touch money: the shares are recalculated by the same code as a rider leaving.
// ============================================================
if (!defined('APP_VER')) { http_response_code(403); exit; }
require_once __DIR__ . '/../push.php';
require_once __DIR__ . '/../lib/schema_helpers.php';
require_once __DIR__ . '/../lib/ride_fare.php';
require_once __DIR__ . '/../lib/ride_group.php';
require_once __DIR__ . '/../lib/ride_group_stops.php';
require_once __DIR__ . '/../lib/ride_group_pay.php';

$pdo = db();
$u = require_auth($pdo);
ride_group_ensure($pdo);
ride_group_pay_ensure($pdo);
require_once __DIR__ . '/../lib/ride_group_rider.php';
ride_group_rider_ensure($pdo);
require_once __DIR__ . '/../lib/ride_price_offer.php';
rides_offer_price_ensure($pdo);
if ($action === 'driver_group_remove_rider') { rides_calc_fare($pdo, 1, 'car'); }   // the fare code may create tables on first use: warm it up before the transaction
$uid = intval($u['id']);
$gid = isset($body['group_id']) ? intval($body['group_id']) : 0;

/* The group must be the posted trip of this driver. */
function rgd_own($pdo, $gid, $uid) {
    $s = $pdo->prepare("SELECT * FROM ride_groups WHERE id=? AND kind='driver' AND driver_id=? LIMIT 1");
    $s->execute(array($gid, $uid));
    return $s->fetch(PDO::FETCH_ASSOC);
}

try {
switch ($action) {

case 'driver_group_lock': {
    rate_limit_check($pdo, 'rgdlock:' . $uid, 20, 600, 600);
    rate_limit_fail($pdo, 'rgdlock:' . $uid);
    $g = $gid ? rgd_own($pdo, $gid, $uid) : null;
    if (!$g) fail('Group trip not found', 404);
    $state = ride_group_state($g, ride_group_ride($pdo, $g));
    if ($state !== 'open' && $state !== 'driver_coming') fail('You can only change the seats before the trip starts.', 409);
    $lock = !empty($body['locked']) && $body['locked'] !== '0' && $body['locked'] !== 'false';
    $pdo->prepare("UPDATE ride_groups SET locked=? WHERE id=?")->execute(array($lock ? 1 : 0, $gid));
    ok(array('group' => ride_group_view($pdo, ride_group_get($pdo, $gid), $uid, true)));
    break;
}

case 'driver_group_remove_rider': {
    rate_limit_check($pdo, 'rgdrem:' . $uid, 10, 600, 600);
    rate_limit_fail($pdo, 'rgdrem:' . $uid);
    $rid = isset($body['user_id']) ? intval($body['user_id']) : 0;
    if (!$gid || !$rid) fail('group_id and user_id required');
    $pdo->beginTransaction();
    $lk = $pdo->prepare("SELECT * FROM ride_groups WHERE id=? AND kind='driver' AND driver_id=? FOR UPDATE");
    $lk->execute(array($gid, $uid));
    $g = $lk->fetch(PDO::FETCH_ASSOC);
    if (!$g) { $pdo->rollBack(); fail('Group trip not found', 404); }
    $state = ride_group_state($g, ride_group_ride($pdo, $g));
    if ($state !== 'open' && $state !== 'driver_coming') { $pdo->rollBack(); fail('You can only remove a rider before the trip starts.', 409); }
    $mm = $pdo->prepare("UPDATE ride_group_members SET status='removed' WHERE group_id=? AND user_id=? AND status='joined'");
    $mm->execute(array($gid, $rid));
    if (!$mm->rowCount()) { $pdo->rollBack(); fail('That rider is not in this trip.', 409); }
    ride_group_resync_lead($pdo, $g);
    ride_group_stops_backfill($pdo, $g);
    $fareRes = ride_group_recalc($pdo, $g);
    $pdo->commit();
    etel_push_send_async($pdo, $rid, 'Removed from the group trip', 'The driver removed you from this group trip. You can look for another one.',
        array('type' => 'ride_group_removed', 'group_id' => $gid, 'url' => 'https://ride.etel.et/'));
    ride_group_push_fare_change($pdo, ride_group_get($pdo, $gid), $fareRes, $rid);
    ok(array('group' => ride_group_view($pdo, ride_group_get($pdo, $gid), $uid, true)));
    break;
}

case 'driver_group_message': {
    rate_limit_check($pdo, 'rgdmsg:' . $uid, 6, 600, 600);
    rate_limit_fail($pdo, 'rgdmsg:' . $uid);
    $g = $gid ? rgd_own($pdo, $gid, $uid) : null;
    if (!$g) fail('Group trip not found', 404);
    $state = ride_group_state($g, ride_group_ride($pdo, $g));
    if (!ride_group_is_live($state)) fail('This trip is over.', 409);
    $text = isset($body['text']) ? (string)$body['text'] : '';
    $text = trim(preg_replace('/[\x00-\x1F\x7F]+/', ' ', $text));
    if ($text === '') fail('Write a short message first.');
    $text = mb_substr($text, 0, 140);
    $mem = ride_group_members($pdo, $gid);
    if (!$mem) fail('There are no riders in this trip yet.', 409);
    foreach ($mem as $m) {
        etel_push_send_async($pdo, intval($m['user_id']), 'Message from your driver', $text,
            array('type' => 'ride_group_msg', 'group_id' => $gid, 'url' => 'https://ride.etel.et/'));
    }
    ok(array('sent' => count($mem)));
    break;
}

default:
    fail('Unknown action', 404);
}
} catch (Exception $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    fail_ex($e, 'Group trip action failed', 500);
}
