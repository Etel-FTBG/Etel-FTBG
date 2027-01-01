<?php
/**
 * Etel Madeya - driver account (EtelID): saved vehicles and personal fuel history.
 * A driver who signed in with EtelID can save up to 5 plates. One plate belongs to one driver account (an admin can unlink it),
 * so nobody can read another driver's fuel history just by typing that plate.
 * Own table driver_saved_cars. The table driver_vehicles belongs to the NFC card (phone -> plate).
 */
function ensureDriverSavedCars() {
    static $done = false; if ($done) return; $done = true;
    try {
        db()->query("CREATE TABLE IF NOT EXISTS driver_saved_cars (
            id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            member_key VARCHAR(30) NOT NULL,
            plate_number VARCHAR(40) NOT NULL,
            vehicle_type_id INT UNSIGNED NOT NULL,
            nickname VARCHAR(40) NULL,
            created_at DATETIME NOT NULL,
            UNIQUE KEY uq_dsc_plate (plate_number),
            KEY idx_dsc_member (member_key)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    } catch (Exception $e) { error_log('ensureDriverSavedCars: ' . $e->getMessage()); }
}

/** Stable key of the signed-in driver (digits of the EtelID phone), or '' when not signed in. */
function madeyaMemberKey() {
    $m = madeyaDriverMember();
    if (!$m) return '';
    return substr(preg_replace('/\D+/', '', (string)$m['phone']), -12);
}

/** Last fuel fill of a plate for a vehicle type + when it may fuel again (null = no fill on record). */
function madeyaDriverVehicleStatus($plate, $typeId) {
    $vars = madeyaPlateVariants($plate);
    $ph = implode(',', array_fill(0, count($vars), '?'));
    $last = db()->fetchOne("SELECT r.report_date, r.served_at, COALESCE(NULLIF(r.fuel_amount_liters,0), vt.tank_liters) AS liters, c.station_name
                            FROM report r JOIN controllers c ON c.id = r.controller_id JOIN vehicle_types vt ON vt.id = r.vehicle_type_id
                            WHERE UPPER(r.plate_number) IN ($ph) ORDER BY r.report_date DESC, r.id DESC LIMIT 1", $vars);
    $out = ['last' => null, 'next_date' => null, 'can_fuel_now' => true, 'cooldown_days' => madeyaFuelLimitDays($typeId)];
    if ($last) {
        $out['last'] = ['date' => $last['report_date'], 'station' => $last['station_name'], 'liters' => $last['liters'] === null ? null : (float)$last['liters']];
        if ($out['cooldown_days'] > 0) {
            $out['next_date'] = date('Y-m-d', strtotime($last['report_date'] . ' +' . $out['cooldown_days'] . ' days'));
            $out['can_fuel_now'] = date('Y-m-d') >= $out['next_date'];
        }
    }
    return $out;
}

/** Where exactly this plate stands right now, or null. position is null on the VIP and waiting lists. */
function madeyaDriverQueueNow($plate) {
    $forms = madeyaPlateForms($plate);
    if (!$forms) return null;
    $ph = implode(',', array_fill(0, count($forms), '?'));
    $q = db()->fetchOne("SELECT q.id, q.controller_id, q.queue_type, q.batch_id, c.station_name FROM queue q JOIN controllers c ON c.id = q.controller_id
                         WHERE q.plate_number IN ($ph) AND q.status = 'queued' ORDER BY q.id DESC LIMIT 1", $forms);
    if (!$q) return null;
    require_once __DIR__ . '/turn_info.php';
    return ['station' => $q['station_name'], 'queue_type' => $q['queue_type']] + madeyaTurnInfo($q);
}
