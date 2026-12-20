<?php
// ============================================================
// ETEL TRACK - share links, API keys, webhooks (Phase 6)
// ============================================================

require_once __DIR__ . '/../lib/schema.php';
require_once __DIR__ . '/../lib/connect.php';
require_once __DIR__ . '/../lib/notify.php';

function trk_conn_vehicle($u, $id) {
    trk_ensure_profile();
    $v = q_one('SELECT * FROM trk_vehicles WHERE id = ?', array((int)$id));
    if (!$v || !trk_can_see_vehicle($u, $v)) { fail('Vehicle not found', 404); }
    return $v;
}

// ---------------- share-location links ----------------
// The link is shown ONE time (only its hash is stored). Anyone with the link sees one vehicle on a map, nothing else.

function act_share_create($u) {
    $u = trk_user('officer');
    $v = trk_conn_vehicle($u, arg('vehicle_id', 0));
    $hours = max(1, min(168, (int)arg('hours', 24)));
    $tok = bin2hex(random_bytes(16));
    q('INSERT INTO trk_shares (token_hash, vehicle_id, label, created_by, created, expires) VALUES (?,?,?,?,?,?)',
        array(hash('sha256', $tok), (int)$v['id'], clean_str(arg('label', ''), 80), (int)$u['id'], time(), time() + $hours * 3600));
    $nid = q_id();
    trk_audit($u, 'share_create', $v['plate'] . ' ' . $hours . 'h');
    ok(array('id' => $nid, 'token' => $tok, 'expires' => time() + $hours * 3600));
}

function act_share_list($u) {
    trk_ensure_profile();
    $sc = trk_scope_sql($u, 'v.agency_id');
    $w = 's.revoked = 0 AND s.expires > ? AND ' . $sc[0]; $a = array_merge(array(time()), $sc[1]);
    $vid = (int)arg('vehicle_id', 0);
    if ($vid > 0) { $w .= ' AND s.vehicle_id = ?'; $a[] = $vid; }
    $rows = q_all('SELECT s.id, s.vehicle_id, s.label, s.created, s.expires, s.views, s.last_view, v.plate FROM trk_shares s JOIN trk_vehicles v ON v.id = s.vehicle_id
        WHERE ' . $w . ' ORDER BY s.created DESC LIMIT 200', $a);
    foreach ($rows as &$r) { foreach (array('id', 'vehicle_id', 'created', 'expires', 'views', 'last_view') as $k) { $r[$k] = (int)$r[$k]; } }
    ok(array('shares' => $rows));
}

function act_share_revoke($u) {
    $u = trk_user('officer');
    $s = q_one('SELECT s.*, v.agency_id, v.plate FROM trk_shares s JOIN trk_vehicles v ON v.id = s.vehicle_id WHERE s.id = ?', array((int)arg('id', 0)));
    if (!$s || !trk_can_see_vehicle($u, $s)) { fail('Link not found', 404); }
    q('UPDATE trk_shares SET revoked = 1 WHERE id = ?', array((int)$s['id']));
    trk_audit($u, 'share_revoke', $s['plate']);
    ok(true);
}

// ---------------- API keys (read only) ----------------

function act_apikey_list($u) {
    $u = trk_user('admin'); trk_ensure_profile();
    $sc = trk_scope_sql($u, 'agency_id');
    $rows = q_all('SELECT id, name, hint, agency_id, created, last_ts FROM trk_apikeys WHERE ' . $sc[0] . ' ORDER BY id DESC', $sc[1]);
    foreach ($rows as &$r) { foreach (array('id', 'agency_id', 'created', 'last_ts') as $k) { $r[$k] = (int)$r[$k]; } }
    ok(array('keys' => $rows));
}

function act_apikey_create($u) {
    $u = trk_user('admin'); trk_ensure_profile();
    $name = clean_str(arg('name', ''), 80);
    if ($name === '') { fail('Give the key a name'); }
    $agency = (int)arg('agency_id', 0);
    if ((int)$u['agency_id'] !== 0) { $agency = (int)$u['agency_id']; }
    if ($agency > 0 && !q_val('SELECT id FROM trk_agencies WHERE id = ?', array($agency))) { fail('Agency not found'); }
    $key = 'etk_' . bin2hex(random_bytes(16));
    q('INSERT INTO trk_apikeys (name, key_hash, hint, agency_id, created_by, created) VALUES (?,?,?,?,?,?)',
        array($name, hash('sha256', $key), substr($key, -4), $agency, (int)$u['id'], time()));
    $nid = q_id();
    trk_audit($u, 'apikey_create', $name);
    ok(array('id' => $nid, 'key' => $key));
}

function act_apikey_delete($u) {
    $u = trk_user('admin'); trk_ensure_profile();
    $k = q_one('SELECT * FROM trk_apikeys WHERE id = ?', array((int)arg('id', 0)));
    if (!$k || ((int)$u['agency_id'] !== 0 && (int)$k['agency_id'] !== (int)$u['agency_id'])) { fail('Key not found', 404); }
    q('DELETE FROM trk_apikeys WHERE id = ?', array((int)$k['id']));
    trk_audit($u, 'apikey_delete', $k['name']);
    ok(true);
}

// ---------------- webhooks ----------------

function trk_hook_load($u, $id) {
    $h = q_one('SELECT * FROM trk_hooks WHERE id = ?', array((int)$id));
    if (!$h || ((int)$u['agency_id'] !== 0 && (int)$h['agency_id'] !== (int)$u['agency_id'])) { fail('Webhook not found', 404); }
    return $h;
}

function act_hook_list($u) {
    $u = trk_user('admin'); trk_ensure_profile();
    $sc = trk_scope_sql($u, 'agency_id');
    $rows = q_all('SELECT id, name, url, agency_id, types, min_sev, active, created, last_ts, last_code, fails FROM trk_hooks WHERE ' . $sc[0] . ' ORDER BY id DESC', $sc[1]);
    foreach ($rows as &$r) { foreach (array('id', 'agency_id', 'active', 'created', 'last_ts', 'last_code', 'fails') as $k) { $r[$k] = (int)$r[$k]; } }
    ok(array('hooks' => $rows));
}

function act_hook_save($u) {
    $u = trk_user('admin'); trk_ensure_profile();
    $id = (int)arg('id', 0);
    $name = clean_str(arg('name', ''), 80);
    $url = trim((string)arg('url', ''));
    if ($name === '') { fail('Give the webhook a name'); }
    if (strlen($url) > 250) { fail('The address is too long'); }
    $c = trk_hook_url_check($url);
    if (!$c[0]) { fail($c[1]); }
    $min = (string)arg('min_sev', 'all'); if (!in_array($min, array('all', 'warning', 'critical'), true)) { $min = 'all'; }
    $types = array();
    foreach (explode(',', (string)arg('types', '')) as $t) { $t = preg_replace('/[^a-z_]/', '', strtolower($t)); if ($t !== '') { $types[] = $t; } }
    $types = implode(',', array_slice(array_unique($types), 0, 20));
    $agency = (int)arg('agency_id', 0);
    if ((int)$u['agency_id'] !== 0) { $agency = (int)$u['agency_id']; }
    $active = arg('active', 1) ? 1 : 0;
    if ($id > 0) {
        $h = trk_hook_load($u, $id);
        q('UPDATE trk_hooks SET name=?, url=?, agency_id=?, types=?, min_sev=?, active=? WHERE id=?', array($name, $url, $agency, $types, $min, $active, (int)$h['id']));
        trk_audit($u, 'hook_edit', $name);
        ok(array('id' => $id));
    }
    $secret = 'whsec_' . bin2hex(random_bytes(16));
    q('INSERT INTO trk_hooks (name, url, secret, agency_id, types, min_sev, active, created) VALUES (?,?,?,?,?,?,?,?)', array($name, $url, $secret, $agency, $types, $min, $active, time()));
    $nid = q_id();
    trk_audit($u, 'hook_add', $name);
    ok(array('id' => $nid, 'secret' => $secret));   // shown one time
}

function act_hook_rotate($u) {
    $u = trk_user('admin');
    $h = trk_hook_load($u, arg('id', 0));
    $secret = 'whsec_' . bin2hex(random_bytes(16));
    q('UPDATE trk_hooks SET secret = ? WHERE id = ?', array($secret, (int)$h['id']));
    trk_audit($u, 'hook_rotate', $h['name']);
    ok(array('secret' => $secret));
}

function act_hook_delete($u) {
    $u = trk_user('admin');
    $h = trk_hook_load($u, arg('id', 0));
    q('DELETE FROM trk_hooks WHERE id = ?', array((int)$h['id']));
    q("DELETE FROM trk_outbox WHERE channel = 'webhook' AND dest = ?", array((string)$h['id']));
    trk_audit($u, 'hook_delete', $h['name']);
    ok(true);
}

// Sends a "ping" event right now so the admin can see that the other side answers.
function act_hook_test($u) {
    $u = trk_user('admin');
    $h = trk_hook_load($u, arg('id', 0));
    $body = json_encode(array('event' => 'ping', 'time' => time(), 'data' => array('message' => 'Hello from Etel Track')));
    $r = trk_hook_post($h, 'ping', $body);
    trk_hook_note($h['id'], $r[0], $r[2]);
    ok(array('sent' => $r[0], 'message' => $r[1]));
}
