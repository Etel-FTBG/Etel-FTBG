<?php
// ============================================================
// ETEL TRACK - live fleet, vehicles, history, reports
// ============================================================

require_once __DIR__ . '/../lib/demo.php';

function trk_vtypes() { return array('car', 'bus', 'truck', 'ambulance', 'motorbike', 'other'); }

function act_fleet_live($u) {
    if (trk_demo_running()) { trk_demo_tick(); }
    trk_check_offline();
    $sc = trk_scope_sql($u, 'agency_id');
    $rows = q_all('SELECT * FROM trk_vehicles WHERE active = 1 AND ' . $sc[0] . ' ORDER BY plate', $sc[1]);
    $out = array();
    $sum = array('total' => 0, 'moving' => 0, 'idle' => 0, 'parked' => 0, 'offline' => 0, 'never' => 0);
    foreach ($rows as $v) {
        $p = trk_public_vehicle($v);
        $out[] = $p;
        $sum['total']++;
        $sum[$p['status']]++;
    }
    $sa = trk_scope_sql($u, 'v.agency_id');
    $open = q_one('SELECT COUNT(*) AS n, COALESCE(MAX(a.id),0) AS last_id FROM trk_alerts a JOIN trk_vehicles v ON v.id = a.vehicle_id
        WHERE a.ack_ts = 0 AND ' . $sa[0], $sa[1]);
    ok(array('vehicles' => $out, 'summary' => $sum, 'open_alerts' => (int)$open['n'],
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
    $rows = q_all('SELECT ts, lat, lng, speed FROM trk_positions WHERE vehicle_id = ? AND ts >= ? ORDER BY ts LIMIT 30000',
        array((int)$v['id'], $dayStart));
    $st = trk_trip_stats($rows);
    unset($st['stops']);
    $alerts = q_all('SELECT id, type, severity, message, ts, ack_ts FROM trk_alerts WHERE vehicle_id = ? ORDER BY ts DESC LIMIT 8', array((int)$v['id']));
    $trail = q_all('SELECT lat, lng FROM trk_positions WHERE vehicle_id = ? AND ts >= ? ORDER BY ts', array((int)$v['id'], time() - 1800));
    $tr = array();
    foreach (trk_downsample($trail, 150) as $t) { $tr[] = array((float)$t['lat'], (float)$t['lng']); }
    ok(array('vehicle' => trk_public_vehicle($v), 'today' => $st, 'alerts' => $alerts, 'trail' => $tr));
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
    q('DELETE FROM trk_alerts WHERE vehicle_id = ?', array($i));
    q('DELETE FROM trk_gf_state WHERE vehicle_id = ?', array($i));
    try { q("DELETE FROM trk_documents WHERE owner_type = 'vehicle' AND owner_id = ?", array($i)); } catch (Exception $e) { }
    q('DELETE FROM trk_vehicles WHERE id = ?', array($i));
    trk_audit($u, 'vehicle_delete', $v['plate']);
    ok(true);
}

function trk_range() {
    $to = (int)arg('to', 0); $from = (int)arg('from', 0);
    if ($to <= 0 || $to > time() + 3600) { $to = time(); }
    if ($from <= 0) { $from = $to - 86400; }
    if ($from >= $to) { fail('The start must be before the end'); }
    return array($from, $to);
}

function act_history($u) {
    $v = trk_load_vehicle($u, arg('id', 0));
    $r = trk_range();
    if ($r[1] - $r[0] > 31 * 86400) { fail('Choose at most 31 days'); }
    $rows = q_all('SELECT ts, lat, lng, speed, heading, ign FROM trk_positions WHERE vehicle_id = ? AND ts >= ? AND ts <= ? ORDER BY ts LIMIT 40000',
        array((int)$v['id'], $r[0], $r[1]));
    $st = trk_trip_stats($rows);
    $pts = array();
    foreach (trk_downsample($rows, 2500) as $p) {
        $pts[] = array((int)$p['ts'], (float)$p['lat'], (float)$p['lng'], (float)$p['speed'], (int)$p['heading']);
    }
    $al = q_all('SELECT id, type, severity, message, ts, lat, lng FROM trk_alerts WHERE vehicle_id = ? AND ts >= ? AND ts <= ? ORDER BY ts LIMIT 200',
        array((int)$v['id'], $r[0], $r[1]));
    ok(array('vehicle' => trk_public_vehicle($v), 'from' => $r[0], 'to' => $r[1], 'points' => $pts, 'stats' => $st, 'alerts' => $al));
}

function act_report($u) {
    $r = trk_range();
    if ($r[1] - $r[0] > 31 * 86400) { fail('Choose at most 31 days'); }
    $sc = trk_scope_sql($u, 'agency_id');
    $vs = q_all('SELECT * FROM trk_vehicles WHERE active = 1 AND ' . $sc[0] . ' ORDER BY plate', $sc[1]);
    $ag = array();
    foreach (q_all('SELECT id, name FROM trk_agencies') as $a) { $ag[(int)$a['id']] = $a['name']; }
    $rows = array(); $tot = array('distance_km' => 0, 'alerts' => 0, 'moving_sec' => 0);
    foreach ($vs as $v) {
        $pos = q_all('SELECT ts, lat, lng, speed FROM trk_positions WHERE vehicle_id = ? AND ts >= ? AND ts <= ? ORDER BY ts LIMIT 40000',
            array((int)$v['id'], $r[0], $r[1]));
        $st = trk_trip_stats($pos);
        $n = (int)q_val('SELECT COUNT(*) FROM trk_alerts WHERE vehicle_id = ? AND ts >= ? AND ts <= ?', array((int)$v['id'], $r[0], $r[1]));
        $sp = (int)q_val("SELECT COUNT(*) FROM trk_alerts WHERE vehicle_id = ? AND type = 'speed' AND ts >= ? AND ts <= ?", array((int)$v['id'], $r[0], $r[1]));
        $rows[] = array('id' => (int)$v['id'], 'plate' => $v['plate'], 'label' => $v['label'], 'vtype' => $v['vtype'],
            'agency' => isset($ag[(int)$v['agency_id']]) ? $ag[(int)$v['agency_id']] : '-',
            'distance_km' => $st['distance_km'], 'max_speed' => $st['max_speed'], 'moving_sec' => $st['moving_sec'],
            'stops' => count($st['stops']), 'alerts' => $n, 'speeding' => $sp, 'points' => $st['points']);
        $tot['distance_km'] += $st['distance_km']; $tot['alerts'] += $n; $tot['moving_sec'] += $st['moving_sec'];
    }
    $tot['distance_km'] = round($tot['distance_km'], 1);
    ok(array('from' => $r[0], 'to' => $r[1], 'rows' => $rows, 'totals' => $tot));
}
