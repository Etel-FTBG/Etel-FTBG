<?php
/**
 * ETEL Pay Y7: Limits and safety.
 *   php Etel.Pay/tests/pay_y7_unit.php
 * Runs the REAL ep_home_status case on a test database and checks it agrees with the REAL limit check.
 */
$W = __DIR__ . '/../wallet';
if (isset($argv[1]) && $argv[1] === 'call') {
    define('EP_TBL_TX', 'T_tx'); define('EP_TBL_USERS', 'T_users'); define('EP_TBL_PREFIX', 'T_');
    $pdo = new PDO('sqlite:' . $argv[2]);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->sqliteCreateFunction('CURDATE', function () { return date('Y-m-d'); }, 0);
    function ep_db() { global $pdo; return $pdo; }
    function ep_ok($d = null, $m = '') { echo json_encode($d); exit; }
    function ep_err($m, $c = 400) { echo json_encode(array('error' => $m)); exit; }
    function ep_auth_id() { return 1; }
    require $argv[3] . '/api/ep_pin.php';
    require $argv[3] . '/api/ep_limit.php';
    if ($argv[4] === 'status') { require $argv[3] . '/api/ep_r2.php'; ep_route_part2('ep_home_status'); exit; }
    echo json_encode(ep_daily_limit_problem($pdo, 1, (float)$argv[4]));
    exit;
}
$fails = 0;
function check($name, $cond) { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . "\n"; if (!$cond) $fails++; }
function src($f) { global $W; return is_file("$W/$f") ? (string)file_get_contents("$W/$f") : ''; }
function run($db, $what) { global $W; return json_decode((string)shell_exec(PHP_BINARY . ' ' . escapeshellarg(__FILE__) . ' call ' . escapeshellarg($db) . ' ' . escapeshellarg($W) . ' ' . escapeshellarg($what)), true); }

$db = tempnam(sys_get_temp_dir(), 'y7');
$p = new PDO('sqlite:' . $db);
$p->exec('CREATE TABLE T_users (id INTEGER PRIMARY KEY, pin_hash TEXT, etelid_kyc_level INT)');
$p->exec('CREATE TABLE T_options (option_name TEXT, option_value TEXT)');
$p->exec('CREATE TABLE T_tx (sender_ep_id INT, currency TEXT, type TEXT, amount REAL, created_at TEXT)');
$p->exec("INSERT INTO T_users VALUES (1,'ETELID_SSO',2)");
$now = date('Y-m-d H:i:s');
$p->exec("INSERT INTO T_tx VALUES (1,'ETB','send',300,'$now'),(1,'ETB','payment',170,'$now'),(1,'ETB','withdraw',999,'$now'),(1,'ETB','refund',888,'$now'),(1,'USD','send',50,'$now'),(2,'ETB','send',777,'$now'),(1,'ETB','send',5000,'2020-01-01 00:00:00')");

$s = run($db, 'status');
check('no limit set: daily_limit is 0, nothing is invented', array_key_exists('daily_limit', (array)$s) && $s['daily_limit'] == 0);
check('sent today: my own ETB payments only (no admin debit, refund, other person, old day)', ($s['sent_today'] ?? -1) == 470);
$p->exec("INSERT INTO T_options VALUES ('etel_pay_daily_limit','1000')");
$s = run($db, 'status');
check('the Admin limit is the one shown', ($s['daily_limit'] ?? -1) == 1000);
check('the money check agrees: the rest of the limit is allowed', run($db, '530') === array());
check('the money check agrees: one birr more is refused', !empty(run($db, '531')));
check('the old answers are still there', ($s['has_pin'] ?? null) === false && ($s['level'] ?? null) === 2);
$p = null; unlink($db);

$html = src('safety.html'); $js = src('js/safety.js'); $sw = src('sw.js');
check('the page exists, with no inline or outside scripts', strpos($html, 'js/safety.js') !== false && !preg_match('#<script(?![^>]*src=)[^>]*>#', $html) && !preg_match('#<script[^>]+src="https?://#', $html));
check('server words are never written as HTML', $js !== '' && strpos($js, 'innerHTML') === false);
check('no money call on this page', $js !== '' && !preg_match('/etel_pay_send|qr_process|paylink_pay|\.send\(|topup|admin_/', $js));
check('the PIN is never logged or stored', $js !== '' && !preg_match('/console\.|localStorage|sessionStorage/', $js));
check('no made-up limit number in the page', $js !== '' && strpos($js . $html, '50,000') === false && strpos($js . $html, '50000') === false);
check('Me and Home lead to it', strpos(src('profile.html'), 'safety.html') !== false && strpos(src('wallet.html'), 'safety.html') !== false);
check('files stay small', $html !== '' && strlen($html) < 30000 && strlen($js) < 30000);
check('service worker knows the page', preg_match('/etelpay-v(\d+)/', $sw, $m) && (int)$m[1] >= 42 && strpos($sw, 'safety.js') !== false);
echo $fails ? "FAILED: $fails\n" : "ALL PASSED\n";
exit($fails ? 1 : 0);
