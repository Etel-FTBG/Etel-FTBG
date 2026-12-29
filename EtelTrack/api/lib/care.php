<?php
// ============================================================
// ETEL TRACK - fleet care (Phase 4): trips, driver score, service and paper reminders
// Trips and the score are worked out from the saved GPS points (no extra hardware).
// ============================================================

require_once __DIR__ . '/geo.php';

function trk_day_start($ts) { return (int)strtotime(date('Y-m-d', (int)$ts) . ' 00:00:00'); }

// ---------------- trips ----------------
// A trip starts when the vehicle moves (4 km/h or more) and ends after 5 minutes of standing still, or a silence of 10 minutes.
// $rows: position rows ordered by ts (an array, or trk_positions()). Returns a list of trips, oldest first.
function trk_trips_from_rows($rows, $now) {
    $trips = array(); $cur = null; $prev = null; $stillSec = 300; $gapSec = 600;
    // Times come from the moving points. The PLACES come from where it stood just before and just after (within 2 minutes).
    $close = function ($c, $last, $rest) {
        $at = ($rest !== null && (int)$rest['ts'] - (int)$last['ts'] <= 120) ? $rest : $last;
        $c['end_ts'] = (int)$last['ts']; $c['end_lat'] = (float)$at['lat']; $c['end_lng'] = (float)$at['lng'];
        return $c;
    };
    $rest = null;   // the first standing point after the last moving one
    foreach ($rows as $r) {
        $mov = ((float)$r['speed'] >= 4);
        if ($cur !== null) {
            $dt = (int)$r['ts'] - (int)$prev['ts'];
            if ($dt > $gapSec) { $trips[] = $close($cur, $last, $rest); $cur = null; }
            else {
                $km = trk_hav((float)$prev['lat'], (float)$prev['lng'], (float)$r['lat'], (float)$r['lng']);
                if ($dt > 0 && $km / ($dt / 3600.0) <= 250) { $cur['km'] += $km; }
                if ((float)$r['speed'] > $cur['max_speed']) { $cur['max_speed'] = (float)$r['speed']; }
                if ($mov) { $last = $r; $rest = null; }
                else {
                    if ($rest === null) { $rest = $r; }
                    if ((int)$r['ts'] - (int)$last['ts'] >= $stillSec) { $trips[] = $close($cur, $last, $rest); $cur = null; }
                }
            }
        }
        if ($cur === null && $mov) {
            $from = ($prev !== null && (float)$prev['speed'] < 4 && (int)$r['ts'] - (int)$prev['ts'] <= 120) ? $prev : $r;
            $cur = array('start_ts' => (int)$r['ts'], 'start_lat' => (float)$from['lat'], 'start_lng' => (float)$from['lng'], 'km' => 0.0, 'max_speed' => (float)$r['speed']);
            $last = $r; $rest = null;
        }
        $prev = $r;
    }
    $ongoing = false;
    if ($cur !== null) {
        $trips[] = $close($cur, $last, $rest);
        $ongoing = ((int)$prev['ts'] >= $now - TRK_OFFLINE_SEC);
    }
    $out = array();
    $n = count($trips);
    foreach ($trips as $i => $t) {
        $dur = $t['end_ts'] - $t['start_ts'];
        if ($dur < 60 || $t['km'] < 0.2) { continue; }
        $t['km'] = round($t['km'], 2); $t['max_speed'] = round($t['max_speed'], 1); $t['dur'] = $dur;
        $t['avg_speed'] = round($t['km'] / ($dur / 3600.0), 1);
        $t['ongoing'] = ($ongoing && $i === $n - 1);
        $out[] = $t;
    }
    return $out;
}

// Name of the zone a point is in ('' if none).
function trk_zone_name($lat, $lng, $zones) {
    foreach ($zones as $g) { if (trk_inside($lat, $lng, $g)) { return $g['name']; } }
    return '';
}

// Trips of one vehicle in a time range, newest first (at most $max), with zone names for the start and the end.
function trk_trips($v, $from, $to, $max = 60) {
    $trips = array_reverse(trk_trips_from_rows(trk_positions($v['id'], $from, $to), time()));
    $trips = array_slice($trips, 0, $max);
    $zones = q_all('SELECT name, shape, data FROM trk_geofences WHERE active = 1 AND (agency_id = 0 OR agency_id = ?)', array((int)$v['agency_id']));
    foreach ($trips as $k => $t) {
        $trips[$k]['start_zone'] = trk_zone_name($t['start_lat'], $t['start_lng'], $zones);
        $trips[$k]['end_zone'] = trk_zone_name($t['end_lat'], $t['end_lng'], $zones);
    }
    return $trips;
}

// ---------------- daily numbers (cached) ----------------
function trk_day_compute($v, $dayStart) {
    $rows = trk_positions($v['id'], $dayStart, (int)$dayStart + 86399);
    $limit = (int)$v['speed_limit'];
    $km = 0.0; $mov = 0; $max = 0.0; $over = 0; $over20 = 0; $brk = 0; $acc = 0; $lastB = 0; $lastA = 0;
    $prev = null;
    foreach ($rows as $r) {
        $spd = (float)$r['speed'];
        if ($spd > $max && $spd <= 250) { $max = $spd; }
        if ($prev !== null) {
            $dt = (int)$r['ts'] - (int)$prev['ts'];
            $d = trk_hav((float)$prev['lat'], (float)$prev['lng'], (float)$r['lat'], (float)$r['lng']);
            if ($dt > 0 && $d / ($dt / 3600.0) <= 250) {
                $km += $d;
                if ($spd >= 3 && $dt <= 600) { $mov += $dt; }
                $step = min($dt, 30);
                if ($limit > 0 && $spd > $limit && $dt <= 30) { $over += $step; }
                if ($limit > 0 && $spd > $limit + 20 && $dt <= 30) { $over20 += $step; }
                // Harsh braking (-10 km/h per second or worse, about 0.3 g) and harsh acceleration (+9 or more), estimated from the speed change
                // between two GPS points that are at most 15 seconds apart
                if ($dt >= 1 && $dt <= 15 && $spd <= 250 && (float)$prev['speed'] <= 250) {
                    $dv = ($spd - (float)$prev['speed']) / $dt;   // km/h per second
                    if ($dv <= -10 && (float)$prev['speed'] >= 20 && (int)$r['ts'] - $lastB >= 10) { $brk++; $lastB = (int)$r['ts']; }
                    if ($dv >= 9 && $spd >= 15 && (int)$r['ts'] - $lastA >= 10) { $acc++; $lastA = (int)$r['ts']; }
                }
            }
        }
        $prev = $r;
    }
    $trips = count(trk_trips_from_rows(trk_positions($v['id'], $dayStart, (int)$dayStart + 86399), time()));
    return array('km' => round($km, 2), 'moving_sec' => $mov, 'max_speed' => round($max, 1), 'over_sec' => $over, 'over20_sec' => $over20,
        'brakes' => $brk, 'accels' => $acc, 'trips' => $trips);
}

// One vehicle-day, from the cache when it is final (the day is over) or fresh (under 10 minutes old).
function trk_day_row($v, $dayStart) {
    $day = (int)date('Ymd', $dayStart);
    $row = q_one('SELECT * FROM trk_daily WHERE vehicle_id = ? AND day = ?', array((int)$v['id'], $day));
    $now = time();
    if ($row && ((int)$row['final'] === 1 || $now - (int)$row['computed'] < 600)) { return $row; }
    $c = trk_day_compute($v, $dayStart);
    $final = ($dayStart + 86400 + 900 <= $now) ? 1 : 0;
    $drv = (int)(isset($v['driver_id']) ? $v['driver_id'] : 0);
    if ($row) { q('DELETE FROM trk_daily WHERE vehicle_id = ? AND day = ?', array((int)$v['id'], $day)); }
    q('INSERT INTO trk_daily (vehicle_id, day, driver_id, km, moving_sec, max_speed, over_sec, over20_sec, brakes, accels, trips, final, computed) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',
        array((int)$v['id'], $day, $drv, $c['km'], $c['moving_sec'], $c['max_speed'], $c['over_sec'], $c['over20_sec'], $c['brakes'], $c['accels'], $c['trips'], $final, $now));
    return q_one('SELECT * FROM trk_daily WHERE vehicle_id = ? AND day = ?', array((int)$v['id'], $day));
}

// ---------------- driver score ----------------
// 100 minus: time over the speed limit, time far over it (+20 km/h), harsh braking and harsh acceleration per 100 km.
// Under 5 km of driving there is no score. Estimated from GPS, not from an accelerometer.
function trk_score_from($s) {
    $km = (float)$s['km'];
    $o = array('km' => round($km, 1), 'moving_sec' => (int)$s['moving_sec'], 'max_speed' => (float)$s['max_speed'], 'brakes' => (int)$s['brakes'],
        'accels' => (int)$s['accels'], 'trips' => (int)$s['trips'], 'over_pct' => 0, 'score' => null, 'grade' => 'none');
    if ($km < 5) { return $o; }
    $mv = max(1, (int)$s['moving_sec']);
    $o['over_pct'] = round((int)$s['over_sec'] / $mv * 100, 1);
    $p1 = min(40, $o['over_pct'] * 2);
    $p2 = min(20, ((int)$s['over20_sec'] / $mv * 100) * 4);
    $p3 = min(25, (int)$s['brakes'] / $km * 100 * 2.5);
    $p4 = min(15, (int)$s['accels'] / $km * 100 * 1.5);
    $sc = (int)round(max(0, min(100, 100 - $p1 - $p2 - $p3 - $p4)));
    $o['score'] = $sc;
    $o['grade'] = $sc >= 85 ? 'good' : ($sc >= 70 ? 'fair' : 'poor');
    $o['parts'] = array('speed' => round($p1 + $p2, 1), 'brake' => round($p3, 1), 'accel' => round($p4, 1));
    return $o;
}

function trk_sum_rows($rows) {
    $t = array('km' => 0, 'moving_sec' => 0, 'max_speed' => 0, 'over_sec' => 0, 'over20_sec' => 0, 'brakes' => 0, 'accels' => 0, 'trips' => 0);
    foreach ($rows as $r) {
        foreach (array('km', 'moving_sec', 'over_sec', 'over20_sec', 'brakes', 'accels', 'trips') as $k) { $t[$k] += $r[$k]; }
        if ((float)$r['max_speed'] > $t['max_speed']) { $t['max_speed'] = (float)$r['max_speed']; }
    }
    return $t;
}

// Score of a vehicle over the last $days days (today included). $budget = how many vehicle-days may be computed now (null = no limit).
// Returns array(score-array, daily list, complete?).
function trk_vehicle_score($v, $days, &$budget) {
    $today = trk_day_start(time());
    $rows = array(); $daily = array(); $complete = true;
    for ($i = $days - 1; $i >= 0; $i--) {
        $ds = $today - $i * 86400;
        $day = (int)date('Ymd', $ds);
        $row = q_one('SELECT * FROM trk_daily WHERE vehicle_id = ? AND day = ?', array((int)$v['id'], $day));
        $fresh = $row && ((int)$row['final'] === 1 || time() - (int)$row['computed'] < 600);
        if (!$fresh) {
            if ($budget !== null && $budget <= 0) { $complete = false; if (!$row) { continue; } }
            else { if ($budget !== null) { $budget--; } $row = trk_day_row($v, $ds); }
        }
        if ($row) { $rows[] = $row; $daily[] = array('day' => $day, 'ts' => $ds, 'km' => round((float)$row['km'], 1), 'score' => ($x = trk_score_from($row)) ? $x['score'] : null); }
    }
    return array(trk_score_from(trk_sum_rows($rows)), $daily, $complete);
}

// ---------------- service reminders ----------------
function trk_maint_state($m, $v) {
    $now = time();
    $left_km = null; $left_days = null; $due = false; $soon = false;
    if ((int)$m['every_km'] > 0) {
        $left_km = round((int)$m['every_km'] - ((float)$v['odo_km'] - (float)$m['last_odo']), 0);
        if ($left_km <= 0) { $due = true; }
        elseif ($left_km <= max(100, (int)$m['every_km'] * 0.1)) { $soon = true; }
    }
    if ((int)$m['every_days'] > 0) {
        $since = $now - ((int)$m['last_ts'] > 0 ? (int)$m['last_ts'] : (int)$m['created']);
        $left_days = (int)ceil((int)$m['every_days'] - $since / 86400.0);
        if ($left_days <= 0) { $due = true; }
        elseif ($left_days <= ((int)$m['every_days'] >= 60 ? 14 : max(1, (int)((int)$m['every_days'] * 0.1)))) { $soon = true; }
    }
    $st = ((int)$m['every_km'] <= 0 && (int)$m['every_days'] <= 0) ? 'none' : ($due ? 'due' : ($soon ? 'soon' : 'ok'));
    return array('status' => $st, 'left_km' => $left_km, 'left_days' => $left_days);
}

function trk_maint_text($m, $s) {
    $bits = array();
    if ($s['left_km'] !== null) { $bits[] = $s['left_km'] <= 0 ? (abs($s['left_km']) . ' km over') : ($s['left_km'] . ' km left'); }
    if ($s['left_days'] !== null) { $bits[] = $s['left_days'] <= 0 ? (abs($s['left_days']) . ' days over') : ($s['left_days'] . ' days left'); }
    return implode(', ', $bits);
}

// Raise an alert once when a service becomes "soon" and once when it is "due"; the mark is cleared when it is back to ok.
function trk_reminders_run() {
    $n = 0;
    $rows = q_all('SELECT m.*, v.plate, v.odo_km, v.last_lat, v.last_lng FROM trk_maint m JOIN trk_vehicles v ON v.id = m.vehicle_id WHERE v.active = 1');
    foreach ($rows as $m) {
        $s = trk_maint_state($m, $m);
        $level = $s['status'] === 'due' ? 2 : ($s['status'] === 'soon' ? 1 : 0);
        if ($level > (int)$m['alerted']) {
            trk_alert($m['vehicle_id'], 'maint', $level === 2 ? 'warning' : 'info', $m['plate'] . ': ' . $m['title'] . ($level === 2 ? ' is due' : ' is coming up') . ' (' . trk_maint_text($m, $s) . ')', $m['last_lat'], $m['last_lng'], time());
            $n++;
        }
        if ($level !== (int)$m['alerted'] && ($level > (int)$m['alerted'] || $level === 0)) { q('UPDATE trk_maint SET alerted = ? WHERE id = ?', array($level, (int)$m['id'])); }
    }
    // Papers: once at 14 days before and once when expired
    $now = time();
    $docs = q_all("SELECT d.id, d.doc_type, d.expiry, d.alerted, d.owner_type, d.owner_id FROM trk_documents d WHERE d.expiry > 0");
    foreach ($docs as $d) {
        $left = (int)$d['expiry'] - $now;
        $level = $left < 0 ? 2 : ($left <= 14 * 86400 ? 1 : 0);
        if ($level > (int)$d['alerted']) {
            $v = $d['owner_type'] === 'vehicle' ? q_one('SELECT * FROM trk_vehicles WHERE id = ?', array((int)$d['owner_id']))
                : q_one('SELECT * FROM trk_vehicles WHERE driver_id = ?', array((int)$d['owner_id']));
            if ($v && (int)$v['is_demo'] === 0) {   // demo papers are late on purpose: no real alerts for them
                $what = $d['owner_type'] === 'driver' ? ($v['plate'] . ' driver, ') : ($v['plate'] . ': ');
                $name = ucfirst(str_replace('_', ' ', $d['doc_type']));
                trk_alert($v['id'], 'paper', $level === 2 ? 'warning' : 'info', $what . $name . ($level === 2 ? ' has expired' : ' expires in ' . max(0, (int)ceil($left / 86400)) . ' days'), $v['last_lat'], $v['last_lng'], $now);
                $n++;
            }
        }
        if ($level !== (int)$d['alerted'] && ($level > (int)$d['alerted'] || $level === 0)) { q('UPDATE trk_documents SET alerted = ? WHERE id = ?', array($level, (int)$d['id'])); }
    }
    return $n;
}

// Finish yesterday's numbers for every vehicle that reported, a few per run, so the score pages open fast.
function trk_daily_finalize($budget) {
    $ys = trk_day_start(time() - 86400);
    if (time() < $ys + 86400 + 900) { return 0; }
    $done = 0;
    $rows = q_all('SELECT * FROM trk_vehicles WHERE active = 1 AND last_ts >= ? AND id NOT IN (SELECT vehicle_id FROM trk_daily WHERE day = ? AND final = 1) LIMIT ' . (int)$budget,
        array($ys, (int)date('Ymd', $ys)));
    foreach ($rows as $v) { trk_day_row($v, $ys); $done++; }
    return $done;
}
