<?php
// ============================================================
// ETEL TRACK - SHARE LINK (open page data, no sign-in)
//   GET share.php?t=TOKEN
// Shows ONE vehicle: plate, label, position, speed, status and its recent route (at most one hour).
// No driver, phone, agency or papers. A link ends at its time, or when someone revokes it.
// ============================================================

require_once __DIR__ . '/lib/core.php';
require_once __DIR__ . '/lib/schema.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('X-Robots-Tag: noindex, nofollow');

function sh_out($okFlag, $payload, $code = 200) {
    http_response_code($code);
    echo json_encode($okFlag ? array('success' => true, 'data' => $payload) : array('success' => false, 'message' => $payload));
    exit;
}

try {
    trk_ensure_profile();
    $ip = client_ip();
    if (rate_hits('sharefail:' . $ip, 600) >= 30) { sh_out(false, 'slow down', 429); }
    $t = isset($_GET['t']) ? (string)$_GET['t'] : '';
    if (!preg_match('/^[a-f0-9]{32}$/', $t)) { rate_add('sharefail:' . $ip); sh_out(false, 'This link is not valid', 404); }
    $s = q_one('SELECT * FROM trk_shares WHERE token_hash = ?', array(hash('sha256', $t)));
    if (!$s) { rate_add('sharefail:' . $ip); sh_out(false, 'This link is not valid', 404); }
    if ((int)$s['revoked'] === 1 || (int)$s['expires'] <= time()) { sh_out(false, 'This link has ended', 410); }
    $v = q_one('SELECT * FROM trk_vehicles WHERE id = ?', array((int)$s['vehicle_id']));
    if (!$v || (int)$v['active'] !== 1) { sh_out(false, 'This link has ended', 410); }
    q('UPDATE trk_shares SET views = views + 1, last_view = ? WHERE id = ?', array(time(), (int)$s['id']));

    $now = time();
    $rows = q_all('SELECT ts, lat, lng FROM trk_positions WHERE vehicle_id = ? AND ts >= ? ORDER BY ts', array((int)$v['id'], max($now - 3600, (int)$s['created'])));
    $step = max(1, (int)ceil(count($rows) / 150));
    $trail = array();
    for ($i = 0; $i < count($rows); $i += $step) { $trail[] = array((float)$rows[$i]['lat'], (float)$rows[$i]['lng']); }
    sh_out(true, array('plate' => $v['plate'], 'label' => $v['label'], 'vtype' => $v['vtype'], 'status' => trk_vehicle_status($v),
        'lat' => (int)$v['last_ts'] ? (float)$v['last_lat'] : null, 'lng' => (int)$v['last_ts'] ? (float)$v['last_lng'] : null,
        'speed' => (float)$v['last_speed'], 'heading' => (int)$v['last_heading'], 'last_ts' => (int)$v['last_ts'],
        'expires' => (int)$s['expires'], 'now' => $now, 'trail' => $trail));
} catch (Exception $e) {
    error_log('[EtelTrack share] ' . $e->getMessage());
    sh_out(false, 'server error', 500);
}
