<?php
// ============================================================
// ETEL TRACK - live fleet, vehicles, history, reports
// ============================================================

require_once __DIR__ . '/../lib/demo.php';
require_once __DIR__ . '/../lib/report.php';
require_once __DIR__ . '/../lib/system.php';
require_once __DIR__ . '/../lib/alerts.php';
require_once __DIR__ . '/../lib/care.php';
require_once __DIR__ . '/profile.php';

function trk_vtypes() { return array('car', 'bus', 'truck', 'ambulance', 'motorbike', 'other'); }

function act_fleet_live($u) {
    trk_ensure_profile();
    if (trk_demo_running()) { trk_demo_tick(); }
    trk_check_offline();
    trk_breach_check();
    $sc = trk_scope_sql($u, 'agency_id');
    $rows = q_all('SELECT * FROM trk_vehicles WHERE active = 1 AND ' . $sc[0] . ' ORDER BY plate', $sc[1]);
    $out = array();
    $sum = array('total' => 0, 'moving' => 0, 'idle' => 0, 'parked' => 0, 'offline' => 0, 'never' => 0);
    // Agency names, and which of MY vehicles have an emergency that nobody has taken yet
    $ag = array();
    foreach (q_all('SELECT id, name FROM trk_agencies') as $a) { $ag[(int)$a['id']] = $a['name']; }
    $sos = array();
    $ss = trk_scope_sql($u, 'v.agency_id');
    foreach (q_all("SELECT DISTINCT a.vehicle_id FROM trk_alerts a JOIN trk_vehicles v ON v.id = a.vehicle_id WHERE a.type = 'sos' AND a.ack_ts = 0 AND " . $ss[0], $ss[1]) as $x) { $sos[(int)$x['vehicle_id']] = 1; }
    foreach ($rows as $v) {
        $p = trk_public_vehicle($v);
        $p['agency'] = isset($ag[(int)$v['agency_id']]) ? $ag[(int)$v['agency_id']] : '';
        $p['sos'] = isset($sos[(int)$v['id']]) ? 1 : 0;
        $out[] = $p;
        $sum['total']++;
        $sum[$p['status']]++;
    }
    $sa = trk_scope_sql($u, 'v.agency_id');
    $open = q_one('SELECT COUNT(*) AS n, COALESCE(MAX(a.id),0) AS last_id FROM trk_alerts a JOIN trk_vehicles v ON v.id = a.vehicle_id
        WHERE a.ack_ts = 0 AND ' . $sa[0], $sa[1]);
    $setup = ($u['role'] === 'admin' && (int)$u['agency_id'] === 0 && file_exists(__DIR__ . '/../../setup.html')) ? 1 : 0;
    // System check is for national administrators only
    $sys = ($u['role'] === 'admin' && (int)$u['agency_id'] === 0) ? trk_system_check() : null;
    $em = trk_emergencies($u);
    ok(array('emergencies' => $em['open'], 'handled' => $em['handled'], 'system' => $sys, 'setup_file' => $setup, 'vehicles' => $out, 'summary' => $sum, 'open_alerts' => (int)$open['n'],
        'latest_alert_id' => (int)$open['last_id'], 'time' => time(), 'demo' => trk_demo_running() ? 1 : 0));
}

function trk_load_vehicle($u, $id) {
    $v = q_one('SELECT * FROM trk_vehicles WHERE id = ?', array((int)$id));
    if (!$v || !trk_can_see_vehicle($u, $v)) { fail('Vehicle not found', 404); }
    return $v;
}

function act_vehicle_get($u) {
    $v = trk_load_vehicle($u, arg('id', 0));
    $dayStart = strtotime('today');
    $st = trk_trip_stats(trk_positions($v['id'], $dayStart, 2147483647));
    unset($st['stops']);
    $st['trips'] = count(trk_trips_from_rows(trk_positions($v['id'], $dayStart, 2147483647), time()));
    // Driver's licence and the vehicle's papers, as words the card can show ('none' = no date recorded)
    $driver = null;
    if (isset($v['driver_id']) && (int)$v['driver_id'] > 0) {
        $d = q_one('SELECT license_expiry FROM trk_drivers WHERE id = ?', array((int)$v['driver_id']));
        if ($d) { $driver = array('license' => trk_doc_status($d['license_expiry'])); }
    }
    $papers = array();
    foreach (q_all("SELECT expiry FROM trk_documents WHERE owner_type = 'vehicle' AND owner_id = ? AND expiry > 0", array((int)$v['id'])) as $x) { $papers[] = trk_doc_status($x['expiry']); }
    $alerts = q_all('SELECT id, type, severity, message, ts, ack_ts FROM trk_alerts WHERE vehicle_id = ? ORDER BY ts DESC LIMIT 8', array((int)$v['id']));
    $trail = q_all('SELECT lat, lng FROM trk_positions WHERE vehicle_id = ? AND ts >= ? ORDER BY ts', array((int)$v['id'], time() - 1800));
    $tr = array();
    foreach (trk_downsample($trail, 150) as $t) { $tr[] = array((float)$t['lat'], (float)$t['lng']); }
    ok(array('driver' => $driver, 'papers' => $papers ? trk_worst($papers) : 'none', 'vehicle' => trk_public_vehicle($v), 'today' => $st, 'alerts' => $alerts, 'trail' => $tr));
}

function act_vehicle_save($u) {
    $u = trk_user('admin');
    $id = (int)arg('id', 0);
    $plate = strtoupper(clean_str(arg('plate', ''), 30));
    if ($plate === '') { fail('Enter the plate number'); }
    $vt = (string)arg('vtype', 'car');
    if (!in_array($vt, trk_vtypes())) { $vt = 'other'; }
    $limit = max(0, min(250, (int)arg('speed_limit', 80)));
    $agency = (int)arg('agency_id', 0);
    if ((int)$u['agency_id'] !== 0) { $agency = (int)$u['agency_id']; }
    if ($agency > 0 && !q_val('SELECT id FROM trk_agencies WHERE id = ?', array($agency))) { fail('Agency not found'); }
    $label = clean_str(arg('label', ''), 80); $drv = clean_str(arg('driver_name', ''), 120);
    $phone = clean_str(arg('phone', ''), 30); $active = arg('active', 1) ? 1 : 0;

    $dup = q_val('SELECT id FROM trk_vehicles WHERE plate = ? AND id <> ?', array($plate, $id));
    if ($dup) { fail('A vehicle with this plate already exists'); }

    if ($id > 0) {
        $v = trk_load_vehicle($u, $id);
        // A vehicle with a profile driver keeps that driver's name and phone
        if (isset($v['driver_id']) && (int)$v['driver_id'] > 0) { $drv = $v['driver_name']; $phone = $v['phone']; }
        q('UPDATE trk_vehicles SET agency_id=?, plate=?, label=?, vtype=?, driver_name=?, phone=?, speed_limit=?, active=? WHERE id=?',
            array($agency, $plate, $label, $vt, $drv, $phone, $limit, $active, $id));
        // Another type can mean other zones: forget where it was, so no false crossing is raised
        if ($v['vtype'] !== $vt) { q('DELETE FROM trk_gf_state WHERE vehicle_id = ?', array($id)); }
        trk_audit($u, 'vehicle_edit', $plate);
        ok(array('id' => $id));
    }
    $code = '';
    for ($i = 0; $i < 20 && $code === ''; $i++) {
        $c = 'TRK-' . sprintf('%05d', mt_rand(1, 99999));
        if (!q_val('SELECT id FROM trk_vehicles WHERE device_code = ?', array($c))) { $code = $c; }
    }
    if ($code === '') { fail('Could not make a device code, try again', 500); }
    $key = bin2hex(random_bytes(12));
    q('INSERT INTO trk_vehicles (agency_id, plate, label, vtype, driver_name, phone, device_code, key_hash, speed_limit, active, created)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        array($agency, $plate, $label, $vt, $drv, $phone, $code, hash('sha256', $key), $limit, $active, time()));
    $nid = q_id();
    trk_audit($u, 'vehicle_add', $plate . ' ' . $code);
    // The key is shown ONE time. Only its hash is stored.
    ok(array('id' => $nid, 'device_code' => $code, 'device_key' => $key));
}

function act_vehicle_rekey($u) {
    $u = trk_user('admin');
    $v = trk_load_vehicle($u, arg('id', 0));
    $key = bin2hex(random_bytes(12));
    q('UPDATE trk_vehicles SET key_hash = ? WHERE id = ?', array(hash('sha256', $key), (int)$v['id']));
    trk_audit($u, 'vehicle_rekey', $v['plate']);
    ok(array('device_code' => $v['device_code'], 'device_key' => $key));
}

function act_vehicle_delete($u) {
    $u = trk_user('admin');
    $v = trk_load_vehicle($u, arg('id', 0));
    $i = (int)$v['id'];
    q('DELETE FROM trk_positions WHERE vehicle_id = ?', array($i));
    try { q('DELETE FROM trk_sens WHERE vehicle_id = ?', array($i)); q('DELETE FROM trk_shares WHERE vehicle_id = ?', array($i)); } catch (Exception $e) { }
    q('DELETE FROM trk_alerts WHERE vehicle_id = ?', array($i));
    q('DELETE FROM trk_gf_state WHERE vehicle_id = ?', array($i));
    try { q("DELETE FROM trk_documents WHERE owner_type = 'vehicle' AND owner_id = ?", array($i)); } catch (Exception $e) { }
    q('DELETE FROM trk_vehicles WHERE id = ?', array($i));
    trk_audit($u, 'vehicle_delete', $v['plate']);
    ok(true);
}

// Passes every row on, and keeps the ones trk_downsample() would keep from the whole list.
function trk_history_pick($rows, $total, $max, &$out) {
    $step = $total > $max ? ($total - 1) / ($max - 1) : 1;
    $i = 0; $k = 0; $last = null; $lastKept = false;
    foreach ($rows as $p) {
        $lastKept = $total <= $max || ($k < $max && $i === (int)round($k * $step));
        if ($lastKept) { $out[] = trk_history_point($p); $k++; }
        $i++; $last = $p;
        yield $p;
    }
    if ($last !== null && !$lastKept) { $out[] = trk_history_point($last); }   // points arrived while reading
}
function trk_history_point($p) { return array((int)$p['ts'], (float)$p['lat'], (float)$p['lng'], (float)$p['speed'], (int)$p['heading']); }

function act_history($u) {
    $v = trk_load_vehicle($u, arg('id', 0));
    $r = trk_range();
    if ($r[1] - $r[0] > 31 * 86400) { fail('Choose at most 31 days'); }
    // All points go into the numbers; at most 2500 of them (evenly spread, first and last kept) are sent for the map
    $total = (int)q_val('SELECT COUNT(*) FROM trk_positions WHERE vehicle_id = ? AND ts >= ? AND ts <= ?', array((int)$v['id'], $r[0], $r[1]));
    $pts = array();
    $st = trk_trip_stats(trk_history_pick(trk_positions($v['id'], $r[0], $r[1], 'ts, lat, lng, speed, heading'), $total, 2500, $pts));
    trk_audit_view($u, 'view_route', $v['plate'] . ' ' . date('Y-m-d H:i', $r[0]) . ' to ' . date('Y-m-d H:i', $r[1]));
    $al = q_all('SELECT id, type, severity, message, ts, lat, lng FROM trk_alerts WHERE vehicle_id = ? AND ts >= ? AND ts <= ? ORDER BY ts LIMIT 200',
        array((int)$v['id'], $r[0], $r[1]));
    // The period as trips, oldest first. A trip ends after 5 minutes of standing still. Place names only from zones.
    $trips = trk_trips($v, $r[0], $r[1], 201);
    $more = count($trips) > 200;
    ok(array('vehicle' => trk_public_vehicle($v), 'from' => $r[0], 'to' => $r[1], 'points' => $pts, 'stats' => $st, 'alerts' => $al,
        'trips' => array_reverse(array_slice($trips, 0, 200)), 'more_trips' => $more));
}

function act_report($u) {
    $r = trk_range();
    if ($r[1] - $r[0] > 31 * 86400) { fail('Choose at most 31 days'); }
    trk_audit_view($u, 'view_report', date('Y-m-d', $r[0]) . ' to ' . date('Y-m-d', $r[1]));
    require_once __DIR__ . '/../lib/report_more.php';
    ok(trk_report_extra(trk_report_data($u, $r[0], $r[1]), $r[0], $r[1], (bool)arg('compare', 0)));
}
