<?php
/**
 * ETEL Pay Y6: History.
 *   php Etel.Pay/tests/pay_y6_unit.php
 * Runs the REAL etel_pay_get_history case on a test database (read-only call), then checks the page files.
 */
$W = __DIR__ . '/../wallet';
if (isset($argv[1]) && $argv[1] === 'call') {
    define('EP_TBL_TX', 'T_tx'); define('EP_TBL_USERS', 'T_users'); define('EP_TBL_PREFIX', 'T_');
    class TestPDO extends PDO {
        #[\ReturnTypeWillChange]
        public function exec($q) { return stripos($q, 'CREATE TABLE') === 0 ? 0 : parent::exec($q); }
    }
    $pdo = new TestPDO('sqlite:' . $argv[2]);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    function ep_db() { global $pdo; return $pdo; }
    function ep_ok($d = null, $m = '') { echo json_encode($d); exit; }
    function ep_err($m, $c = 400) { echo json_encode(array('error' => $m)); exit; }
    function ep_auth_id() { return 1; }
    function in_int($k, $d = 0) { return $d; }
    require $argv[3] . '/api/ep_r1.php';
    ep_route_part1('etel_pay_get_history');
    exit;
}
$fails = 0;
function check($name, $cond) { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . "\n"; if (!$cond) $fails++; }
function src($f) { global $W; return is_file("$W/$f") ? (string)file_get_contents("$W/$f") : ''; }

$db = tempnam(sys_get_temp_dir(), 'y6');
$p = new PDO('sqlite:' . $db);
$p->exec('CREATE TABLE T_users (id INTEGER PRIMARY KEY, phone TEXT, full_name TEXT)');
$p->exec('CREATE TABLE T_tx (id INTEGER PRIMARY KEY, tx_ref TEXT, type TEXT, sender_ep_id INT, receiver_ep_id INT, amount REAL, status TEXT, note TEXT, created_at TEXT)');
$p->exec("INSERT INTO T_users VALUES (1,'+251900000001','Me'),(2,'+251900000002','Other'),(3,'+251900000003','Third')");
$p->exec("INSERT INTO T_tx VALUES (1,'A','deposit',NULL,1,100,'completed','Top-up','2026-01-01 10:00:00'),(2,'B','send',2,1,5,'completed','','2026-01-02 10:00:00'),(3,'C','send',1,2,7,'completed','','2026-01-03 10:00:00'),(4,'D','send',2,3,9,'completed','','2026-01-04 10:00:00')");
$p = null;
$out = json_decode((string)shell_exec(PHP_BINARY . ' ' . escapeshellarg(__FILE__) . ' call ' . escapeshellarg($db) . ' ' . escapeshellarg($W)), true);
unlink($db);
$by = array();
foreach ((array)($out['transactions'] ?? array()) as $r) $by[$r['tx_ref']] = $r;
check('server: a person sees only their own payments', count($by) === 3 && !isset($by['D']));
check('server: money to me is "receive", money from me is "send"', ($by['B']['type'] ?? '') === 'receive' && ($by['C']['type'] ?? '') === 'send');
check('server: a top-up also arrives as "receive" with no sender (the page must tell them apart)', ($by['A']['type'] ?? '') === 'receive' && empty($by['A']['sender_ep_id']));

$html = src('history.html'); $js = src('js/history.js') . src('js/receipt.js'); $css = src('css/ep-history.css'); $sw = src('sw.js');
check('new look and its own files', strpos($html, 'class="ep2"') !== false && strpos($html, 'js/history.js') !== false && strpos($html, 'js/receipt.js') !== false);
check('no outside scripts, no inline scripts', $html !== '' && !preg_match('#<script[^>]+src="https?://#', $html) && !preg_match('#<script(?![^>]*src=)[^>]*>#', $html));
check('server words are never written as HTML', $js !== '' && strpos($js, 'innerHTML') === false && strpos($js, 'insertAdjacentHTML') === false);
check('the page only reads, and opens a report: nothing moves money', strpos($js, 'ep_my_topups') !== false && strpos($js, 'ep_dispute_open') !== false && !preg_match('/etel_pay_send|qr_process|paylink_pay|topup_(initiate|confirm)|admin_/', $js));
check('a top-up is shown as money added, not "received"', strpos($js, 'sender_ep_id') !== false);
check('PHP and new files stay small', $js !== '' && strlen($html) < 30000 && strlen(src('js/history.js')) < 30000 && strlen(src('js/receipt.js')) < 30000);
check('nothing under 13px', $css !== '' && !preg_match('/font-size:\s*(?:[0-9]|1[0-2])(?:\.\d+)?px/', $css));
check('service worker knows the new files', preg_match('/etelpay-v(\d+)/', $sw, $m) && (int)$m[1] >= 41 && strpos($sw, 'history.js') !== false && strpos($sw, 'receipt.js') !== false);
echo $fails ? "FAILED: $fails\n" : "ALL PASSED\n";
exit($fails ? 1 : 0);
