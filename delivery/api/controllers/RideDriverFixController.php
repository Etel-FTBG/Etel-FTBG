<?php
// ============================================================
// Ask a waiting driver to fix their documents (rules and table in api/lib/driver_fix.php).
//   admin_driver_ask_changes { user_id, items[], note }   admin: tick what is wrong, write a note; the driver gets a push and a banner
//   admin_driver_fix_status  {}                           admin: { user_id: status } for every open or resubmitted request
//   driver_get_fix_request   {}                           driver: my latest open or resubmitted request (or null)
//   driver_fix_close         {}                           driver or admin: not needed any more (the admin approves -> closed)
// ============================================================
if (!defined('APP_VER')) { http_response_code(403); exit; }
require_once __DIR__ . '/../push.php';
require_once __DIR__ . '/../lib/driver_fix.php';

$pdo = db();
$u = require_auth($pdo);
etel_fix_ensure($pdo);
$uid = intval($u['id']);

try {
switch ($action) {

case 'admin_driver_ask_changes': {
    if ($u['role'] !== 'admin' || !user_has_capability($pdo, $u, 'users.manage')) fail('Admin only', 403);
    rate_limit_check($pdo, 'dfix:' . $uid, 30, 600, 600);
    rate_limit_fail($pdo, 'dfix:' . $uid);
    $did = isset($body['user_id']) ? intval($body['user_id']) : 0;
    if (!$did) fail('user_id is required');
    $known = etel_fix_items();
    $items = array();
    foreach ((isset($body['items']) && is_array($body['items'])) ? $body['items'] : array() as $k) {
        $k = (string)$k;
        if (isset($known[$k]) && !in_array($k, $items, true)) $items[] = $k;
    }
    $note = isset($body['note']) ? trim(preg_replace('/[\x00-\x1F\x7F]+/', ' ', (string)$body['note'])) : '';
    $note = mb_substr($note, 0, 300);
    if (!$items) fail('Tick at least one thing the driver must fix.');
    $chk = $pdo->prepare("SELECT 1 FROM ride_drivers WHERE user_id=? LIMIT 1");
    $chk->execute(array($did));
    if (!$chk->fetchColumn()) fail('Driver not found', 404);
    $pdo->prepare("UPDATE driver_fix_requests SET status='closed' WHERE driver_user_id=? AND status <> 'closed'")->execute(array($did));
    $pdo->prepare("INSERT INTO driver_fix_requests (driver_user_id, items, note, status, created_by, created_at) VALUES (?,?,?, 'open', ?, NOW())")
        ->execute(array($did, implode(',', $items), $note, $uid));
    $names = array();
    foreach ($items as $k) $names[] = $known[$k];
    etel_push_send_async($pdo, $did, 'Please update your driver documents',
        'We need: ' . implode(', ', $names) . '.' . ($note !== '' ? ' ' . mb_substr($note, 0, 80) : '') . ' Open the driver app to fix it.',
        array('type' => 'driver_fix_request', 'url' => 'https://ride.etel.et/driver/'));
    ok(array('asked' => true, 'items' => $items));
    break;
}

case 'admin_driver_fix_status': {
    if ($u['role'] !== 'admin' || !user_has_capability($pdo, $u, 'users.view')) fail('Admin only', 403);
    $q = $pdo->query("SELECT driver_user_id, status, items, note, created_at, resubmitted_at FROM driver_fix_requests WHERE status <> 'closed' ORDER BY id ASC");
    $map = array();
    foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $map[intval($r['driver_user_id'])] = array('status' => $r['status'], 'items' => array_values(array_filter(explode(',', (string)$r['items']))),
                                                   'note' => $r['note'], 'created_at' => $r['created_at'], 'resubmitted_at' => $r['resubmitted_at']);
    }
    ok(array('requests' => (object)$map));
    break;
}

case 'driver_get_fix_request': {
    $r = etel_fix_latest($pdo, $uid);
    ok(array('request' => $r, 'labels' => etel_fix_items()));
    break;
}

case 'driver_fix_close': {
    $did = $uid;
    if ($u['role'] === 'admin' && isset($body['user_id'])) {
        if (!user_has_capability($pdo, $u, 'users.manage')) fail('Admin only', 403);
        $did = intval($body['user_id']);
    }
    $pdo->prepare("UPDATE driver_fix_requests SET status='closed' WHERE driver_user_id=? AND status <> 'closed'")->execute(array($did));
    ok(array('closed' => true));
    break;
}

default:
    fail('Unknown action', 404);
}
} catch (Exception $e) {
    fail_ex($e, 'Fix request failed', 500);
}
