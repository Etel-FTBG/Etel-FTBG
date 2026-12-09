<?php
// ============================================================
// ETEL Ride - Group trips (api/lib/ride_group.php explains the rules).
//   Rider:  ride_group_quote, ride_group_create, ride_group_nearby, ride_group_join, ride_group_leave,
//           ride_group_book, ride_group_cancel, ride_group_mine
//   Driver: driver_group_post, driver_group_mine, driver_group_cancel
// ============================================================
if (!defined('APP_VER')) { http_response_code(403); exit; }
require_once __DIR__ . '/../push.php';
require_once __DIR__ . '/../lib/schema_helpers.php';
require_once __DIR__ . '/../lib/ride_fare.php';
require_once __DIR__ . '/../lib/ride_group.php';
require_once __DIR__ . '/../lib/ride_group_stops.php';
require_once __DIR__ . '/../lib/ride_group_pay.php';
require_once __DIR__ . '/../lib/ride_group_alert.php';

$pdo = db();
$u = require_auth($pdo);
ride_group_ensure($pdo);
ride_group_pay_ensure($pdo);
require_once __DIR__ . '/../lib/ride_group_rider.php';
ride_group_rider_ensure($pdo);   // DDL: before any transaction
ride_group_watch_ensure($pdo);
require_once __DIR__ . '/../lib/ride_price_offer.php';
rides_offer_price_ensure($pdo);   // adds columns (DDL ends a transaction), so it runs before any transaction below
if (in_array($action, array('ride_group_join', 'ride_group_leave'), true)) {   // the fare and area code may create tables on first use: warm them up before a transaction
    require_once __DIR__ . '/../lib/service_areas.php';
    rides_calc_fare($pdo, 1, 'car');
    etel_area_check_trip($pdo, 7.05, 38.49, 7.06, 38.5);
}
$uid = intval($u['id']);

/* Distance for a pair of points: the app's real route km when it is sane, else straight line. */
function rg_distance($body, $plat, $plng, $dlat, $dlng) {
    $hav = rides_haversine_km($plat, $plng, $dlat, $dlng);
    if ($hav > 100) fail('Trip distance too large');
    $rk = (isset($body['route_km']) && $body['route_km'] !== '') ? floatval($body['route_km']) : null;
    return ($rk !== null && $rk >= $hav && $rk <= $hav * 3 + 5) ? $rk : $hav;
}
function rg_points($body) {
    return array(
        isset($body['pickup_lat']) ? floatval($body['pickup_lat']) : 0, isset($body['pickup_lng']) ? floatval($body['pickup_lng']) : 0,
        isset($body['dropoff_lat']) ? floatval($body['dropoff_lat']) : 0, isset($body['dropoff_lng']) ? floatval($body['dropoff_lng']) : 0);
}
function rg_text($body, $k) { return isset($body[$k]) ? mb_substr(trim((string)$body[$k]), 0, 255) : ''; }
function rg_vtype($pdo, $body) {
    $v = isset($body['vehicle_type']) ? strtolower(trim((string)$body['vehicle_type'])) : 'car';
    return rides_normalize_vehicle_type($pdo, $v);
}
function rg_seats($body, $vtype) {
    $max = ride_group_max_seats($vtype);
    if ($max < 2) fail('This vehicle type cannot take a group trip. Choose a car, a Bajaj or a minibus.', 422);
    $seats = isset($body['seats']) ? intval($body['seats']) : 3;
    if ($seats < 2 || $seats > $max) fail('Seats must be from 2 to ' . $max . ' for this vehicle.', 422);
    return $seats;
}

if (in_array($action, array('ride_group_create', 'ride_group_join', 'driver_group_post'), true)) ride_group_assert_not_blocked($pdo, $uid);   // Admin > Group trips > blocked people
$rgPausedActions = array('ride_group_quote', 'ride_group_create', 'ride_group_nearby', 'ride_group_join', 'ride_group_book', 'driver_group_post');
if (in_array($action, $rgPausedActions, true) && !ride_group_enabled($pdo)) fail('Group trips are paused for now. Please book a normal ride.', 409, array('paused' => true));

try {
switch ($action) {

case 'ride_group_quote': {
    list($plat, $plng, $dlat, $dlng) = rg_points($body);
    if (!$plat || !$plng || !$dlat || !$dlng) fail('Set pickup and drop-off first');
    $vtype = rg_vtype($pdo, $body);
    $dist = rg_distance($body, $plat, $plng, $dlat, $dlng);
    $total = round(rides_calc_fare($pdo, $dist, $vtype)['fare']);
    ride_group_assert_total_ok($pdo, $total);
    $opts = array();
    for ($n = 2; $n <= ride_group_max_seats($vtype); $n++) $opts[] = array('seats' => $n, 'fraction' => ride_group_fraction($n), 'share' => ride_group_share($total, $n));
    ok(array('total_fare' => $total, 'distance_km' => round($dist, 2), 'vehicle_type' => $vtype, 'options' => $opts));
    break;
}

case 'ride_group_create': {
    rate_limit_check($pdo, 'rgcreate:' . $uid, 6, 600, 600);
    rate_limit_fail($pdo, 'rgcreate:' . $uid);
    list($plat, $plng, $dlat, $dlng) = rg_points($body);
    if (!$plat || !$plng || !$dlat || !$dlng) fail('Set pickup and drop-off first');
    require_once __DIR__ . '/../lib/service_areas.php';
    $chk = etel_area_check_trip($pdo, $plat, $plng, $dlat, $dlng);
    if (!$chk['ok']) fail($chk['message'], 409, array('reason' => $chk['reason']));
    $vtype = rg_vtype($pdo, $body);
    $seats = rg_seats($body, $vtype);
    if (ride_group_user_has_active_ride($pdo, $uid)) fail('You already have an active ride. Finish or cancel it first.', 409);
    if (ride_group_user_live_group($pdo, $uid)) fail('You are already in a group trip. Leave it first.', 409);
    $dist = rg_distance($body, $plat, $plng, $dlat, $dlng);
    $total = round(rides_calc_fare($pdo, $dist, $vtype)['fare']);
    ride_group_assert_total_ok($pdo, $total);
    $wait = max(5, min(120, intval(isset($body['wait_minutes']) ? $body['wait_minutes'] : 30)));
    $pdo->beginTransaction();
    $pdo->prepare("INSERT INTO ride_groups (kind, creator_id, vehicle_type, seats_total, pickup_lat, pickup_lng, pickup_address, dropoff_lat, dropoff_lng, dropoff_address, distance_km, total_fare, status, expires_at, created_at)
                   VALUES ('rider',?,?,?,?,?,?,?,?,?,?,?, 'open', DATE_ADD(NOW(), INTERVAL ? MINUTE), NOW())")
        ->execute(array($uid, $vtype, $seats, $plat, $plng, rg_text($body, 'pickup_addr'), $dlat, $dlng, rg_text($body, 'dropoff_addr'), round($dist, 2), $total, $wait));
    $gid = intval($pdo->lastInsertId());
    $pdo->prepare("INSERT INTO ride_group_members (group_id, user_id, pickup_lat, pickup_lng, pickup_address, dropoff_lat, dropoff_lng, dropoff_address, dropoff_km, status, joined_at) VALUES (?,?,?,?,?,?,?,?,?, 'joined', NOW())")
        ->execute(array($gid, $uid, $plat, $plng, rg_text($body, 'pickup_addr'), $dlat, $dlng, rg_text($body, 'dropoff_addr'), round($dist, 2)));
    $pdo->commit();
    ok(array('group' => ride_group_view($pdo, ride_group_get($pdo, $gid), $uid)));
    break;
}

case 'ride_group_nearby': {
    $lat = isset($body['lat']) ? floatval($body['lat']) : 0;
    $lng = isset($body['lng']) ? floatval($body['lng']) : 0;
    if (!$lat || !$lng) fail('Your location is needed');
    ride_group_watch_touch($pdo, $uid, $lat, $lng);
    $radius = ride_group_radius_km($pdo);
    $dl = $radius / 111.0; $dn = $radius / (111.0 * max(0.2, cos(deg2rad($lat))));
    $q = $pdo->prepare("SELECT * FROM ride_groups WHERE status='open' AND expires_at > NOW() AND creator_id <> ?
                        AND pickup_lat BETWEEN ? AND ? AND pickup_lng BETWEEN ? AND ? ORDER BY id DESC LIMIT 40");
    $q->execute(array($uid, $lat - $dl, $lat + $dl, $lng - $dn, $lng + $dn));
    $list = array();
    foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $g) {
        $km = rides_haversine_km($lat, $lng, floatval($g['pickup_lat']), floatval($g['pickup_lng']));
        if ($km > $radius) continue;
        $v = ride_group_view($pdo, $g, $uid);
        if (!$v['can_join'] || $v['is_member']) continue;
        $v['km_from_you'] = round($km, 1);
        $list[] = $v;
    }
    usort($list, function ($a, $b) { return ($a['km_from_you'] < $b['km_from_you']) ? -1 : (($a['km_from_you'] > $b['km_from_you']) ? 1 : 0); });
    ok(array('groups' => $list, 'radius_km' => $radius));
    break;
}

case 'ride_group_join_quote': {
    $g = ride_group_get($pdo, isset($body['group_id']) ? intval($body['group_id']) : 0);
    if (!$g) fail('Group trip not found', 404);
    $dlat = isset($body['dropoff_lat']) ? floatval($body['dropoff_lat']) : 0;
    $dlng = isset($body['dropoff_lng']) ? floatval($body['dropoff_lng']) : 0;
    $n = count(ride_group_members($pdo, $g['id'])) + 1;
    if (!$dlat || !$dlng) { $dlat = floatval($g['dropoff_lat']); $dlng = floatval($g['dropoff_lng']); }
    $bad = ride_group_check_stop($pdo, $g, $dlat, $dlng);
    $pv = ride_group_preview($pdo, $g, $n, $dlat, $dlng);
    ok(array('allowed' => $bad === null, 'message' => $bad, 'total_fare' => round($pv['total_fare']), 'share' => $pv['share'], 'riders_after' => $n,
             'current_total' => round(ride_group_total($g, ride_group_ride($pdo, $g)))));
    break;
}

case 'ride_group_join': {
    rate_limit_check($pdo, 'rgjoin:' . $uid, 20, 600, 600);
    rate_limit_fail($pdo, 'rgjoin:' . $uid);
    $gid = isset($body['group_id']) ? intval($body['group_id']) : 0;
    $plat = isset($body['pickup_lat']) ? floatval($body['pickup_lat']) : 0;
    $plng = isset($body['pickup_lng']) ? floatval($body['pickup_lng']) : 0;
    if (!$gid) fail('group_id required');
    if (!$plat || !$plng) fail('Set your pickup place first');
    if (ride_group_user_has_active_ride($pdo, $uid)) fail('You already have an active ride. Finish or cancel it first.', 409);
    if (ride_group_user_live_group($pdo, $uid)) fail('You are already in a group trip. Leave it first.', 409);
    $pdo->beginTransaction();
    $lock = $pdo->prepare("SELECT * FROM ride_groups WHERE id=? FOR UPDATE");
    $lock->execute(array($gid));
    $g = $lock->fetch(PDO::FETCH_ASSOC);
    if (!$g) { $pdo->rollBack(); fail('Group trip not found', 404); }
    $ride = ride_group_ride($pdo, $g);
    $state = ride_group_state($g, $ride);
    $n = count(ride_group_members($pdo, $gid));
    if (intval($g['creator_id']) === $uid) { $pdo->rollBack(); fail('This is your own trip.', 409); }
    if (!ride_group_can_join($g, $ride, $state)) { $pdo->rollBack(); fail('This group trip is no longer open.', 409); }
    if (!empty($g['locked'])) { $pdo->rollBack(); fail('The driver has closed the seats of this trip.', 409); }
    $was = $pdo->prepare("SELECT status FROM ride_group_members WHERE group_id=? AND user_id=? LIMIT 1");
    $was->execute(array($gid, $uid));
    if ($was->fetchColumn() === 'removed') { $pdo->rollBack(); fail('The driver removed you from this trip.', 403); }
    if ($n >= intval($g['seats_total'])) { $pdo->rollBack(); fail('No seats left in this group trip.', 409); }
    if (rides_haversine_km($plat, $plng, floatval($g['pickup_lat']), floatval($g['pickup_lng'])) > ride_group_radius_km($pdo)) {
        $pdo->rollBack(); fail('Your pickup place is too far from where this group starts.', 422);
    }
    if ($g['kind'] === 'driver' && !$ride && rides_get_active_for_driver($pdo, intval($g['driver_id']))) { $pdo->rollBack(); fail('This driver is busy right now.', 409); }
    $paddr = rg_text($body, 'pickup_addr');
    // own drop-off (optional): none given = the group's drop-off
    $dlat = isset($body['dropoff_lat']) ? floatval($body['dropoff_lat']) : 0;
    $dlng = isset($body['dropoff_lng']) ? floatval($body['dropoff_lng']) : 0;
    $daddr = rg_text($body, 'dropoff_addr');
    if (!$dlat || !$dlng) { $dlat = floatval($g['dropoff_lat']); $dlng = floatval($g['dropoff_lng']); $daddr = $g['dropoff_address']; }
    else {
        $bad = ride_group_check_stop($pdo, $g, $dlat, $dlng);
        if ($bad !== null) { $pdo->rollBack(); fail($bad, 422); }
        require_once __DIR__ . '/../lib/service_areas.php';
        $chk = etel_area_check_trip($pdo, $plat, $plng, $dlat, $dlng);
        if (!$chk['ok']) { $pdo->rollBack(); fail($chk['message'], 409, array('reason' => $chk['reason'])); }
    }
    ride_group_stops_backfill($pdo, $g);
    $dkm = ride_group_stop_km($g, $dlat, $dlng);
    if ($g['kind'] === 'driver') $dkm = min($dkm, floatval($g['distance_km']));
    $pdo->prepare("INSERT INTO ride_group_members (group_id, user_id, pickup_lat, pickup_lng, pickup_address, dropoff_lat, dropoff_lng, dropoff_address, dropoff_km, status, joined_at) VALUES (?,?,?,?,?,?,?,?,?, 'joined', NOW())
                   ON DUPLICATE KEY UPDATE status='joined', pickup_lat=VALUES(pickup_lat), pickup_lng=VALUES(pickup_lng), pickup_address=VALUES(pickup_address),
                   dropoff_lat=VALUES(dropoff_lat), dropoff_lng=VALUES(dropoff_lng), dropoff_address=VALUES(dropoff_address), dropoff_km=VALUES(dropoff_km), joined_at=NOW()")
        ->execute(array($gid, $uid, $plat, $plng, $paddr, $dlat, $dlng, $daddr, $dkm));
    $n++;
    $fareRes = ride_group_recalc($pdo, $g);
    $g = ride_group_get($pdo, $gid);   // the drop-off and total may have moved
    $rideId = null; $pushDrivers = false;
    $lead = ride_group_members($pdo, $gid)[0];
    if ($g['kind'] === 'driver' && !$ride) {
        $rideId = ride_group_insert_ride($pdo, $g, $lead, intval($g['driver_id']));     // the driver's own ride, already accepted
    } elseif ($g['kind'] === 'rider' && $n >= intval($g['seats_total'])) {
        $rideId = ride_group_insert_ride($pdo, $g, $lead, 0);                           // full: ask the drivers now
        $pushDrivers = true;
    }
    $pdo->commit();
    if ($pushDrivers) ride_group_push_drivers($pdo, $g, $rideId);
    ride_group_push_fare_change($pdo, $g, $fareRes, $uid);
    $who = trim(strtok((string)$u['name'], ' ')); if ($who === '') $who = 'A rider';
    $notify = ($g['kind'] === 'driver') ? array(intval($g['driver_id'])) : array(intval($g['creator_id']));
    foreach ($notify as $nid) {
        etel_push_send_async($pdo, $nid, 'Someone joined your group trip', $who . ' joined. ' . $n . ' of ' . intval($g['seats_total']) . ' seats are taken.',
            array('url' => ($g['kind'] === 'driver' ? 'https://ride.etel.et/driver/' : 'https://ride.etel.et/')));
    }
    ok(array('group' => ride_group_view($pdo, ride_group_get($pdo, $gid), $uid)));
    break;
}

case 'ride_group_leave': {
    $gid = isset($body['group_id']) ? intval($body['group_id']) : 0;
    $pdo->beginTransaction();
    $lock = $pdo->prepare("SELECT * FROM ride_groups WHERE id=? FOR UPDATE");
    $lock->execute(array($gid));
    $g = $lock->fetch(PDO::FETCH_ASSOC);
    if (!$g) { $pdo->rollBack(); fail('Group trip not found', 404); }
    $ride = ride_group_ride($pdo, $g);
    $state = ride_group_state($g, $ride);
    if (!ride_group_can_join($g, $ride, $state) && $state !== 'finding') { $pdo->rollBack(); fail('You cannot leave a trip that is already moving. Cancel the ride instead.', 409); }
    if ($g['kind'] === 'rider' && intval($g['creator_id']) === $uid) { $pdo->rollBack(); fail('You started this trip. Cancel it instead of leaving.', 409); }
    $mm = $pdo->prepare("UPDATE ride_group_members SET status='left' WHERE group_id=? AND user_id=? AND status='joined'");
    $mm->execute(array($gid, $uid));
    if (!$mm->rowCount()) { $pdo->rollBack(); fail('You are not in this group trip.', 409); }
    ride_group_resync_lead($pdo, $g);
    ride_group_stops_backfill($pdo, $g);
    $fareRes = ride_group_recalc($pdo, $g);
    $pdo->commit();
    ride_group_push_fare_change($pdo, ride_group_get($pdo, $gid), $fareRes, $uid);
    ok(array('left' => true));
    break;
}

case 'ride_group_book': {
    $gid = isset($body['group_id']) ? intval($body['group_id']) : 0;
    $pdo->beginTransaction();
    $lock = $pdo->prepare("SELECT * FROM ride_groups WHERE id=? FOR UPDATE");
    $lock->execute(array($gid));
    $g = $lock->fetch(PDO::FETCH_ASSOC);
    if (!$g || $g['kind'] !== 'rider' || intval($g['creator_id']) !== $uid) { $pdo->rollBack(); fail('Group trip not found', 404); }
    $ride = ride_group_ride($pdo, $g);
    if (ride_group_state($g, $ride) !== 'open') { $pdo->rollBack(); fail('This trip is not open any more.', 409); }
    $mem = ride_group_members($pdo, $gid);
    if (count($mem) < 2) { $pdo->rollBack(); fail('Wait for at least one more rider before you ask for a driver.', 409); }
    $rideId = ride_group_insert_ride($pdo, $g, $mem[0], 0);
    $pdo->commit();
    ride_group_push_drivers($pdo, $g, $rideId);
    ok(array('group' => ride_group_view($pdo, ride_group_get($pdo, $gid), $uid)));
    break;
}

case 'ride_group_cancel': {
    $gid = isset($body['group_id']) ? intval($body['group_id']) : 0;
    $g = ride_group_get($pdo, $gid);
    if (!$g || $g['kind'] !== 'rider' || intval($g['creator_id']) !== $uid) fail('Group trip not found', 404);
    $ride = ride_group_ride($pdo, $g);
    $state = ride_group_state($g, $ride);
    if (!in_array($state, array('open', 'finding'), true)) fail('This trip can no longer be cancelled here.', 409);
    $pdo->beginTransaction();
    $pdo->prepare("UPDATE ride_groups SET status='cancelled' WHERE id=?")->execute(array($gid));
    if ($ride) $pdo->prepare("UPDATE rides SET status='cancelled' WHERE id=? AND status='searching'")->execute(array(intval($ride['id'])));
    $pdo->commit();
    foreach (ride_group_members($pdo, $gid) as $m) {
        if (intval($m['user_id']) !== $uid) etel_push_send_async($pdo, intval($m['user_id']), 'Group trip cancelled', 'The organiser cancelled the group trip.', array('url' => 'https://ride.etel.et/'));
    }
    ok(array('cancelled' => true));
    break;
}

case 'ride_group_mine': {
    $g = ride_group_user_live_group($pdo, $uid);
    ok(array('group' => $g ? ride_group_view($pdo, $g, $uid) : null, 'enabled' => ride_group_enabled($pdo)));
    break;
}

case 'ride_group_watch': {
    // The rider's switch "Tell me about group trips near me". Without "on" it only reports the switch.
    rate_limit_check($pdo, 'rgwatch:' . $uid, 30, 600, 600);
    rate_limit_fail($pdo, 'rgwatch:' . $uid);
    if (isset($body['on'])) {
        $on = !empty($body['on']) && $body['on'] !== '0' && $body['on'] !== 'false';
        $lat = isset($body['lat']) ? floatval($body['lat']) : 0;
        $lng = isset($body['lng']) ? floatval($body['lng']) : 0;
        if ($on && (!$lat || !$lng || abs($lat) > 90 || abs($lng) > 180)) fail('Your location is needed');
        ride_group_watch_set($pdo, $uid, $on, $lat, $lng);
    }
    ok(array('on' => ride_group_watch_get($pdo, $uid)));
    break;
}

case 'driver_group_post': {
    rate_limit_check($pdo, 'rgpost:' . $uid, 6, 600, 600);
    rate_limit_fail($pdo, 'rgpost:' . $uid);
    $dr = $pdo->prepare("SELECT onboarded, online, lat, lng, vehicle_type, last_seen FROM ride_drivers WHERE user_id=? LIMIT 1");
    $dr->execute(array($uid));
    $d = $dr->fetch(PDO::FETCH_ASSOC);
    if (!$d || intval($d['onboarded']) !== 1) fail('Your driver account is not fully verified yet.', 403);
    if (!intval($d['online']) || !$d['lat'] || !$d['lng']) fail('Go online first so riders near you can find your trip.', 409);
    if (rides_get_active_for_driver($pdo, $uid)) fail('Finish your current ride first.', 409);
    if (ride_group_driver_live_group($pdo, $uid)) fail('You already have a group trip posted. Cancel it first.', 409);
    $plat = floatval($d['lat']); $plng = floatval($d['lng']);
    $dlat = isset($body['dropoff_lat']) ? floatval($body['dropoff_lat']) : 0;
    $dlng = isset($body['dropoff_lng']) ? floatval($body['dropoff_lng']) : 0;
    if (!$dlat || !$dlng) fail('Choose where you are going');
    require_once __DIR__ . '/../lib/service_areas.php';
    $chk = etel_area_check_trip($pdo, $plat, $plng, $dlat, $dlng);
    if (!$chk['ok']) fail($chk['message'], 409, array('reason' => $chk['reason']));
    $vtype = rides_normalize_vehicle_type($pdo, strtolower((string)$d['vehicle_type']));
    $seats = rg_seats($body, $vtype);
    $dist = rg_distance($body, $plat, $plng, $dlat, $dlng);
    $total = round(rides_calc_fare($pdo, $dist, $vtype)['fare']);
    ride_group_assert_total_ok($pdo, $total);
    $in = max(0, min(60, intval(isset($body['depart_in']) ? $body['depart_in'] : 10)));
    $pdo->prepare("INSERT INTO ride_groups (kind, creator_id, driver_id, vehicle_type, seats_total, pickup_lat, pickup_lng, pickup_address, dropoff_lat, dropoff_lng, dropoff_address, distance_km, total_fare, status, depart_at, expires_at, created_at)
                   VALUES ('driver',?,?,?,?,?,?,?,?,?,?,?,?, 'open', DATE_ADD(NOW(), INTERVAL ? MINUTE), DATE_ADD(NOW(), INTERVAL ? MINUTE), NOW())")
        ->execute(array($uid, $uid, $vtype, $seats, $plat, $plng, rg_text($body, 'pickup_addr'), $dlat, $dlng, rg_text($body, 'dropoff_addr'), round($dist, 2), $total, $in, $in + 15));
    $gid = intval($pdo->lastInsertId());
    $newG = ride_group_get($pdo, $gid);
    ride_group_alert_riders($pdo, $newG);   // push to riders nearby who switched the alert on
    ok(array('group' => ride_group_view($pdo, $newG, $uid, true)));
    break;
}

case 'driver_group_mine': {
    $g = ride_group_driver_live_group($pdo, $uid);
    if (!$g) {   // a group trip on the ride he is driving now
        $act = rides_get_active_for_driver($pdo, $uid);
        if ($act) {
            $q = $pdo->prepare("SELECT * FROM ride_groups WHERE ride_id=? LIMIT 1");
            $q->execute(array(intval($act['id'])));
            $g = $q->fetch(PDO::FETCH_ASSOC);
        }
    }
    ok(array('group' => $g ? ride_group_view($pdo, $g, $uid, true) : null));
    break;
}

case 'ride_group_pay_wallet': {
    // A rider pays HIS share from his Etel Pay wallet while the trip is on the road. His phone already sent the share to the merchant
    // account; we verify that transfer with Etel Pay before recording it (never on the client's word), once per transfer.
    rate_limit_check($pdo, 'rgpay:' . $uid, 10, 600, 600);
    rate_limit_fail($pdo, 'rgpay:' . $uid);
    $gid = isset($body['group_id']) ? intval($body['group_id']) : 0;
    $tx = isset($body['wallet_tx_ref']) ? trim((string)$body['wallet_tx_ref']) : '';
    if (!$gid) fail('group_id required');
    if (!preg_match('/^[A-Za-z0-9_.\-]{6,64}$/', $tx)) fail('wallet_tx_ref required for wallet payment');
    if (!rides_wallet_enabled($pdo, $uid)) fail(RIDES_WALLET_SOON_MSG, 400);
    $g = ride_group_get($pdo, $gid);
    if (!$g) fail('Group trip not found', 404);
    $ride = ride_group_ride($pdo, $g);
    $mem = ride_group_members($pdo, $gid);
    $idx = -1;
    foreach ($mem as $i => $m) { if (intval($m['user_id']) === $uid) $idx = $i; }
    if ($idx < 0) fail('You are not in this group trip.', 403);
    if (ride_group_state($g, $ride) !== 'on_trip') fail('You can pay your share by wallet once the trip has started.', 409);
    $paid = ride_group_paid_map($pdo, $gid);
    if (isset($paid[$uid])) {
        $q = $pdo->prepare("SELECT tx_ref FROM ride_group_payments WHERE group_id=? AND user_id=?");
        $q->execute(array($gid, $uid));
        if ($q->fetchColumn() === $tx) ok(array('group' => ride_group_view($pdo, $g, $uid), 'already' => true));   // the same transfer sent again: fine
        fail('You already paid your share by wallet.', 409);
    }
    $n = count($mem);
    $total = ride_group_total($g, $ride);
    $share = ($idx === 0) ? ride_group_lead_share($total, $n) : ride_group_share($total, $n);
    if ($share <= 0) fail('Nothing to pay.', 409);
    $txd = ride_group_verify_payment($tx, $u['phone'], $share);
    if (!$txd) fail('Could not verify your Etel Pay payment. If money left your wallet, contact support with reference ' . $tx, 402);
    // claim the transfer first (one transfer can settle only one thing; this creates its table, which must not happen inside a transaction)
    if (!ride_group_claim_payment($pdo, $tx)) fail('This payment has already been used.', 409);
    try {
        $pdo->prepare("INSERT INTO ride_group_payments (group_id, user_id, amount, tx_ref, created_at) VALUES (?,?,?,?, NOW())")->execute(array($gid, $uid, $share, $tx));
    } catch (Exception $e) {
        try { $pdo->prepare("DELETE FROM payment_claims WHERE tx_ref=? AND kind='ride'")->execute(array($tx)); } catch (Exception $e2) { /* support can see it */ }
        fail('You already paid your share by wallet.', 409);
    }
    $drv = $g['driver_id'] ? intval($g['driver_id']) : ($ride && $ride['driver_id'] ? intval($ride['driver_id']) : 0);
    if ($drv) {
        $who = trim(strtok((string)$u['name'], ' ')); if ($who === '') $who = 'A rider';
        etel_push_send_async($pdo, $drv, 'Group trip: wallet payment', $who . ' paid ETB ' . number_format($share, 0) . ' with Etel Pay. Collect less cash.', array('url' => 'https://ride.etel.et/driver/'));
    }
    ok(array('group' => ride_group_view($pdo, ride_group_get($pdo, $gid), $uid)));
    break;
}

case 'driver_group_tags': {
    // Which of these requests in the driver's list are group trips (riders going the same way, one fare shared equally).
    $ids = array();
    foreach ((isset($body['ride_ids']) && is_array($body['ride_ids'])) ? $body['ride_ids'] : array() as $x) { $x = intval($x); if ($x > 0) $ids[$x] = $x; }
    $ids = array_slice(array_values($ids), 0, 30);
    $tags = array();
    if ($ids) {
        $in = implode(',', array_fill(0, count($ids), '?'));
        $q = $pdo->prepare("SELECT g.id, g.ride_id, g.kind, g.seats_total, g.total_fare, r.fare_final,
                                   (SELECT COUNT(*) FROM ride_group_members m WHERE m.group_id = g.id AND m.status='joined') AS riders,
                                   (SELECT COUNT(DISTINCT CONCAT(ROUND(m.dropoff_lat,4), ',', ROUND(m.dropoff_lng,4))) FROM ride_group_members m WHERE m.group_id = g.id AND m.status='joined' AND m.dropoff_lat IS NOT NULL) AS drops
                            FROM ride_groups g JOIN rides r ON r.id = g.ride_id WHERE g.ride_id IN ($in) AND g.status <> 'cancelled'");
        $q->execute($ids);
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $riders = max(1, intval($row['riders']));
            $total = floatval($row['fare_final']) > 0 ? floatval($row['fare_final']) : floatval($row['total_fare']);
            $tags[intval($row['ride_id'])] = array('group_id' => intval($row['id']), 'kind' => $row['kind'], 'riders' => $riders, 'seats' => intval($row['seats_total']),
                'share' => ride_group_share($total, $riders), 'drops' => max(1, intval($row['drops'])));
        }
    }
    ok(array('tags' => (object)$tags));
    break;
}

case 'driver_group_cancel': {
    $gid = isset($body['group_id']) ? intval($body['group_id']) : 0;
    $g = ride_group_get($pdo, $gid);
    if (!$g || $g['kind'] !== 'driver' || intval($g['driver_id']) !== $uid) fail('Group trip not found', 404);
    $ride = ride_group_ride($pdo, $g);
    $state = ride_group_state($g, $ride);
    if (!in_array($state, array('open', 'driver_coming'), true)) fail('This trip can no longer be cancelled here.', 409);
    $pdo->beginTransaction();
    $pdo->prepare("UPDATE ride_groups SET status='cancelled' WHERE id=?")->execute(array($gid));
    if ($ride) $pdo->prepare("UPDATE rides SET status='cancelled' WHERE id=? AND status='accepted'")->execute(array(intval($ride['id'])));
    $pdo->commit();
    foreach (ride_group_members($pdo, $gid) as $m) {
        etel_push_send_async($pdo, intval($m['user_id']), 'Group trip cancelled', 'The driver cancelled this group trip.', array('url' => 'https://ride.etel.et/'));
    }
    ok(array('cancelled' => true));
    break;
}

default:
    fail('Unknown action: ' . $action, 404);
}
} catch (Exception $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    fail_ex($e, 'Group trip action failed', 500);
}
