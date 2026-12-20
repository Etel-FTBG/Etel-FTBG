<?php
// ============================================================
// ETEL TRACK - DEVICE ENDPOINT (the tracker in the vehicle calls this)
//
// Simple on purpose, so an Arduino / ESP32 / SIM module can use it.
//   GET  device.php?id=TRK-0001&key=SECRET&lat=7.0621&lng=38.4763&spd=42&hdg=90&ign=1&bat=87&ts=1760000000
//   POST JSON {"id":..,"key":..,"points":[{"ts":..,"lat":..,"lng":..,"spd":..,"hdg":..,"ign":..,"bat":..,"sos":..}, ...]}
// Optional sensors on any point: fuel (0-100 %), temp (deg C), pwr (external volts), door (1 = open)
// Answer (plain text):  OK,<server unix time>   or   ERR,<reason>
// Add &fmt=json for a JSON answer. ts is optional (server time is used).
// ============================================================

require_once __DIR__ . '/lib/core.php';
require_once __DIR__ . '/lib/ingest.php';
require_once __DIR__ . '/lib/schema.php';

header('Content-Type: text/plain; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function dev_out($okFlag, $msg, $code = 200) {
    http_response_code($code);
    if (arg('fmt', '') === 'json') {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(array('success' => $okFlag, 'message' => $msg, 'time' => time()));
    } else {
        echo ($okFlag ? 'OK' : 'ERR') . ',' . ($okFlag ? time() : $msg);
    }
    exit;
}

try {
    trk_ensure_profile();   // old databases get the newer tables on the first call
    $ip = client_ip();
    // Too many wrong keys from one address: stop for a while
    if (rate_hits('devfail:' . $ip, 600) >= 30) { dev_out(false, 'slow down', 429); }

    $code = clean_str(arg('id', ''), 40);
    $key = (string)arg('key', '');
    if ($code === '' || $key === '') { dev_out(false, 'missing id or key', 400); }

    $v = q_one('SELECT * FROM trk_vehicles WHERE device_code = ?', array($code));
    $good = $v && function_exists('hash_equals') ? hash_equals($v['key_hash'], hash('sha256', $key)) : false;
    if (!$v || !$good || (int)$v['active'] !== 1) {
        rate_add('devfail:' . $ip);
        dev_out(false, 'bad id or key', 403);
    }

    // One call may hold several saved points (device was out of signal)
    $points = array();
    $b = body();
    if (isset($b['points']) && is_array($b['points'])) {
        $points = array_slice($b['points'], 0, 100);
    } else {
        $points[] = array(
            'ts' => arg('ts', 0), 'lat' => arg('lat', null), 'lng' => arg('lng', null), 'spd' => arg('spd', 0),
            'hdg' => arg('hdg', 0), 'ign' => arg('ign', ''), 'bat' => arg('bat', ''), 'sos' => arg('sos', 0),
            'fuel' => arg('fuel', ''), 'temp' => arg('temp', ''), 'pwr' => arg('pwr', ''), 'door' => arg('door', '')
        );
    }

    // Slow-down guard: a normal single point at most once per second
    if (count($points) === 1 && time() - (int)$v['last_server_ts'] < 1) { dev_out(true, 'ok'); }

    usort($points, function ($a, $c) {
        $x = isset($a['ts']) ? (int)$a['ts'] : 0; $y = isset($c['ts']) ? (int)$c['ts'] : 0;
        return $x - $y;
    });
    $saved = 0;
    foreach ($points as $p) {
        if (!is_array($p) || !isset($p['lat']) || !isset($p['lng']) || !is_numeric($p['lat']) || !is_numeric($p['lng'])) { continue; }
        $v = q_one('SELECT * FROM trk_vehicles WHERE id = ?', array((int)$v['id']));
        // Old buffered points are kept for at most 3 days
        if (isset($p['ts']) && (int)$p['ts'] > 0 && (int)$p['ts'] < time() - 259200) { continue; }
        if (trk_ingest($v, $p) === 'ok') { $saved++; }
    }
    if ($saved === 0 && count($points) > 0) { dev_out(false, 'no valid point', 422); }
    // Housekeeping: now and then drop positions older than TRK_KEEP_DAYS (default 90)
    if (mt_rand(1, 1500) === 1) {
        $keep = defined('TRK_KEEP_DAYS') ? (int)TRK_KEEP_DAYS : 90;
        if ($keep >= 7) { q('DELETE FROM trk_positions WHERE ts < ?', array(time() - $keep * 86400)); }
    }
    dev_out(true, 'ok');
} catch (Exception $e) {
    error_log('[EtelTrack device] ' . $e->getMessage());
    dev_out(false, 'server error', 500);
}
