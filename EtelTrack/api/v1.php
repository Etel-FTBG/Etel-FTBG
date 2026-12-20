<?php
// ============================================================
// ETEL TRACK - API v1 (read only) for other systems.
//   Header  X-Api-Key: etk_...   (or  Authorization: Bearer etk_...)
//   GET v1.php?r=vehicles
//   GET v1.php?r=vehicle&id=5
//   GET v1.php?r=positions&id=5&from=UNIX&to=UNIX&limit=1000
//   GET v1.php?r=alerts&since=UNIX&limit=100
//   GET v1.php?r=trips&id=5&days=7
// A key sees only its agency's vehicles (a national key sees all). 120 calls a minute per key.
// ============================================================

require_once __DIR__ . '/lib/core.php';
require_once __DIR__ . '/lib/schema.php';
require_once __DIR__ . '/lib/care.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: X-Api-Key, Authorization');

function v1_out($okFlag, $payload, $code = 200) {
    http_response_code($code);
    echo json_encode($okFlag ? array('success' => true, 'data' => $payload, 'v' => 1) : array('success' => false, 'message' => $payload, 'v' => 1));
    exit;
}
function v1_pub($v) {
    return array('id' => (int)$v['id'], 'plate' => $v['plate'], 'label' => $v['label'], 'type' => $v['vtype'], 'status' => trk_vehicle_status($v),
        'lat' => (int)$v['last_ts'] ? (float)$v['last_lat'] : null, 'lng' => (int)$v['last_ts'] ? (float)$v['last_lng'] : null,
        'speed' => (float)$v['last_speed'], 'heading' => (int)$v['last_heading'], 'ignition' => (int)$v['last_ign'] === 1,
        'battery' => (int)$v['last_bat'] >= 0 ? (int)$v['last_bat'] : null, 'odometer_km' => round((float)$v['odo_km'], 1),
        'last_ts' => (int)$v['last_ts'], 'agency_id' => (int)$v['agency_id']);
}

try {
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
    trk_ensure_profile();
    $ip = client_ip();
    if (rate_hits('apifail:' . $ip, 600) >= 30) { v1_out(false, 'slow down', 429); }
    $key = isset($_SERVER['HTTP_X_API_KEY']) ? trim($_SERVER['HTTP_X_API_KEY']) : '';
    if ($key === '' && isset($_SERVER['HTTP_AUTHORIZATION']) && stripos($_SERVER['HTTP_AUTHORIZATION'], 'Bearer ') === 0) { $key = trim(substr($_SERVER['HTTP_AUTHORIZATION'], 7)); }
    $k = ($key !== '' && strlen($key) < 80) ? q_one('SELECT * FROM trk_apikeys WHERE key_hash = ?', array(hash('sha256', $key))) : null;
    if (!$k) { rate_add('apifail:' . $ip); v1_out(false, 'Missing or wrong API key', 401); }
    if (rate_hits('api:' . $k['id'], 60) >= 120) { v1_out(false, 'Too many calls, wait a minute', 429); }
    rate_add('api:' . $k['id']);
    q('UPDATE trk_apikeys SET last_ts = ? WHERE id = ?', array(time(), (int)$k['id']));
    $u = array('agency_id' => (int)$k['agency_id']);
    $sc = trk_scope_sql($u, 'agency_id');
    $r = isset($_GET['r']) ? (string)$_GET['r'] : '';

    if ($r === 'vehicles') {
        $rows = q_all('SELECT * FROM trk_vehicles WHERE active = 1 AND ' . $sc[0] . ' ORDER BY plate', $sc[1]);
        v1_out(true, array('vehicles' => array_map('v1_pub', $rows)));
    }
    $vid = isset($_GET['id']) ? (int)$_GET['id'] : 0;
    $v = $vid > 0 ? q_one('SELECT * FROM trk_vehicles WHERE id = ?', array($vid)) : null;
    if ($r === 'vehicle' || $r === 'positions' || $r === 'trips') {
        if (!$v || !trk_can_see_vehicle($u, $v)) { v1_out(false, 'Vehicle not found', 404); }
    }
    if ($r === 'vehicle') { v1_out(true, array('vehicle' => v1_pub($v))); }
    if ($r === 'positions') {
        $to = isset($_GET['to']) ? (int)$_GET['to'] : time();
        $from = isset($_GET['from']) ? (int)$_GET['from'] : $to - 3600;
        if ($from < $to - 7 * 86400) { $from = $to - 7 * 86400; }
        $lim = max(1, min(5000, isset($_GET['limit']) ? (int)$_GET['limit'] : 1000));
        $rows = q_all('SELECT ts, lat, lng, speed, heading, ign FROM trk_positions WHERE vehicle_id = ? AND ts >= ? AND ts <= ? ORDER BY ts LIMIT ' . $lim, array((int)$v['id'], $from, $to));
        $o = array();
        foreach ($rows as $p) { $o[] = array('ts' => (int)$p['ts'], 'lat' => (float)$p['lat'], 'lng' => (float)$p['lng'], 'speed' => (float)$p['speed'], 'heading' => (int)$p['heading'], 'ignition' => (int)$p['ign'] === 1); }
        v1_out(true, array('vehicle_id' => (int)$v['id'], 'points' => $o));
    }
    if ($r === 'trips') {
        $days = max(1, min(7, isset($_GET['days']) ? (int)$_GET['days'] : 7));
        v1_out(true, array('vehicle_id' => (int)$v['id'], 'trips' => trk_trips($v, trk_day_start(time()) - ($days - 1) * 86400, time())));
    }
    if ($r === 'alerts') {
        $since = isset($_GET['since']) ? (int)$_GET['since'] : time() - 86400;
        $lim = max(1, min(500, isset($_GET['limit']) ? (int)$_GET['limit'] : 100));
        $sc2 = trk_scope_sql($u, 'v.agency_id');
        $rows = q_all('SELECT a.id, a.vehicle_id, v.plate, a.type, a.severity, a.message, a.lat, a.lng, a.ts, a.ack_ts FROM trk_alerts a JOIN trk_vehicles v ON v.id = a.vehicle_id
            WHERE a.ts >= ? AND ' . $sc2[0] . ' ORDER BY a.ts DESC LIMIT ' . $lim, array_merge(array($since), $sc2[1]));
        foreach ($rows as &$a) { foreach (array('id', 'vehicle_id', 'ts', 'ack_ts') as $f) { $a[$f] = (int)$a[$f]; } $a['lat'] = (float)$a['lat']; $a['lng'] = (float)$a['lng']; }
        v1_out(true, array('alerts' => $rows));
    }
    v1_out(false, 'Unknown resource. Use r=vehicles, vehicle, positions, alerts or trips', 400);
} catch (Exception $e) {
    error_log('[EtelTrack api v1] ' . $e->getMessage());
    v1_out(false, 'server error', 500);
}
