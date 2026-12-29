<?php
// The parts of the desk registration that answer the request (used by controllers/PeopleRegisterController.php). ASCII only.
if (!defined('APP_VER')) { http_response_code(403); exit; }
require_once __DIR__ . '/desk_etelid.php';

function etel_desk_taken_text($role) {
    $n = array('admin' => 'an admin', 'driver' => 'a driver', 'courier' => 'a courier', 'service_giver' => 'a business', 'customer' => 'another person\'s');
    return 'This number already has ' . (isset($n[$role]) ? $n[$role] : 'another') . ' account. It can not be used here.';
}

// admin_etelid_person {q, role}: who this is and which account they would get.
function etel_desk_answer_person($pdo, $body) {
    $role = (isset($body['role']) && in_array($body['role'], array('driver', 'service_giver'), true)) ? $body['role'] : 'courier';
    $r = etel_desk_find(isset($body['q']) ? $body['q'] : '');
    if (!$r['ok']) fail($r['message'], $r['code']);
    etel_desk_ensure($pdo);
    $a = etel_desk_account($pdo, $r['member'], $role);
    ok($r['member'] + etel_desk_extras($r['member']) + array('account' => $a['mode'], 'account_text' => $a['mode'] === 'taken' ? etel_desk_taken_text($a['role']) : ''));
}

// Called at the start of admin_register_driver / _courier. null when no Etel-ID was sent (the typed form). Otherwise the name, phone and
// a throwaway password are put into $body from EtelID (never from the page), and the account to use comes back. An existing account for
// this job is only linked, and the request ends here.
function etel_desk_start($pdo, &$body, $role) {
    if (empty($body['etel_id'])) return null;
    $r = etel_desk_find($body['etel_id']);
    if (!$r['ok']) fail($r['message'], $r['code']);
    $m = $r['member'];
    etel_desk_ensure($pdo);
    $a = etel_desk_account($pdo, $m, $role);
    if ($a['mode'] === 'taken') fail(etel_desk_taken_text($a['role']), 409);
    if ($a['mode'] === 'link') {
        etel_desk_mark($pdo, $a['id'], $m['etel_id']);
        etel_desk_flag_limited($pdo, $a['id'], $m);
        ok(array('user_id' => $a['id'], 'role' => $role, 'name' => $m['full_name'], 'phone' => $m['phone'], 'linked' => true,
                 'message' => 'Linked. They can now sign in with their Etel-ID password.'));
    }
    $body['name'] = $m['full_name'];
    $body['phone'] = $m['phone'];
    $body['password'] = bin2hex(openssl_random_pseudo_bytes(16));   // never used: they sign in with Etel-ID
    return array('member' => $m, 'extras' => etel_desk_extras($m), 'upgrade' => $a['mode'] === 'upgrade' ? $a['id'] : 0);
}

function etel_desk_flag_limited($pdo, $uid, $member) {
    require_once __DIR__ . '/../etelid_bridge.php';
    try { etelid_bridge_set_limited($pdo, $uid, !$member['full_id']); } catch (Exception $e) { /* set again at their sign-in */ }
}

// Their Etel-ID profile photo, copied into the folder a desk photo would be in. Returns the same kind of address as upload.php, or ''.
function etel_desk_copy_photo($desk, $folder, $prefix, $adminId) {
    $name = etel_desk_save_photo($desk['extras']['photo'], dirname(__DIR__, 2) . '/uploads/' . $folder, $prefix, $adminId);
    if ($name === '') return '';
    $proto = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $base = rtrim(dirname(dirname($_SERVER['SCRIPT_NAME'])), '/');
    return $proto . '://' . $_SERVER['HTTP_HOST'] . $base . '/uploads/' . $folder . '/' . $name;
}
