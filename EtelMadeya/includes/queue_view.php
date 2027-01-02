<?php
/* Etel Madeya - what a driver may see: Check Position and the list of a station. No names or phone numbers. Plain ASCII. */

require_once __DIR__ . '/turn_info.php';

function madeyaDriverGate() {
    if (!madeyaDriverAuthorized()) jsonResponse(['success' => false, 'code' => 'LOGIN_REQUIRED', 'message' => 'Please sign in with your EtelID to use this feature.'], 401);
}

/** The queued car(s) for what a person typed: a full plate, or only the digits. One lookup for Check Position and ETEL AI. */
function madeyaFindQueued($typed) {
    $sql = "SELECT q.id, q.controller_id, q.vehicle_type_id, q.plate_number, q.plate_parity, q.token, q.queue_type, q.status, q.batch_id, q.registered_at,
                   vt.name AS vehicle_type_name, vt.name_am AS vehicle_type_name_am, vt.icon, c.station_name, c.station_name AS station_name_am
            FROM queue q JOIN vehicle_types vt ON q.vehicle_type_id = vt.id JOIN controllers c ON q.controller_id = c.id
            WHERE q.status = 'queued' AND ";
    if (ctype_digit($typed)) {
        // Plates are saved as "<category>-<region>-<digits>"; drivers type only the digits.
        return db()->fetchAll($sql . "(q.plate_number = ? OR q.plate_number LIKE ?) ORDER BY q.registered_at ASC, q.id ASC LIMIT 20", [$typed, '%-' . $typed]);
    }
    $forms = madeyaPlateForms($typed);
    return $forms ? db()->fetchAll($sql . "q.plate_number IN (" . implode(',', array_fill(0, count($forms), '?')) . ") ORDER BY q.id DESC LIMIT 1", $forms) : [];
}

/** A full plate, or only the digits. Two or more cars with those digits: the driver is asked which one. */
function madeyaCheckPosition($typed) {
    $typed = trim((string)$typed);
    if ($typed === '') jsonResponse(['success' => false, 'message' => 'Plate number required'], 400);
    $rows = madeyaFindQueued($typed);
    if (!$rows) jsonResponse(['success' => false, 'message' => 'Vehicle not found in queue']);
    if (count($rows) > 1) {
        $choices = [];
        foreach ($rows as $r) $choices[] = ['plate_number' => $r['plate_number'], 'station_name' => $r['station_name']];
        jsonResponse(['success' => false, 'code' => 'WHICH_CAR', 'choices' => $choices, 'message' => 'More than one car has this number. Choose your plate.']);
    }
    $v = $rows[0];
    $v = array_merge($v, madeyaTurnInfo($v));   // place, cars ahead, time (only with data), progress, fuel words
    $v['alert'] = $v['position'] !== null && $v['ahead'] <= ALERT_THRESHOLD;
    jsonResponse(['success' => true, 'vehicle' => $v]);
}

/** One list of a station: normal (the queue), vip or waiting. */
function madeyaActiveQueue($plate, $controllerId, $list) {
    if (!in_array($list, ['normal', 'vip', 'waiting'], true)) $list = 'normal';
    if ($plate !== '' && !$controllerId) {
        $found = db()->fetchOne("SELECT controller_id FROM queue WHERE plate_number = ? AND status = 'queued' LIMIT 1", [$plate]);
        if ($found) $controllerId = (int)$found['controller_id'];
    }
    if (!$controllerId) jsonResponse(['success' => false, 'message' => 'Could not find your station. Make sure your plate is registered.']);
    $station = db()->fetchOne("SELECT id, station_name, station_address FROM controllers WHERE id = ?", [$controllerId]);
    $queue = db()->fetchAll("SELECT q.plate_number, q.queue_type, q.token, q.batch_id, q.registered_at, q.status,
                                    vt.name AS vehicle_type_name, vt.name_am AS vehicle_type_name_am, vt.icon
                             FROM queue q JOIN vehicle_types vt ON q.vehicle_type_id = vt.id
                             WHERE q.controller_id = ? AND q.status = 'queued' AND q.queue_type = ? ORDER BY " . madeyaQueueOrderSql('q'), [$controllerId, $list]);
    $pages = []; $n = 0;
    foreach ($queue as &$row) {
        $row['display_position'] = ++$n;
        $pages[(int)$row['batch_id']][] = $row;
    }
    unset($row);
    $pages = array_values($pages);
    jsonResponse(['success' => true, 'station' => $station, 'list' => $list, 'queue' => $queue, 'pages' => $pages, 'total' => count($queue), 'total_pages' => count($pages)]);
}
