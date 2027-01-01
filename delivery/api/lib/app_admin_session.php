<?php
// The ETEL app, after the person gave a fingerprint, asks for a separate Admin sign-in for its Admin page (so no password is typed again).
// Only an app sign-in may ask: one that never reported use. A web page's sign-in does (lib/idle_session.php), so a browser left on Admin can not
// make itself new sign-ins to escape the 15-minute rule. ASCII only.
if (!defined('APP_VER')) { http_response_code(403); exit; }

// $d: used($token), mfa($token), mark($token), make() - the caller's own functions (tests give their own).
function etel_app_admin_session($u, $token, $d) {
    if (!isset($u['role']) || $u['role'] !== 'admin') return array('ok' => false, 'message' => 'Admin access required');
    if (call_user_func($d['used'], $token)) return array('ok' => false, 'message' => 'Sign in on the Admin page.');
    $new = call_user_func($d['make']);
    if ($new === $token) { sleep(1); $new = call_user_func($d['make']); }   // sign-ins made in the same second are the same string
    if (call_user_func($d['mfa'], $token)) call_user_func($d['mark'], $new);   // the two-step code was already checked for this person
    $user = array('id' => $u['id'], 'name' => isset($u['name']) ? $u['name'] : '', 'phone' => isset($u['phone']) ? $u['phone'] : '',
        'role' => 'admin', 'staff_role' => isset($u['staff_role']) ? $u['staff_role'] : null);
    return array('ok' => true, 'token' => $new, 'user' => $user);
}
