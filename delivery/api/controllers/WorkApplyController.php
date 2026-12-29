<?php
// work_apply_status {} and work_apply_courier {vehicle_type, plate_number, home_zone} (any signed-in person; lib/work_apply.php). ASCII only.
if (!defined('APP_VER')) { http_response_code(403); exit; }
require_once __DIR__ . '/../lib/work_apply.php';
require_once __DIR__ . '/../lib/desk_register.php';

$pdo = db();
$u = require_auth($pdo);

switch ($action) {
case 'work_apply_status': {
    ok(etel_apply_state($pdo, $u));
    break;
}
case 'work_apply_courier': {
    rate_limit_check($pdo, 'apply:' . intval($u['id']), 8, 3600, 3600);
    rate_limit_fail($pdo, 'apply:' . intval($u['id']));
    $copy = function ($photo, $uid) { return etel_desk_copy_photo(array('extras' => array('photo' => $photo)), 'driver_documents', 'csel_', $uid); };
    $r = etel_apply_courier($pdo, $u, $body, $copy);
    if (!$r['ok']) fail($r['message'], 400);
    error_log('[ETEL][apply] courier application from user ' . intval($u['id']));
    ok($r);
    break;
}
case 'work_apply_business': {
    rate_limit_check($pdo, 'apply:' . intval($u['id']), 8, 3600, 3600);
    rate_limit_fail($pdo, 'apply:' . intval($u['id']));
    $r = etel_apply_business($pdo, $u, $body);
    if (!$r['ok']) fail($r['message'], 400);
    error_log('[ETEL][apply] business application from user ' . intval($u['id']));
    ok($r);
    break;
}
default:
    fail('Unknown action: ' . $action, 404);
}
