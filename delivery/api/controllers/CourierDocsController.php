<?php
// ============================================================
// Courier documents (rules in api/lib/courier_docs.php).
//   courier_docs_get          {}                       courier: what is on file (no picture links), what is missing, any open "please fix" request
//   courier_docs_save         { id_type, id_number, id_photo_url, selfie_url, licence_number, licence_photo_url, emergency_name, emergency_phone,
//                               address, plate_number, front, side, back }   courier: save what was sent; anything not sent stays as it is
//   admin_courier_docs_status { user_id }              admin: what is missing and the open fix request for one courier
//   admin_courier_ask_changes { user_id, items[], note } admin: tick what is wrong; the courier gets a push and a banner
// ============================================================
if (!defined('APP_VER')) { http_response_code(403); exit; }
require_once __DIR__ . '/../push.php';
require_once __DIR__ . '/../lib/courier_docs.php';

$pdo = db();
$u = require_auth($pdo);
$uid = intval($u['id']);

try {
switch ($action) {

case 'courier_docs_get': {
    if ($u['role'] !== 'courier') fail('Courier access required', 403);
    etel_courier_details_ensure($pdo); etel_vp_ensure($pdo); etel_fix_ensure($pdo);
    $c = etel_cdoc_courier($pdo, $uid);
    if (!$c) fail('Courier profile not found', 404);
    $det = etel_courier_details_get($pdo, $uid);
    $vt = isset($c['vehicle_type']) ? (string)$c['vehicle_type'] : '';
    $plate = isset($c['plate_number']) ? (string)$c['plate_number'] : '';
    $have = array();
    foreach (array('id_photo_url', 'selfie_url', 'licence_photo_url', 'vehicle_photo_front', 'vehicle_photo_side', 'vehicle_photo_back') as $k) $have[$k] = ($det && !empty($det[$k]));
    $text = array();
    foreach (array('id_type', 'id_number', 'licence_number', 'emergency_name', 'emergency_phone', 'address') as $k) $text[$k] = $det ? (string)$det[$k] : '';
    ok(array('approval_status' => isset($c['approval_status']) ? $c['approval_status'] : 'approved', 'approval_note' => isset($c['approval_note']) ? $c['approval_note'] : null,
             'vehicle_type' => $vt, 'plate_number' => $plate, 'text' => $text, 'have' => $have,
             'missing' => etel_cdoc_missing($det, $vt, $plate), 'labels' => etel_cdoc_items(), 'id_types' => etel_courier_id_types(),
             'needs_plate' => etel_courier_vehicle_needs_plate($vt), 'needs_licence' => ($vt === 'motorcycle'), 'needs_vehicle_photos' => ($vt !== 'on_foot'),
             'fix' => etel_fix_latest($pdo, $uid)));
    break;
}

case 'courier_docs_save': {
    if ($u['role'] !== 'courier') fail('Courier access required', 403);
    rate_limit_check($pdo, 'cdoc:' . $uid, 40, 600, 600);
    rate_limit_fail($pdo, 'cdoc:' . $uid);
    etel_courier_details_ensure($pdo); etel_vp_ensure($pdo); etel_fix_ensure($pdo);
    $c = etel_cdoc_courier($pdo, $uid);
    if (!$c) fail('Courier profile not found', 404);
    $set = array(); $val = array();
    $T = function ($k, $max) use ($body) { return isset($body[$k]) ? mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]+/', ' ', (string)$body[$k])), 0, $max) : null; };
    $types = etel_courier_id_types();
    $idType = $T('id_type', 20);
    $had = etel_courier_details_get($pdo, $uid);
    $hadType = $had && !empty($had['id_type']) ? (string) $had['id_type'] : '';
    if ($idType !== null && $idType !== '') { if (!isset($types[$idType]) || !etel_cdoc_id_claim_ok($idType, $hadType)) fail('Choose the kind of ID'); $set[] = 'id_type = ?'; $val[] = $idType; }
    if ($hadType === 'etelid' && ($idType === null || $idType === '' || $idType === 'etelid')) unset($body['id_number']);   // the number came from Etel-ID
    foreach (array('id_number' => 60, 'licence_number' => 60, 'emergency_name' => 100, 'emergency_phone' => 30, 'address' => 200) as $k => $max) {
        $v = $T($k, $max);
        if ($v !== null && $v !== '') { $set[] = $k . ' = ?'; $val[] = $v; }
    }
    $photos = array('id_photo_url' => 'cid_', 'selfie_url' => 'csel_', 'licence_photo_url' => 'clic_');
    foreach ($photos as $k => $prefix) {
        if (!isset($body[$k]) || trim((string)$body[$k]) === '') continue;
        $ok = etel_cdoc_photo($body[$k], $uid, $prefix);
        if ($ok === false) fail('A picture is not valid. Please upload it again.');
        $set[] = $k . ' = ?'; $val[] = $ok;
    }
    $vp = etel_vp_body_strict($body);
    $plate = $T('plate_number', 30);
    if (!$set && !array_filter($vp) && ($plate === null || $plate === '')) fail('Nothing to save. Add at least one detail or picture.');
    $pdo->prepare('INSERT IGNORE INTO courier_details (user_id, created_by) VALUES (?, 0)')->execute(array($uid));
    if ($set) { $val[] = $uid; $pdo->prepare('UPDATE courier_details SET ' . implode(', ', $set) . ' WHERE user_id = ?')->execute($val); }
    etel_vp_save($pdo, 'courier', $uid, $vp);
    if ($plate !== null && $plate !== '' && array_key_exists('plate_number', $c)) {
        $pdo->prepare('UPDATE couriers SET plate_number = ? WHERE user_id = ?')->execute(array(strtoupper($plate), $uid));
        $c['plate_number'] = strtoupper($plate);
    }
    etel_fix_mark_resubmitted($pdo, $uid);
    $det = etel_courier_details_get($pdo, $uid);
    $vt = isset($c['vehicle_type']) ? (string)$c['vehicle_type'] : '';
    $miss = etel_cdoc_missing($det, $vt, isset($c['plate_number']) ? $c['plate_number'] : '');
    ok(array('saved' => true, 'missing' => $miss, 'complete' => !$miss));
    break;
}

case 'admin_courier_docs_status': {
    if ($u['role'] !== 'admin' || !user_has_capability($pdo, $u, 'users.view')) fail('Admin only', 403);
    etel_courier_details_ensure($pdo); etel_vp_ensure($pdo); etel_fix_ensure($pdo);
    $cid = isset($body['user_id']) ? intval($body['user_id']) : 0;
    $c = $cid ? etel_cdoc_courier($pdo, $cid) : null;
    if (!$c) fail('Courier not found', 404);
    $det = etel_courier_details_get($pdo, $cid);
    $vt = isset($c['vehicle_type']) ? (string)$c['vehicle_type'] : '';
    ok(array('missing' => etel_cdoc_missing($det, $vt, isset($c['plate_number']) ? $c['plate_number'] : ''), 'labels' => etel_cdoc_items(), 'fix' => etel_fix_latest($pdo, $cid)));
    break;
}

case 'admin_courier_ask_changes': {
    if ($u['role'] !== 'admin' || !user_has_capability($pdo, $u, 'users.manage')) fail('Admin only', 403);
    rate_limit_check($pdo, 'cfix:' . $uid, 30, 600, 600);
    rate_limit_fail($pdo, 'cfix:' . $uid);
    etel_fix_ensure($pdo);
    $cid = isset($body['user_id']) ? intval($body['user_id']) : 0;
    if (!$cid || !etel_cdoc_courier($pdo, $cid)) fail('Courier not found', 404);
    $known = etel_cdoc_items();
    $items = array();
    foreach ((isset($body['items']) && is_array($body['items'])) ? $body['items'] : array() as $k) {
        $k = (string)$k;
        if (isset($known[$k]) && !in_array($k, $items, true)) $items[] = $k;
    }
    if (!$items) fail('Tick at least one thing the courier must fix.');
    $note = isset($body['note']) ? mb_substr(trim(preg_replace('/[\x00-\x1F\x7F]+/', ' ', (string)$body['note'])), 0, 300) : '';
    $pdo->prepare("UPDATE driver_fix_requests SET status='closed' WHERE driver_user_id=? AND status <> 'closed'")->execute(array($cid));
    $pdo->prepare("INSERT INTO driver_fix_requests (driver_user_id, items, note, status, created_by, created_at) VALUES (?,?,?, 'open', ?, NOW())")
        ->execute(array($cid, implode(',', $items), $note, $uid));
    $names = array();
    foreach ($items as $k) $names[] = $known[$k];
    etel_push_send_async($pdo, $cid, 'Please update your courier documents',
        'We need: ' . implode(', ', $names) . '.' . ($note !== '' ? ' ' . mb_substr($note, 0, 80) : '') . ' Open the courier app to fix it.',
        array('type' => 'courier_fix_request', 'url' => '/delivery/courier/'));
    ok(array('asked' => true, 'items' => $items));
    break;
}

default:
    fail('Unknown action', 404);
}
} catch (Exception $e) {
    fail_ex($e, 'Courier documents failed', 500);
}
