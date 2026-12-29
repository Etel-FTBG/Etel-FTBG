<?php
// ============================================================
// ETEL TRACK - fleet report numbers (used by the Reports page, the PDF and the weekly email)
// ============================================================

require_once __DIR__ . '/geo.php';

function trk_range() {
    $to = (int)arg('to', 0); $from = (int)arg('from', 0);
    if ($to <= 0 || $to > time() + 3600) { $to = time(); }
    if ($from <= 0) { $from = $to - 86400; }
    if ($from >= $to) { fail('The start must be before the end'); }
    return array($from, $to);
}

// $u only needs 'agency_id' (0 = all agencies).
function trk_report_data($u, $from, $to) {
    @set_time_limit(300);   // a month of a big fleet takes a while
    $sc = trk_scope_sql($u, 'agency_id');
    $vs = q_all('SELECT * FROM trk_vehicles WHERE active = 1 AND ' . $sc[0] . ' ORDER BY plate', $sc[1]);
    $ag = array();
    foreach (q_all('SELECT id, name FROM trk_agencies') as $a) { $ag[(int)$a['id']] = $a['name']; }
    $rows = array(); $tot = array('distance_km' => 0, 'alerts' => 0, 'moving_sec' => 0); $days = array();
    foreach ($vs as $v) {
        $st = trk_trip_stats(trk_positions($v['id'], $from, $to));
        $n = (int)q_val('SELECT COUNT(*) FROM trk_alerts WHERE vehicle_id = ? AND ts >= ? AND ts <= ?', array((int)$v['id'], $from, $to));
        $sp = (int)q_val("SELECT COUNT(*) FROM trk_alerts WHERE vehicle_id = ? AND type = 'speed' AND ts >= ? AND ts <= ?", array((int)$v['id'], $from, $to));
        $rows[] = array('id' => (int)$v['id'], 'plate' => $v['plate'], 'label' => $v['label'], 'vtype' => $v['vtype'],
            'agency' => isset($ag[(int)$v['agency_id']]) ? $ag[(int)$v['agency_id']] : '-',
            'distance_km' => $st['distance_km'], 'max_speed' => $st['max_speed'], 'moving_sec' => $st['moving_sec'],
            'stops' => count($st['stops']), 'alerts' => $n, 'speeding' => $sp, 'points' => $st['points']);
        $tot['distance_km'] += $st['distance_km']; $tot['alerts'] += $n; $tot['moving_sec'] += $st['moving_sec'];
        foreach ($st['days'] as $k => $x) { if (!isset($days[$k])) { $days[$k] = array(0.0, 0); } $days[$k][0] += $x[0]; $days[$k][1] += $x[1]; }
    }
    $tot['distance_km'] = round($tot['distance_km'], 1);
    return array('from' => $from, 'to' => $to, 'rows' => $rows, 'totals' => $tot, 'days' => $days);
}

// The PDF bytes for a report. $title is shown at the top (for example the agency name).
function trk_report_pdf($u, $from, $to, $title) {
    require_once __DIR__ . '/pdf.php';
    $d = trk_report_data($u, $from, $to);
    $rows = array();
    foreach ($d['rows'] as $r) {
        $rows[] = array($r['plate'], $r['label'], $r['agency'], number_format($r['distance_km'], 1), (string)round($r['max_speed']),
            sprintf('%dh %02dm', floor($r['moving_sec'] / 3600), floor(($r['moving_sec'] % 3600) / 60)), (string)$r['stops'], (string)$r['speeding'], (string)$r['alerts']);
    }
    $cols = array(array('Plate', 80, 'l'), array('Name', 130, 'l'), array('Agency', 140, 'l'), array('Distance km', 70, 'r'),
        array('Max km/h', 62, 'r'), array('Moving', 62, 'r'), array('Stops', 44, 'r'), array('Speeding', 55, 'r'), array('Alerts', 44, 'r'));
    $sub = date('Y-m-d H:i', $from) . '  to  ' . date('Y-m-d H:i', $to);
    $sum = array('Total distance: ' . number_format($d['totals']['distance_km'], 1) . ' km', 'Vehicles: ' . count($d['rows']),
        'Alerts: ' . $d['totals']['alerts']);
    return trk_pdf_table($title, $sub, $cols, $rows, $sum);
}
