<?php
/* Etel Madeya - the ONE queue order: first come, first served, all vehicle types together (import batch, then row id).
   VIP and waiting are own lists and have no place in the normal queue. Plain ASCII.
   The stored column queue.position counts per vehicle type: never show it as a place. */

function madeyaQueueOrderSql($alias = '') {
    $p = $alias === '' ? '' : $alias . '.';
    return "{$p}batch_id ASC, {$p}id ASC";
}

/** Place in the normal queue of its station (1 = next), or null for a VIP or waiting car. $row: id, controller_id, batch_id, queue_type. */
function madeyaQueuePlace($row) {
    if (($row['queue_type'] ?? '') !== 'normal') return null;
    $b = (int)$row['batch_id'];
    $r = db()->fetchOne("SELECT COUNT(*) AS n FROM queue WHERE controller_id = ? AND status = 'queued' AND queue_type = 'normal' AND (batch_id < ? OR (batch_id = ? AND id < ?))",
        [$row['controller_id'], $b, $b, $row['id']]);
    return (int)$r['n'] + 1;
}

/** The staff list. display_position is the real place in that list, also when one vehicle type is shown. */
function madeyaStaffQueue($controllerId, $vehicleTypeId, $queueType) {
    ensureTankColumn();
    $rows = db()->fetchAll("SELECT q.*, vt.name AS vehicle_type_name, vt.name_am AS vehicle_type_name_am, vt.icon, vt.tank_liters,
                                   GREATEST(0, TIMESTAMPDIFF(MINUTE, q.registered_at, NOW())) AS waited_min
                            FROM queue q JOIN vehicle_types vt ON q.vehicle_type_id = vt.id
                            WHERE q.controller_id = ? AND q.status = 'queued' ORDER BY " . madeyaQueueOrderSql('q'), [$controllerId]);
    $seq = []; $out = [];
    foreach ($rows as $r) {
        $list = $r['queue_type'];
        $seq[$list] = ($seq[$list] ?? 0) + 1;
        if (($queueType !== 'all' && $list !== $queueType) || ($vehicleTypeId > 0 && (int)$r['vehicle_type_id'] !== $vehicleTypeId)) continue;
        $r['display_position'] = $seq[$list];
        $out[] = $r;
    }
    return $out;
}

/** Admin queue monitor: the queued cars of each station, in the same order, with the words for their place. */
function madeyaQueueMonitor() {
    $rows = db()->fetchAll("SELECT q.*, vt.name AS vehicle_type_name, vt.icon, c.station_name, c.full_name AS controller_name
                            FROM queue q JOIN vehicle_types vt ON q.vehicle_type_id = vt.id JOIN controllers c ON q.controller_id = c.id
                            WHERE q.status = 'queued' ORDER BY c.station_name, q.controller_id, " . madeyaQueueOrderSql('q'));
    $out = []; $n = [];
    foreach ($rows as $r) {
        $c = $r['controller_id'];
        if (!isset($out[$c])) $out[$c] = ['controller_name' => $r['controller_name'], 'station_name' => $r['station_name'], 'vehicles' => []];
        if ($r['queue_type'] === 'normal') { $n[$c] = ($n[$c] ?? 0) + 1; $r['place'] = 'Position: #' . $n[$c]; }
        else $r['place'] = $r['queue_type'] === 'vip' ? 'VIP list' : 'Waiting list';
        $out[$c]['vehicles'][] = $r;
    }
    return array_values($out);
}
