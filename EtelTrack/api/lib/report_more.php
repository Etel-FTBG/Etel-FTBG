<?php
// ============================================================
// ETEL TRACK - what the Reports page says besides the table: the days, trips and driving score,
// "needs attention", and last week's distance to compare. Only the person's own vehicles
// (the rows of trk_report_data are already limited to their agency).
// ============================================================

require_once __DIR__ . '/care.php';

function trk_day_of($ts) { return (int)floor(((int)$ts + 10800) / 86400); }   // the calendar day in Addis Ababa (UTC+3, no summer time)

// $d = trk_report_data(). Adds days, attention, compare, complete; and trips / score to every row.
function trk_report_extra($d, $from, $to, $compare) {
    $byId = array();
    if ($d['rows']) {
        $ids = array(); foreach ($d['rows'] as $r) { $ids[] = (int)$r['id']; }
        foreach (q_all('SELECT * FROM trk_vehicles WHERE id IN (' . implode(',', $ids) . ')') as $v) { $byId[(int)$v['id']] = $v; }
    }
    // days of the period, oldest first
    $days = array();
    for ($k = trk_day_of($from); $k <= trk_day_of($to); $k++) {
        $x = isset($d['days'][$k]) ? $d['days'][$k] : array(0, 0);
        $days[] = array('ts' => $k * 86400 - 10800, 'km' => round($x[0], 1), 'points' => $x[1]);
    }
    // trips and score from the saved daily numbers; a limited number of days is worked out per call
    $budget = 150; $complete = true; $trips = 0;
    foreach ($d['rows'] as $i => $r) {
        $v = $byId[(int)$r['id']]; $sum = array();
        foreach ($days as $day) {
            if ($day['points'] === 0 || $r['points'] === 0) { continue; }
            $row = q_one('SELECT * FROM trk_daily WHERE vehicle_id = ? AND day = ?', array((int)$v['id'], (int)date('Ymd', $day['ts'])));
            if (!$row || ((int)$row['final'] !== 1 && time() - (int)$row['computed'] >= 600)) {
                if ($budget <= 0) { $complete = false; continue; }
                $budget--; $row = trk_day_row($v, $day['ts']);
            }
            $sum[] = $row;
        }
        $s = trk_score_from(trk_sum_rows($sum));
        $d['rows'][$i]['trips'] = $s['trips']; $d['rows'][$i]['score'] = $s['score'];
        $trips += $s['trips'];
    }
    $d['totals']['trips'] = $trips;
    $d['days'] = $days;
    $d['complete'] = $complete;
    $d['attention'] = trk_attention($d['rows'], $byId);
    $d['compare'] = $compare ? trk_previous_week($d['rows'], $from, $to) : null;
    return $d;
}

// Ended or ending papers and licences, service that is due, and speeding in the period. The worst first.
function trk_attention($rows, $byId) {
    $now = time(); $out = array();
    $add = function ($v, $kind, $level, $more) use (&$out) { $out[] = array('vehicle_id' => (int)$v['id'], 'plate' => $v['plate'], 'kind' => $kind, 'level' => $level) + $more; };
    $left = function ($expiry) use ($now) { $s = (int)$expiry - $now; return $s < 0 ? -1 * (int)floor(-$s / 86400) : (int)ceil($s / 86400); };
    foreach ($rows as $r) {
        $v = $byId[(int)$r['id']];
        foreach (q_all("SELECT doc_type, expiry FROM trk_documents WHERE owner_type = 'vehicle' AND owner_id = ? AND expiry > 0 AND expiry < ?", array((int)$v['id'], $now + 30 * 86400)) as $x) {
            $add($v, 'paper', (int)$x['expiry'] < $now ? 'expired' : 'soon', array('doc' => $x['doc_type'], 'days' => $left($x['expiry'])));
        }
        if ((int)$v['driver_id'] > 0) {
            $x = q_one('SELECT id, license_expiry FROM trk_drivers WHERE id = ?', array((int)$v['driver_id']));
            if ($x && (int)$x['license_expiry'] > 0 && (int)$x['license_expiry'] < $now + 30 * 86400) {
                $add($v, 'licence', (int)$x['license_expiry'] < $now ? 'expired' : 'soon', array('days' => $left($x['license_expiry']), 'driver_id' => (int)$x['id']));
            }
        }
        foreach (q_all('SELECT * FROM trk_maint WHERE vehicle_id = ?', array((int)$v['id'])) as $m) {
            $s = trk_maint_state($m, $v);
            if ($s['status'] === 'due' || $s['status'] === 'soon') { $add($v, 'service', $s['status'], array('title' => $m['title'], 'left_km' => $s['left_km'], 'left_days' => $s['left_days'])); }
        }
        if ($r['speeding'] > 0) { $add($v, 'speed', 'warn', array('n' => $r['speeding'])); }
    }
    $rank = array('expired' => 0, 'due' => 1, 'warn' => 2, 'soon' => 3);
    usort($out, function ($a, $b) use ($rank) { return ($rank[$a['level']] - $rank[$b['level']]) ?: strcmp($a['plate'], $b['plate']); });
    return $out;
}

// The distance of the same vehicles 7 days earlier. null unless EVERY one of them was already sending then:
// otherwise "less than last week" would not be true.
function trk_previous_week($rows, $from, $to) {
    $pf = $from - 7 * 86400; $pt = $to - 7 * 86400;
    $keep = defined('TRK_KEEP_DAYS') ? (int)TRK_KEEP_DAYS : 90;
    if ($pf < time() - $keep * 86400) { return null; }
    $km = 0.0; $any = false;
    foreach ($rows as $r) {
        $first = (int)q_val('SELECT MIN(ts) FROM trk_positions WHERE vehicle_id = ?', array((int)$r['id']));
        if ($first === 0) { continue; }                      // never sent anything
        if ($first > $pf + 86400) { return null; }           // was not there for the whole earlier week
        $st = trk_trip_stats(trk_positions($r['id'], $pf, $pt));
        $km += $st['distance_km']; if ($st['points'] > 0) { $any = true; }
    }
    return ($any && $km > 0) ? array('prev_km' => round($km, 1)) : null;
}
