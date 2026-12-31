<?php
/**
 * driver_location_batch: positions the phone saved and sends later, up to 200 in one call.
 *   { ride_id, sent_at (phone clock, ms), points: [ { id, ts (ms), lat, lng, accuracy, speed, mocked } ],
 *     phone: { got, kept, older } (optional: totals of this trip, only for the test week report) }
 * -> { updated, meter (or null), received, used, put_back }
 *
 * Points are used in time order. One older than the last used one only corrects a hole that was joined by a straight line
 * (etel_meter_fill_late). Not used: one already counted, one from the future, from before the trip start, or for a trip that is not in progress. The time BETWEEN points is the phone's, but every point is placed inside
 * the server's own start..now window, and the trip can never exceed 120 km/h over that window. ASCII only.
 */
require_once __DIR__ . '/ride_meter.php';
require_once __DIR__ . '/gps_check.php';
require_once __DIR__ . '/driver_test_week.php';

if (!function_exists('etel_location_batch')) {

function etel_batch_num($v) { return (is_int($v) || is_float($v) || (is_string($v) && is_numeric($v))) ? floatval($v) : null; }

/* The usable points, oldest first. */
function etel_batch_points($raw) {
    $out = array();
    foreach ($raw as $p) {
        if (!is_array($p)) continue;
        $ts = etel_batch_num(isset($p['ts']) ? $p['ts'] : null);
        $lat = etel_batch_num(isset($p['lat']) ? $p['lat'] : null);
        $lng = etel_batch_num(isset($p['lng']) ? $p['lng'] : null);
        if ($ts === null || $ts <= 0 || $lat === null || $lng === null || abs($lat) > 90 || abs($lng) > 180) continue;
        $speed = etel_batch_num(isset($p['speed']) ? $p['speed'] : null);
        $m = isset($p['mocked']) ? $p['mocked'] : false;
        $out[] = array('ts' => $ts, 'lat' => $lat, 'lng' => $lng,
                       'accuracy' => etel_batch_num(isset($p['accuracy']) ? $p['accuracy'] : null),
                       'speed' => ($speed !== null && $speed >= 0 && $speed < 90) ? $speed : null,
                       'mocked' => ($m === true || $m === 1 || $m === '1' || $m === 'true'));
    }
    usort($out, function ($a, $b) { return $a['ts'] == $b['ts'] ? 0 : ($a['ts'] < $b['ts'] ? -1 : 1); });
    return $out;
}

/* Server clock minus phone clock. Kept for the whole trip so a point sent again lands on the same second. */
function etel_batch_offset($pdo, $ride, $sentAt, $now) {
    if ($sentAt === null || $sentAt <= 0) return 0;
    $raw = $now - (int) floor($sentAt / 1000);
    if (!$ride) return $raw;
    if ($ride['point_offset'] !== null && abs($raw - intval($ride['point_offset'])) <= 60) return intval($ride['point_offset']);
    $pdo->prepare("UPDATE rides SET point_offset=? WHERE id=?")->execute(array($raw, $ride['id']));
    return $raw;
}

/* Returns the answer array. Calls fail() for a refused request (fake GPS with blocking on, too many points). */
function etel_location_batch($pdo, $uid, $body) {
    $raw = isset($body['points']) && is_array($body['points']) ? $body['points'] : null;
    if ($raw === null) fail('points required', 422);
    if (count($raw) > ETEL_METER_MAX_BATCH) fail('Too many points in one call (at most ' . ETEL_METER_MAX_BATCH . ')', 422);
    $rideId = isset($body['ride_id']) ? intval($body['ride_id']) : 0;
    $points = etel_batch_points($raw);
    if (!etel_meter_lock($pdo, $uid)) fail('Busy, send again', 503);

    $now = time();
    $ride = $rideId > 0 ? etel_meter_ride($pdo, $uid, $rideId) : false;   // a batch never guesses which trip it belongs to
    $offset = etel_batch_offset($pdo, $ride, etel_batch_num(isset($body['sent_at']) ? $body['sent_at'] : null), $now);
    $started = ($ride && $ride['age_secs'] !== null) ? $now - intval($ride['age_secs']) : $now;

    $s = $pdo->prepare("SELECT lat, lng, TIMESTAMPDIFF(SECOND, last_seen, NOW()) AS secs FROM ride_drivers WHERE user_id=?");
    $s->execute(array($uid));
    $seen = $s->fetch(PDO::FETCH_ASSOC);
    $prev = ($seen && $seen['secs'] !== null) ? array('lat' => $seen['lat'], 'lng' => $seen['lng'], 't' => $now - intval($seen['secs'])) : null;

    $used = 0; $late = 0; $putBack = 0; $newest = null; $lastT = null;
    $flags = array('low_accuracy' => false, 'wait_auto_stopped' => false, 'wait_cap_reached' => false);
    foreach ($points as $p) {
        $t = (int) floor($p['ts'] / 1000) + $offset;
        if ($t > $now + 2) continue;                       // from the future
        $p['t'] = $t = min($t, $now);
        if ($ride && $t < $started) continue;
        if ($ride && $ride['point_at'] !== null && $t <= intval($ride['point_at'])) {
            try { if (etel_meter_fill_late($pdo, $ride, $p, 0.05 + ($now - $started) * (ETEL_METER_MAX_KMH / 3600.0))) $putBack++; }
            catch (Exception $e) { error_log('[ETEL][meter] late point: ' . $e->getMessage()); }
            continue;
        }

        /* The same fake GPS checks as a single report. */
        try {
            if ($prev) {
                $jump = gps_check_jump($prev['lat'], $prev['lng'], $t - $prev['t'], $p['lat'], $p['lng']);
                if ($jump !== null) gps_record($pdo, $uid, 'jump', $jump, $p['lat'], $p['lng']);
            }
            if ($p['mocked']) {
                gps_record($pdo, $uid, 'mock', 'the phone reported a mock location', $p['lat'], $p['lng']);
                if (gps_block_enabled($pdo)) {
                    $pdo->prepare("UPDATE ride_drivers SET online=0 WHERE user_id=?")->execute(array($uid));
                    etel_meter_unlock($pdo, $uid);
                    fail('Fake location detected. Turn off any mock-location or fake GPS app in your phone settings, then go online again.', 403, array('code' => 'fake_gps'));
                }
            }
        } catch (Exception $e) { error_log('[ETEL][gps_check] ' . $e->getMessage()); }
        $prev = array('lat' => $p['lat'], 'lng' => $p['lng'], 't' => $t);
        $newest = $p;

        if (!$ride) continue;
        try {
            $since = $t - ($lastT !== null ? $lastT : ($ride['point_at'] !== null ? intval($ride['point_at']) : $started));
            $maxTotal = 0.05 + ($t - $started) * (ETEL_METER_MAX_KMH / 3600.0);
            $f = etel_meter_apply($pdo, $uid, $ride, $p, $since, $maxTotal);
            $flags['low_accuracy'] = $f['low_accuracy'];
            $flags['wait_auto_stopped'] = $flags['wait_auto_stopped'] || $f['wait_auto_stopped'];
            $flags['wait_cap_reached'] = $flags['wait_cap_reached'] || $f['wait_cap_reached'];
            $lastT = $t;
            $used++;
            if ($now - $t >= ETEL_WEEK_LATE_SECS) $late++;
        } catch (Exception $e) {
            error_log('[ETEL][meter] batch: ' . $e->getMessage());
            etel_meter_unlock($pdo, $uid);
            fail('Could not save the points, send again', 500);   // the phone keeps them
        }
    }

    /* The marker on the maps moves only for a position from the last minute. */
    if ($newest && $now - $newest['t'] <= 60) {
        list($hexQ, $hexR) = hexgrid_cell_for($newest['lat'], $newest['lng']);
        $pdo->prepare("UPDATE ride_drivers SET lat=?, lng=?, last_seen=NOW(), hex_q=?, hex_r=? WHERE user_id=?")
            ->execute(array($newest['lat'], $newest['lng'], $hexQ, $hexR, $uid));
    }
    etel_week_points($pdo, $uid, $used, $late);
    if ($ride) etel_week_trip($pdo, $ride['id'], isset($body['phone']) ? $body['phone'] : null, $used, $putBack);
    $meter = null;
    if ($ride) {
        try { $meter = etel_meter_answer($pdo, $uid, $ride, $flags); }
        catch (Exception $e) { error_log('[ETEL][meter] answer: ' . $e->getMessage()); }
    }
    etel_meter_unlock($pdo, $uid);
    return array('updated' => true, 'meter' => $meter, 'received' => count($raw), 'used' => $used, 'put_back' => $putBack);
}

}
