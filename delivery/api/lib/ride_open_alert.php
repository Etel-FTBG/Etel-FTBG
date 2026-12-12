<?php
/* ETEL Ride - fare alert for OPEN trips (audit I3).
 * An open trip has no destination, so there is no quote (fare_estimate is 0) and the quote cap in ride_quote_cap.php
 * cannot apply. In the last 60 days (Dec 2026) 16 of 18 completed trips were open trips, so most trips had no warning at all.
 * Instead of a quote, the owner sets an ALERT LEVEL in birr (app_hub_settings key ride_open_alert_etb; not set = 500; 0 = off).
 *  - While the meter runs, once the fare reaches the level the rider's answer carries open_alert_level / open_alert_over, so the
 *    rider app can say "the meter is above ETB X, ask your driver to stop and check the route".
 *  - When the trip ends above the level, the saved breakdown keeps open_alert_level / open_alert_over, and the office gets ONE
 *    fare_review item. The fare is NOT changed: an open trip is metered by design and there is nothing to cap it against.
 * Plain PHP5 style, ASCII only.
 */
if (!function_exists('rides_open_alert_level')) {

function rides_open_alert_default() { return 500; }

/* The level in ETB; 0 means off. */
function rides_open_alert_level($pdo) {
    try {
        $s = $pdo->prepare("SELECT setting_value FROM app_hub_settings WHERE setting_key = 'ride_open_alert_etb'");
        $s->execute();
        $v = $s->fetchColumn();
        if ($v === false || $v === null || trim((string)$v) === '') return rides_open_alert_default();
        $n = intval($v);
        return ($n < 0) ? rides_open_alert_default() : $n;
    } catch (Exception $e) { return rides_open_alert_default(); }
}

/* Pure: does this open trip fare reach the level? An agreed price or a normal (quoted) trip is never alerted here. */
function rides_open_alert_info($level, $openTrip, $agreed, $estimate, $fare) {
    if (!$openTrip || $level <= 0) return array('applies' => false);
    if ($agreed !== null && floatval($agreed) > 0) return array('applies' => false);
    if (floatval($estimate) > 0) return array('applies' => false);
    return array('applies' => true, 'level' => intval($level), 'fare' => round(floatval($fare), 2), 'over' => (floatval($fare) >= $level));
}

/* Fields for the live (in progress) ride answer. */
function rides_open_alert_live($pdo, $ride, $liveFare) {
    $agreed = (isset($ride['agreed_fare']) && $ride['agreed_fare'] !== null) ? $ride['agreed_fare'] : null;
    $info = rides_open_alert_info(rides_open_alert_level($pdo), intval(isset($ride['open_trip']) ? $ride['open_trip'] : 0) === 1, $agreed,
        isset($ride['fare_estimate']) ? $ride['fare_estimate'] : 0, $liveFare);
    if (empty($info['applies'])) return array();
    return array('open_alert_level' => $info['level'], 'open_alert_over' => $info['over'] ? 1 : 0);
}

/* At arrival: remembers the level in the saved breakdown and opens one review item when the fare reached it. The fare is returned unchanged. Never throws. */
function rides_open_alert_apply($pdo, $rideId, $fare, $ride) {
    try {
        $agreed = ($ride['agreed_fare'] !== null && floatval($ride['agreed_fare']) > 0) ? $ride['agreed_fare'] : null;
        $info = rides_open_alert_info(rides_open_alert_level($pdo), intval($ride['open_trip']) === 1, $agreed, $ride['fare_estimate'], $fare);
        if (empty($info['applies'])) return $fare;
        $bj = json_decode((string)$ride['fare_breakdown_json'], true);
        if (!is_array($bj)) $bj = array();
        $bj['open_alert_level'] = $info['level'];
        $bj['open_alert_over'] = $info['over'] ? 1 : 0;
        $pdo->prepare("UPDATE rides SET fare_breakdown_json=? WHERE id=?")->execute(array(json_encode($bj), $rideId));
        if ($info['over'] && function_exists('rides_sweeper_issue')) {
            $d = $pdo->prepare("SELECT 1 FROM ride_issues WHERE ride_id=? AND category='fare_review' AND details LIKE 'Open trip fare%' LIMIT 1");
            $d->execute(array($rideId));
            if (!$d->fetchColumn()) {
                rides_sweeper_issue($pdo, $rideId, intval($ride['driver_id']), 'fare_review',
                    'Open trip fare ETB ' . number_format($info['fare'], 2) . ' reached the alert level ETB ' . $info['level']
                    . '. An open trip has no quote, so the fare is the meter and was not changed. Check the route and the waiting time.', 'open');
            }
        }
    } catch (Exception $e) {
        error_log('[ETEL] rides_open_alert_apply: ' . $e->getMessage());
    }
    return $fare;
}

}
