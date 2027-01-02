<?php
// ETEL AI - the Ride tools. Prices, booking and cancelling are the Ride app's own functions
// (lib/ride_quote.php, lib/ride_book.php), so both always give the same answer. ASCII only.
require_once __DIR__ . '/ride_book.php';
require_once __DIR__ . '/ride_pin.php';
require_once __DIR__ . '/ai_places.php';

// The trip from what ETEL AI sent: a map point, a place name, or a distance.
function etel_ai_trip($pdo, $a) {
    $plat = isset($a['pickup_lat']) ? floatval($a['pickup_lat']) : 0;
    $plng = isset($a['pickup_lng']) ? floatval($a['pickup_lng']) : 0;
    if (!$plat || !$plng) fail('Your location is needed. Please turn it on.');
    $t = array('pickup_lat' => $plat, 'pickup_lng' => $plng, 'dropoff_lat' => null, 'dropoff_lng' => null, 'destination' => '', 'distance_km' => 0);
    $name = isset($a['destination_name']) ? trim((string) $a['destination_name']) : '';
    $dlat = isset($a['dropoff_lat']) ? floatval($a['dropoff_lat']) : 0;
    $dlng = isset($a['dropoff_lng']) ? floatval($a['dropoff_lng']) : 0;
    if ((!$dlat || !$dlng) && $name !== '') {
        $geo = agent_geocode_place($name);
        if (isset($geo['error'])) fail($geo['error']);
        $dlat = floatval($geo['lat']); $dlng = floatval($geo['lng']);
        $name = $geo['formatted_address'];
    }
    $km = isset($a['distance_km']) ? floatval($a['distance_km']) : 0;
    if ($dlat && $dlng) {
        require_once __DIR__ . '/service_areas.php';
        $chk = etel_area_check_trip($pdo, $plat, $plng, $dlat, $dlng);
        if (!$chk['ok']) fail($chk['message'], 409, array('reason' => $chk['reason']));
        $straight = rides_haversine_km($plat, $plng, $dlat, $dlng);
        if ($straight > 100) fail('That place is too far for a ride.');
        // A card already carries its distance; a new trip asks for the road distance.
        // The same bounds book_ride uses, so the price shown is the price booked.
        $fits = function ($v) use ($straight) { return $v >= round($straight, 2) - 0.01 && $v <= $straight * 3 + 5; };
        if (!$fits($km)) $km = etel_ai_road_km($plat, $plng, $dlat, $dlng);
        if (!$fits($km)) $km = $straight;
        $t['dropoff_lat'] = $dlat; $t['dropoff_lng'] = $dlng;
        $t['destination'] = $name !== '' ? mb_substr($name, 0, 200) : 'A place on the map';
    } else {
        if ($km <= 0 || $km > 100) fail('Say where you want to go, or how many km.');
        $t['destination'] = 'By distance: ' . round($km, 2) . ' km';
    }
    $t['distance_km'] = round($km, 2);
    return $t;
}

function etel_ai_ride_options($pdo, $u, $a) {
    $t = etel_ai_trip($pdo, $a);
    $list = rides_vehicle_list($pdo, array('pickup_lat' => $t['pickup_lat'], 'pickup_lng' => $t['pickup_lng']));
    $options = array();
    foreach ($list['vehicle_types'] as $v) {
        $q = rides_quote($pdo, array('distance_km' => $t['distance_km'], 'vehicle_type' => $v));
        $options[] = array('vehicle_type' => $v, 'fare' => $q['fare'],
            'available' => !$list['availability_known'] || !empty($list['driver_availability'][strtolower($v)]),
            'eta_min' => isset($list['eta_min'][strtolower($v)]) ? $list['eta_min'][strtolower($v)] : null,
            'seats' => isset($list['seats'][$v]) ? $list['seats'][$v] : null);
    }
    return array_merge($t, array('options' => $options, 'currency' => 'ETB'));
}

function etel_ai_ride_price($pdo, $u, $a) {
    $t = etel_ai_trip($pdo, $a);
    $v = rides_normalize_vehicle_type($pdo, strtolower(trim((string) (isset($a['vehicle_type']) ? $a['vehicle_type'] : 'bajaj'))));
    $q = rides_quote($pdo, array('distance_km' => $t['distance_km'], 'vehicle_type' => $v));
    return array_merge($t, array('vehicle_type' => $v, 'fare' => $q['fare'], 'surge' => !empty($q['surge']),
        'quote_token' => $q['quote_token'], 'hold_seconds' => $q['quote_expires_in'], 'payment_method' => 'cash', 'currency' => 'ETB'));
}

// Is this price hold still good for exactly this trip and price?
function etel_ai_hold_ok($token, $km, $vtype, $fare) {
    $p = explode('|', (string) base64_decode((string) $token, true));
    if (count($p) !== 6) return false;
    $sig = hash_hmac('sha256', implode('|', array_slice($p, 0, 5)), TOKEN_SECRET_FINAL);
    return hash_equals($sig, $p[5]) && intval($p[4]) >= time() + 2 && $p[1] === $vtype
        && abs(floatval($p[0]) - $km) < 0.001 && abs(floatval($p[3]) - $fare) < 0.005;
}

// Books only at the price on the card. If the price is no longer that, the new one is returned and nothing is booked.
function etel_ai_ride_book($pdo, $u, $a) {
    $t = etel_ai_trip($pdo, $a);
    $v = rides_normalize_vehicle_type($pdo, strtolower(trim((string) (isset($a['vehicle_type']) ? $a['vehicle_type'] : 'bajaj'))));
    $cardFare = isset($a['fare']) ? floatval($a['fare']) : -1;
    $token = isset($a['quote_token']) ? (string) $a['quote_token'] : '';
    if (!etel_ai_hold_ok($token, $t['distance_km'], $v, $cardFare)) {
        $q = rides_quote($pdo, array('distance_km' => $t['distance_km'], 'vehicle_type' => $v));
        if (abs($q['fare'] - $cardFare) >= 0.005) {
            return array('price_changed' => true, 'fare' => $q['fare'], 'quote_token' => $q['quote_token'], 'hold_seconds' => $q['quote_expires_in']);
        }
        $token = $q['quote_token'];
    }
    $body = array('pickup_lat' => $t['pickup_lat'], 'pickup_lng' => $t['pickup_lng'], 'pickup_addr' => 'Booked in ETEL AI (see the map)',
        'vehicle_type' => $v, 'payment_method' => 'cash', 'quote_token' => $token);
    if ($t['dropoff_lat']) {
        $body += array('dropoff_lat' => $t['dropoff_lat'], 'dropoff_lng' => $t['dropoff_lng'], 'dropoff_addr' => $t['destination'], 'route_km' => $t['distance_km']);
    } else {
        $body += array('manual_km' => $t['distance_km']);
    }
    return rides_book($pdo, $u, $body);
}

function etel_ai_active_ride($pdo, $u) {
    $s = $pdo->prepare(
        "SELECT r.id, r.status, r.pickup_address, r.dropoff_address, r.distance_km, r.fare_final, r.fare_estimate, r.vehicle_type AS booked_type,
                d.name AS driver_name, d.phone AS driver_phone, rd.vehicle_plate, rd.vehicle_type, rd.vehicle_make, rd.vehicle_color,
                CASE WHEN rd.rating_count > 0 THEN ROUND(rd.rating_sum/rd.rating_count,1) ELSE 0 END AS rating
         FROM rides r LEFT JOIN users d ON d.id = r.driver_id LEFT JOIN ride_drivers rd ON rd.user_id = r.driver_id
         WHERE r.passenger_id = ? AND r.status IN ('searching','accepted','in_progress','arrived') ORDER BY r.id DESC LIMIT 1");
    $s->execute(array($u['id']));
    return $s->fetch() ?: null;
}

// For the card on the member's own screen. ETEL AI does not send any of this to the AI company.
function etel_ai_ride_status($pdo, $u, $a) {
    $r = etel_ai_active_ride($pdo, $u);
    if (!$r) return array('ride' => null);
    $pin = null;
    if ($r['status'] === 'accepted' && etel_ride_pin_required($pdo) && !etel_ride_pin_is_exempt($pdo, $r['id'])) {
        $pin = etel_ride_pin($r['id'], $u['id']);
    }
    $driver = null;
    if ($r['driver_name'] !== null) {
        $driver = array('name' => $r['driver_name'], 'phone' => $r['driver_phone'], 'rating' => floatval($r['rating']),
            'plate' => $r['vehicle_plate'], 'color' => $r['vehicle_color'], 'make' => $r['vehicle_make']);
    }
    return array('ride' => array('id' => intval($r['id']), 'status' => $r['status'], 'destination' => $r['dropoff_address'],
        'vehicle_type' => $r['booked_type'] ?: $r['vehicle_type'], 'fare' => floatval($r['fare_final'] ?: $r['fare_estimate']),
        'driver' => $driver, 'pin' => $pin));
}

function etel_ai_ride_share($pdo, $u, $a) {
    $r = etel_ai_active_ride($pdo, $u);
    if (!$r) fail('You have no active ride.', 404);
    $s = $pdo->prepare('SELECT share_token FROM rides WHERE id = ?');
    $s->execute(array($r['id']));
    $token = $s->fetchColumn();
    if (!$token) {
        $token = rides_gen_share_token();
        $pdo->prepare('UPDATE rides SET share_token = ? WHERE id = ?')->execute(array($token, $r['id']));
    }
    return array('path' => '/delivery/ride/share.html?t=' . $token);
}

// Cancels the ride on the card, by the app's own rule. If the ride has moved on since the card was made, nothing happens.
function etel_ai_ride_cancel($pdo, $u, $a) {
    $r = etel_ai_active_ride($pdo, $u);
    if (!$r) fail('You have no active ride.', 404);
    if (intval($r['id']) !== intval(isset($a['ride_id']) ? $a['ride_id'] : 0) || $r['status'] !== (isset($a['status']) ? $a['status'] : '')) {
        return array('changed' => true, 'ride_id' => intval($r['id']), 'status' => $r['status']);
    }
    return rides_cancel($pdo, $u, array('ride_id' => intval($r['id'])));
}
