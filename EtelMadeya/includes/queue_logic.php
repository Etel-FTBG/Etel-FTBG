<?php
// ═══════════════════════════════════════════════════════════════════
// ETEL MADEYA - SHARED QUEUE REGISTRATION LOGIC
// ═══════════════════════════════════════════════════════════════════
//
// Factored out of api/index.php's 'register' action so the same
// rationing checks (vehicle type allowed, parity, already-in-queue,
// served-today-anywhere) and insert logic can be reused by the new
// NFC auto-register endpoint (service_nfc_register.php) without
// duplicating them - both a manual and a tap-triggered registration
// must be held to the exact same rules.

require_once __DIR__ . '/stations.php';
require_once __DIR__ . '/plate_twins.php';
require_once __DIR__ . '/queue_order.php';

// No rows in controller_vehicle_types for this controller = unrestricted.
function madeyaVehicleTypeAllowed($controllerId, $vehicleTypeId) {
    $rows = db()->fetchAll(
        "SELECT vehicle_type_id FROM controller_vehicle_types WHERE controller_id = ?",
        [$controllerId]
    );
    if (empty($rows)) return true;
    foreach ($rows as $r) {
        if ((int)$r['vehicle_type_id'] === (int)$vehicleTypeId) return true;
    }
    return false;
}

// Returns the required parity ('odd'/'even') if the plate violates the
// controller's odd_even_rule, or null if it's fine (rule is 'all', or
// the plate has no trailing digit to determine parity from).
function madeyaParityViolation($controllerId, $plate) {
    $controller = db()->fetchOne("SELECT odd_even_rule FROM controllers WHERE id = ?", [$controllerId]);
    $rule = $controller['odd_even_rule'] ?? 'all';
    if (empty($rule) || $rule === 'all') return null;
    $isOdd = isOddPlate($plate);
    if ($isOdd === null) return null;
    $plateParity = $isOdd ? 'odd' : 'even';
    return $plateParity !== $rule ? $rule : null;
}

// Cross-station: no controller_id filter, by design.
// Per-vehicle-type fuel limit: a plate+type that was served on day D may fuel again on D + cooldown_days.
// cooldown_days = 1 (default) is the old "once per day" rule, 0 means no limit.
// Returns null when the vehicle may register, otherwise the last fill (served_at, station_name) plus
// last_date, next_date (Y-m-d), days_left and cooldown_days so the controller can be told exactly why.
function madeyaFuelLimitDays($vehicleTypeId) {
    ensureCooldownColumn();
    $r = db()->fetchOne("SELECT cooldown_days FROM vehicle_types WHERE id = ?", [(int)$vehicleTypeId]);
    return ($r && $r['cooldown_days'] !== null) ? max(0, (int)$r['cooldown_days']) : 1;
}

function madeyaServedTodayConflict($plate, $vehicleTypeId) {
    $n = madeyaFuelLimitDays($vehicleTypeId);
    if ($n === 0) return null;
    $today = date('Y-m-d');
    $since = date('Y-m-d', strtotime("-" . ($n - 1) . " days"));
    $forms = madeyaPlateForms($plate);
    $ph = implode(',', array_fill(0, count($forms), '?'));
    $row = db()->fetchOne(
        "SELECT r.served_at, r.report_date, c.station_name FROM report r
         JOIN controllers c ON c.id = r.controller_id
         WHERE r.plate_number IN ($ph) AND r.vehicle_type_id = ? AND r.report_date >= ? AND r.report_date <= ?
         ORDER BY r.served_at DESC LIMIT 1",
        array_merge($forms, [$vehicleTypeId, $since, $today])
    );
    if (!$row) return null;
    $row['last_date']     = $row['report_date'];
    $row['next_date']     = date('Y-m-d', strtotime($row['report_date'] . " +$n days"));
    $row['days_left']     = max(1, (int)round((strtotime($row['next_date']) - strtotime($today)) / 86400));
    $row['cooldown_days'] = $n;
    return $row;
}

/**
 * Runs the full registration flow (all three rationing guards, then
 * the queue insert) and returns a result array - never exits, so both
 * the manual HTTP action and the NFC service endpoint can call this
 * and shape their own response around it. 'http_code' mirrors exactly
 * what the original inline 'register' action used to send for each
 * case, so behavior for the manual endpoint is unchanged.
 */
function madeyaRegisterVehicle($controllerId, $vehicleTypeId, $plate, $driverName, $driverPhone, $confirmPlate = '', $staff = null, $checkOnly = false) {
    if ($closed = madeyaDayClosed($controllerId)) return madeyaDayClosedResult($closed);
    $plate = madeyaPlateClean($plate);
    if ($plate === '' || !$vehicleTypeId) {
        return ['success' => false, 'message' => 'Missing required fields', 'http_code' => 400];
    }
    if (strlen($plate) > 20) {
        return ['success' => false, 'message' => 'Check the plate number: it is too long.', 'http_code' => 400];
    }
    madeyaPrepareRegister();

    if (!madeyaVehicleTypeAllowed($controllerId, $vehicleTypeId)) {
        return ['success' => false, 'message' => 'This vehicle type is not served at this station today.', 'code' => 'TYPE_NOT_ALLOWED', 'http_code' => 400];
    }

    $requiredParity = madeyaParityViolation($controllerId, $plate);
    if ($requiredParity) {
        $need = $requiredParity === 'odd' ? 'odd-numbered' : 'even-numbered';
        return ['success' => false, 'message' => "This station only accepts {$need} plates today.", 'code' => 'WRONG_PARITY', 'http_code' => 400];
    }

    // A plate belongs to the vehicle type it was FIRST registered under (category + region + number).
    $plateOwner = madeyaPlateOwnerAny($plate);
    if ($plateOwner && (int)$plateOwner['vehicle_type_id'] !== (int)$vehicleTypeId) {
        return madeyaWrongTypeResult($plate, $plateOwner, $vehicleTypeId);
    }

    // The duplicate-plate check below and the insert that follows it are
    // not atomic on their own - two concurrent registrations of the same
    // plate (e.g. two NFC taps of two different driver cards that happen
    // to resolve to the same plate, or a manual register racing an NFC
    // auto-register) could both read "not in queue" before either one
    // inserts. Wrapping the check-then-insert in a transaction, with the
    // check done as SELECT ... FOR UPDATE against the indexed
    // plate_number column, makes InnoDB hold a lock on that plate's index
    // range for the duration of the transaction - a concurrent
    // transaction's own SELECT ... FOR UPDATE for the same plate blocks
    // until this one commits or rolls back, serializing the two calls
    // instead of letting both pass the check.
    $forms = madeyaPlateForms($plate);
    $ph = implode(',', array_fill(0, count($forms), '?'));
    db()->beginTransaction();
    try {
        $existing = db()->fetchOne(
            "SELECT q.id, q.controller_id, q.batch_id, q.queue_type, q.token, q.registered_at, vt.name AS vehicle_type_name, c.station_name
             FROM queue q
             LEFT JOIN vehicle_types vt ON vt.id = q.vehicle_type_id
             LEFT JOIN controllers c ON c.id = q.controller_id
             WHERE q.plate_number IN ($ph) AND q.status = 'queued' FOR UPDATE",
            $forms
        );
        if ($existing) {
            db()->commit();
            $ts = strtotime($existing['registered_at']);
            return [
                'success'       => false,
                'code'          => 'DUPLICATE_IN_QUEUE',
                'message'       => 'Vehicle already in queue',
                'plate'         => $plate,
                'vehicle_type'  => $existing['vehicle_type_name'],
                'queue_type'    => $existing['queue_type'],
                'position'      => madeyaQueuePlace($existing),
                'token'         => $existing['token'],
                'first_day'     => date('D d M Y', $ts),
                'first_time'    => date('H:i', $ts),
                'first_station' => $existing['station_name'] ?: 'unknown station',
                'http_code'     => 200,
            ];
        }

        $servedToday = madeyaServedTodayConflict($plate, $vehicleTypeId);
        if ($servedToday) {
            db()->commit();
            $t   = date('H:i', strtotime($servedToday['served_at']));
            $day = date('D d M', strtotime($servedToday['last_date']));
            $nxt = date('D d M', strtotime($servedToday['next_date']));
            $n   = (int)$servedToday['cooldown_days'];
            $typeRow = db()->fetchOne("SELECT name FROM vehicle_types WHERE id = ?", [$vehicleTypeId]);
            $tn  = $typeRow ? $typeRow['name'] : 'This vehicle type';
            if ($n <= 1) {
                $msg = "This vehicle already received fuel on {$day} at {$t} ({$servedToday['station_name']}). It can fuel again on {$nxt}.";
            } else {
                $msg = "This vehicle already received fuel on {$day} at {$t} ({$servedToday['station_name']}). {$tn} can fuel once every {$n} days - next fuel allowed on {$nxt} (in {$servedToday['days_left']} day" . ($servedToday['days_left'] == 1 ? '' : 's') . ").";
            }
            return [
                'success'       => false,
                'message'       => $msg,
                'code'          => $n <= 1 ? 'SERVED_TODAY' : 'FUEL_LIMIT',
                'served_at'     => $t,
                'last_date'     => $servedToday['last_date'],
                'next_date'     => $servedToday['next_date'],
                'days_left'     => $servedToday['days_left'],
                'cooldown_days' => $n,
                'plate'         => $plate,
                'vehicle_type'  => $tn,
                'station_name'  => $servedToday['station_name'],
                'http_code'     => 400,
            ];
        }

        // Same region + number with another category: staff look at the car and confirm. Only a confirm of THIS plate counts.
        $others = madeyaTwinCars($plate, $vehicleTypeId);
        if ($others && (!$staff || madeyaPlateClean($confirmPlate) !== $plate)) {
            db()->commit();
            return madeyaNeedsConfirmResult([['plate' => $plate, 'others' => $others]]);
        }

        if ($checkOnly) {   // "Add a car" asks first: every rule above was used, nothing is added
            db()->commit();
            return madeyaCanFuelResult($controllerId, $plate);
        }

        $maxPos = db()->fetchOne(
            "SELECT COALESCE(MAX(position), 0) as max_pos FROM queue
             WHERE controller_id = ? AND vehicle_type_id = ? AND status = 'queued'",
            [$controllerId, $vehicleTypeId]
        );
        $nextPosition = $maxPos['max_pos'] + 1;

        $token = strtoupper(substr(md5(uniqid()), 0, 8));

        $parity = isOddPlate($plate);
        $parityStr = $parity === true ? 'odd' : ($parity === false ? 'even' : '');

        $curBatch = db()->fetchOne(
            "SELECT COALESCE(MAX(batch_id), 0) as max_batch FROM queue
             WHERE controller_id = ? AND status = 'queued'",
            [$controllerId]
        );
        $batchId = max(1, (int)$curBatch['max_batch']);

        $id = db()->insert('queue', [
            'controller_id'   => $controllerId,
            'vehicle_type_id' => $vehicleTypeId,
            'plate_number'    => $plate,
            'plate_parity'    => $parityStr,
            'driver_name'     => $driverName,
            'driver_phone'    => $driverPhone,
            'token'           => $token,
            'position'        => $nextPosition,
            'queue_type'      => 'normal',
            'status'          => 'queued',
            'batch_id'        => $batchId,
        ]);

        $place = madeyaQueuePlace(['id' => $id, 'controller_id' => $controllerId, 'batch_id' => $batchId, 'queue_type' => 'normal']);
        madeyaPlateRemember($plate, $vehicleTypeId, $controllerId);
        if ($others) madeyaSaveConfirm($id, $controllerId, $vehicleTypeId, $plate, $others, $staff);

        db()->commit();

        return [
            'success'   => true,
            'message'   => 'Successfully registered in queue',
            'data'      => [
                'id'           => $id,
                'token'        => $token,
                'position'     => $place,
                'plate_number' => $plate,
            ],
            'http_code' => 200,
        ];
    } catch (Exception $e) {
        db()->rollback();
        throw $e;
    }
}

/** The answer before saving: this car can be added. The place it would get, and the last day it got fuel. */
function madeyaCanFuelResult($controllerId, $plate) {
    $n = db()->fetchOne("SELECT COUNT(*) AS n FROM queue WHERE controller_id = ? AND status = 'queued' AND queue_type = 'normal'", [$controllerId]);
    $forms = madeyaPlateForms($plate);
    $last = db()->fetchOne("SELECT MAX(report_date) AS d FROM report WHERE plate_number IN (" . implode(',', array_fill(0, count($forms), '?')) . ")", $forms);
    return ['success' => true, 'code' => 'CAN_FUEL', 'plate' => $plate, 'new_place' => (int)$n['n'] + 1, 'last_date' => $last ? $last['d'] : null, 'http_code' => 200];
}

/**
 * Last-9-digits phone matching, same convention EtelID's own find_by_phone()
 * and Etel Madeya's etelid_bridge_normalize_phone() already use - a
 * phone stored/typed as '0912345678', '+251912345678' or '912345678'
 * is the same real subscriber.
 */
function madeyaNormalizePhone($phone) {
    $digits = preg_replace('/\D+/', '', (string)$phone);
    return substr($digits, -9);
}

/**
 * Remembers (or updates) which plate/vehicle type belongs to a given
 * phone number, in the driver_vehicles registry - this is what powers
 * "tap the driver's NFC card to auto-register" later: the first time a
 * controller manually registers a vehicle WITH a driver phone, that
 * phone->plate association is saved here for every future tap.
 */
function madeyaRememberDriverVehicle($phone, $plate, $vehicleTypeId, $driverName, $etelId = null) {
    $last9 = madeyaNormalizePhone($phone);
    if (!$last9 || empty($plate)) return;

    $existing = db()->fetchOne("SELECT id FROM driver_vehicles WHERE phone_last9 = ?", [$last9]);
    $data = [
        'phone'           => $phone,
        'phone_last9'     => $last9,
        'plate_number'    => $plate,
        'vehicle_type_id' => $vehicleTypeId,
        'driver_name'     => $driverName,
    ];
    if ($etelId) $data['etel_id'] = $etelId;

    if ($existing) {
        db()->update('driver_vehicles', $data, 'id = ?', [$existing['id']]);
    } else {
        db()->insert('driver_vehicles', $data);
    }
}

/**
 * Finds an active controller row by phone (last-9 match), or null.
 */
function madeyaFindControllerByPhone($phone) {
    $last9 = madeyaNormalizePhone($phone);
    if (!$last9) return null;
    foreach (db()->fetchAll("SELECT * FROM controllers WHERE is_active = 1") as $c) {
        if (madeyaNormalizePhone($c['phone']) === $last9) return $c;
    }
    return null;
}

/**
 * Finds an active admin/manager row by phone (last-9 match), or null.
 * admin_users.phone was added by migration_add_etelid_sso.sql for
 * exactly this kind of EtelID phone matching. 'staff' role is
 * deliberately excluded - only admin/manager can act on behalf of a
 * station they don't personally have a controllers row for.
 */
function madeyaFindAdminByPhone($phone) {
    $last9 = madeyaNormalizePhone($phone);
    if (!$last9) return null;
    foreach (db()->fetchAll("SELECT * FROM admin_users WHERE is_active = 1 AND role IN ('admin','manager')") as $a) {
        if (!empty($a['phone']) && madeyaNormalizePhone($a['phone']) === $last9) return $a;
    }
    return null;
}

/**
 * Active stations for an admin to pick from when registering a
 * vehicle via NFC (they have no single station of their own).
 */
function madeyaActiveStations() {
    return db()->fetchAll("SELECT id, station_name FROM controllers WHERE is_active = 1 ORDER BY station_name");
}
