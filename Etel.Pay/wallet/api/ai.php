<?php
// ETEL AI's door into ETEL Pay. ONE thing only: read the member's own balance, for their own screen.
// It cannot send, take, change or list anything. POST { company: "pay", tool: "balance", pass, args }.
// Key: define('ETELAI_PASS_KEY_PAY', '...') in config.php. No key = off. ASCII only.
error_reporting(0);
ini_set('display_errors', '0');
require_once __DIR__ . '/config.php';
require_once __DIR__ . '/ai_pass.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function epAiNo($message, $code) { http_response_code($code); echo json_encode(array('success' => false, 'message' => $message)); exit; }
function epAiOk($data) { echo json_encode(array('success' => true, 'data' => $data)); exit; }

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') epAiNo('Unknown request.', 405);
$body = json_decode((string) file_get_contents('php://input', false, null, 0, 8000), true);
if (!is_array($body)) $body = array();
$tool = isset($body['tool']) && is_string($body['tool']) ? $body['tool'] : '';
$args = isset($body['args']) && is_string($body['args']) ? $body['args'] : '';

try {
    $pdo = new PDO('mysql:host=' . EP_DB_HOST . ';dbname=' . EP_DB_NAME . ';charset=utf8mb4', EP_DB_USER, EP_DB_PASS,
        array(PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC, PDO::ATTR_EMULATE_PREPARES => false));
    $key = defined('ETELAI_PASS_KEY_PAY') ? (string) ETELAI_PASS_KEY_PAY : (string) getenv('ETELAI_PASS_KEY_PAY');
    $claims = epAiPass($pdo, 'pay', $key, $tool, $body['pass'] ?? '', $args);
    if (!$claims) epAiNo('The request from ETEL AI was not accepted.', 401);
    if ($tool !== 'balance') epAiNo('Unknown tool.', 404);

    // Who is this, as EtelID says right now.
    $ch = curl_init(rtrim(ETELID_SERVICE_URL, '/') . '/service/resolve');
    curl_setopt_array($ch, array(CURLOPT_POST => true, CURLOPT_POSTFIELDS => json_encode(array('identifier' => (string) $claims['m'])),
        CURLOPT_HTTPHEADER => array('Content-Type: application/json', 'X-Etel-Service-Key: ' . ETELID_SERVICE_KEY),
        CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8));
    $r = json_decode((string) curl_exec($ch), true);
    curl_close($ch);
    $m = is_array($r) && !empty($r['ok']) && !empty($r['member']) ? $r['member'] : null;
    if (!$m || ($m['etel_id'] ?? '') !== $claims['m']) epAiNo('Could not check this EtelID right now. Please try again.', 401);
    if (($m['status'] ?? '') !== 'active') epAiNo('This EtelID is not active.', 403);
    if (!empty($m['profile_limited'])) epAiNo('Your EtelID is limited to Ride. Finish your profile to use ETEL Pay.', 403);

    $last9 = substr(preg_replace('/\D+/', '', (string) ($m['phone'] ?? '')), -9);
    if (strlen($last9) !== 9) epAiOk(array('has_wallet' => false));
    $s = $pdo->prepare('SELECT balance_etb, balance_usd, status FROM ' . EP_TBL_USERS . ' WHERE RIGHT(phone, 9) = ? LIMIT 2');
    $s->execute(array($last9));
    $rows = $s->fetchAll();
    if (count($rows) > 1) epAiNo('Please open ETEL Pay to see your balance.', 409);   // never guess whose money it is
    if (!$rows) epAiOk(array('has_wallet' => false));
    epAiOk(array('has_wallet' => true, 'balance_etb' => (float) $rows[0]['balance_etb'], 'balance_usd' => (float) $rows[0]['balance_usd'],
        'status' => (string) $rows[0]['status']));
} catch (Exception $e) {
    error_log('[ETEL AI] pay: ' . $e->getMessage());
    epAiNo('ETEL Pay could not answer just now.', 500);
}
