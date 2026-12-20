<?php
// ============================================================
// ETEL TRACK - sensor readings and the Traccar link info (Phase 5)
// ============================================================

require_once __DIR__ . '/../lib/schema.php';
require_once __DIR__ . '/../lib/sensors.php';

function act_sens_get($u) {
    trk_ensure_profile();
    $v = q_one('SELECT * FROM trk_vehicles WHERE id = ?', array((int)arg('vehicle_id', 0)));
    if (!$v || !trk_can_see_vehicle($u, $v)) { fail('Vehicle not found', 404); }
    $hours = max(1, min(168, (int)arg('hours', 24)));
    $now = time();
    $series = array();
    foreach (array('fuel', 'temp', 'pwr', 'door') as $k) {
        $rows = q_all('SELECT ts, v FROM trk_sens WHERE vehicle_id = ? AND k = ? AND ts >= ? ORDER BY ts', array((int)$v['id'], $k, $now - $hours * 3600));
        $step = max(1, (int)ceil(count($rows) / 120));
        $o = array();
        for ($i = 0; $i < count($rows); $i += $step) { $o[] = array((int)$rows[$i]['ts'], (float)$rows[$i]['v']); }
        $series[$k] = $o;
    }
    $latest = array();
    foreach (trk_sens_latest($v) as $k => $x) { $latest[$k] = array('v' => (float)$x['v'], 'ts' => (int)$x['ts']); }
    ok(array('latest' => $latest, 'series' => $series, 'temp_max' => (int)$v['temp_max'], 'hours' => $hours));
}

// For the admin: is the Traccar link on, and what address to give Traccar (the key itself is never shown).
function act_traccar_info($u) {
    $u = trk_user('admin');
    trk_ensure_profile();
    $on = defined('TRK_TRACCAR_KEY') && strlen((string)TRK_TRACCAR_KEY) >= 24;
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https');
    $host = isset($_SERVER['HTTP_HOST']) ? preg_replace('/[^A-Za-z0-9.:-]/', '', $_SERVER['HTTP_HOST']) : 'your-site';
    $dir = rtrim(str_replace('\\', '/', dirname(isset($_SERVER['SCRIPT_NAME']) ? $_SERVER['SCRIPT_NAME'] : '/api/boot.php')), '/');
    $sc = trk_scope_sql($u, 'agency_id');
    $n = (int)q_val("SELECT COUNT(*) FROM trk_vehicles WHERE imei <> '' AND " . $sc[0], $sc[1]);
    $last = (int)q_val("SELECT MAX(last_server_ts) FROM trk_vehicles WHERE imei <> '' AND " . $sc[0], $sc[1]);
    ok(array('enabled' => $on, 'url' => ($https ? 'https://' : 'http://') . $host . $dir . '/traccar.php?key=YOUR_TRK_TRACCAR_KEY',
        'vehicles' => $n, 'last_ts' => $last));
}
