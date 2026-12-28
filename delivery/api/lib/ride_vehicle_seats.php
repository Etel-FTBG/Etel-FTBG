<?php
/* Passenger seats per vehicle type. ASCII only.
 * The admin sets ONE number per vehicle in Admin > Pricing (Ride fares > the vehicle card > "Passenger seats").
 * Seats = places for RIDERS, not counting the driver (a Qute with 4 riders and the driver = 4).
 * Stored in ride_fare_rules.seats (added on first use). A vehicle with no number yet uses the default below, so nothing changes until the admin sets it.
 * Used by: ride_get_vehicle_types (the rider app shows "4 seats"), the admin pricing screen, and the group-trip seat limit (ride_group_max_seats). */

function etel_vehicle_seat_defaults() {
    return array('bajaj' => 3, 'qute' => 4, 'moto' => 1, 'car' => 4, 'ev_car' => 4, 'minibus' => 12);
}

/* Adds the column once. DDL: call it only from admin reads and writes, never inside a transaction. */
function etel_vehicle_seats_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $done = true;
    try {
        $have = false;
        foreach ($pdo->query('SHOW COLUMNS FROM ride_fare_rules')->fetchAll(PDO::FETCH_ASSOC) as $c) {
            if (strtolower($c['Field']) === 'seats') $have = true;
        }
        if (!$have) $pdo->exec('ALTER TABLE ride_fare_rules ADD COLUMN seats TINYINT UNSIGNED NULL DEFAULT NULL');
    } catch (Exception $e) { /* the column stays missing: the defaults below are used */ }
}

/* vehicle type (lowercase) => seats. Read only, safe anywhere. Known types get their default, any other type gets 4. */
function etel_vehicle_seats_map($pdo) {
    $out = etel_vehicle_seat_defaults();
    try {
        foreach ($pdo->query('SELECT LOWER(vehicle_type) AS vt, seats FROM ride_fare_rules')->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $n = intval($r['seats']);
            if ($n >= 1 && $n <= 60) $out[$r['vt']] = $n;
            elseif (!isset($out[$r['vt']])) $out[$r['vt']] = 4;
        }
    } catch (Exception $e) { /* no column yet: defaults */ }
    return $out;
}

function etel_vehicle_seats_of($pdo, $vtype) {
    $m = etel_vehicle_seats_map($pdo);
    $k = strtolower(trim((string)$vtype));
    return isset($m[$k]) ? $m[$k] : 4;
}

/* A whole number from 1 to 60, or false. "4" and 4 are fine, "4.5", "", 0 and "abc" are not. */
function etel_vehicle_seats_valid($v) {
    if (is_bool($v) || is_array($v) || $v === null) return false;
    $s = trim((string)$v);
    if (!preg_match('/^[0-9]{1,2}$/', $s)) return false;
    $n = intval($s);
    return ($n >= 1 && $n <= 60) ? $n : false;
}

function etel_vehicle_seats_save($pdo, $vtype, $seats) {
    etel_vehicle_seats_ensure($pdo);
    $s = $pdo->prepare('UPDATE ride_fare_rules SET seats=? WHERE vehicle_type=?');
    $s->execute(array(intval($seats), strtolower(trim((string)$vtype))));
}

/* The admin rule rows with a "seats" number on each. */
function etel_vehicle_seats_attach($pdo, $rules) {
    etel_vehicle_seats_ensure($pdo);
    $m = etel_vehicle_seats_map($pdo);
    foreach ($rules as $i => $r) {
        $k = strtolower((string)$r['vehicle_type']);
        $rules[$i]['seats'] = isset($m[$k]) ? $m[$k] : 4;
    }
    return $rules;
}
