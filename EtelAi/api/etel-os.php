<?php
// ============================================================
// ETEL AI - session check. File: EtelAi/api/etel-os.php
// Signing in with a phone and password here is closed: people sign in with EtelID.
// ASCII only.
// ============================================================

require_once __DIR__ . '/lib/core.php';
etelai_headers('GET, POST, OPTIONS');
etelai_catch_all();

function ok($d) { echo json_encode(array('ok' => true, 'data' => $d)); exit; }

$action = isset($_GET['action']) && is_string($_GET['action']) ? $_GET['action'] : 'status';
$body   = json_decode((string) file_get_contents('php://input', false, null, 0, 10000), true);
if (!is_array($body)) $body = array();

$token = '';
if (isset($body['token']) && is_string($body['token'])) $token = $body['token'];
elseif (isset($_SERVER['HTTP_X_ETEL_TOKEN'])) $token = (string) $_SERVER['HTTP_X_ETEL_TOKEN'];
elseif (isset($_GET['token']) && is_string($_GET['token'])) $token = $_GET['token'];

switch ($action) {
    case 'status':
        ok(array('project' => 'Etel-ID Connector', 'status' => 'online'));

    case 'login':
    case 'etelid_login':
        etelai_fail('Sign in with EtelID', 410);

    case 'verify_token':
    case 'etelid_verify':
        if ($token === '') etelai_fail('token required', 400);
        $member = etelai_member_from_token($token);
        if (!$member) etelai_fail('Invalid or expired token', 401);
        ok(array('valid' => true, 'member' => array(
            'id'        => $member['member_id'],
            'etel_id'   => $member['etel_id'],
            'full_name' => $member['full_name'],
            'phone'     => $member['phone'],
            'companies' => $member['companies'],
        )));

    case 'logout':
    case 'etelid_logout':
        if ($token !== '') {
            etelai_db()->prepare('DELETE FROM ' . etelai_etelid_tbl('sessions') . ' WHERE token = ?')->execute(array($token));
        }
        ok(array('logged_out' => true));

    default:
        etelai_fail('Unknown action', 404);
}
