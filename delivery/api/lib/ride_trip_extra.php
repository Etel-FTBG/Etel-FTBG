<?php
/**
 * Extra facts on the driver's own running trip (rides_get_active_for_driver), for the native ETEL Driver:
 *   trip_s     seconds since the start, counted by the database (a wrong phone clock does not matter); it stops at End trip
 *   is_group   true = a group trip: each rider pays a share
 *   cash_due   only after End trip: what the driver collects, the same amount that "Cash received" settles
 *              (fare_final, less the shares of a group trip that were paid by wallet)
 * It changes no fare. Never throws: without these fields the trip is the same as before.
 */
if (!defined('APP_VER')) { http_response_code(403); exit; }

if (!function_exists('etel_trip_extra')) {

function etel_trip_extra($pdo, $rideId) {
    $out = array();
    try {
        $s = $pdo->prepare("SELECT status, fare_final,
                                   TIMESTAMPDIFF(SECOND, started_at, IF(status='arrived', IFNULL(arrived_at, NOW()), NOW())) AS trip_s
                            FROM rides WHERE id=? AND status IN ('in_progress','arrived')");
        $s->execute(array(intval($rideId)));
        $r = $s->fetch();
        if (!$r) return $out;
        if ($r['trip_s'] !== null) $out['trip_s'] = max(0, intval($r['trip_s']));
        require_once __DIR__ . '/ride_group_pay.php';
        $out['is_group'] = ride_group_is_group_ride($pdo, $rideId);
        if ($r['status'] === 'arrived') {
            $fare = floatval($r['fare_final']);
            $out['cash_due'] = round($fare - ($out['is_group'] ? ride_group_wallet_part($pdo, $rideId, $fare) : 0), 2);
        }
    } catch (Exception $e) { error_log('[ETEL] trip_extra: ' . $e->getMessage()); }
    return $out;
}

}
