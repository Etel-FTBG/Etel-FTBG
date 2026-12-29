<?php
// ============================================================
// ETEL TRACK - profiles: drivers, vehicle profile, documents
// (insurance, licence ... with expiry). Phase 1.
// ============================================================

require_once __DIR__ . '/../lib/schema.php';
require_once __DIR__ . '/../lib/geo.php';

function trk_doc_types($owner) {
    return $owner === 'driver'
        ? array('medical', 'training', 'id_card', 'permit', 'other')
        : array('insurance', 'registration', 'inspection', 'road_tax', 'permit', 'other');
}

// ok = more than 30 days left, soon = 30 days or less, expired, none = no expiry date
function trk_doc_status($expiry) {
    $expiry = (int)$expiry;
    if ($expiry <= 0) { return 'none'; }
    $now = time();
    if ($expiry < $now) { return 'expired'; }
    if ($expiry < $now + 30 * 86400) { return 'soon'; }
    return 'ok';
}

function trk_worst($list) {
    $rank = array('none' => 0, 'ok' => 1, 'soon' => 2, 'expired' => 3);
    $w = 'none';
    foreach ($list as $s) { if ($rank[$s] > $rank[$w]) { $w = $s; } }
    return $w;
}

function trk_photo_clean($s) {
    $s = (string)$s;
    if ($s === '') { return ''; }
    if (strlen($s) > 150000) { fail('The photo is too big. Choose a smaller picture.'); }
    if (!preg_match('#^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$#', $s)) { fail('The photo must be a JPEG, PNG or WebP picture'); }
    return $s;
}

function trk_driver_in_scope($u, $d) {
    return (int)$u['agency_id'] === 0 || (int)$u['agency_id'] === (int)$d['agency_id'];
}

function trk_load_driver($u, $id) {
    $d = q_one('SELECT * FROM trk_drivers WHERE id = ?', array((int)$id));
    if (!$d || !trk_driver_in_scope($u, $d)) { fail('Driver not found', 404); }
    return $d;
}

function trk_public_driver($d, $withPhoto) {
    $o = array(
        'id' => (int)$d['id'], 'agency_id' => (int)$d['agency_id'], 'name' => $d['name'], 'phone' => $d['phone'],
        'etel_id' => $d['etel_id'], 'national_id' => $d['national_id'], 'license_no' => $d['license_no'],
        'license_class' => $d['license_class'], 'license_expiry' => (int)$d['license_expiry'],
        'license_status' => trk_doc_status($d['license_expiry']),
        'emergency_name' => $d['emergency_name'], 'emergency_phone' => $d['emergency_phone'],
        'address' => $d['address'], 'notes' => $d['notes'], 'active' => (int)$d['active'], 'is_demo' => (int)$d['is_demo'],
        'has_photo' => (isset($d['photo']) && $d['photo'] !== null && $d['photo'] !== '') ? 1 : 0
    );
    if ($withPhoto) { $o['photo'] = $o['has_photo'] ? $d['photo'] : ''; }
    return $o;
}

function trk_docs_of($type, $id) {
    $rows = q_all('SELECT id, doc_type, number, issued, expiry, note FROM trk_documents WHERE owner_type = ? AND owner_id = ? ORDER BY expiry = 0, expiry', array($type, (int)$id));
    $out = array();
    foreach ($rows as $r) {
        $out[] = array('id' => (int)$r['id'], 'doc_type' => $r['doc_type'], 'number' => $r['number'], 'issued' => (int)$r['issued'],
            'expiry' => (int)$r['expiry'], 'note' => $r['note'], 'status' => trk_doc_status($r['expiry']));
    }
    return $out;
}

// Distance, top speed, speeding count and open alerts of a vehicle over the last N days
function trk_vehicle_stats($vid, $days) {
    $from = time() - $days * 86400;
    $st = trk_trip_stats(trk_positions($vid, $from, 2147483647));
    return array('days' => $days, 'distance_km' => $st['distance_km'], 'max_speed' => $st['max_speed'], 'moving_sec' => $st['moving_sec'],
        'stops' => count($st['stops']),
        'speeding' => (int)q_val("SELECT COUNT(*) FROM trk_alerts WHERE vehicle_id = ? AND type = 'speed' AND ts >= ?", array((int)$vid, $from)),
        'open_alerts' => (int)q_val('SELECT COUNT(*) FROM trk_alerts WHERE vehicle_id = ? AND ack_ts = 0', array((int)$vid)));
}

// ---------------- drivers ----------------

function act_drivers_list($u) {
    trk_ensure_profile();
    $sc = trk_scope_sql($u, 'd.agency_id');
    $rows = q_all("SELECT d.*, v.id AS veh_id, v.plate AS veh_plate, v.label AS veh_label FROM trk_drivers d
        LEFT JOIN trk_vehicles v ON v.driver_id = d.id WHERE " . $sc[0] . ' ORDER BY d.name', $sc[1]);
    $docs = array();
    foreach (q_all("SELECT owner_id, expiry FROM trk_documents WHERE owner_type = 'driver' AND expiry > 0") as $r) {
        $docs[(int)$r['owner_id']][] = trk_doc_status($r['expiry']);
    }
    $out = array();
    foreach ($rows as $d) {
        $p = trk_public_driver($d, false);
        $all = isset($docs[(int)$d['id']]) ? $docs[(int)$d['id']] : array();
        $all[] = $p['license_status'];
        $p['docs_status'] = trk_worst($all);
        $p['vehicle_id'] = $d['veh_id'] ? (int)$d['veh_id'] : 0;
        $p['plate'] = $d['veh_plate'] ? $d['veh_plate'] : '';
        $p['vehicle_label'] = $d['veh_label'] ? $d['veh_label'] : '';
        $out[] = $p;
    }
    ok(array('drivers' => $out));
}

function act_driver_get($u) {
    trk_ensure_profile();
    $d = trk_load_driver($u, arg('id', 0));
    trk_audit_view($u, 'view_driver', $d['name']);   // personal data: who looked
    $v = q_one('SELECT * FROM trk_vehicles WHERE driver_id = ?', array((int)$d['id']));
    $res = array('driver' => trk_public_driver($d, true), 'docs' => trk_docs_of('driver', $d['id']),
        'vehicle' => null, 'stats' => null, 'alerts' => array());
    if ($v) {
        $res['vehicle'] = trk_public_vehicle($v);
        $res['stats'] = trk_vehicle_stats($v['id'], 7);
        $res['alerts'] = q_all('SELECT id, type, severity, message, ts, ack_ts FROM trk_alerts WHERE vehicle_id = ? ORDER BY ts DESC LIMIT 10', array((int)$v['id']));
    }
    ok($res);
}

// Put the driver in a vehicle (0 = no vehicle). A vehicle has one driver, a driver one vehicle.
function trk_assign_driver($u, $driver, $vehicleId) {
    $did = (int)$driver['id'];
    q("UPDATE trk_vehicles SET driver_id = 0, driver_name = '', phone = '' WHERE driver_id = ? AND id <> ?", array($did, (int)$vehicleId));
    if ($vehicleId <= 0) { return; }
    $v = q_one('SELECT * FROM trk_vehicles WHERE id = ?', array((int)$vehicleId));
    if (!$v || !trk_can_see_vehicle($u, $v)) { fail('Vehicle not found', 404); }
    if ((int)$driver['agency_id'] !== 0 && (int)$v['agency_id'] !== (int)$driver['agency_id']) { fail('This vehicle belongs to another agency'); }
    q('UPDATE trk_vehicles SET driver_id = ?, driver_name = ?, phone = ? WHERE id = ?',
        array($did, $driver['name'], $driver['phone'], (int)$vehicleId));
}

function act_driver_save($u) {
    trk_ensure_profile();
    $u = trk_user('admin');
    $id = (int)arg('id', 0);
    $name = clean_str(arg('name', ''), 120);
    if ($name === '') { fail('Enter the driver name'); }
    $agency = (int)arg('agency_id', 0);
    if ((int)$u['agency_id'] !== 0) { $agency = (int)$u['agency_id']; }
    if ($agency > 0 && !q_val('SELECT id FROM trk_agencies WHERE id = ?', array($agency))) { fail('Agency not found'); }
    $etel = clean_str(arg('etel_id', ''), 40);
    if ($etel !== '' && !preg_match('/^[A-Za-z0-9\-]+$/', $etel)) { fail('EtelID can only have letters, numbers and dashes'); }
    $lic = (int)arg('license_expiry', 0);
    if ($lic < 0 || $lic > time() + 40 * 365 * 86400) { fail('Licence expiry date is not valid'); }
    $f = array($agency, $name, clean_str(arg('phone', ''), 30), $etel, clean_str(arg('national_id', ''), 40),
        clean_str(arg('license_no', ''), 40), clean_str(arg('license_class', ''), 20), $lic,
        clean_str(arg('emergency_name', ''), 120), clean_str(arg('emergency_phone', ''), 30),
        clean_str(arg('address', ''), 160), clean_str(arg('notes', ''), 400), arg('active', 1) ? 1 : 0);
    $b = body();
    $setPhoto = array_key_exists('photo', $b) && $b['photo'] !== null;
    $photo = $setPhoto ? trk_photo_clean($b['photo']) : '';

    if ($id > 0) {
        $old = trk_load_driver($u, $id);
        q('UPDATE trk_drivers SET agency_id=?, name=?, phone=?, etel_id=?, national_id=?, license_no=?, license_class=?, license_expiry=?,
            emergency_name=?, emergency_phone=?, address=?, notes=?, active=? WHERE id=?', array_merge($f, array($id)));
        if ($setPhoto) { q('UPDATE trk_drivers SET photo = ? WHERE id = ?', array($photo === '' ? null : $photo, $id)); }
        trk_audit($u, 'driver_edit', $name);
    } else {
        q('INSERT INTO trk_drivers (agency_id, name, phone, etel_id, national_id, license_no, license_class, license_expiry,
            emergency_name, emergency_phone, address, notes, active, created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', array_merge($f, array(time())));
        $id = q_id();
        if ($setPhoto && $photo !== '') { q('UPDATE trk_drivers SET photo = ? WHERE id = ?', array($photo, $id)); }
        trk_audit($u, 'driver_add', $name);
    }
    if (array_key_exists('vehicle_id', $b)) {
        $drv = q_one('SELECT * FROM trk_drivers WHERE id = ?', array($id));
        trk_assign_driver($u, $drv, (int)$b['vehicle_id']);
    } else {
        // keep the name and phone on the vehicle in step with the driver
        q('UPDATE trk_vehicles SET driver_name = ?, phone = ? WHERE driver_id = ?', array($name, $f[2], $id));
    }
    ok(array('id' => $id));
}

function act_driver_delete($u) {
    trk_ensure_profile();
    $u = trk_user('admin');
    $d = trk_load_driver($u, arg('id', 0));
    $id = (int)$d['id'];
    q("UPDATE trk_vehicles SET driver_id = 0, driver_name = '', phone = '' WHERE driver_id = ?", array($id));
    q("DELETE FROM trk_documents WHERE owner_type = 'driver' AND owner_id = ?", array($id));
    q('DELETE FROM trk_drivers WHERE id = ?', array($id));
    trk_audit($u, 'driver_delete', $d['name']);
    ok(true);
}

// ---------------- vehicle profile ----------------

function act_vehicle_profile($u) {
    trk_ensure_profile();
    $v = q_one('SELECT * FROM trk_vehicles WHERE id = ?', array((int)arg('id', 0)));
    if (!$v || !trk_can_see_vehicle($u, $v)) { fail('Vehicle not found', 404); }
    $pv = trk_public_vehicle($v);
    $pv['make'] = $v['make']; $pv['model'] = $v['model']; $pv['year'] = (int)$v['year']; $pv['color'] = $v['color'];
    $pv['vin'] = $v['vin']; $pv['fuel'] = $v['fuel']; $pv['seats'] = (int)$v['seats'];
    $pv['imei'] = $v['imei']; $pv['temp_max'] = (int)$v['temp_max'];
    $pv['engine_alarm'] = (int)$v['engine_alarm']; $pv['engine_from'] = (int)$v['engine_from']; $pv['engine_to'] = (int)$v['engine_to'];
    $pv['photo'] = ($v['photo'] !== null && $v['photo'] !== '') ? $v['photo'] : '';
    $agName = $v['agency_id'] > 0 ? q_val('SELECT name FROM trk_agencies WHERE id = ?', array((int)$v['agency_id'])) : '';
    $drv = null;
    if ((int)$v['driver_id'] > 0) {
        $d = q_one('SELECT * FROM trk_drivers WHERE id = ?', array((int)$v['driver_id']));
        if ($d) { $drv = trk_public_driver($d, true); }
    }
    ok(array('vehicle' => $pv, 'agency_name' => $agName ? $agName : '', 'driver' => $drv, 'docs' => trk_docs_of('vehicle', $v['id']),
        'stats' => trk_vehicle_stats($v['id'], 7),
        'alerts' => q_all('SELECT id, type, severity, message, ts, ack_ts FROM trk_alerts WHERE vehicle_id = ? ORDER BY ts DESC LIMIT 10', array((int)$v['id']))));
}

function act_vehicle_profile_save($u) {
    trk_ensure_profile();
    $u = trk_user('admin');
    $v = q_one('SELECT * FROM trk_vehicles WHERE id = ?', array((int)arg('id', 0)));
    if (!$v || !trk_can_see_vehicle($u, $v)) { fail('Vehicle not found', 404); }
    $year = (int)arg('year', 0);
    if ($year !== 0 && ($year < 1950 || $year > (int)date('Y') + 1)) { fail('Year is not valid'); }
    $seats = max(0, min(200, (int)arg('seats', 0)));
    $fuel = (string)arg('fuel', '');
    if (!in_array($fuel, array('', 'petrol', 'diesel', 'electric', 'hybrid', 'other'))) { $fuel = ''; }
    q('UPDATE trk_vehicles SET make=?, model=?, year=?, color=?, vin=?, fuel=?, seats=? WHERE id=?',
        array(clean_str(arg('make', ''), 40), clean_str(arg('model', ''), 40), $year, clean_str(arg('color', ''), 30),
            strtoupper(clean_str(arg('vin', ''), 30)), $fuel, $seats, (int)$v['id']));
    // Tracker ID (IMEI) for other brands through Traccar, and the temperature limit (0 = off)
    $imei = preg_replace('/[^A-Za-z0-9_-]/', '', clean_str(arg('imei', ''), 40));
    if ($imei !== '' && q_val('SELECT id FROM trk_vehicles WHERE imei = ? AND id <> ?', array($imei, (int)$v['id']))) { fail('Another vehicle already uses this tracker ID'); }
    q('UPDATE trk_vehicles SET imei = ?, temp_max = ? WHERE id = ?', array($imei, max(0, min(150, (int)arg('temp_max', 0))), (int)$v['id']));
    $b = body();
    if (array_key_exists('photo', $b) && $b['photo'] !== null) {
        $ph = trk_photo_clean($b['photo']);
        q('UPDATE trk_vehicles SET photo = ? WHERE id = ?', array($ph === '' ? null : $ph, (int)$v['id']));
    }
    if (array_key_exists('driver_id', $b)) {
        $did = (int)$b['driver_id'];
        if ($did > 0) {
            $d = trk_load_driver($u, $did);
            if ((int)$d['agency_id'] !== 0 && (int)$d['agency_id'] !== (int)$v['agency_id']) { fail('This driver belongs to another agency'); }
            q("UPDATE trk_vehicles SET driver_id = 0, driver_name = '', phone = '' WHERE driver_id = ? AND id <> ?", array($did, (int)$v['id']));
            q('UPDATE trk_vehicles SET driver_id = ?, driver_name = ?, phone = ? WHERE id = ?', array($did, $d['name'], $d['phone'], (int)$v['id']));
        } else {
            q("UPDATE trk_vehicles SET driver_id = 0, driver_name = '', phone = '' WHERE id = ?", array((int)$v['id']));
        }
    }
    trk_audit($u, 'vehicle_profile_edit', $v['plate']);
    ok(true);
}

// ---------------- documents ----------------

function trk_owner_check($u, $type, $id) {
    if ($type === 'vehicle') {
        $v = q_one('SELECT * FROM trk_vehicles WHERE id = ?', array((int)$id));
        if (!$v || !trk_can_see_vehicle($u, $v)) { fail('Vehicle not found', 404); }
        return $v['plate'];
    }
    if ($type === 'driver') { $d = trk_load_driver($u, $id); return $d['name']; }
    fail('Unknown owner', 400);
}

function act_doc_save($u) {
    trk_ensure_profile();
    $u = trk_user('admin');
    $type = (string)arg('owner_type', '');
    $oid = (int)arg('owner_id', 0);
    $who = trk_owner_check($u, $type, $oid);
    $dt = (string)arg('doc_type', 'other');
    if (!in_array($dt, trk_doc_types($type))) { $dt = 'other'; }
    $issued = max(0, (int)arg('issued', 0));
    $expiry = max(0, (int)arg('expiry', 0));
    if ($expiry > time() + 40 * 365 * 86400) { fail('Expiry date is not valid'); }
    if ($issued > 0 && $expiry > 0 && $expiry < $issued) { fail('The expiry date is before the issue date'); }
    $number = clean_str(arg('number', ''), 60);
    $note = clean_str(arg('note', ''), 200);
    $id = (int)arg('id', 0);
    if ($id > 0) {
        $row = q_one('SELECT id FROM trk_documents WHERE id = ? AND owner_type = ? AND owner_id = ?', array($id, $type, $oid));
        if (!$row) { fail('Document not found', 404); }
        q('UPDATE trk_documents SET doc_type=?, number=?, issued=?, expiry=?, note=? WHERE id=?', array($dt, $number, $issued, $expiry, $note, $id));
    } else {
        q('INSERT INTO trk_documents (owner_type, owner_id, doc_type, number, issued, expiry, note, created) VALUES (?,?,?,?,?,?,?,?)',
            array($type, $oid, $dt, $number, $issued, $expiry, $note, time()));
        $id = q_id();
    }
    trk_audit($u, 'doc_save', $dt . ' - ' . $who);
    ok(array('id' => $id));
}

function act_doc_delete($u) {
    trk_ensure_profile();
    $u = trk_user('admin');
    $d = q_one('SELECT * FROM trk_documents WHERE id = ?', array((int)arg('id', 0)));
    if (!$d) { fail('Document not found', 404); }
    $who = trk_owner_check($u, $d['owner_type'], $d['owner_id']);
    q('DELETE FROM trk_documents WHERE id = ?', array((int)$d['id']));
    trk_audit($u, 'doc_delete', $d['doc_type'] . ' - ' . $who);
    ok(true);
}

// Everything that is expired or ends within 30 days (documents and driver licences), worst first.
function act_docs_due($u) {
    trk_ensure_profile();
    $limit = time() + 30 * 86400;
    $out = array();
    $sd = trk_scope_sql($u, 'agency_id');
    foreach (q_all('SELECT id, name, license_expiry FROM trk_drivers WHERE active = 1 AND license_expiry > 0 AND license_expiry < ? AND ' . $sd[0],
        array_merge(array($limit), $sd[1])) as $r) {
        $out[] = array('owner_type' => 'driver', 'owner_id' => (int)$r['id'], 'owner' => $r['name'], 'doc_type' => 'licence',
            'expiry' => (int)$r['license_expiry'], 'status' => trk_doc_status($r['license_expiry']));
    }
    $rows = q_all("SELECT x.owner_type, x.owner_id, x.doc_type, x.expiry,
        CASE WHEN x.owner_type = 'vehicle' THEN v.plate ELSE d.name END AS owner,
        CASE WHEN x.owner_type = 'vehicle' THEN v.agency_id ELSE d.agency_id END AS ag
        FROM trk_documents x LEFT JOIN trk_vehicles v ON x.owner_type = 'vehicle' AND v.id = x.owner_id
        LEFT JOIN trk_drivers d ON x.owner_type = 'driver' AND d.id = x.owner_id
        WHERE x.expiry > 0 AND x.expiry < ? ORDER BY x.expiry LIMIT 300", array($limit));
    foreach ($rows as $r) {
        if ($r['owner'] === null) { continue; }
        if ((int)$u['agency_id'] !== 0 && (int)$r['ag'] !== (int)$u['agency_id']) { continue; }
        $out[] = array('owner_type' => $r['owner_type'], 'owner_id' => (int)$r['owner_id'], 'owner' => $r['owner'], 'doc_type' => $r['doc_type'],
            'expiry' => (int)$r['expiry'], 'status' => trk_doc_status($r['expiry']));
    }
    usort($out, function ($a, $b) { return $a['expiry'] - $b['expiry']; });
    ok(array('due' => array_slice($out, 0, 100)));
}
