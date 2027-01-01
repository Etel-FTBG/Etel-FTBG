<?php
/* Etel Madeya - what a driver is told about one queued car. One place for Check, My turn and My cars. Plain ASCII.
   No data = null. Never liters: only the three public fuel words. */

/** $row: id, controller_id, batch_id, queue_type. */
function madeyaTurnInfo($row) {
    ensureStationColumns();
    $sid = (int)$row['controller_id'];
    $st = db()->fetchOne("SELECT is_open, latitude, longitude FROM controllers WHERE id = ?", [$sid]);
    $open = $st && (int)$st['is_open'] === 1 && !madeyaDayClosed($sid);
    $f = madeyaFuelStatus($sid);
    $words = ['ok' => 'enough', 'low' => 'enough', 'short' => 'may_run_out', 'out' => 'none'];
    $fuel = !empty($f['set']) && isset($words[$f['status']]) ? $words[$f['status']] : '';
    $place = madeyaQueuePlace($row);   // null for a VIP or waiting car
    $info = [
        'position' => $place, 'ahead' => $place === null ? null : $place - 1,
        'queued' => db()->count('queue', "controller_id = ? AND status = 'queued' AND queue_type = 'normal'", [$sid]),
        'wait_minutes' => null, 'eta' => null, 'progress' => null, 'fuel' => $fuel, 'station_open' => (bool)$open,
        'lat' => $st && $st['latitude'] !== null ? (float)$st['latitude'] : null,
        'lng' => $st && $st['longitude'] !== null ? (float)$st['longitude'] : null,
    ];
    if ($place === null) return $info;
    $ahead = $place - 1;
    // progress: cars of the normal queue really served since this car was added, against the cars still before it
    $done = (int)db()->fetchOne("SELECT COUNT(*) AS n FROM report WHERE controller_id = ? AND queue_type = 'normal'
                                 AND served_at >= (SELECT registered_at FROM queue WHERE id = ?)", [$sid, $row['id']])['n'];
    $info['progress'] = $ahead === 0 ? 1.0 : round($done / ($done + $ahead), 3);
    if ($open && $fuel !== 'none' && $ahead > 0) {
        $w = madeyaWaitEstimate($sid, $ahead);
        if ($w['minutes'] !== null && $w['minutes'] > 0) {
            $info['wait_minutes'] = (int)$w['minutes'];
            $info['eta'] = date('H:i', time() + $w['minutes'] * 60);
        }
    }
    return $info;
}
