<?php
/* Etel Madeya - one plate, and its "twins" (same region + number with another plate category). Plain ASCII.
   The same plate is refused as always. A twin can be another car, so the staff see a warning and confirm; who confirmed is saved. */

/** One way to write a plate: "1 sd 20001", "1SD20001" and "1-SD-20001" are all "1-SD-20001". */
function madeyaPlateClean($plate) {
    $p = strtoupper(trim(html_entity_decode((string)$plate, ENT_QUOTES, 'UTF-8')));
    $flat = preg_replace('/[^A-Z0-9]/', '', $p);
    if (preg_match('/^([1-5]?)([A-Z]{2})(\d+)$/', $flat, $m)) return ($m[1] !== '' ? $m[1] . '-' : '') . $m[2] . '-' . $m[3];
    return trim(preg_replace('/-{2,}/', '-', preg_replace('/[^A-Z0-9-]/', '', $p)), '-');
}

/** Every text under which THIS plate can be saved (older rows were saved as typed). */
function madeyaPlateForms($plate) {
    $c = madeyaPlateClean($plate);
    $f = [$c, strtoupper(trim((string)$plate))];
    if (preg_match('/[A-Z]{2}-\d+$/', $c)) $f[] = str_replace('-', '', $c);
    return array_values(array_unique(array_filter($f, 'strlen')));
}

/** Every text of the same region + number with another category (or with no category). */
function madeyaTwinForms($plate) {
    $f = [];
    foreach (madeyaPlateVariants(madeyaPlateClean($plate)) as $v) foreach (madeyaPlateForms($v) as $x) $f[] = $x;
    return array_values(array_diff(array_unique($f), madeyaPlateForms($plate)));
}

/** First registration of the plate, looked up under every text it can be saved as. */
function madeyaPlateOwnerAny($plate) {
    foreach (madeyaPlateForms($plate) as $f) { $o = madeyaPlateOwner($f); if ($o) return $o; }
    return null;
}

/** Tables and columns must exist BEFORE a transaction starts: creating one would end it. */
function madeyaPrepareRegister() {
    ensurePlateRegistry(); ensureCooldownColumn(); ensurePlateConfirmations();
}

function ensurePlateConfirmations() {
    static $done = false; if ($done) return; $done = true;
    db()->query("CREATE TABLE IF NOT EXISTS plate_confirmations (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        queue_id INT UNSIGNED NOT NULL,
        controller_id INT UNSIGNED NOT NULL,
        vehicle_type_id INT UNSIGNED NOT NULL,
        plate_number VARCHAR(40) NOT NULL,
        other_plates VARCHAR(255) NOT NULL,
        confirmed_by VARCHAR(120) NOT NULL,
        confirmed_by_id INT UNSIGNED NOT NULL,
        admin_id INT UNSIGNED NULL,
        admin_name VARCHAR(120) NULL,
        created_at DATETIME NOT NULL,
        INDEX idx_pc_plate (plate_number),
        INDEX idx_pc_ctrl (controller_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}

/** Twins that wait in a queue now, or got fuel inside the day limit, at any station. Empty = nothing to ask. */
function madeyaTwinCars($plate, $vehicleTypeId) {
    $forms = madeyaTwinForms($plate);
    if (!$forms) return [];
    $ph = implode(',', array_fill(0, count($forms), '?'));
    $out = [];
    $q = db()->fetchAll("SELECT q.plate_number, q.registered_at, c.station_name, vt.name AS type_name FROM queue q
                         LEFT JOIN controllers c ON c.id = q.controller_id LEFT JOIN vehicle_types vt ON vt.id = q.vehicle_type_id
                         WHERE q.plate_number IN ($ph) AND q.status = 'queued' FOR UPDATE", $forms);
    foreach ($q as $r) $out[] = ['plate' => $r['plate_number'], 'where' => 'queue', 'station' => (string)$r['station_name'], 'vehicle_type' => (string)$r['type_name'], 'date' => substr((string)$r['registered_at'], 0, 10)];
    $n = madeyaFuelLimitDays($vehicleTypeId);
    if ($n > 0) {
        $since = date('Y-m-d', strtotime('-' . ($n - 1) . ' days'));
        $s = db()->fetchAll("SELECT r.plate_number, MAX(r.report_date) AS d, MAX(c.station_name) AS station_name, MAX(vt.name) AS type_name FROM report r
                             LEFT JOIN controllers c ON c.id = r.controller_id LEFT JOIN vehicle_types vt ON vt.id = r.vehicle_type_id
                             WHERE r.plate_number IN ($ph) AND r.report_date >= ? AND r.report_date <= ? GROUP BY r.plate_number", array_merge($forms, [$since, date('Y-m-d')]));
        foreach ($s as $r) $out[] = ['plate' => $r['plate_number'], 'where' => 'fuel', 'station' => (string)$r['station_name'], 'vehicle_type' => (string)$r['type_name'], 'date' => $r['d']];
    }
    return $out;
}

/** The answer "look at the car first". $cars = [['plate' => ..., 'others' => [...]], ...]. The message alone must be clear on an old page. */
function madeyaNeedsConfirmResult($cars) {
    $parts = [];
    foreach (array_slice($cars, 0, 5) as $c) {
        $o = $c['others'][0];
        $why = $o['where'] === 'queue' ? 'is in the queue at ' . ($o['station'] ?: 'a station') : ($o['where'] === 'fuel' ? 'got fuel at ' . ($o['station'] ?: 'a station') : 'is in the same list');
        $parts[] = $c['plate'] . ' (' . $o['plate'] . ' ' . $why . ')';
    }
    $more = count($cars) > 5 ? ' and ' . (count($cars) - 5) . ' more' : '';
    return ['success' => false, 'code' => 'NEEDS_CONFIRM', 'http_code' => 409, 'need_confirm' => array_values($cars),
        'message' => 'Not added yet. Same region and number with another plate category: ' . implode(', ', $parts) . $more
                   . '. If it is a different car, refresh the controller page, add it there and confirm.'];
}

/** Who confirmed: the station's staff, plus the admin when the Station Console is used. */
function madeyaStaffFromSession() {
    return ['id' => (int)($_SESSION['controller_id'] ?? 0), 'name' => (string)($_SESSION['controller_name'] ?? 'controller'),
            'admin_id' => isset($_SESSION['admin_id']) ? (int)$_SESSION['admin_id'] : null, 'admin_name' => isset($_SESSION['admin_name']) ? (string)$_SESSION['admin_name'] : null];
}

function madeyaSaveConfirm($queueId, $controllerId, $vehicleTypeId, $plate, $others, $staff) {
    $names = implode(', ', array_unique(array_column($others, 'plate')));
    db()->insert('plate_confirmations', ['queue_id' => (int)$queueId, 'controller_id' => (int)$controllerId, 'vehicle_type_id' => (int)$vehicleTypeId,
        'plate_number' => $plate, 'other_plates' => substr($names, 0, 255), 'confirmed_by' => mb_substr($staff['name'], 0, 120), 'confirmed_by_id' => $staff['id'],
        'admin_id' => $staff['admin_id'], 'admin_name' => $staff['admin_name'] === null ? null : mb_substr($staff['admin_name'], 0, 120), 'created_at' => date('Y-m-d H:i:s')]);
}
