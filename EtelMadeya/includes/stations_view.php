<?php
/* Etel Madeya - the public list of stations for drivers: open or not, cars waiting, wait (only with data) and the three fuel
   states. No names, no phones, no liters. Plain ASCII. */
function madeyaPublicStations() {
    ensureStationColumns();
    $stations = db()->fetchAll("SELECT id, station_name, station_address, latitude, longitude, is_open, open_hours, region, odd_even_rule, fuel_updated_at
                                FROM controllers WHERE is_active = 1 ORDER BY is_open DESC, station_name ASC");
    $vtypes = [];
    foreach (db()->fetchAll("SELECT id, name, name_am, icon FROM vehicle_types") as $vt) $vtypes[(int)$vt['id']] = $vt;
    $byStation = [];
    foreach (db()->fetchAll("SELECT controller_id, vehicle_type_id, COUNT(*) AS n FROM queue WHERE status = 'queued' GROUP BY controller_id, vehicle_type_id ORDER BY n DESC") as $r)
        $byStation[(int)$r['controller_id']][] = ['vehicle_type_id' => (int)$r['vehicle_type_id'], 'count' => (int)$r['n']];
    $servedBy = [];
    foreach (db()->fetchAll("SELECT controller_id, COUNT(*) AS n FROM report WHERE report_date = ? GROUP BY controller_id", [date('Y-m-d')]) as $r)
        $servedBy[(int)$r['controller_id']] = (int)$r['n'];
    $out = [];
    foreach ($stations as $st) {
        $sid = (int)$st['id'];
        $types = []; $total = 0;
        foreach (($byStation[$sid] ?? []) as $t) {
            $total += $t['count'];
            $vt = $vtypes[$t['vehicle_type_id']] ?? ['name' => '', 'name_am' => '', 'icon' => ''];
            $types[] = ['name' => $vt['name'], 'name_am' => $vt['name_am'], 'icon' => $vt['icon'], 'count' => $t['count']];
        }
        $closed = (bool)madeyaDayClosed($sid);
        $fs = madeyaFuelStatus($sid);
        $read = !empty($fs['set']) && $st['fuel_updated_at'] ? strtotime($st['fuel_updated_at']) : 0;
        $out[] = [
            'id' => $sid, 'name' => $st['station_name'], 'address' => $st['station_address'],
            'lat' => $st['latitude'] !== null ? (float)$st['latitude'] : null,
            'lng' => $st['longitude'] !== null ? (float)$st['longitude'] : null,
            'is_open' => (int)$st['is_open'] === 1 && !$closed,
            'open_hours' => $st['open_hours'], 'region' => $st['region'] ?: '', 'rule' => $st['odd_even_rule'] ?: 'all',
            'fuel_status' => !empty($fs['set']) ? $fs['status'] : '',
            'fuel_at' => !$read ? '' : (date('Y-m-d', $read) === date('Y-m-d') ? date('H:i', $read) : date('j M', $read)),
            'day_closed' => $closed, 'wait' => madeyaWaitEstimate($sid, $total), 'queued' => $total,
            'served_today' => $servedBy[$sid] ?? 0, 'types' => $types,
        ];
    }
    return $out;
}
