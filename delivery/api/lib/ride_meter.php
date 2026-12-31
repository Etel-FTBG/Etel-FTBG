<?php
/**
 * The trip meter, in one place for both position actions:
 *   driver_update_location  one point, taken now (the web Driver and the older phone app)
 *   driver_location_batch   up to 200 saved points, each with the time it was taken
 *
 * etel_meter_apply() is the meter itself and takes the time of the point. $t = time() gives the old behaviour.
 * The server still decides the kilometres and the price. Needs lib/ride_fare.php, lib/ride_still.php and
 * rides_has_vehicle_type_column() (RideController.php). ASCII only.
 */
if (!function_exists('etel_meter_apply')) {

define('ETEL_METER_MAX_BATCH', 200);
define('ETEL_METER_MAX_KMH', 120.0);
define('ETEL_METER_LATE_HOLE', 8);   // seconds between two counted points before a late one may go between them (the phone sends every 5)

function etel_meter_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $done = true;
    try {
        if ($pdo->query("SHOW COLUMNS FROM `rides` LIKE 'point_offset'")->fetch()) return;
        /* point_at = time of the last point the meter used (epoch seconds); point_offset = server clock minus phone clock. */
        foreach (array('point_at' => 'point_at INT NULL', 'point_offset' => 'point_offset INT NULL') as $name => $ddl) {
            if (!$pdo->query("SHOW COLUMNS FROM `rides` LIKE '" . $name . "'")->fetch()) $pdo->exec("ALTER TABLE `rides` ADD COLUMN " . $ddl);
        }
    } catch (Exception $e) { error_log('[ETEL][meter] columns: ' . $e->getMessage()); }
}

/* One meter writer per driver at a time. */
function etel_meter_lock($pdo, $uid) {
    try {
        $s = $pdo->prepare("SELECT GET_LOCK(?, 8)");
        $s->execute(array('etel_meter_' . intval($uid)));
        return (string) $s->fetchColumn() === '1';
    } catch (Exception $e) { return false; }
}

function etel_meter_unlock($pdo, $uid) {
    try { $pdo->prepare("SELECT RELEASE_LOCK(?)")->execute(array('etel_meter_' . intval($uid))); } catch (Exception $e) { /* ends with the connection */ }
}

/* The driver's trip in progress: the one named, or (old clients only, id 0) any one. False when there is none. */
function etel_meter_ride($pdo, $uid, $rideId) {
    rides_ensure_wait_columns($pdo);
    etel_meter_ensure($pdo);
    $vtypeCol = rides_has_vehicle_type_column($pdo) ? ', vehicle_type' : '';
    $sql = "SELECT id, last_lat, last_lng, last_location_at, traveled_km, open_trip, wait_active, wait_started_at, wait_seconds_total, point_at, point_offset,
                   TIMESTAMPDIFF(SECOND, started_at, NOW()) AS age_secs" . $vtypeCol . "
            FROM rides WHERE " . ($rideId > 0 ? "id=? AND " : "") . "driver_id=? AND status='in_progress' LIMIT 1";
    $s = $pdo->prepare($sql);
    $s->execute($rideId > 0 ? array($rideId, $uid) : array($uid));
    return $s->fetch();
}

function etel_meter_wait_minutes_at($r, $t) {
    $seconds = isset($r['wait_seconds_total']) ? intval($r['wait_seconds_total']) : 0;
    if (!empty($r['wait_active']) && !empty($r['wait_started_at'])) $seconds += max(0, $t - strtotime($r['wait_started_at']));
    return $seconds / 60.0;
}

function etel_meter_stop_wait($pdo, &$r, $t) {
    $elapsed = $r['wait_started_at'] ? max(0, $t - strtotime($r['wait_started_at'])) : 0;
    $r['wait_seconds_total'] = intval($r['wait_seconds_total']) + $elapsed;
    $r['wait_active'] = 0;
    $r['wait_started_at'] = null;
    $pdo->prepare("UPDATE rides SET wait_active=0, wait_started_at=NULL, wait_seconds_total=? WHERE id=?")
        ->execute(array($r['wait_seconds_total'], $r['id']));
}

/**
 * Counts one point on the trip row $r (changed in memory and in the database).
 * $p: lat, lng, accuracy (float or null), speed (m/s or null), t (when it was taken, server clock, epoch seconds).
 * $sinceReport: seconds since the phone's previous report (only for the "joined by a straight line" note).
 * $maxTotalKm: null, or the most the whole trip may reach by time $t.
 * Returns array(low_accuracy, wait_auto_stopped, wait_cap_reached).
 */
function etel_meter_apply($pdo, $uid, &$r, $p, $sinceReport, $maxTotalKm = null) {
    if (!empty($r['km_reread'])) {
        $s = $pdo->prepare("SELECT traveled_km FROM rides WHERE id=?");
        $s->execute(array($r['id']));
        $r['traveled_km'] = $s->fetchColumn();
        $r['km_reread'] = false;
    }
    $lat = $p['lat']; $lng = $p['lng']; $accuracy = $p['accuracy']; $gpsSpeed = $p['speed']; $t = $p['t'];

    /* A fix worse than 75 m is not billed (a WiFi or cell position). 30 m was too strict: ordinary phones in Addis and Hawassa
       traffic report 30-60 m while really moving, which froze the meter at 0 km. */
    $lowAccuracy = ($accuracy !== null && $accuracy > 75);

    /* "Is the car moving at all" (stops a forgotten waiting clock) runs for every fix, also one too poor to bill. */
    $d = null; $isFirstPoint = ($r['last_lat'] === null || $r['last_lng'] === null);
    // Most plausible distance = 120 km/h over the time since the last accepted point, plus 50 m. 0.5 km when there is no timestamp.
    $maxPlausibleKm = 0.5;
    if (!empty($r['last_location_at'])) {
        $elapsedSeconds = max(1, $t - strtotime($r['last_location_at']));
        $maxPlausibleKm = 0.05 + $elapsedSeconds * (ETEL_METER_MAX_KMH / 3600.0);
    }
    // Smallest hop worth billing: 20 m, or 3x the fix's own error radius, so a parked phone's drift is not billed.
    $creditFloorKm = max(0.02, 3.0 * ($accuracy !== null ? $accuracy : 0) / 1000.0);
    if (!$isFirstPoint) {
        $d = rides_haversine_km(floatval($r['last_lat']), floatval($r['last_lng']), $lat, $lng);
    }
    /* The GPS chip says the vehicle is standing still (under ~3 km/h) and the position moved less than 50 m: that is drift.
       The reference point stays, so a real crawl still adds up and is credited once it passes 50 m from that point. */
    if ($d !== null && $gpsSpeed !== null && $gpsSpeed < 0.8 && $d < 0.05) $d = 0;
    $justMoved = false;
    if ($d !== null && $d < $maxPlausibleKm) {
        // Moving = twice the fix's error radius (at least 20 m); for a poor fix half the radius (at least 150 m).
        $moveFloorKm = $lowAccuracy ? max(0.15, ($accuracy / 1000.0) * 0.5) : max(0.02, 2.0 * ($accuracy !== null ? $accuracy : 0) / 1000.0);
        if ($d >= $moveFloorKm) $justMoved = true;
    }
    $waitAutoStopped = false;
    // A saved point taken before the waiting clock started says nothing about that wait.
    if ($justMoved && intval($r['wait_active']) === 1 && (!$r['wait_started_at'] || $t >= strtotime($r['wait_started_at']))) {
        etel_meter_stop_wait($pdo, $r, $t);
        $waitAutoStopped = true;
    }
    // A wait clock past the billable cap earns nothing more, so stop it.
    $waitCapReached = false;
    $capMin = rides_wait_cap_minutes($pdo);
    if ($capMin > 0 && intval($r['wait_active']) === 1 && etel_meter_wait_minutes_at($r, $t) >= $capMin) {
        etel_meter_stop_wait($pdo, $r, $t);
        $waitCapReached = true;
    }

    // Weak but real fix (75-150 m): billed only when the move clearly exceeds 3x its error radius.
    $weakCreditable = $lowAccuracy && $accuracy <= 150 && $d !== null && $d < $maxPlausibleKm && $d > $creditFloorKm;
    if (!$lowAccuracy || $weakCreditable) {
        $add = 0;
        if ($d !== null && $d > $creditFloorKm && $d < $maxPlausibleKm) $add = $d;
        $overTotal = ($maxTotalKm !== null && $add > 0 && floatval($r['traveled_km']) + $add > $maxTotalKm);
        if ($overTotal) $add = 0;
        $newKm = floatval($r['traveled_km']) + $add;
        $age = max(0, time() - $t);
        etel_ride_gap_note($pdo, $r['id'], $add, $sinceReport, $age);
        // The reference point only moves on real movement (or the first point, or a rejected jump), so small hops pile up
        // until they cross the floor. last_location_at uses PHP's clock (it is read back with strtotime()).
        $refMoves = !$overTotal && ($isFirstPoint || $add > 0 || ($d !== null && $d >= $maxPlausibleKm));
        if ($refMoves) {
            $at = date('Y-m-d H:i:s', $t);
            $pdo->prepare("UPDATE rides SET last_lat=?, last_lng=?, last_location_at=?, traveled_km=? WHERE id=?")
                ->execute(array($lat, $lng, $at, $newKm, $r['id']));
            // This answer uses the exact sum; the next point of a batch first reads what the database kept, as a separate request would.
            $r['last_lat'] = $lat; $r['last_lng'] = $lng; $r['last_location_at'] = $at; $r['traveled_km'] = $newKm; $r['km_reread'] = true;
        }
        // The path driven (for "View route"): real movement, or the first point of the trip.
        if ($add > 0 || $isFirstPoint) {
            try {
                $pdo->prepare("INSERT INTO ride_path_points (ride_id, lat, lng, recorded_at) VALUES (?, ?, ?, DATE_SUB(NOW(), INTERVAL " . intval($age) . " SECOND))")
                    ->execute(array($r['id'], $lat, $lng));
            } catch (Exception $e) { /* table may not exist yet on older installs - non-fatal */ }
        }
    }
    $pdo->prepare("UPDATE rides SET point_at=? WHERE id=?")->execute(array($t, $r['id']));
    $r['point_at'] = $t;
    return array('low_accuracy' => $lowAccuracy && !$weakCreditable, 'wait_auto_stopped' => $waitAutoStopped, 'wait_cap_reached' => $waitCapReached);
}

/**
 * A saved point that reached the server after a newer one was already counted. It changes the trip only where the meter joined a real hole
 * by a straight line: the line A-B becomes A-point-B, so the trip gets only the extra metres of the real road. The same limits as
 * etel_meter_apply() for a poor fix, a standing car and 120 km/h. Sent again, it finds its own row and does nothing. True = put in its place.
 */
function etel_meter_fill_late($pdo, &$r, $p, $maxTotalKm) {
    if ($p['mocked'] || ($p['accuracy'] !== null && $p['accuracy'] > 75)) return false;
    $at = "DATE_SUB(NOW(), INTERVAL " . max(0, time() - intval($p['t'])) . " SECOND)";
    $side = function ($cmp, $dir) use ($pdo, $r, $at) {
        $s = $pdo->prepare("SELECT lat, lng, ABS(TIMESTAMPDIFF(SECOND, recorded_at, " . $at . ")) AS secs FROM ride_path_points
                            WHERE ride_id=? AND recorded_at " . $cmp . " " . $at . " ORDER BY recorded_at " . $dir . ", id " . $dir . " LIMIT 1");
        $s->execute(array($r['id']));
        return $s->fetch(PDO::FETCH_ASSOC);
    };
    $a = $side('<=', 'DESC');
    $b = $a ? $side('>', 'ASC') : false;
    if (!$a || !$b) return false;
    $ta = intval($a['secs']); $tb = intval($b['secs']);
    if ($ta + $tb < ETEL_METER_LATE_HOLE || $ta < 3 || $tb < 3) return false;
    $da = rides_haversine_km(floatval($a['lat']), floatval($a['lng']), $p['lat'], $p['lng']);
    $db = rides_haversine_km($p['lat'], $p['lng'], floatval($b['lat']), floatval($b['lng']));
    $floor = max(0.02, 3.0 * ($p['accuracy'] !== null ? $p['accuracy'] : 0) / 1000.0);
    if ($da <= $floor || $db <= $floor) return false;
    if ($p['speed'] !== null && $p['speed'] < 0.8 && min($da, $db) < 0.05) return false;
    $perSec = ETEL_METER_MAX_KMH / 3600.0;
    if ($da >= 0.05 + $ta * $perSec || $db >= 0.05 + $tb * $perSec) return false;
    $add = $da + $db - rides_haversine_km(floatval($a['lat']), floatval($a['lng']), floatval($b['lat']), floatval($b['lng']));
    if ($add < 0.001) $add = 0;   // on the straight line already
    if (floatval($r['traveled_km']) + $add > $maxTotalKm) return false;
    $pdo->prepare("INSERT INTO ride_path_points (ride_id, lat, lng, recorded_at) VALUES (?, ?, ?, " . $at . ")")->execute(array($r['id'], $p['lat'], $p['lng']));
    if ($add > 0) {
        $pdo->prepare("UPDATE rides SET traveled_km = traveled_km + ? WHERE id=? AND status='in_progress'")->execute(array($add, $r['id']));
        $r['traveled_km'] = floatval($r['traveled_km']) + $add;
        $r['km_reread'] = true;
    }
    return true;
}

/* The running fare, as the driver and the rider see it now. $flags = the answer of etel_meter_apply(). */
function etel_meter_answer($pdo, $uid, $r, $flags) {
    $waitMinutes = rides_current_wait_minutes($r);
    $rideVtype = !empty($r['vehicle_type']) ? $r['vehicle_type'] : rides_driver_own_vtype($pdo, $uid);
    $calc = rides_calc_fare($pdo, floatval($r['traveled_km']), $rideVtype, intval($r['open_trip']) === 1, $waitMinutes);
    $meter = array('ride_id' => intval($r['id']),
                   'traveled_km' => round(floatval($r['traveled_km']), 2),
                   'open_trip' => intval($r['open_trip']),
                   'surge' => (bool) $calc['surge'],
                   'meter_fare' => $calc['fare'],
                   'wait_active' => (bool) $r['wait_active'],
                   'wait_minutes' => round($waitMinutes, 2),
                   'wait_etb' => $calc['breakdown']['wait_etb'],
                   'wait_rate_per_min' => floatval(rides_fare_rule($pdo, $rideVtype)['wait_rate_per_min']),
                   'wait_cap_minutes' => rides_wait_cap_minutes($pdo),
                   'wait_auto_stopped' => $flags['wait_auto_stopped'],
                   'wait_cap_reached' => $flags['wait_cap_reached']);
    if ($flags['low_accuracy']) $meter['low_accuracy'] = true;
    return array_merge($meter, rides_fare_breakdown_for_ui($calc));
}

}
