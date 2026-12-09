<?php
// ============================================================
// ETEL Ride - group trips: a separate drop-off place for each rider (rules in api/lib/ride_group.php).
//   Fare rule "equal share, any stop": the whole trip costs the fare to the FARTHEST drop-off (from the group's pick-up),
//   and everybody pays the same 1/N. Rider-made groups: the group's drop-off follows the farthest rider, so the total moves
//   when somebody joins or leaves. Driver-posted trips: the price stays the fare to the driver's own destination; a rider may only
//   get off on the way (never beyond it).
// ============================================================
if (!defined('APP_VER')) { http_response_code(403); exit; }
require_once __DIR__ . '/ride_fare.php';
require_once __DIR__ . '/ride_group.php';

if (!function_exists('ride_group_stop_detour_km')) {

/* Extra kilometres a stop adds to the line pick-up -> far end (0 = right on the way). */
function ride_group_stop_detour_km($plat, $plng, $slat, $slng, $flat, $flng) {
    return rides_haversine_km($plat, $plng, $slat, $slng) + rides_haversine_km($slat, $slng, $flat, $flng) - rides_haversine_km($plat, $plng, $flat, $flng);
}

/* null when a rider may get off at this place, else the words to show him. */
function ride_group_check_stop($pdo, $g, $dlat, $dlng) {
    if (!$dlat || !$dlng) return 'Choose where you want to get off.';
    $detourMax = 2 * ride_group_radius_km($pdo);
    $plat = floatval($g['pickup_lat']); $plng = floatval($g['pickup_lng']);
    $flat = floatval($g['dropoff_lat']); $flng = floatval($g['dropoff_lng']);
    if (rides_haversine_km($plat, $plng, $dlat, $dlng) < 0.3) return 'That place is too close to where the group starts.';
    if (ride_group_stop_detour_km($plat, $plng, $dlat, $dlng, $flat, $flng) > $detourMax) return 'That drop-off is not on the way of this group. Choose a place along the route.';
    if ($g['kind'] === 'driver' && rides_haversine_km($plat, $plng, $dlat, $dlng) > rides_haversine_km($plat, $plng, $flat, $flng) + 0.5) {
        return 'This driver is not going that far. Choose a place before his destination.';
    }
    return null;
}

/* Old groups have members with no drop-off of their own: give them the group's, so nothing changes for them. */
function ride_group_stops_backfill($pdo, $g) {
    $pdo->prepare("UPDATE ride_group_members SET dropoff_lat=?, dropoff_lng=?, dropoff_address=?, dropoff_km=? WHERE group_id=? AND dropoff_lat IS NULL")
        ->execute(array($g['dropoff_lat'], $g['dropoff_lng'], $g['dropoff_address'], $g['distance_km'], intval($g['id'])));
}

/* km a stop counts as: straight line from the group's pick-up, times the road factor the group was made with (never below 1). */
function ride_group_stop_km($g, $dlat, $dlng) {
    $h0 = rides_haversine_km(floatval($g['pickup_lat']), floatval($g['pickup_lng']), floatval($g['dropoff_lat']), floatval($g['dropoff_lng']));
    $f = ($h0 > 0.2) ? max(1.0, min(1.6, floatval($g['distance_km']) / $h0)) : 1.0;
    return round(rides_haversine_km(floatval($g['pickup_lat']), floatval($g['pickup_lng']), $dlat, $dlng) * $f, 2);
}

/* What the trip would cost and each share would be if this rider joined with this drop-off (nothing is saved). */
function ride_group_preview($pdo, $g, $n_after, $dlat, $dlng) {
    $total = floatval($g['total_fare']); $km = floatval($g['distance_km']);
    if ($g['kind'] === 'rider') {
        $k = ride_group_stop_km($g, $dlat, $dlng);
        if ($k > $km) { $km = $k; $total = round(rides_calc_fare($pdo, $km, $g['vehicle_type'])['fare']); }
    }
    return array('total_fare' => $total, 'distance_km' => $km, 'share' => ride_group_share($total, max(1, $n_after)));
}

/* Rider-made groups: the group's drop-off, distance and total follow the farthest joined rider. Also moves the ride while it is only searching.
   Returns array(changed, old_total, new_total). Call it inside the transaction, after the member rows are saved. */
function ride_group_recalc($pdo, $g) {
    $none = array('changed' => false, 'old_total' => floatval($g['total_fare']), 'new_total' => floatval($g['total_fare']));
    if ($g['kind'] !== 'rider') return $none;
    $mem = ride_group_members($pdo, $g['id']);
    if (!$mem) return $none;
    $far = null; $farH = -1;
    foreach ($mem as $m) {
        $dl = ($m['dropoff_lat'] !== null) ? floatval($m['dropoff_lat']) : floatval($g['dropoff_lat']);
        $dn = ($m['dropoff_lng'] !== null) ? floatval($m['dropoff_lng']) : floatval($g['dropoff_lng']);
        $h = rides_haversine_km(floatval($g['pickup_lat']), floatval($g['pickup_lng']), $dl, $dn);
        if ($h > $farH + 0.0001) { $farH = $h; $far = array('lat' => $dl, 'lng' => $dn, 'addr' => ($m['dropoff_address'] !== null && $m['dropoff_address'] !== '') ? $m['dropoff_address'] : $g['dropoff_address'], 'km' => ($m['dropoff_km'] !== null ? floatval($m['dropoff_km']) : floatval($g['distance_km']))); }
    }
    if (!$far) return $none;
    $same = abs($far['lat'] - floatval($g['dropoff_lat'])) < 0.000001 && abs($far['lng'] - floatval($g['dropoff_lng'])) < 0.000001;
    if ($same) return $none;
    $total = round(rides_calc_fare($pdo, $far['km'], $g['vehicle_type'])['fare']);
    $pdo->prepare("UPDATE ride_groups SET dropoff_lat=?, dropoff_lng=?, dropoff_address=?, distance_km=?, total_fare=? WHERE id=?")
        ->execute(array($far['lat'], $far['lng'], $far['addr'], round($far['km'], 2), $total, intval($g['id'])));
    $ride = ride_group_ride($pdo, $g);
    if ($ride && $ride['status'] === 'searching') {
        $pdo->prepare("UPDATE rides SET dropoff_lat=?, dropoff_lng=?, dropoff_address=?, distance_km=?, fare_estimate=?, fare_final=?, rider_offer=? WHERE id=? AND status='searching'")
            ->execute(array($far['lat'], $far['lng'], $far['addr'], round($far['km'], 2), $total, $total, $total, intval($ride['id'])));
    }
    return array('changed' => abs($total - floatval($g['total_fare'])) >= 1, 'old_total' => floatval($g['total_fare']), 'new_total' => $total);
}

/* Tell the riders in the group the price moved. */
function ride_group_push_fare_change($pdo, $g, $res, $exceptUid) {
    if (empty($res['changed'])) return;
    $n = count(ride_group_members($pdo, $g['id']));
    foreach (ride_group_members($pdo, $g['id']) as $m) {
        if (intval($m['user_id']) === intval($exceptUid)) continue;
        etel_push_send_async($pdo, intval($m['user_id']), 'Group trip price changed',
            'The trip is now ETB ' . number_format($res['new_total'], 0) . ' in all. Your share: ETB ' . number_format(ride_group_share($res['new_total'], $n), 0) . '.',
            array('url' => 'https://ride.etel.et/'));
    }
}

}
