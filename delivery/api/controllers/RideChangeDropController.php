<?php
// ============================================================
// Change drop-off on a trip that is under way (Ride app R11, picture 7).
//   ride_change_dropoff { ride_id, dropoff_lat, dropoff_lng, dropoff_addr?, route_km?, confirm?, expect_fare? }
// Without confirm it only PREVIEWS: the old price, the new price and the difference; nothing is saved.
// With confirm=1 and expect_fare = the new price the rider was shown, it saves the new drop-off, the new distance and the new quote
// (fare_estimate and fare_final, so the final fare is capped against the NEW quote) and tells the driver by push.
// Rules: the rider of the trip only; status accepted or in_progress; cash trips only; not an open meter trip; not a trip with a price agreed
// with the driver; the new place must be inside the service area and not on top of the pickup. If the price moved since the preview: 409 price_moved.
// ============================================================
if (!defined('APP_VER')) { http_response_code(403); exit; }
require_once __DIR__ . '/../push.php';
require_once __DIR__ . '/../lib/ride_fare.php';
require_once __DIR__ . '/../lib/ride_price_offer.php';
require_once __DIR__ . '/../lib/service_areas.php';

$pdo = db();
$u = require_auth($pdo);
$uid = intval($u['id']);
rides_offer_price_ensure($pdo);   // adds rider_offer / agreed_fare columns when missing (DDL, before anything else)

try {
switch ($action) {

case 'ride_change_dropoff': {
    $rid  = isset($body['ride_id']) ? intval($body['ride_id']) : 0;
    $dlat = isset($body['dropoff_lat']) && is_numeric($body['dropoff_lat']) ? floatval($body['dropoff_lat']) : 0;
    $dlng = isset($body['dropoff_lng']) && is_numeric($body['dropoff_lng']) ? floatval($body['dropoff_lng']) : 0;
    $addr = isset($body['dropoff_addr']) ? mb_substr(trim((string) $body['dropoff_addr']), 0, 255) : '';
    $confirm = !empty($body['confirm']);
    if ($rid <= 0 || !$dlat || !$dlng || $dlat < -90 || $dlat > 90 || $dlng < -180 || $dlng > 180) fail('Choose the new drop-off place first.', 400);
    rate_limit_check($pdo, 'chdrop:' . $uid, 30, 600, 600);
    rate_limit_fail($pdo, 'chdrop:' . $uid);
    $s = $pdo->prepare("SELECT * FROM rides WHERE id=? AND passenger_id=? LIMIT 1");
    $s->execute(array($rid, $uid));
    $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) fail('Trip not found.', 404);
    if (!in_array($r['status'], array('accepted', 'in_progress'), true)) fail('You can change the drop-off only while your driver is on the way or on the trip.', 409, array('reason' => 'wrong_state'));
    if (intval(isset($r['open_trip']) ? $r['open_trip'] : 0) === 1) fail('An open meter trip is paid by the kilometres driven. Tell your driver where to go.', 409, array('reason' => 'open_meter'));
    if (isset($r['rider_offer']) && floatval($r['rider_offer']) > 0) fail('This trip has a price agreed with the driver. Talk to your driver to change the drop-off.', 409, array('reason' => 'agreed_price'));
    $pm = strtolower(trim((string) (isset($r['payment_method']) ? $r['payment_method'] : 'cash')));
    if ($pm !== 'cash' && $pm !== '') fail('Change the drop-off only on a cash trip. Talk to your driver.', 409, array('reason' => 'not_cash'));
    $plat = floatval($r['pickup_lat']); $plng = floatval($r['pickup_lng']);
    $chk = etel_area_check_trip($pdo, $plat, $plng, $dlat, $dlng);
    if (!$chk['ok']) fail($chk['message'], 409, array('reason' => $chk['reason']));
    $hav = rides_haversine_km($plat, $plng, $dlat, $dlng);
    if ($hav < 0.2) fail('The new drop-off is too close to the pickup.', 422, array('reason' => 'too_close'));
    if ($hav > 100) fail('Trip distance too large.', 422, array('reason' => 'too_far'));
    $routeKm = isset($body['route_km']) && $body['route_km'] !== '' ? floatval($body['route_km']) : null;
    $dist = ($routeKm !== null && $routeKm >= $hav && $routeKm <= $hav * 3 + 5) ? $routeKm : $hav;
    $vtype = !empty($r['vehicle_type']) ? $r['vehicle_type'] : 'bajaj';
    $calc = rides_calc_fare($pdo, $dist, $vtype);
    $newFare = round(floatval($calc['fare']));
    $oldFare = round(floatval(floatval($r['fare_estimate']) > 0 ? $r['fare_estimate'] : $r['fare_final']));
    $view = array('ride_id' => $rid, 'old_fare' => $oldFare, 'new_fare' => $newFare, 'diff' => $newFare - $oldFare,
                  'distance_km' => round($dist, 2), 'old_distance_km' => round(floatval($r['distance_km']), 2), 'dropoff_address' => $addr, 'surge' => !empty($calc['surge']));
    if (!$confirm) { $view['changed'] = false; ok($view); break; }
    $expect = isset($body['expect_fare']) ? round(floatval($body['expect_fare'])) : -1;
    if ($expect !== $newFare) fail('The price changed. Please check the new price.', 409, array_merge($view, array('reason' => 'price_moved')));
    $sets = "dropoff_lat=?, dropoff_lng=?, dropoff_address=?, distance_km=?, fare_estimate=?, fare_final=?";
    $vals = array($dlat, $dlng, $addr !== '' ? $addr : (string) $r['dropoff_address'], round($dist, 2), $newFare, $newFare);
    if (array_key_exists('surge_applied', $r)) { $sets .= ", surge_applied=?"; $vals[] = !empty($calc['surge']) ? 1 : 0; }
    $vals[] = $rid; $vals[] = $uid;
    $up = $pdo->prepare("UPDATE rides SET $sets WHERE id=? AND passenger_id=? AND status IN ('accepted','in_progress')");
    $up->execute($vals);
    if (!$up->rowCount()) fail('You can change the drop-off only while your driver is on the way or on the trip.', 409, array('reason' => 'wrong_state'));
    if (intval($r['driver_id']) > 0 && function_exists('etel_push_send')) {
        try {
            $msg = ($addr !== '' ? $addr : 'New drop-off') . ' - ETB ' . $newFare;
            etel_push_send($pdo, intval($r['driver_id']), 'Your rider changed the drop-off', $msg,
                array('action' => 'ride_dropoff_changed', 'ride_id' => $rid, 'url' => 'https://ride.etel.et/driver/'));
        } catch (Exception $e) { /* the change is saved; the push is best-effort */ }
    }
    $view['changed'] = true;
    ok($view);
    break;
}

default:
    fail('Unknown action', 404);
}
} catch (PDOException $e) {
    error_log('[ETEL] RideChangeDropController: ' . $e->getMessage());
    fail('Could not change the drop-off. Try again.', 500);
}
