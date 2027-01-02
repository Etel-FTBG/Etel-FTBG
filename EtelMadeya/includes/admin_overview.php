<?php
/* Etel Madeya - Admin overview: every active station with its real tank, today and the last 7 days. Plain ASCII.
   Only the columns the page shows are selected. */
function madeyaAdminOverview() {
    ensureStationColumns(); ensureTankColumn(); ensureOpsTables();
    $today = date('Y-m-d');
    $activity = db()->fetchAll("SELECT al.action, al.details, al.created_at, au.full_name FROM activity_log al
                                JOIN admin_users au ON al.admin_id = au.id ORDER BY al.created_at DESC LIMIT 10");
    $stations = db()->fetchAll("SELECT c.id, c.station_name, c.full_name, c.region,
                                       (SELECT COUNT(*) FROM queue WHERE controller_id = c.id AND status = 'queued') AS queued_count
                                FROM controllers c WHERE c.is_active = 1 ORDER BY c.station_name");
    $lit = madeyaStationLiters($today);
    $open = 0;
    foreach ($stations as &$s) {
        $l = $lit[(int)$s['id']] ?? ['served' => 0, 'liters' => 0, 'avg' => 0, 'queue_liters' => 0];
        $s['fuel'] = madeyaFuelStatus((int)$s['id']);
        $s['day_closed'] = (bool)madeyaDayClosed((int)$s['id']);
        if (!$s['day_closed']) $open++;
        $s['served_today'] = $l['served']; $s['est_liters'] = $l['liters']; $s['avg_liters'] = $l['avg']; $s['queue_liters'] = $l['queue_liters'];
    }
    unset($s);
    $n = [];
    foreach (db()->fetchAll("SELECT report_date, COUNT(*) AS n FROM report WHERE report_date >= ? AND report_date <= ? GROUP BY report_date",
             [date('Y-m-d', strtotime('-6 days')), $today]) as $r) $n[$r['report_date']] = (int)$r['n'];
    $week = [];
    for ($i = 6; $i >= 0; $i--) { $d = date('Y-m-d', strtotime("-$i days")); $week[] = ['date' => $d, 'served' => $n[$d] ?? 0]; }
    return ['success' => true,
        'stats' => ['controllers' => count($stations), 'total_queued' => db()->count('queue', 'status = ?', ['queued']),
                    'served_today' => db()->count('report', 'report_date = ?', [$today]), 'vehicle_types' => db()->count('vehicle_types', 'is_active = 1'),
                    'stations_open' => $open, 'stations_total' => count($stations), 'liters' => madeyaLiterStats(null, $today)],
        'activity' => $activity, 'controllers' => $stations, 'week' => $week];
}
