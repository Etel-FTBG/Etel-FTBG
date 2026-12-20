<?php
// ============================================================
// ETEL TRACK - sensors (Phase 5): fuel level, temperature, external power, door.
// A tracker sends them with a GPS point (device.php or the Traccar link).
// Latest values live in trk_vehicles.sens_json, history in trk_sens.
// ============================================================

// Keep only believable numbers. Keys read from the point: fuel (0-100 %), temp (deg C), pwr (volts), door (0/1).
function trk_sens_clean($p) {
    $o = array();
    $src = array();
    foreach (array('fuel', 'temp', 'pwr', 'door') as $k) {
        if (isset($p[$k]) && $p[$k] !== '' && $p[$k] !== null) { $src[$k] = $p[$k]; }
    }
    if (isset($p['sens']) && is_array($p['sens'])) {
        foreach ($p['sens'] as $k => $x) { if (in_array($k, array('fuel', 'temp', 'pwr', 'door'), true) && $x !== '' && $x !== null) { $src[$k] = $x; } }
    }
    foreach ($src as $k => $x) {
        if ($k === 'door') {
            if (is_string($x)) { $x = strtolower($x); $x = ($x === 'open' || $x === 'true' || $x === '1') ? 1 : 0; }
            $o['door'] = $x ? 1 : 0;
            continue;
        }
        if (!is_numeric($x)) { continue; }
        $x = (float)$x;
        if ($k === 'fuel' && $x >= 0 && $x <= 100) { $o['fuel'] = round($x, 1); }
        if ($k === 'temp' && $x >= -60 && $x <= 150) { $o['temp'] = round($x, 1); }
        if ($k === 'pwr' && $x >= 0 && $x <= 60) { $o['pwr'] = round($x, 2); }
    }
    return $o;
}

function trk_sens_latest($v) {
    $j = isset($v['sens_json']) && $v['sens_json'] !== null && $v['sens_json'] !== '' ? json_decode($v['sens_json'], true) : null;
    return is_array($j) ? $j : array();
}

// $v = the vehicle row before this point, $s = cleaned readings.
function trk_sens_ingest($v, $s, $ts, $lat, $lng, $ign, $spd) {
    $now = time();
    $cur = trk_sens_latest($v);
    $name = $v['plate'];
    foreach ($s as $k => $val) {
        $old = isset($cur[$k]) ? $cur[$k] : null;
        $al = $old && isset($old['al']) ? (int)$old['al'] : 0;
        $newAl = $al;
        if ($k === 'fuel' && $old && $ts - (int)$old['ts'] <= 1800 && (float)$old['v'] - $val >= 15 && $now - $al > 3600) {
            trk_alert($v['id'], 'fuel', 'critical', $name . ': fuel dropped from ' . round($old['v']) . '% to ' . round($val) . '% (possible fuel theft)', $lat, $lng, $ts);
            $newAl = $now;
        }
        if ($k === 'pwr' && $old && (float)$old['v'] >= 9 && $val < 5 && $now - $al > 600) {
            trk_alert($v['id'], 'power', 'critical', $name . ': tracker power was cut (' . $val . ' V)', $lat, $lng, $ts);
            $newAl = $now;
        }
        if ($k === 'temp' && isset($v['temp_max']) && (int)$v['temp_max'] > 0 && $val > (int)$v['temp_max'] && $now - $al > 1800) {
            trk_alert($v['id'], 'temp', 'warning', $name . ': temperature ' . $val . ' C (limit ' . (int)$v['temp_max'] . ')', $lat, $lng, $ts);
            $newAl = $now;
        }
        if ($k === 'door' && $val === 1 && (!$old || (int)$old['v'] === 0) && !$ign && $spd < 3 && $now - $al > 600) {
            trk_alert($v['id'], 'door', 'warning', $name . ': door opened while parked', $lat, $lng, $ts);
            $newAl = $now;
        }
        // History: not more than one row a minute, unless the value really changed
        $step = ($k === 'door') ? 1 : (($k === 'pwr') ? 0.5 : 2);
        if (!$old || $ts - (int)$old['ts'] >= 60 || abs((float)$old['v'] - $val) >= $step) {
            q('INSERT INTO trk_sens (vehicle_id, ts, k, v) VALUES (?,?,?,?)', array((int)$v['id'], $ts, $k, $val));
        }
        if (!$old || $ts >= (int)$old['ts']) { $cur[$k] = array('v' => $val, 'ts' => $ts, 'al' => $newAl); }
    }
    q('UPDATE trk_vehicles SET sens_json = ? WHERE id = ?', array(json_encode($cur), (int)$v['id']));
    if (mt_rand(1, 1500) === 1) {
        $keep = defined('TRK_KEEP_DAYS') ? (int)TRK_KEEP_DAYS : 90;
        if ($keep >= 7) { q('DELETE FROM trk_sens WHERE ts < ?', array($now - $keep * 86400)); }
    }
}
