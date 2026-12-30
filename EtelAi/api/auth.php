<?php
// ETEL AI - Sign in with EtelID, and sign out. No password is typed in ETEL AI. ASCII only.
//   GET  ?action=start        -> to EtelID, which sends the person back to login.html with a one-time code
//   POST ?action=redeem       {code, state} -> ETEL AI's own session
//   GET  ?action=me           -> who is signed in here
//   POST ?action=logout | logout_all
require_once __DIR__ . '/lib/session.php';
require_once __DIR__ . '/lib/etelid.php';
etelai_headers('GET, POST, OPTIONS');
etelai_catch_all();

function ok($d) { echo json_encode(array('ok' => true, 'data' => $d)); exit; }

$action = isset($_GET['action']) && is_string($_GET['action']) ? $_GET['action'] : 'me';
$post = $_SERVER['REQUEST_METHOD'] === 'POST';
$body = json_decode((string) file_get_contents('php://input', false, null, 0, 10000), true);
if (!is_array($body)) $body = array();

if ($action === 'start') {
    $hosts = array('ethelmarket.com', 'www.ethelmarket.com', 'etel.et', 'www.etel.et');
    $host = isset($_SERVER['HTTP_HOST']) ? strtolower($_SERVER['HTTP_HOST']) : '';
    header('Referrer-Policy: no-referrer');
    if (!in_array($host, $hosts, true)) {
        header('Location: https://ethelmarket.com/EtelAi/api/auth.php?action=start', true, 302);
        exit;
    }
    // The state ties the answer to this browser.
    $state = bin2hex(random_bytes(24));
    etelai_cookie(ETELAI_STATE_COOKIE, $state, 600);
    $sso = getenv('ETELAI_ETELID_SSO') ?: 'https://id.etel.et/wp-json/etelid/v1/sso/start';
    header('Location: ' . $sso . '?' . http_build_query(array(
        'app' => 'etel-ai', 'return' => 'https://' . $host . '/EtelAi/login.html', 'state' => $state)), true, 302);
    exit;
}

if ($action === 'redeem' && $post) {
    if (!etelai_origin_ok()) etelai_fail('Please start the sign-in again.', 403);
    $code  = isset($body['code']) && is_string($body['code']) ? $body['code'] : '';
    $state = isset($body['state']) && is_string($body['state']) ? $body['state'] : '';
    $mine  = etelai_cookie_value(ETELAI_STATE_COOKIE);
    if ($mine === '' || !hash_equals($mine, $state) || !preg_match('/^[a-f0-9]{64}$/', $code)) {
        etelai_fail('This sign-in has expired. Please try again.', 401);
    }
    etelai_cookie(ETELAI_STATE_COOKIE, '', 0);
    $d = etelai_etelid_call('sso_redeem', array('code' => $code, 'state' => $state, 'app' => 'etel-ai'));
    if ($d === null || empty($d['member']['etel_id'])) etelai_fail('Could not sign you in. Please try again.', 401);
    $s = etelai_db()->prepare('SELECT id, status FROM ' . etelai_etelid_tbl('members') . ' WHERE etel_id = ? LIMIT 1');
    $s->execute(array($d['member']['etel_id']));
    $row = $s->fetch();
    if (!$row || $row['status'] !== 'active') etelai_fail('This account cannot sign in.', 403);
    etelai_session_end(false);
    etelai_session_start($row['id']);
    ok(array('signed_in' => true));
}

if ($action === 'me') {
    $m = etelai_session_member();
    if (!$m) ok(array('signed_in' => false));
    // The admin mark for showing menus is kept for 5 minutes. Admin actions always ask EtelID again.
    $admin = (bool) $m['is_admin'];
    if (time() - (int) $m['admin_checked'] > 300) {
        $admin = etelai_role_is_admin($m['phone']);
        etelai_db()->prepare('UPDATE `' . etelai_session_tbl() . '` SET is_admin = ?, admin_checked = ? WHERE key_hash = ?')
            ->execute(array($admin ? 1 : 0, time(), $m['key_hash']));
    }
    $names = preg_split('/\s+/u', trim($m['full_name']));
    ok(array('signed_in' => true, 'csrf' => $m['csrf'], 'member' => array(
        'first_name' => $names[0], 'full_name' => $m['full_name'], 'etel_id' => $m['etel_id'],
        'companies' => $m['companies'], 'is_admin' => $admin,
    )));
}

if (($action === 'logout' || $action === 'logout_all') && $post) {
    etelai_current_member(true);
    etelai_session_end($action === 'logout_all');
    ok(array('logged_out' => true));
}

etelai_fail('Unknown request.', 404);
