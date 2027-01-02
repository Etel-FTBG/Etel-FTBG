<?php
// sg_self_register {name, phone, password, business_name, service_type, zone, address, lat, lng}  (public: the owner has no account yet)
// A shop registers itself from sell.etel.et. It is "pending" (closed, hidden from customers) until an admin presses Verify.
// Only a NEW phone number: an existing account is never changed here. ASCII only.
if (!defined('APP_VER')) { http_response_code(403); exit; }
require_once __DIR__ . '/../lib/work_apply.php';

$pdo = db();
$name  = isset($body['name']) && is_string($body['name']) ? trim($body['name']) : '';
$phone = isset($body['phone']) && is_string($body['phone']) ? trim($body['phone']) : '';
$pw    = isset($body['password']) && is_string($body['password']) ? $body['password'] : '';
if (strlen($name) < 2 || strlen($name) > 120) fail('Enter your name.');
$phone = etel_validate_phone($phone);
if (!$phone) fail('Enter a valid Ethiopian mobile number, e.g. 0911234567');
if (strlen($pw) < 8) fail('Password must be at least 8 characters');
$f = etel_apply_business_fields($body);
if (!$f['ok']) fail($f['message']);

// The same limits as the customer sign-up (per number first: many phones share one carrier address).
rate_limit_check($pdo, 'register:' . $phone, 5, 3600, 1800);
rate_limit_check($pdo, 'register:ip', 60, 3600, 1800);
rate_limit_fail($pdo, 'register:' . $phone);
rate_limit_fail($pdo, 'register:ip');

etel_apply_business_schema($pdo);   // before the transaction
if (!etel_phone_lock($pdo, $phone)) fail('Please try again in a moment', 429);
if (etel_phone_taken($pdo, $phone)) {
    etel_phone_unlock($pdo, $phone);
    fail('This phone number already has an ETEL account. Sign in with it, or use another number.');
}
$uid = 0;
try {
    $pdo->beginTransaction();
    $pdo->prepare("INSERT INTO users (name, phone, password_hash, role, active, created_at) VALUES (?,?,?,'service_giver',1,?)")
        ->execute(array($name, $phone, password_hash($pw, PASSWORD_DEFAULT), date('Y-m-d H:i:s')));
    $uid = intval($pdo->lastInsertId());
    etel_apply_business_insert($pdo, $uid, $f);
    $pdo->commit();
} catch (Exception $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    etel_phone_unlock($pdo, $phone);
    error_log('[ETEL] shop self-register: ' . $e->getMessage());
    fail('Could not send your application. Try again.', 500);
}
etel_phone_unlock($pdo, $phone);
error_log('[ETEL][apply] new shop registered itself, user ' . $uid);
ok(array('token' => gen_token($uid), 'user' => array('id' => $uid, 'name' => $name, 'phone' => $phone, 'role' => 'service_giver')));
