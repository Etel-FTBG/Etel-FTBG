<?php
/* "Cash received": the DRIVER finishes a CASH trip himself. ASCII only.
 * Before: after the driver pressed End trip (status 'arrived') a cash trip was finished only by the rider confirming in the app, or by the server closing it
 * 30 minutes later (lib/ride_sweeper.php rule A), or by staff. A rider with no data, a dead phone or no app left the driver waiting.
 * Now the driver taps "Cash received" and the trip is finished through the SAME payment code as the rider's confirm (rides_complete_and_pay: commission, earnings, totals),
 * with the same safeguards as the sweeper:
 *   - only a CASH trip (or a group trip, whose wallet shares are settled by rides_complete_and_pay); a wallet or Chapa trip is finished by the rider's payment
 *   - only the trip's own driver, only a trip in status 'arrived' (he must have pressed End trip and billed it)
 *   - a fare above the owner's review limit is NOT settled here: it goes to staff (fare_review issue), exactly as the 30-minute sweeper does
 *   - a second tap, or the rider or the sweeper finishing it first, is not an error and never pays twice (the status change is the claim)
 *   - an audit line in ride_issues (driver_cash_received) and a message to the rider, so a wrong tap can be reported
 * Returns array('ok' => bool, 'code' => http code, 'message' => text, 'fare' => number, 'already' => bool). */
if (!function_exists('rides_driver_cash_received')) {

function rides_driver_cash_received($pdo, $driverId, $rideId) {
    require_once __DIR__ . '/ride_fare.php';
    require_once __DIR__ . '/ride_sweeper.php';
    $driverId = intval($driverId); $rideId = intval($rideId);
    $s = $pdo->prepare('SELECT id, driver_id, passenger_id, status, payment_method, fare_final, fare_paid FROM rides WHERE id = ? AND driver_id = ?');
    $s->execute(array($rideId, $driverId));
    $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) return array('ok' => false, 'code' => 404, 'message' => 'Trip not found', 'fare' => 0, 'already' => false);
    if ($r['status'] === 'completed') return array('ok' => true, 'code' => 200, 'message' => 'Trip finished', 'fare' => floatval($r['fare_paid']), 'already' => true);
    if ($r['status'] !== 'arrived') return array('ok' => false, 'code' => 409, 'message' => 'This trip is not waiting for payment yet. Press End trip first.', 'fare' => 0, 'already' => false);

    $pm = strtolower(trim((string) $r['payment_method']));
    $group = false;
    if (is_file(__DIR__ . '/ride_group_pay.php')) {
        require_once __DIR__ . '/ride_group_pay.php';
        $group = function_exists('ride_group_is_group_ride') && ride_group_is_group_ride($pdo, $rideId);
    }
    if (!$group && $pm !== '' && $pm !== 'cash') {
        return array('ok' => false, 'code' => 409, 'message' => 'This trip is paid in the app (wallet or Chapa). The rider\'s payment finishes it.', 'fare' => 0, 'already' => false);
    }
    $fare = floatval($r['fare_final']);
    if ($fare <= 0) return array('ok' => false, 'code' => 409, 'message' => 'This trip has no fare yet. Please contact support so it can be corrected.', 'fare' => 0, 'already' => false);
    if (rides_flag_fare_review($pdo, $rideId, $driverId, $fare, 0)) {
        return array('ok' => false, 'code' => 409, 'message' => 'This fare is above the review limit, so the office will check it first. You do not need to do anything.', 'fare' => $fare, 'already' => false);
    }
    $done = rides_complete_and_pay($pdo, $rideId, $driverId, $fare, 'cash');
    if (!$done) return array('ok' => true, 'code' => 200, 'message' => 'Trip finished', 'fare' => $fare, 'already' => true);   // the rider or the sweeper finished it a moment earlier
    rides_sweeper_issue($pdo, $rideId, $driverId, 'driver_cash_received',
        'The driver marked the cash as received: ETB ' . number_format($fare, 2) . '. The rider had not confirmed in the app.', 'resolved');
    try {
        if (function_exists('etel_push_send') && $r['passenger_id']) {
            etel_push_send($pdo, intval($r['passenger_id']), 'Trip finished', 'Your driver marked ETB ' . number_format($fare, 0) . ' as paid in cash. If this is not right, contact ETEL support.',
                array('action' => 'ride_cash_received', 'ride_id' => $rideId, 'url' => 'https://ride.etel.et/'));
        }
    } catch (Exception $e) { /* best effort */ }
    try { if ($r['passenger_id'] && function_exists('etel_maybe_pay_referral_reward')) etel_maybe_pay_referral_reward($pdo, intval($r['passenger_id'])); } catch (Exception $e) { /* best effort */ }
    return array('ok' => true, 'code' => 200, 'message' => 'Trip finished', 'fare' => $fare, 'already' => false);
}

}
