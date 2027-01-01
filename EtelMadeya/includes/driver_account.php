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

/** Every text this exact plate can be saved as (older rows were saved as typed). Another category is another car. */
function madeyaOwnForms($plates) {
    $f = [];
    foreach ($plates as $p) foreach (madeyaPlateForms($p) as $x) $f[] = $x;
    return array_values(array_unique($f));
}

/** Last fuel fill of this plate + when it may fuel again. Liters only when staff wrote them down, never the tank size. */
function madeyaDriverVehicleStatus($plate, $typeId) {
    $forms = madeyaOwnForms([$plate]);
    $out = ['last' => null, 'next_date' => null, 'can_fuel_now' => true, 'cooldown_days' => madeyaFuelLimitDays($typeId), 'days_left' => null, 'progress' => null];
    if (!$forms) return $out;
    $ph = implode(',', array_fill(0, count($forms), '?'));
    $last = db()->fetchOne("SELECT r.report_date, NULLIF(r.fuel_amount_liters,0) AS liters, c.station_name FROM report r JOIN controllers c ON c.id = r.controller_id
                            WHERE UPPER(r.plate_number) IN ($ph) ORDER BY r.report_date DESC, r.id DESC LIMIT 1", $forms);
    if (!$last) return $out;
    $out['last'] = ['date' => $last['report_date'], 'station' => $last['station_name'], 'liters' => $last['liters'] === null ? null : (float)$last['liters']];
    $limit = $out['cooldown_days'];
    if ($limit > 0) {
        $out['next_date'] = date('Y-m-d', strtotime($last['report_date'] . ' +' . $limit . ' days'));
        $out['can_fuel_now'] = date('Y-m-d') >= $out['next_date'];
        if (!$out['can_fuel_now']) {
            $out['days_left'] = (int)round((strtotime($out['next_date']) - strtotime(date('Y-m-d'))) / 86400);
            $out['progress'] = round(max(0, $limit - $out['days_left']) / $limit, 3);
        }
    }
    return $out;
}

/** Fills of these plates: the newest 100, and this month's numbers. A liter total only when every fill has its liters. */
function madeyaDriverHistory($plates) {
    $forms = madeyaOwnForms($plates);
    $month = ['fills' => 0, 'liters' => null, 'cars' => 0];
    if (!$forms) return ['history' => [], 'month' => $month];
    $ph = implode(',', array_fill(0, count($forms), '?'));
    $rows = db()->fetchAll("SELECT r.report_date, UPPER(r.plate_number) AS plate_number, c.station_name, vt.name AS type_name, NULLIF(r.fuel_amount_liters,0) AS liters
                            FROM report r JOIN controllers c ON c.id = r.controller_id JOIN vehicle_types vt ON vt.id = r.vehicle_type_id
                            WHERE UPPER(r.plate_number) IN ($ph) ORDER BY r.report_date DESC, r.id DESC LIMIT 100", $forms);
    $m = db()->fetchOne("SELECT COUNT(*) AS n, COUNT(DISTINCT UPPER(plate_number)) AS cars, COUNT(NULLIF(fuel_amount_liters,0)) AS written, SUM(fuel_amount_liters) AS l
                         FROM report WHERE UPPER(plate_number) IN ($ph) AND report_date >= ? AND report_date <= ?", array_merge($forms, [date('Y-m-01'), date('Y-m-t')]));
    $month['fills'] = (int)$m['n']; $month['cars'] = (int)$m['cars'];
    if ($month['fills'] > 0 && (int)$m['written'] === $month['fills']) $month['liters'] = round((float)$m['l'], 1);
    return ['history' => $rows, 'month' => $month];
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
