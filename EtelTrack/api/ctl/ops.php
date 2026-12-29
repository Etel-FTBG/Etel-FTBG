<?php
// ============================================================
// ETEL TRACK - alerts, zones (geofences), demo fleet
// ============================================================

require_once __DIR__ . '/../lib/demo.php';
require_once __DIR__ . '/fleet.php';
require_once __DIR__ . '/../lib/alerts.php';

function act_alerts_list($u) {
    $sc = trk_scope_sql($u, 'v.agency_id');
    $where = array($sc[0]); $args = $sc[1];
    if (arg('status', 'open') === 'open') { $where[] = 'a.ack_ts = 0'; }
    $type = clean_str(arg('type', ''), 20);
    if ($type !== '') { $where[] = 'a.type = ?'; $args[] = $type; }
    $vid = (int)arg('vehicle_id', 0);
    if ($vid > 0) { $where[] = 'a.vehicle_id = ?'; $args[] = $vid; }
    if (arg('grouped', '')) { ok(trk_alert_groups($where, $args)); }
    $since = arg('since_id', null);   // the open page asks: what is new since the last alert I saw? Emergencies first.
    if ($since !== null) { $where[] = 'a.id > ?'; $args[] = (int)$since; }
    $order = $since !== null ? "CASE WHEN a.severity = 'critical' THEN 0 ELSE 1 END, a.id DESC" : 'a.ts DESC, a.id DESC';
    $lim = max(1, min(300, (int)arg('limit', 100)));
    $rows = q_all('SELECT a.id, a.vehicle_id, a.type, a.severity, a.message, a.lat, a.lng, a.ts, a.ack_by, a.ack_ts, v.plate, v.label
        FROM trk_alerts a JOIN trk_vehicles v ON v.id = a.vehicle_id WHERE ' . implode(' AND ', $where) . ' ORDER BY ' . $order . ' LIMIT ' . $lim, $args);
    ok(array('alerts' => $rows));
}

// Take one alert ({id}), mark the alerts of one line ({ids}), or mark everything as seen.
// An emergency is only ever taken one at a time, by its own id: the first person wins.
function act_alert_ack($u) {
    $u = trk_user('officer');
    $sc = trk_scope_sql($u, 'v.agency_id');
    $id = (int)arg('id', 0);
    $one = 'SELECT a.id, a.type, a.severity, a.ack_ts, a.ack_by, v.plate FROM trk_alerts a JOIN trk_vehicles v ON v.id = a.vehicle_id WHERE a.id = ? AND ' . $sc[0];
    if ($id > 0) {
        $a = q_one($one, array_merge(array($id), $sc[1]));
        if (!$a) { fail('Alert not found', 404); }
        $mine = q('UPDATE trk_alerts SET ack_ts = ?, ack_by = ? WHERE id = ? AND ack_ts = 0', array(time(), $u['name'], $id))->rowCount() === 1;
        if ($mine) {
            if ($a['type'] === 'sos') { trk_audit($u, 'emergency_handle', $a['plate'] . ' alert ' . $id); }
            elseif ($a['type'] === 'breach') { trk_audit($u, 'breach_handle', $a['plate'] . ' alert ' . $id); }
            else { trk_audit($u, 'alert_ack', 'Alert ' . $id); }
        }
        $a = q_one($one, array_merge(array($id), $sc[1]));
        ok(array('mine' => $mine, 'ack_by' => $a['ack_by'], 'ack_ts' => (int)$a['ack_ts']));
    }
    $ids = arg('ids', null);
    if (is_array($ids)) {
        $n = 0;
        foreach (array_slice($ids, 0, 3000) as $x) {
            $a = q_one($one, array_merge(array((int)$x), $sc[1]));
            if (!$a || $a['type'] === 'sos' || ($a['type'] === 'breach' && $a['severity'] === 'critical')) { continue; }
            $n += q('UPDATE trk_alerts SET ack_ts = ?, ack_by = ? WHERE id = ? AND ack_ts = 0', array(time(), $u['name'], (int)$x))->rowCount();
        }
        if ($n) { trk_audit($u, 'alert_ack', $n . ' alerts'); }
        ok(array('count' => $n));
    }
    // everything open in my scope, except emergencies
    $rows = q_all("SELECT a.id FROM trk_alerts a JOIN trk_vehicles v ON v.id = a.vehicle_id WHERE a.ack_ts = 0 AND a.type <> 'sos' AND NOT (a.type = 'breach' AND a.severity = 'critical') AND " . $sc[0], $sc[1]);
    foreach ($rows as $r) { q('UPDATE trk_alerts SET ack_ts = ?, ack_by = ? WHERE id = ? AND ack_ts = 0', array(time(), $u['name'], (int)$r['id'])); }
    trk_audit($u, 'alert_ack_all', count($rows) . ' alerts');
    ok(array('count' => count($rows)));
}

// Engine start / stop alarm of one vehicle: 0 = off, 1 = always, 2 = only between two hours.
function act_vehicle_alarm_save($u) {
    $u = trk_user('admin');
    trk_ensure_profile();
    $v = trk_load_vehicle($u, arg('id', 0));
    $mode = (int)arg('engine_alarm', 0);
    if (!in_array($mode, array(0, 1, 2), true)) { $mode = 0; }
    $from = max(0, min(23, (int)arg('engine_from', $v['engine_from']))); $to = max(0, min(23, (int)arg('engine_to', $v['engine_to'])));
    q('UPDATE trk_vehicles SET engine_alarm = ?, engine_from = ?, engine_to = ? WHERE id = ?', array($mode, $from, $to, (int)$v['id']));
    trk_audit($u, 'vehicle_alarm', $v['plate'] . ' engine alarm ' . array('off', 'always', $from . '-' . $to . ' h')[$mode]);
    ok(true);
}

function act_geo_list($u) {
    trk_ensure_profile();
    $sc = trk_scope_sql($u, 'agency_id');
    $rows = q_all('SELECT * FROM trk_geofences WHERE (' . $sc[0] . ' OR agency_id = 0) ORDER BY name', $sc[1]);
    $out = array();
    foreach ($rows as $g) {
        $out[] = array('id' => (int)$g['id'], 'agency_id' => (int)$g['agency_id'], 'name' => $g['name'], 'shape' => $g['shape'],
            'data' => json_decode($g['data'], true), 'rule' => $g['rule'], 'vtypes' => $g['vtypes'] === '' ? array() : explode(',', $g['vtypes']), 'escalate_min' => (int)$g['escalate_min'], 'active' => (int)$g['active'], 'is_demo' => (int)$g['is_demo']);
    }
    ok(array('zones' => $out));
}

function act_geo_save($u) {
    $u = trk_user('officer');
    trk_ensure_profile();
    $id = (int)arg('id', 0);
    $name = clean_str(arg('name', ''), 120);
    if ($name === '') { fail('Give the zone a name'); }
    $shape = arg('shape', 'circle') === 'polygon' ? 'polygon' : 'circle';
    $rule = (string)arg('rule', 'both');
    if (!in_array($rule, array('enter', 'exit', 'both'))) { $rule = 'both'; }
    $d = arg('data', array());
    if (is_string($d)) { $d = json_decode($d, true); }
    if (!is_array($d)) { fail('Zone shape is missing'); }
    if ($shape === 'circle') {
        $lat = isset($d['lat']) ? (float)$d['lat'] : 0; $lng = isset($d['lng']) ? (float)$d['lng'] : 0;
        $r = isset($d['r']) ? (float)$d['r'] : 0;
        if ($lat < -90 || $lat > 90 || $lng < -180 || $lng > 180 || $r < 20 || $r > 100000) { fail('Circle needs a centre and a radius of 20 m to 100 km'); }
        $data = array('lat' => $lat, 'lng' => $lng, 'r' => $r);
    } else {
        $pts = array();
        $src = isset($d['points']) && is_array($d['points']) ? $d['points'] : array();
        foreach ($src as $p) {
            if (!is_array($p) || count($p) < 2) { continue; }
            $la = (float)$p[0]; $lo = (float)$p[1];
            if ($la < -90 || $la > 90 || $lo < -180 || $lo > 180) { continue; }
            $pts[] = array($la, $lo);
        }
        if (count($pts) < 3 || count($pts) > 80) { fail('A polygon needs 3 to 80 corners'); }
        $data = array('points' => $pts);
    }
    $agency = (int)arg('agency_id', 0);
    if ((int)$u['agency_id'] !== 0) { $agency = (int)$u['agency_id']; }
    $active = arg('active', 1) ? 1 : 0;
    // Vehicle types: not sent = keep as it is; empty list = every vehicle
    $vt = arg('vtypes', null);
    $types = null;
    if (is_array($vt)) {
        foreach ($vt as $x) { if (!in_array($x, trk_vtypes(), true)) { fail('Unknown vehicle type'); } }
        $types = implode(',', array_values(array_intersect(trk_vtypes(), $vt)));
    }
    // "Warn again" after so many minutes outside (0 = no; only for zones that alert on leaving). Not sent = keep.
    $esc = arg('escalate_min', null);
    if ($esc !== null) { $esc = in_array((int)$esc, array(0, 5, 10, 15, 30), true) ? (int)$esc : 0; }
    if ($rule === 'enter') { $esc = 0; }
    if ($id > 0) {
        $g = q_one('SELECT * FROM trk_geofences WHERE id = ?', array($id));
        if (!$g || ((int)$u['agency_id'] !== 0 && (int)$g['agency_id'] !== (int)$u['agency_id'])) { fail('Zone not found', 404); }
        q('UPDATE trk_geofences SET agency_id=?, name=?, shape=?, data=?, rule=?, active=?, vtypes=?, escalate_min=? WHERE id=?',
            array($agency, $name, $shape, json_encode($data), $rule, $active, $types === null ? $g['vtypes'] : $types, $esc === null ? (int)$g['escalate_min'] : $esc, $id));
        q('DELETE FROM trk_gf_state WHERE geofence_id = ?', array($id));
        trk_audit($u, 'zone_edit', $name);
        ok(array('id' => $id));
    }
    q('INSERT INTO trk_geofences (agency_id, name, shape, data, rule, active, created, vtypes, escalate_min) VALUES (?,?,?,?,?,?,?,?,?)',
        array($agency, $name, $shape, json_encode($data), $rule, $active, time(), (string)$types, (int)$esc));
    $nid = q_id();
    trk_audit($u, 'zone_add', $name);
    ok(array('id' => $nid));
}

function act_geo_delete($u) {
    $u = trk_user('officer');
    $id = (int)arg('id', 0);
    $g = q_one('SELECT * FROM trk_geofences WHERE id = ?', array($id));
    if (!$g || ((int)$u['agency_id'] !== 0 && (int)$g['agency_id'] !== (int)$u['agency_id'])) { fail('Zone not found', 404); }
    q('DELETE FROM trk_gf_state WHERE geofence_id = ?', array($id));
    q('DELETE FROM trk_geofences WHERE id = ?', array($id));
    trk_audit($u, 'zone_delete', $g['name']);
    ok(true);
}

function act_demo_start($u) {
    $u = trk_user('admin');
    if ((int)$u['agency_id'] !== 0) { fail('Only a national admin can start the demo', 403); }
    $n = trk_demo_start();
    if ($n === 0) { fail('The demo fleet is already running'); }
    trk_audit($u, 'demo_start', $n . ' demo vehicles');
    ok(array('vehicles' => $n));
}

function act_demo_stop($u) {
    $u = trk_user('admin');
    if ((int)$u['agency_id'] !== 0) { fail('Only a national admin can stop the demo', 403); }
    $n = trk_demo_stop();
    trk_audit($u, 'demo_stop', $n . ' demo vehicles removed');
    ok(array('removed' => $n));
}
