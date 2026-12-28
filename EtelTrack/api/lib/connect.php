<?php
// ============================================================
// ETEL TRACK - connect (Phase 6): webhooks (sending events to other systems)
// Every body is signed:  X-Etel-Signature: sha256=HMAC_SHA256(body, secret)
// ============================================================

// Only https to public addresses (so a webhook cannot be used to reach the server's own network).
// Returns array(ok, message, host, port, ip).
function trk_hook_url_check($url) {
    $u = @parse_url((string)$url);
    if (!$u || empty($u['scheme']) || empty($u['host'])) { return array(false, 'The address is not valid'); }
    $scheme = strtolower($u['scheme']); $host = strtolower($u['host']);
    $local = (bool)getenv('TRK_HOOK_LOCAL');   // tests only
    if ($scheme !== 'https' && !($local && $scheme === 'http')) { return array(false, 'The address must start with https://'); }
    $port = isset($u['port']) ? (int)$u['port'] : ($scheme === 'https' ? 443 : 80);
    if ($port < 1 || $port > 65535) { return array(false, 'The port is not valid'); }
    if (isset($u['user']) || isset($u['pass'])) { return array(false, 'No user name or password in the address'); }
    $ips = filter_var($host, FILTER_VALIDATE_IP) ? array($host) : (function_exists('gethostbynamel') ? (array)@gethostbynamel($host) : array());
    $ips = array_filter($ips);
    if (!$ips) { return array(false, 'The server name could not be found'); }
    foreach ($ips as $ip) {
        if (!$local && !filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) { return array(false, 'The address points to a private network'); }
    }
    return array(true, '', $host, $port, reset($ips), $scheme);
}

// POST one signed event. Returns array(ok, text, httpCode).
function trk_hook_post($hook, $event, $body) {
    if (!function_exists('curl_init')) { return array(false, 'curl is not available on this server', 0); }
    $c = trk_hook_url_check($hook['url']);
    if (!$c[0]) { return array(false, $c[1], 0); }
    $ch = curl_init($hook['url']);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
    curl_setopt($ch, CURLOPT_HTTPHEADER, array('Content-Type: application/json', 'User-Agent: EtelTrack-Webhook/1', 'X-Etel-Event: ' . $event,
        'X-Etel-Signature: sha256=' . hash_hmac('sha256', $body, $hook['secret'])));
    curl_setopt($ch, CURLOPT_RESOLVE, array($c[2] . ':' . $c[3] . ':' . $c[4]));   // use the address we checked
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_FOLLOWLOCATION, false);
    curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 5);
    curl_setopt($ch, CURLOPT_TIMEOUT, 10);
    $out = curl_exec($ch);
    $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($out === false) { return array(false, 'Could not reach the address', 0); }
    return array($code >= 200 && $code < 300, 'HTTP ' . $code, $code);
}

function trk_hook_note($id, $ok, $code) {
    if ($ok) { q('UPDATE trk_hooks SET last_ts = ?, last_code = ?, fails = 0 WHERE id = ?', array(time(), (int)$code, (int)$id)); }
    else { q('UPDATE trk_hooks SET last_ts = ?, last_code = ?, fails = fails + 1 WHERE id = ?', array(time(), (int)$code, (int)$id)); }
}

// An outbox row with channel 'webhook': dest = hook id, subject = event name, body = the JSON.
function trk_hook_deliver($row) {
    $h = q_one('SELECT * FROM trk_hooks WHERE id = ?', array((int)$row['dest']));
    if (!$h || (int)$h['active'] !== 1) { return array(true, ''); }   // removed or switched off: drop quietly
    $r = trk_hook_post($h, $row['subject'], $row['body']);
    trk_hook_note($h['id'], $r[0], $r[2]);
    return array($r[0], $r[1]);
}

// Called for every new alert: queue one signed event for each webhook that wants it.
function trk_hooks_alert($vid, $type, $sev, $msg, $lat, $lng, $ts) {
    $v = q_one('SELECT id, agency_id, plate FROM trk_vehicles WHERE id = ?', array((int)$vid));
    if (!$v) { return; }
    $hooks = q_all('SELECT * FROM trk_hooks WHERE active = 1 AND (agency_id = 0 OR agency_id = ?)', array((int)$v['agency_id']));
    if (!$hooks) { return; }
    $rank = ($sev === 'critical') ? 3 : (($sev === 'warning') ? 2 : 1);
    foreach ($hooks as $h) {
        $min = $h['min_sev'] === 'critical' ? 3 : ($h['min_sev'] === 'warning' ? 2 : 1);
        if ($rank < $min) { continue; }
        if ($h['types'] !== '' && !in_array($type, explode(',', $h['types']), true)) { continue; }
        if ($sev !== 'critical' && trk_outbox_waiting("channel = 'webhook' AND dest = ?", array((string)$h['id'])) >= 100) { continue; }
        $known = abs((float)$lat) > 0.0001 || abs((float)$lng) > 0.0001;   // 0,0 means "place not known"
        $body = json_encode(array('event' => 'alert', 'time' => time(), 'data' => array('type' => $type, 'severity' => $sev, 'message' => $msg,
            'vehicle_id' => (int)$v['id'], 'plate' => $v['plate'], 'lat' => $known ? (float)$lat : null, 'lng' => $known ? (float)$lng : null, 'ts' => (int)$ts)));
        trk_outbox_add(0, 'webhook', (string)$h['id'], 'alert', $body, $sev);
    }
}
