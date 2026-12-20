<?php
// A tiny pretend EtelID service, for tests only. Same answers and shapes as the real one
// (EtelId/includes/class-etelid-service-api.php). Run: php -S 127.0.0.1:8100 tests/mock_etelid.php
header('Content-Type: application/json');
$KEY = 'test-etelid-key-0123456789abcd';
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$route = basename($path);
$key = isset($_SERVER['HTTP_X_ETEL_SERVICE_KEY']) ? $_SERVER['HTTP_X_ETEL_SERVICE_KEY'] : '';
function err($status, $code, $msg, $extra = array()) {
    http_response_code($status);
    echo json_encode(array('code' => $code, 'message' => $msg, 'data' => array_merge(array('status' => $status), $extra)));
    exit;
}
if ($key === '') { err(403, 'forbidden', 'Missing X-Etel-Service-Key header.'); }
if (!hash_equals($KEY, $key)) { err(403, 'forbidden', 'Invalid service key.'); }
$in = json_decode(file_get_contents('php://input'), true);
if (!is_array($in)) { $in = array(); }
$people = array(
    'ET-100' => array('Abel Tesfaye', '+251911000100', 'active'),
    'ET-200' => array('Beza Lemma', '+251911000200', 'active'),     // two-step on
    'ET-300' => array('Caleb Fikre', '+251911000300', 'suspended'),
    'ET-400' => array('Dina Hailu', '+251911000400', 'active')      // valid EtelID, no Etel Track access
);
function find($people, $ident) {
    $i = strtoupper(trim($ident));
    if (isset($people[$i])) { return $i; }
    foreach ($people as $id => $p) { if ($p[1] === trim($ident)) { return $id; } }   // phone number works too
    return null;
}
function member($people, $id) {
    return array('etel_id' => $id, 'full_name' => $people[$id][0], 'phone' => $people[$id][1], 'email' => 'secret@x.et', 'status' => $people[$id][2],
        'kyc_level' => 2, 'profile_limited' => false, 'phone_trusted' => true, 'tg_chat_id' => '999', 'wa_phone' => '');
}
$ident = isset($in['identifier']) ? (string)$in['identifier'] : '';
if ($route === 'resolve') {
    $id = find($people, $ident);
    if (!$id) { err(404, 'not_found', 'No EtelID member matches that identifier.'); }
    echo json_encode(array('ok' => true, 'member' => member($people, $id))); exit;
}
if ($route === 'authenticate') {
    if ((isset($in['app']) ? $in['app'] : '') !== 'track') { err(400, 'bad_request', 'app should be track in this test'); }
    $id = find($people, $ident);
    if (!$id) { err(404, 'not_found', 'No EtelID account found for that identifier.'); }
    if ($people[$id][2] === 'suspended') { err(403, 'suspended', 'This EtelID is suspended. Contact security@etelgroup.com.'); }
    if (!isset($in['password']) || $in['password'] !== 'good-pass-123') { err(401, 'wrong_password', 'Incorrect EtelID password.'); }
    $tw = false;
    if ($id === 'ET-200') {
        $c = isset($in['totp_code']) ? $in['totp_code'] : '';
        if ($c === '') { err(401, 'requires_2fa', 'Enter the 6-digit code from your authenticator app (or a backup code).', array('requires_2fa' => true)); }
        if ($c !== '123456') { err(401, 'bad_2fa', 'That code is not right. Check the time on your phone and try again.', array('requires_2fa' => true)); }
        $tw = true;
    }
    echo json_encode(array('ok' => true, 'member' => member($people, $id), 'twofa_verified' => $tw)); exit;
}
err(404, 'rest_no_route', 'No route');
