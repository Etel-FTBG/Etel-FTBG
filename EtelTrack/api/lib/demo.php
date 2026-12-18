<?php
// ============================================================
// ETEL TRACK - DEMO FLEET (for showing the system before real
// trackers are installed). Demo vehicles are marked is_demo and
// can be removed with one button. Routes are smooth loops around
// Hawassa. They are NOT snapped to real roads.
// ============================================================

require_once __DIR__ . '/ingest.php';

function trk_demo_defs() {
    // plate, label, type, agency index, centre lat, centre lng, radius lat, radius lng, rotation, speed km/h, phase
    return array(
        array('DEMO-P01', 'Patrol 01',      'car',       1, 7.0640, 38.4770, 0.012, 0.016, 0.3, 46, 0.00),
        array('DEMO-P02', 'Patrol 02',      'car',       1, 7.0560, 38.4850, 0.020, 0.012, 1.1, 58, 0.30),
        array('DEMO-P03', 'Patrol 03',      'car',       1, 7.0700, 38.4700, 0.009, 0.020, 2.0, 40, 0.65),
        array('DEMO-A01', 'Ambulance 01',   'ambulance', 2, 7.0580, 38.4760, 0.014, 0.010, 0.0, 62, 0.10),
        array('DEMO-A02', 'Ambulance 02',   'ambulance', 2, 7.0520, 38.4900, 0.011, 0.018, 0.8, 55, 0.55),
        array('DEMO-B01', 'City bus 01',    'bus',       0, 7.0600, 38.4790, 0.024, 0.026, 0.0, 34, 0.00),
        array('DEMO-B02', 'City bus 02',    'bus',       0, 7.0600, 38.4790, 0.024, 0.026, 0.0, 34, 0.50),
        array('DEMO-T01', 'Water truck 01', 'truck',     3, 7.0450, 38.4730, 0.012, 0.014, 0.5, 30, 0.20),
        array('DEMO-T02', 'Waste truck 02', 'truck',     3, 7.0670, 38.4880, 0.013, 0.012, 1.7, 28, 0.70),
        array('DEMO-G01', 'Inspector 01',   'car',       0, 7.0610, 38.4680, 0.016, 0.011, 0.4, 72, 0.40),
        array('DEMO-G02', 'Inspector 02',   'car',       0, 7.0500, 38.4800, 0.010, 0.022, 2.4, 52, 0.85),
        array('DEMO-M01', 'Motorbike 01',   'motorbike', 1, 7.0630, 38.4830, 0.007, 0.008, 0.0, 44, 0.15)
    );
}

// Position on the loop of vehicle $d at time $t. Returns lat, lng, heading, speed.
function trk_demo_at($d, $t, $idx) {
    $n = 60;
    $pts = array();
    for ($i = 0; $i < $n; $i++) {
        $a = 2 * M_PI * $i / $n;
        $wob = 1 + 0.16 * sin(3 * $a + $idx) + 0.07 * sin(5 * $a + 2 * $idx);
        $x = $d[7] * $wob * cos($a); $y = $d[6] * $wob * sin($a);
        $c = cos($d[8]); $s = sin($d[8]);
        $pts[] = array($d[4] + $y * $c + $x * $s * 0.5, $d[5] + $x * $c - $y * $s * 0.5);
    }
    $seg = array(); $total = 0.0;
    for ($i = 0; $i < $n; $i++) {
        $j = ($i + 1) % $n;
        $len = trk_hav($pts[$i][0], $pts[$i][1], $pts[$j][0], $pts[$j][1]);
        $seg[] = $len; $total += $len;
    }
    // Speed breathes a little; one inspector speeds now and then
    $base = $d[9];
    $spd = $base * (1 + 0.18 * sin($t / 40.0 + $idx));
    if ($d[0] === 'DEMO-G01' && ((int)($t / 240)) % 4 === 2) { $spd = 108; }
    $distKm = ($t * $base / 3600.0) + $d[10] * $total;
    $pos = fmod($distKm, $total);
    for ($i = 0; $i < $n; $i++) {
        if ($pos <= $seg[$i]) {
            $j = ($i + 1) % $n;
            $f = $seg[$i] > 0 ? $pos / $seg[$i] : 0;
            return array(
                'lat' => $pts[$i][0] + ($pts[$j][0] - $pts[$i][0]) * $f,
                'lng' => $pts[$i][1] + ($pts[$j][1] - $pts[$i][1]) * $f,
                'hdg' => trk_bearing($pts[$i][0], $pts[$i][1], $pts[$j][0], $pts[$j][1]),
                'spd' => round($spd, 1)
            );
        }
        $pos -= $seg[$i];
    }
    return array('lat' => $pts[0][0], 'lng' => $pts[0][1], 'hdg' => 0, 'spd' => round($spd, 1));
}

function trk_demo_running() {
    return (int)q_val('SELECT COUNT(*) FROM trk_vehicles WHERE is_demo = 1') > 0;
}

function trk_demo_start() {
    if (trk_demo_running()) { return 0; }
    $now = time();
    $names = array('Hawassa City Administration', 'Traffic Police', 'Health Bureau', 'Water and Sanitation');
    $ag = array();
    foreach ($names as $nm) {
        $id = q_val('SELECT id FROM trk_agencies WHERE name = ?', array($nm));
        if (!$id) { q('INSERT INTO trk_agencies (name, created) VALUES (?,?)', array($nm, $now)); $id = q_id(); }
        $ag[] = (int)$id;
    }
    // The first listed agency (index 0 in defs) is the city administration, index 1 the police, and so on
    $pdo = db();
    $pdo->beginTransaction();
    $defs = trk_demo_defs();
    foreach ($defs as $i => $d) {
        $agencyId = $ag[$d[3]];
        q('INSERT INTO trk_vehicles (agency_id, plate, label, vtype, driver_name, device_code, key_hash, speed_limit, is_demo, created)
            VALUES (?,?,?,?,?,?,?,?,1,?)',
            array($agencyId, $d[0], $d[1], $d[2], 'Demo driver', 'DEMO-' . sprintf('%04d', $i + 1),
                hash('sha256', bin2hex(random_bytes(16))), $d[2] === 'bus' ? 50 : 80, $now));
    }
    // Two example zones (rule: alert when crossing the border)
    q('INSERT INTO trk_geofences (agency_id, name, shape, data, rule, is_demo, created) VALUES (0,?,?,?,?,1,?)',
        array('City centre (restricted for trucks)', 'circle', json_encode(array('lat' => 7.0605, 'lng' => 38.4778, 'r' => 900)), 'both', $now));
    q('INSERT INTO trk_geofences (agency_id, name, shape, data, rule, is_demo, created) VALUES (0,?,?,?,?,1,?)',
        array('Lakeside protected area', 'polygon', json_encode(array('points' => array(
            array(7.0480, 38.4650), array(7.0480, 38.4760), array(7.0390, 38.4760), array(7.0390, 38.4650)))), 'both', $now));
    $pdo->commit();

    // Fill the last 90 minutes of history (one point every 20 seconds)
    $vs = q_all('SELECT * FROM trk_vehicles WHERE is_demo = 1 ORDER BY id');
    $pdo->beginTransaction();
    foreach ($vs as $i => $v) {
        $d = $defs[$i];
        for ($t = $now - 5400; $t <= $now; $t += 20) {
            $p = trk_demo_at($d, $t, $i);
            q('INSERT INTO trk_positions (vehicle_id, ts, lat, lng, speed, heading, ign, bat) VALUES (?,?,?,?,?,?,?,?)',
                array((int)$v['id'], $t, $p['lat'], $p['lng'], $p['spd'], $p['hdg'], 1, 60 + ($i * 3) % 38));
        }
        $p = trk_demo_at($d, $now, $i);
        q('UPDATE trk_vehicles SET last_lat=?, last_lng=?, last_speed=?, last_heading=?, last_ign=1, last_bat=?, last_ts=?, last_server_ts=? WHERE id=?',
            array($p['lat'], $p['lng'], $p['spd'], $p['hdg'], 60 + ($i * 3) % 38, $now, $now, (int)$v['id']));
    }
    $pdo->commit();
    // Sample alerts from the past hour so the alert page is not empty
    $v0 = $vs[9];
    trk_alert($v0['id'], 'speed', 'warning', 'DEMO-G01 at 108 km/h (limit 80)', $v0['last_lat'], $v0['last_lng'], $now - 1500);
    trk_alert($vs[3]['id'], 'geo_enter', 'warning', 'DEMO-A01 entered zone: City centre (restricted for trucks)', 7.0605, 38.4778, $now - 2100);
    trk_alert($vs[7]['id'], 'battery', 'warning', 'DEMO-T01: tracker battery 14%', 7.0450, 38.4730, $now - 3000);
    return count($vs);
}

function trk_demo_stop() {
    $ids = q_all('SELECT id FROM trk_vehicles WHERE is_demo = 1');
    foreach ($ids as $r) {
        $i = (int)$r['id'];
        q('DELETE FROM trk_positions WHERE vehicle_id = ?', array($i));
        q('DELETE FROM trk_alerts WHERE vehicle_id = ?', array($i));
        q('DELETE FROM trk_gf_state WHERE vehicle_id = ?', array($i));
    }
    q('DELETE FROM trk_vehicles WHERE is_demo = 1');
    $g = q_all('SELECT id FROM trk_geofences WHERE is_demo = 1');
    foreach ($g as $r) { q('DELETE FROM trk_gf_state WHERE geofence_id = ?', array((int)$r['id'])); }
    q('DELETE FROM trk_geofences WHERE is_demo = 1');
    return count($ids);
}

// Move the demo vehicles forward to "now". Called on every live refresh.
function trk_demo_tick() {
    $vs = q_all('SELECT * FROM trk_vehicles WHERE is_demo = 1 ORDER BY id');
    if (!$vs) { return; }
    $defs = trk_demo_defs();
    $now = time();
    foreach ($vs as $i => $v) {
        if (!isset($defs[$i])) { continue; }
        $last = (int)$v['last_ts'];
        if ($now - $last < 4) { continue; }
        $from = $last + 15;
        if ($now - $from > 1800) { $from = $now - 1800; }   // long gap: fill at most 30 minutes
        for ($t = $from; $t < $now; $t += 15) {
            $p = trk_demo_at($defs[$i], $t, $i);
            q('INSERT INTO trk_positions (vehicle_id, ts, lat, lng, speed, heading, ign, bat) VALUES (?,?,?,?,?,?,?,?)',
                array((int)$v['id'], $t, $p['lat'], $p['lng'], $p['spd'], $p['hdg'], 1, max(5, 98 - (int)(($now - (int)$v['created']) / 600))));
        }
        $p = trk_demo_at($defs[$i], $now, $i);
        $v = q_one('SELECT * FROM trk_vehicles WHERE id = ?', array((int)$v['id']));
        trk_ingest($v, array('ts' => $now, 'lat' => $p['lat'], 'lng' => $p['lng'], 'spd' => $p['spd'], 'hdg' => $p['hdg'],
            'ign' => 1, 'bat' => max(5, 98 - (int)(($now - (int)$v['created']) / 600))));
    }
}
