<?php
// ============================================================
// ETEL TRACK - trips, driver score, service reminders (Phase 4)
// ============================================================

require_once __DIR__ . '/../lib/schema.php';
require_once __DIR__ . '/../lib/care.php';

function trk_care_vehicle($u, $id) {
    trk_ensure_profile();
    $v = q_one('SELECT * FROM trk_vehicles WHERE id = ?', array((int)$id));
    if (!$v || !trk_can_see_vehicle($u, $v)) { fail('Vehicle not found', 404); }
    return $v;
}

function act_trips_list($u) {
    $v = trk_care_vehicle($u, arg('vehicle_id', 0));
    $days = max(1, min(31, (int)arg('days', 7)));
    $from = trk_day_start(time()) - ($days - 1) * 86400;
    ok(array('plate' => $v['plate'], 'trips' => trk_trips($v, $from, time())));
}

// Score of one vehicle or one driver. days: 7 or 30.
function act_score_get($u) {
    trk_ensure_profile();
    $days = (int)arg('days', 7) >= 30 ? 30 : 7;
    $null = null;
    if ((int)arg('driver_id', 0) > 0) {
        $d = q_one('SELECT * FROM trk_drivers WHERE id = ?', array((int)arg('driver_id', 0)));
        if (!$d || ((int)$u['agency_id'] !== 0 && (int)$d['agency_id'] !== (int)$u['agency_id'])) { fail('Driver not found', 404); }
        $v = q_one('SELECT * FROM trk_vehicles WHERE driver_id = ?', array((int)$d['id']));
        if ($v) { trk_vehicle_score($v, $days, $null); }   // make sure the numbers exist
        $from = (int)date('Ymd', trk_day_start(time()) - ($days - 1) * 86400);
        $rows = q_all('SELECT * FROM trk_daily WHERE driver_id = ? AND day >= ? ORDER BY day', array((int)$d['id'], $from));
        $daily = array();
        foreach ($rows as $r) { $sc = trk_score_from($r); $daily[] = array('day' => (int)$r['day'], 'km' => round((float)$r['km'], 1), 'score' => $sc['score']); }
        ok(array('days' => $days, 'score' => trk_score_from(trk_sum_rows($rows)), 'daily' => $daily));
    }
    $v = trk_care_vehicle($u, arg('vehicle_id', 0));
    $r = trk_vehicle_score($v, $days, $null);
    ok(array('days' => $days, 'score' => $r[0], 'daily' => $r[1]));
}

// Scores of all drivers I can see (last 7 days). Computes a limited amount per call; "complete" false means ask again.
function act_scores_list($u) {
    trk_ensure_profile();
    $sc = trk_scope_sql($u, 'agency_id');
    $vs = q_all('SELECT * FROM trk_vehicles WHERE active = 1 AND driver_id > 0 AND ' . $sc[0], $sc[1]);
    $budget = 30; $all = true; $out = array();
    foreach ($vs as $v) {
        $r = trk_vehicle_score($v, 7, $budget);
        if (!$r[2]) { $all = false; }
        $out[(int)$v['driver_id']] = array('score' => $r[0]['score'], 'grade' => $r[0]['grade'], 'km' => $r[0]['km']);
    }
    ok(array('scores' => $out, 'complete' => $all));
}

// ---------------- service reminders ----------------
function trk_maint_public($m, $v) {
    $s = trk_maint_state($m, $v);
    return array('id' => (int)$m['id'], 'title' => $m['title'], 'every_km' => (int)$m['every_km'], 'every_days' => (int)$m['every_days'],
        'last_ts' => (int)$m['last_ts'], 'last_odo' => round((float)$m['last_odo']), 'note' => $m['note'], 'status' => $s['status'],
        'left_km' => $s['left_km'], 'left_days' => $s['left_days']);
}

function act_maint_list($u) {
    $v = trk_care_vehicle($u, arg('vehicle_id', 0));
    $rows = q_all('SELECT * FROM trk_maint WHERE vehicle_id = ? ORDER BY title', array((int)$v['id']));
    $out = array();
    foreach ($rows as $m) { $out[] = trk_maint_public($m, $v); }
    ok(array('odo_km' => round((float)$v['odo_km']), 'items' => $out));
}

function act_maint_save($u) {
    $u = trk_user('officer');
    $v = trk_care_vehicle($u, arg('vehicle_id', 0));
    $title = clean_str(arg('title', ''), 80);
    if ($title === '') { fail('Enter what the service is, for example Oil change'); }
    $km = max(0, min(1000000, (int)arg('every_km', 0)));
    $days = max(0, min(3650, (int)arg('every_days', 0)));
    if ($km === 0 && $days === 0) { fail('Enter how often: every how many km, or every how many days'); }
    $note = clean_str(arg('note', ''), 200);
    $id = (int)arg('id', 0);
    if ($id > 0) {
        $m = q_one('SELECT * FROM trk_maint WHERE id = ? AND vehicle_id = ?', array($id, (int)$v['id']));
        if (!$m) { fail('Not found', 404); }
        q('UPDATE trk_maint SET title = ?, every_km = ?, every_days = ?, note = ?, alerted = 0 WHERE id = ?', array($title, $km, $days, $note, $id));
    } else {
        if ((int)q_val('SELECT COUNT(*) FROM trk_maint WHERE vehicle_id = ?', array((int)$v['id'])) >= 30) { fail('Too many reminders on this vehicle'); }
        // Optional: when it was last done (date) and at what odometer; otherwise counting starts now
        $last = (int)arg('last_ts', 0);
        if ($last < 0 || $last > time() + 86400) { fail('The date is not valid'); }
        $odo = arg('last_odo', '') === '' ? (float)$v['odo_km'] : (float)arg('last_odo', 0);
        q('INSERT INTO trk_maint (vehicle_id, title, every_km, every_days, last_odo, last_ts, note, created) VALUES (?,?,?,?,?,?,?,?)',
            array((int)$v['id'], $title, $km, $days, $odo, $last > 0 ? $last : time(), $note, time()));
        $id = q_id();
    }
    trk_audit($u, 'maint_save', $v['plate'] . ': ' . $title);
    ok(array('id' => $id));
}

function act_maint_done($u) {
    $u = trk_user('officer');
    $m = q_one('SELECT * FROM trk_maint WHERE id = ?', array((int)arg('id', 0)));
    if (!$m) { fail('Not found', 404); }
    $v = trk_care_vehicle($u, $m['vehicle_id']);
    q('UPDATE trk_maint SET last_odo = ?, last_ts = ?, alerted = 0 WHERE id = ?', array((float)$v['odo_km'], time(), (int)$m['id']));
    trk_audit($u, 'maint_done', $v['plate'] . ': ' . $m['title']);
    ok(true);
}

function act_maint_delete($u) {
    $u = trk_user('officer');
    $m = q_one('SELECT * FROM trk_maint WHERE id = ?', array((int)arg('id', 0)));
    if (!$m) { fail('Not found', 404); }
    $v = trk_care_vehicle($u, $m['vehicle_id']);
    q('DELETE FROM trk_maint WHERE id = ?', array((int)$m['id']));
    trk_audit($u, 'maint_delete', $v['plate'] . ': ' . $m['title']);
    ok(true);
}

// Correct the odometer to the reading on the dashboard. Reminders keep their progress (they are shifted by the same amount).
function act_odo_set($u) {
    $u = trk_user('officer');
    $v = trk_care_vehicle($u, arg('vehicle_id', 0));
    $km = (float)arg('km', -1);
    if ($km < 0 || $km > 5000000) { fail('Enter the odometer reading in km'); }
    $delta = $km - (float)$v['odo_km'];
    q('UPDATE trk_vehicles SET odo_km = ? WHERE id = ?', array($km, (int)$v['id']));
    q('UPDATE trk_maint SET last_odo = last_odo + ? WHERE vehicle_id = ?', array($delta, (int)$v['id']));
    trk_audit($u, 'odo_set', $v['plate'] . ': ' . round($km) . ' km');
    ok(true);
}

// All services that are due or coming up, for the Drivers page.
function act_maint_due($u) {
    trk_ensure_profile();
    $sc = trk_scope_sql($u, 'v.agency_id');
    $rows = q_all('SELECT m.*, v.plate, v.odo_km, v.id AS vid FROM trk_maint m JOIN trk_vehicles v ON v.id = m.vehicle_id WHERE v.active = 1 AND ' . $sc[0], $sc[1]);
    $out = array();
    foreach ($rows as $m) {
        $s = trk_maint_state($m, $m);
        if ($s['status'] === 'due' || $s['status'] === 'soon') {
            $out[] = array('vehicle_id' => (int)$m['vid'], 'plate' => $m['plate'], 'title' => $m['title'], 'status' => $s['status'], 'text' => trk_maint_text($m, $s));
        }
    }
    usort($out, function ($a, $b) { return strcmp($a['status'], $b['status']); });   // 'due' sorts before 'soon'
    ok(array('due' => $out));
}
