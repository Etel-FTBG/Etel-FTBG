<?php
/* Etel Madeya - add many plates from a list or a file. Same rules as adding one car (see queue_logic.php). Plain ASCII. */

/** Text -> clean plates, in the order of the file (doubles are kept, the caller decides). */
function madeyaPlatesFromText($text) {
    $out = [];
    foreach (preg_split('/[\r\n,;]+/', (string)$text) as $line) { $p = madeyaPlateClean($line); if (strlen($p) >= 2 && strlen($p) <= 20) $out[] = $p; }
    return $out;
}

/** Is this plate waiting in a queue now, at any station? */
function madeyaInQueue($plate) {
    $f = madeyaPlateForms($plate);
    return (bool)db()->fetchOne("SELECT id FROM queue WHERE plate_number IN (" . implode(',', array_fill(0, count($f), '?')) . ") AND status = 'queued' LIMIT 1 FOR UPDATE", $f);
}

/**
 * Adds the plates to the station's queue as one new batch. When one car needs a confirm that was not given, NOTHING is added
 * and the answer lists those cars; so the cars keep the order of the file.
 */
function madeyaBulkImport($controllerId, $vehicleTypeId, $text, $confirmText, $staff) {
    if ($dc = madeyaDayClosed($controllerId)) return madeyaDayClosedResult($dc);
    if (!madeyaVehicleTypeAllowed($controllerId, $vehicleTypeId)) {
        return ['success' => false, 'message' => 'This vehicle type is not served at this station today.', 'code' => 'TYPE_NOT_ALLOWED', 'http_code' => 400];
    }
    $plates = madeyaPlatesFromText($text);
    if (!$plates) return ['success' => false, 'message' => 'No valid plates provided', 'http_code' => 400];
    $confirmed = array_flip(madeyaPlatesFromText($confirmText));
    madeyaPrepareRegister();

    db()->beginTransaction();
    try {
        $add = []; $ask = []; $seen = []; $cores = [];
        $skip = ['queue' => 0, 'served' => 0, 'parity' => 0, 'type' => 0];
        foreach ($plates as $plate) {
            if (isset($seen[$plate]) || madeyaInQueue($plate)) { $skip['queue']++; continue; }
            if (madeyaParityViolation($controllerId, $plate)) { $skip['parity']++; continue; }
            $owner = madeyaPlateOwnerAny($plate);
            if ($owner && (int)$owner['vehicle_type_id'] !== (int)$vehicleTypeId) { $skip['type']++; continue; }
            if (madeyaServedTodayConflict($plate, $vehicleTypeId)) { $skip['served']++; continue; }
            $others = madeyaTwinCars($plate, $vehicleTypeId);
            $core = madeyaPlateVariants($plate)[0];
            foreach (($cores[$core] ?? []) as $p) $others[] = ['plate' => $p, 'where' => 'file', 'station' => '', 'vehicle_type' => '', 'date' => date('Y-m-d')];
            $seen[$plate] = true; $cores[$core][] = $plate;
            if ($others && !isset($confirmed[$plate])) $ask[] = ['plate' => $plate, 'others' => $others];
            $add[] = [$plate, $others];
        }
        if ($ask) { db()->rollback(); return madeyaNeedsConfirmResult($ask); }

        $pos = (int)db()->fetchOne("SELECT COALESCE(MAX(position), 0) AS m FROM queue WHERE controller_id = ? AND vehicle_type_id = ? AND status = 'queued'", [$controllerId, $vehicleTypeId])['m'];
        // each import gets its own batch, so it groups onto one page
        $batchId = (int)db()->fetchOne("SELECT COALESCE(MAX(batch_id), 0) AS m FROM queue WHERE controller_id = ? AND status = 'queued'", [$controllerId])['m'] + 1;
        foreach ($add as $a) {
            list($plate, $others) = $a;
            $odd = isOddPlate($plate);
            $id = db()->insert('queue', ['controller_id' => $controllerId, 'vehicle_type_id' => $vehicleTypeId, 'plate_number' => $plate,
                'plate_parity' => $odd === true ? 'odd' : ($odd === false ? 'even' : ''), 'token' => strtoupper(substr(md5(uniqid('', true) . $plate), 0, 8)),
                'position' => ++$pos, 'queue_type' => 'normal', 'status' => 'queued', 'batch_id' => $batchId]);
            madeyaPlateRemember($plate, $vehicleTypeId, $controllerId);
            if ($others) madeyaSaveConfirm($id, $controllerId, $vehicleTypeId, $plate, $others, $staff);
        }
        db()->commit();
    } catch (Exception $e) {
        db()->rollback();
        error_log('bulk_import failed: ' . $e->getMessage());
        return ['success' => false, 'message' => 'Import failed. Please try again.', 'http_code' => 500];
    }
    $n = count($add); $skipped = array_sum($skip); $why = [];
    if ($skip['served']) $why[] = $skip['served'] . ' already served today';
    if ($skip['parity']) $why[] = $skip['parity'] . ' wrong parity';
    if ($skip['type']) $why[] = $skip['type'] . ' plate(s) belong to another vehicle type';
    return ['success' => true, 'message' => "Imported: $n, Skipped: $skipped" . ($why ? ' (' . implode(', ', $why) . ')' : ''), 'imported' => $n, 'skipped' => $skipped,
        'skipped_served_today' => $skip['served'], 'skipped_parity' => $skip['parity'], 'skipped_wrong_type' => $skip['type'], 'batch_id' => $batchId];
}

/**
 * Checks a file before the import; adds nothing. $newPage = the page can ask for a confirm: it gets those cars in need_confirm.
 * An older page gets them in the lists it already shows, never as clean.
 */
function madeyaImportCheck($vehicleTypeId, $text, $newPage) {
    $all = madeyaPlatesFromText($text);
    if (!$all) return ['success' => false, 'message' => 'No valid plates found', 'http_code' => 400];
    madeyaPrepareRegister();
    $inFile = array_map('strval', array_keys(array_filter(array_count_values($all), function ($c) { return $c > 1; })));
    $unique = array_values(array_unique($all));
    $limitType = $vehicleTypeId ?: 0;
    $inQueue = []; $inReport = []; $wrong = []; $ask = []; $clean = []; $toImport = []; $cores = [];
    foreach ($unique as $p) {
        $bad = in_array($p, $inFile, true);
        if (madeyaInQueue($p)) { $inQueue[] = $p; $bad = true; }
        if ($limitType && madeyaServedTodayConflict($p, $limitType)) { $inReport[] = $p; $bad = true; }
        $owner = $limitType ? madeyaPlateOwnerAny($p) : null;
        if ($owner && (int)$owner['vehicle_type_id'] !== (int)$limitType) { $wrong[] = $p; $bad = true; }
        if ($bad) continue;
        $others = madeyaTwinCars($p, $limitType);
        $core = madeyaPlateVariants($p)[0];
        foreach (($cores[$core] ?? []) as $x) $others[] = ['plate' => $x, 'where' => 'file', 'station' => '', 'vehicle_type' => '', 'date' => date('Y-m-d')];
        $cores[$core][] = $p;
        if (!$others) { $clean[] = $p; $toImport[] = $p; continue; }
        if ($newPage) { $ask[] = ['plate' => $p, 'others' => $others]; $toImport[] = $p; }
        elseif ($others[0]['where'] === 'queue') $inQueue[] = $p;
        elseif ($others[0]['where'] === 'fuel') $inReport[] = $p;
        else $inFile[] = $p;
    }
    return ['success' => true, 'total' => count($unique), 'in_file' => $inFile, 'in_queue' => $inQueue, 'in_report' => $inReport, 'wrong_type' => $wrong,
        'need_confirm' => $ask, 'clean' => $clean, 'to_import' => $toImport];
}
