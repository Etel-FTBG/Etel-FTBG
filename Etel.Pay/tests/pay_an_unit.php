<?php
/**
 * ETEL Pay: Analytics.
 *   php Etel.Pay/tests/pay_an_unit.php
 * Runs the REAL ep_my_analytics case (read only) on a test database, then checks the page.
 */
$W = __DIR__ . '/../wallet';
if (isset($argv[1]) && $argv[1] === 'call') {
    define('EP_TBL_TX', 'T_tx');
    $pdo = new PDO('sqlite:' . $argv[2]);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    function ep_db() { global $pdo; return $pdo; }
    function ep_ok($d = null, $m = '') { echo json_encode($d); exit; }
    function ep_auth_id() { return 1; }
    function in_str($k, $d = '') { global $argv; return $k === 'period' ? (string)$argv[4] : $d; }
    require $argv[3] . '/api/ep_r3.php';
    ep_route_part3('ep_my_analytics');
    exit;
}
$fails = 0;
function check($name, $cond) { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . "\n"; if (!$cond) $fails++; }
function src($f) { global $W; return is_file("$W/$f") ? (string)file_get_contents("$W/$f") : ''; }
$db = tempnam(sys_get_temp_dir(), 'an');
$p = new PDO('sqlite:' . $db);
$p->exec('CREATE TABLE T_tx (sender_ep_id INT, receiver_ep_id INT, type TEXT, amount REAL, status TEXT, created_at TEXT)');
$ago = function ($d) { return date('Y-m-d H:i:s', strtotime("-$d days")); };
$add = $p->prepare('INSERT INTO T_tx VALUES (?,?,?,?,?,?)');
foreach (array(array(1, 2, 'send', 10, 'completed', $ago(1)), array(1, 2, 'send', 20, 'completed', $ago(20)), array(1, 2, 'send', 40, 'completed', $ago(60)), array(1, 2, 'send', 80, 'completed', $ago(400)),
    array(2, 1, 'send', 5, 'completed', $ago(1)), array(1, 2, 'send', 999, 'pending', $ago(1)), array(2, 3, 'send', 777, 'completed', $ago(1))) as $r) $add->execute($r);
$p = null;
$run = function ($period) use ($db, $W) { return json_decode((string)shell_exec(PHP_BINARY . ' ' . escapeshellarg(__FILE__) . ' call ' . escapeshellarg($db) . ' ' . escapeshellarg($W) . ' ' . escapeshellarg($period)), true); };
foreach (array('7d' => 10, '30d' => 30, '90d' => 70, 'all' => 150) as $k => $sum) {
    $o = $run($k);
    check("$k: my own finished payments only, out $sum", ($o['sent']['amount'] ?? -1) == $sum && ($o['period'] ?? '') === $k);
}
$o = $run('1; DROP TABLE T_tx'); check('anything else is 30 days', ($o['period'] ?? '') === '30d' && ($o['sent']['amount'] ?? -1) == 30);
$o = $run('7d'); $day = 0; foreach ((array)($o['daily'] ?? array()) as $r) $day += $r['vol'];
check('the daily list counts finished payments only', $day == 15 && ($o['received']['amount'] ?? -1) == 5);
unlink($db);
$h = src('analytics.html'); $j = src('js/analytics.js'); $sw = src('sw.js');
check('new style base, not the old ones', strpos($h, 'css/ep-base.css') !== false && !preg_match('#css/(pay\.css|pay-theme|pay-desktop|etel-design)#', $h));
check('no inline or outside scripts, no floating helper', strpos($h, 'js/analytics.js') !== false && !preg_match('#<script(?![^>]*src=)[^>]*>#', $h) && !preg_match('#src="https?://#', $h) && strpos($h, 'etel-ai-widget') === false);
check('server words are never written as HTML', $j !== '' && strpos($j, 'innerHTML') === false);
check('service worker knows the new file', preg_match('/etelpay-v(\d+)/', $sw, $m) && (int)$m[1] >= 45 && strpos($sw, 'analytics.js') !== false);
echo $fails ? "FAILED: $fails\n" : "ALL PASSED\n";
exit($fails ? 1 : 0);
