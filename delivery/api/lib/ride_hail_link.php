<?php
/**
 * Ride, Street Hail by DRIVER CODE (Phase 2 R8).
 *
 * Every driver has a short code (4 characters, e.g. 3B45) on a sticker in the vehicle. A rider who meets the driver on the street scans it
 * (the QR holds https://ride.etel.et/?hail=3B45) or types it, and the trip is linked: the same kind of ride the driver can already start
 * from the phone number or the Etel Code (driver_hail_customer), paid in cash, with the same fare rules.
 *
 * Safety (nobody can pull a driver into a trip from far away, or guess codes):
 * - the driver must be online, verified, free (no trip) and seen in the last 3 minutes;
 * - the rider must send a position and be within 400 m of the driver's last position;
 * - a rider with a trip already open cannot link; a driver who owes too much commission is not linkable (same limit as the other hail);
 * - wrong codes are counted: 8 wrong codes an hour per rider, then 429. The driver gets a push; the driver can cancel the trip like any other.
 * ASCII only.
 */
if (!defined('ETEL_HAIL_ALPHABET')) define('ETEL_HAIL_ALPHABET', '23456789ABCDEFGHJKMNPQRSTUVWXYZ');
if (!defined('ETEL_HAIL_MAX_M'))    define('ETEL_HAIL_MAX_M', 400);
if (!defined('ETEL_HAIL_FRESH_S'))  define('ETEL_HAIL_FRESH_S', 180);

if (!function_exists('etel_hail_normalize')) {

/* What the rider typed or scanned -> the clean code, or '' when it cannot be a code. Accepts the code, "3b 45", "3B-45" and the sticker link. Pure. */
function etel_hail_normalize($raw) {
    $raw = trim((string)$raw);
    if ($raw === '') return '';
    if (preg_match('/[?&]hail=([A-Za-z0-9 _-]{3,12})/', $raw, $m)) $raw = $m[1];
    $c = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $raw));
    if (strlen($c) < 4 || strlen($c) > 6) return '';
    if (strspn($c, ETEL_HAIL_ALPHABET) !== strlen($c)) return '';
    return $c;
}

/* A random 4-character code from the alphabet (no 0, 1, I, L, O). */
function etel_hail_make_code() {
    $a = ETEL_HAIL_ALPHABET; $n = strlen($a); $c = '';
    for ($i = 0; $i < 4; $i++) $c .= $a[random_int(0, $n - 1)];
    return $c;
}

/* Metres between two points. Pure. */
function etel_hail_metres($lat1, $lng1, $lat2, $lng2) {
    $rad = M_PI / 180.0;
    $a = sin(($lat2 - $lat1) * $rad / 2); $b = sin(($lng2 - $lng1) * $rad / 2);
    $h = $a * $a + cos($lat1 * $rad) * cos($lat2 * $rad) * $b * $b;
    return 6371000.0 * 2 * asin(min(1.0, sqrt($h)));
}

/* One column on ride_drivers (created on first use, never inside a transaction because DDL commits). */
function etel_hail_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $done = true;
    try {
        $has = $pdo->query("SHOW COLUMNS FROM `ride_drivers` LIKE 'hail_code'")->fetch();
        if (!$has) {
            $pdo->exec("ALTER TABLE `ride_drivers` ADD COLUMN `hail_code` VARCHAR(8) NULL DEFAULT NULL");
            try { $pdo->exec("ALTER TABLE `ride_drivers` ADD UNIQUE KEY `uq_ride_drivers_hail_code` (`hail_code`)"); } catch (Exception $e) { /* a duplicate key name means it is already there */ }
        }
    } catch (Exception $e) { error_log('[ETEL] hail_code column: ' . $e->getMessage()); }
}

/* The driver's code. Made once, kept for good. Returns '' when it cannot be made. */
function etel_hail_driver_code($pdo, $uid) {
    etel_hail_ensure($pdo);
    $pdo->prepare("INSERT IGNORE INTO ride_drivers (user_id, online, last_seen) VALUES (?, 0, NOW())")->execute(array($uid));
    $s = $pdo->prepare("SELECT hail_code FROM ride_drivers WHERE user_id=?");
    $s->execute(array($uid));
    $c = (string)$s->fetchColumn();
    if ($c !== '') return $c;
    for ($i = 0; $i < 25; $i++) {
        $try = etel_hail_make_code();
        try {
            $u = $pdo->prepare("UPDATE ride_drivers SET hail_code=? WHERE user_id=? AND (hail_code IS NULL OR hail_code='')");
            $u->execute(array($try, $uid));
            if ($u->rowCount()) return $try;
            $s->execute(array($uid));
            $c = (string)$s->fetchColumn();
            if ($c !== '') return $c;
        } catch (Exception $e) { /* that code is taken by another driver: try the next */ }
    }
    return '';
}

/* The rider links a trip with the driver who owns $code. Returns array(ride_id, driver_name, vehicle_plate, vehicle_type, fare) or calls fail().
   $km > 0 = a trip of about that many km; $km <= 0 = open meter (the GPS meter prices the trip). */
function etel_hail_link($pdo, $riderId, $code, $km, $lat, $lng) {
    etel_hail_ensure($pdo);
    $code = etel_hail_normalize($code);
    if ($code === '') {
        rate_limit_fail($pdo, 'hailcode:' . $riderId);
        fail('That is not a driver code. It has 4 letters and numbers, like 3B45.', 400);
    }
    if ($lat === null || $lng === null || (!$lat && !$lng)) fail('Turn on your location so we can see you are next to the driver.', 400, array('reason' => 'need_location'));

    $s = $pdo->prepare("SELECT rd.user_id, rd.online, rd.onboarded, rd.lat, rd.lng, TIMESTAMPDIFF(SECOND, rd.last_seen, NOW()) AS seen_s, u.name
                        FROM ride_drivers rd JOIN users u ON u.id = rd.user_id WHERE rd.hail_code=? LIMIT 1");
    $s->execute(array($code));
    $d = $s->fetch(PDO::FETCH_ASSOC);
    if (!$d) {
        rate_limit_fail($pdo, 'hailcode:' . $riderId);
        fail('Driver code not found. Check the sticker, or ask the driver to link you by your phone number.', 404);
    }
    $did = intval($d['user_id']);
    if ($did === intval($riderId)) fail('You cannot link a trip with yourself.', 400);
    if (intval($d['onboarded']) !== 1 || intval($d['online']) !== 1 || $d['seen_s'] === null || intval($d['seen_s']) > ETEL_HAIL_FRESH_S) {
        fail('This driver is not online right now. Ask the driver to go online, then try again.', 409, array('reason' => 'driver_offline'));
    }
    $dist = etel_hail_metres(floatval($lat), floatval($lng), floatval($d['lat']), floatval($d['lng']));
    if (!floatval($d['lat']) || $dist > ETEL_HAIL_MAX_M) {
        fail('You are too far from this driver. Link the trip when you are next to the vehicle.', 409, array('reason' => 'too_far', 'metres' => intval(round($dist))));
    }
    require_once __DIR__ . '/service_areas.php';
    $area = etel_area_check_point($pdo, floatval($lat), floatval($lng), 'pickup location');
    if (!$area['ok']) fail($area['message'], 409, array('reason' => $area['reason'], 'message_am' => $area['message_am']));
    require_once __DIR__ . '/ride_debt.php';
    $debt = etel_ride_debt_state($pdo, $did);
    if ($debt['blocked']) fail('This driver cannot take a cash trip right now. Please ask another driver.', 409, array('reason' => 'driver_blocked'));
    require_once __DIR__ . '/ride_fare.php';
    if (rides_get_active_for_driver($pdo, $did)) fail('This driver is on another trip. Try again when the trip ends.', 409, array('reason' => 'driver_busy'));
    $q = $pdo->prepare("SELECT id FROM rides WHERE passenger_id=? AND status IN ('searching','accepted','in_progress','arrived') LIMIT 1");
    $q->execute(array($riderId));
    if ($q->fetch()) fail('You already have a trip open. Finish or cancel it first.', 409, array('reason' => 'rider_busy'));

    $open = ($km <= 0);
    if ($km > 100) $km = 100;
    $vt = rides_driver_own_vtype($pdo, $did);
    $fare = $open ? 0 : rides_calc_fare_simple($pdo, $km, $vt);
    $addr = $open ? 'Open trip - customer directs the driver (GPS meter)' : 'By distance: ' . $km . ' km (street hail)';
    $cols = "passenger_id, driver_id, pickup_lat, pickup_lng, pickup_address, dropoff_address, distance_km, fare_estimate, fare_final, payment_method, status, open_trip, assigned_at, created_at";
    $ph   = "?,?,?,?, 'Street hail', ?, ?, ?, ?, 'cash', 'accepted', ?, NOW(), NOW()";
    $vals = array($riderId, $did, floatval($lat), floatval($lng), $addr, $open ? 0 : $km, $fare, $fare, $open ? 1 : 0);
    try {
        $have = array();
        foreach ($pdo->query("SHOW COLUMNS FROM `rides`")->fetchAll() as $c) $have[strtolower($c['Field'])] = true;
        foreach (array('ride_code', 'request_code', 'code', 'tracking_code', 'order_code') as $cc) {
            if (isset($have[$cc])) { $cols .= ", `$cc`"; $ph .= ', ?'; $vals[] = 'R' . date('ymdHis') . strtoupper(substr(md5(uniqid(mt_rand(), true)), 0, 5)); }
        }
        if (isset($have['vehicle_type'])) { $cols .= ', `vehicle_type`'; $ph .= ', ?'; $vals[] = $vt; }
    } catch (Exception $e) { /* the plain columns are enough */ }
    $pdo->prepare("INSERT INTO rides ($cols) VALUES ($ph)")->execute($vals);
    $rid = intval($pdo->lastInsertId());
    if (function_exists('etel_push_send')) {
        try {
            etel_push_send($pdo, $did, 'Street trip linked', 'A rider linked a trip with your driver code. Open ETEL Driver.', array('action' => 'ride_street_hail', 'url' => 'https://driver.etel.et/'));
        } catch (Exception $e) { /* best-effort */ }
    }
    $p = $pdo->prepare("SELECT vehicle_plate FROM ride_drivers WHERE user_id=?");
    $p->execute(array($did));
    return array('ride_id' => $rid, 'driver_name' => (string)$d['name'], 'vehicle_plate' => (string)$p->fetchColumn(), 'vehicle_type' => $vt, 'fare' => $fare, 'open_trip' => $open ? 1 : 0);
}

}
