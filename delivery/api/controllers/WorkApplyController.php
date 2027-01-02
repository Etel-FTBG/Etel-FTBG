<?php
// work_apply_status, work_apply_courier, work_apply_business, work_apply_driver_info, work_apply_driver (any signed-in person;
// lib/work_apply.php, lib/work_apply_driver.php). ASCII only.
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
case 'work_apply_driver_info': {
    $r = etel_apply_driver_info($pdo, $u);
    if (!$r['ok']) fail($r['message'], 400);
    ok($r);
    break;
}
case 'work_apply_driver': {
    rate_limit_check($pdo, 'apply:' . intval($u['id']), 8, 3600, 3600);
    rate_limit_fail($pdo, 'apply:' . intval($u['id']));
    $copy = function ($photo, $uid) { return etel_desk_copy_photo(array('extras' => array('photo' => $photo)), 'driver_selfies', 'selfie_', $uid); };
    // a picture this person uploaded (api/upload.php names it with their own number) and that is really on disk
    $owned = function ($url, $uid, $folder, $prefix) {
        $path = parse_url($url, PHP_URL_PATH);
        if (!is_string($path) || !preg_match('#/uploads/' . $folder . '/(' . $prefix . intval($uid) . '_[0-9]+_[0-9a-f]{8}\.(?:jpg|png|gif|webp))$#', $path, $m)) return false;
        return is_file(dirname(__DIR__, 2) . '/uploads/' . $folder . '/' . $m[1]);
    };
    $r = etel_apply_driver($pdo, $u, $body, $copy, $owned);
    if (!$r['ok']) fail($r['message'], 400);
    error_log('[ETEL][apply] driver application from user ' . intval($u['id']));
    ok($r);
    break;
}
default:
    fail('Unknown action: ' . $action, 404);
}
