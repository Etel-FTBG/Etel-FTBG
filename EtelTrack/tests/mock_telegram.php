<?php
// A tiny pretend Telegram Bot API, for tests only. Run: php -S 127.0.0.1:8105 tests/mock_telegram.php
// Real routes: /bot/getMe, /bot/getUpdates, /bot/sendMessage. Test helpers: /_push?chat=..&text=.., /_sent, /_reset
header('Content-Type: application/json');
$dir = sys_get_temp_dir() . '/mocktg';
if (!is_dir($dir)) { mkdir($dir); }
$route = basename(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
function load($f) { $j = file_exists($f) ? json_decode(file_get_contents($f), true) : null; return is_array($j) ? $j : array(); }
$upF = $dir . '/updates.json'; $seF = $dir . '/sent.json';
if ($route === '_reset') { @unlink($upF); @unlink($seF); echo '{}'; exit; }
if ($route === '_push') {
    $u = load($upF);
    $u[] = array('update_id' => count($u) + 1, 'message' => array('text' => (string)$_GET['text'],
        'chat' => array('id' => (int)$_GET['chat'], 'type' => isset($_GET['type']) ? $_GET['type'] : 'private')));
    file_put_contents($upF, json_encode($u)); echo '{}'; exit;
}
if ($route === '_sent') { echo json_encode(load($seF)); exit; }
if ($route === 'getMe') { echo json_encode(array('ok' => true, 'result' => array('username' => 'EtelTrackTestBot'))); exit; }
if ($route === 'getUpdates') { echo json_encode(array('ok' => true, 'result' => load($upF))); exit; }
if ($route === 'sendMessage') {
    $in = json_decode(file_get_contents('php://input'), true);
    if ((string)$in['chat_id'] === '999') { http_response_code(403); echo json_encode(array('ok' => false, 'description' => 'Forbidden: bot was blocked by the user')); exit; }
    $s = load($seF); $s[] = array('chat' => (string)$in['chat_id'], 'text' => (string)$in['text']);
    file_put_contents($seF, json_encode($s)); echo json_encode(array('ok' => true, 'result' => array())); exit;
}
http_response_code(404); echo json_encode(array('ok' => false));
