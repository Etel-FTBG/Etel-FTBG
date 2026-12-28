<?php
// ============================================================
// ETEL TRACK - TRACCAR LINK (Phase 5)
// Traccar understands 200+ tracker brands (Teltonika, Concox, Queclink, Coban, Ruptela...).
// Run Traccar, point its position forwarding to this page, and Etel Track shows those trackers
// like its own. In traccar.xml:
//   <entry key='forward.enable'>true</entry>
//   <entry key='forward.json'>true</entry>
//   <entry key='forward.url'>https://track.etel.et/api/traccar.php?key=YOUR_TRK_TRACCAR_KEY</entry>
// Each vehicle gets the tracker's IMEI (Traccar "identifier") in its profile.
// ============================================================

require_once __DIR__ . '/lib/core.php';
require_once __DIR__ . '/lib/schema.php';
require_once __DIR__ . '/lib/ingest.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function tc_out($okFlag, $msg, $code = 200) {
    http_response_code($code);
    echo json_encode(array('success' => $okFlag, 'message' => $msg, 'time' => time()));
    exit;
}

function tc_num($a, $k) { return (is_array($a) && isset($a[$k]) && is_numeric($a[$k])) ? (float)$a[$k] : null; }

try {
    $ip = client_ip();
    $want = defined('TRK_TRACCAR_KEY') ? (string)TRK_TRACCAR_KEY : '';
    if (strlen($want) < 24) { tc_out(false, 'Traccar link is switched off', 503); }
    if (rate_hits('tcfail:' . $ip, 600) >= 30) { tc_out(false, 'slow down', 429); }
    $given = (string)arg('key', '');
    if ($given === '' && isset($_SERVER['HTTP_X_TRACK_KEY'])) { $given = (string)$_SERVER['HTTP_X_TRACK_KEY']; }
    if ($given === '' || !hash_equals($want, $given)) { rate_add('tcfail:' . $ip); tc_out(false, 'bad key', 403); }

    trk_ensure_profile();
    $b = body();
    $list = array();
    if (isset($b['position']) && is_array($b['position'])) {
        $list[] = array($b['position'], isset($b['device']) && is_array($b['device']) ? $b['device'] : array());
    } elseif (isset($b['positions']) && is_array($b['positions'])) {
        $dev = isset($b['device']) && is_array($b['device']) ? $b['device'] : array();
        foreach (array_slice($b['positions'], 0, 100) as $p) { if (is_array($p)) { $list[] = array($p, $dev); } }
    }
    if (!$list) { tc_out(false, 'no position', 400); }

    $saved = 0; $unknown = 0;
    foreach ($list as $pair) {
        $pos = $pair[0]; $dev = $pair[1];
        $uid = clean_str(isset($dev['uniqueId']) ? $dev['uniqueId'] : (isset($pos['uniqueId']) ? $pos['uniqueId'] : ''), 40);
        if ($uid === '') { continue; }
        $v = q_one("SELECT * FROM trk_vehicles WHERE active = 1 AND imei <> '' AND imei = ?", array($uid));
        if (!$v) { $v = q_one('SELECT * FROM trk_vehicles WHERE active = 1 AND device_code = ?', array($uid)); }
        if (!$v) { $unknown++; continue; }
        $a = isset($pos['attributes']) && is_array($pos['attributes']) ? $pos['attributes'] : array();
        $sos = (isset($a['alarm']) && $a['alarm'] === 'sos') ? 1 : 0;
        $fix = !(isset($pos['valid']) && !$pos['valid']);
        $lat = $fix ? tc_num($pos, 'latitude') : null; $lng = $fix ? tc_num($pos, 'longitude') : null;
        if (!$sos && ($lat === null || $lng === null)) { continue; }
        // Time of the point
        $ts = 0;
        foreach (($fix ? array('fixTime', 'deviceTime', 'serverTime') : array('deviceTime', 'serverTime')) as $k) {
            if ($ts <= 0 && !empty($pos[$k])) { $x = strtotime((string)$pos[$k]); if ($x) { $ts = (int)$x; } }
        }
        $sp = tc_num($pos, 'speed');
        $p = array('ts' => $ts, 'lat' => $lat, 'lng' => $lng, 'spd' => $sp === null ? 0 : round($sp * 1.852, 1),   // Traccar speed is in knots
            'hdg' => (int)(tc_num($pos, 'course') === null ? 0 : tc_num($pos, 'course')),
            'ign' => isset($a['ignition']) ? ($a['ignition'] ? 1 : 0) : '',
            'bat' => tc_num($a, 'batteryLevel') === null ? '' : tc_num($a, 'batteryLevel'),
            'sos' => $sos);
        $x = tc_num($a, 'power'); if ($x !== null) { $p['pwr'] = $x; }
        $x = tc_num($a, 'fuel'); if ($x === null) { $x = tc_num($a, 'fuelLevel'); } if ($x !== null) { $p['fuel'] = $x; }
        $x = tc_num($a, 'temp1'); if ($x === null) { $x = tc_num($a, 'temperature'); } if ($x !== null) { $p['temp'] = $x; }
        if (isset($a['door'])) { $p['door'] = $a['door'] ? 1 : 0; }
        if (trk_ingest($v, $p) === 'ok') { $saved++; }
    }
    if ($saved === 0 && $unknown > 0) { tc_out(false, 'unknown tracker (put its IMEI in the vehicle profile)', 404); }
    tc_out(true, 'ok');
} catch (Exception $e) {
    error_log('[EtelTrack traccar] ' . $e->getMessage());
    tc_out(false, 'server error', 500);
}
