<?php
/**
 * ETEL Pay Y5: Receive QR and payment links.
 *   php Etel.Pay/tests/pay_y5_unit.php
 * Runs the REAL ep_paylink_create case on a test database, each request in its own process.
 */
$W = __DIR__ . '/../wallet';

if (isset($argv[1]) && $argv[1] === 'call') {
    $req = json_decode($argv[3], true);
    define('EP_TBL_PAY_LINKS', 'T_links');
    class TestPDO extends PDO {
        #[\ReturnTypeWillChange]
        public function exec($q) { return stripos($q, 'CREATE TABLE') === 0 ? 0 : parent::exec($q); }
    }
    $pdo = new TestPDO('sqlite:' . $argv[2]);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    function ep_db() { global $pdo; return $pdo; }
    function ep_ok($d = null, $m = '') { echo json_encode(array('success' => true, 'data' => $d)); exit; }
    function ep_err($m, $c = 400) { echo json_encode(array('success' => false, 'data' => array('message' => $m))); exit; }
    function ep_auth_or_apikey_id($p = null) { return 1; }
    function in_str($k, $d = '') { global $_body; return trim((string)(isset($_body[$k]) ? $_body[$k] : $d)); }
    function in_float($k, $d = 0.0) { global $_body; return (float)(isset($_body[$k]) ? $_body[$k] : $d); }
    $_body = $req['body'];
    require $req['wallet'] . '/api/ep_r3.php';
    ep_route_part3('ep_paylink_create');
    exit;
}

$fails = 0;
function check($name, $cond) { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . "\n"; if (!$cond) $fails++; }
function src($f) { global $W; return is_file($W . '/' . $f) ? (string)file_get_contents($W . '/' . $f) : ''; }

if (in_array('sqlite', PDO::getAvailableDrivers(), true)) {
    $db = tempnam(sys_get_temp_dir(), 'etelpay_y5_');
    $p = new PDO('sqlite:' . $db);
    $p->exec('CREATE TABLE T_links (id INTEGER PRIMARY KEY, user_id INTEGER, code TEXT, label TEXT, amount REAL, note TEXT, expires_at TEXT)');
    unset($p);
    function make($body) {
        global $db, $W;
        $req = array('body' => $body, 'wallet' => $W);
        $o = (string)shell_exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__FILE__) . ' call ' . escapeshellarg($db) . ' ' . escapeshellarg(json_encode($req)) . ' 2>&1');
        $j = json_decode($o, true);
        return is_array($j) && !empty($j['success']) ? $j['data'] : array('code' => '', 'pay_url' => '', 'expires_at' => 'BROKEN ' . $o);
    }
    $d = make(array('label' => 'Rent', 'amount' => 150, 'expires_hours' => 0));
    check('the link address is one the server really serves', $d['code'] !== '' && substr($d['pay_url'], -strlen('/Etel.Pay/wallet/pay.html?code=' . $d['code'])) === '/Etel.Pay/wallet/pay.html?code=' . $d['code']);
    check('"Never expires" really never expires', array_key_exists('expires_at', $d) && $d['expires_at'] === null);
    $d = make(array('label' => 'Rent', 'expires_hours' => 24));
    check('24 hours is 24 hours', abs(strtotime((string)$d['expires_at']) - time() - 86400) < 120);
    $d = make(array('label' => 'Rent'));
    check('no choice sent: 3 days, as before', abs(strtotime((string)$d['expires_at']) - time() - 3 * 86400) < 120);
    @unlink($db);
} else echo "SKIP: pdo_sqlite is missing\n";

$pages = array('qr' => src('qr.html'), 'pay-links' => src('pay-links.html'), 'pay' => src('pay.html'));
$js = src('js/receive.js') . src('js/paylinks.js') . src('js/paypage.js') . src('js/pin-sheet.js');
$css = src('css/ep-receive.css');
check('the new files are there', src('js/receive.js') !== '' && src('js/paylinks.js') !== '' && src('js/paypage.js') !== '' && src('js/pin-sheet.js') !== '' && $css !== '');
check('the QR maker is in the wallet, small, with its licence', strlen(src('js/qrcode.min.js')) > 10000 && strlen(src('js/qrcode.min.js')) < 30000 && strpos(src('js/qrcode.min.js'), 'MIT') !== false);
foreach ($pages as $n => $p) {
    check("$n: new style base, nothing from other sites", strpos($p, 'css/ep-base.css') !== false && !preg_match('#(src|href)="https?://#', $p) && !preg_match('#css/(pay\.css|pay-theme|pay-desktop|etel-design)#', $p));
    check("$n: no script or click code written inside, no AI or Help bubble", $p !== '' && !preg_match('#<script(?![^>]*\ssrc=)[^>]*>|\son(click|load|change)=#i', $p) && !preg_match('#etel-ai-widget|etel-help-fab#', $p) && strpos($p, 'id="hd-apps"') !== false);
}
check('no link to the missing register page', strpos($pages['pay'] . src('js/paypage.js'), 'register') === false);
check('after sign-in a payer comes back to the link', strpos(src('js/home.js'), 'ep_return') !== false && strpos(src('js/paypage.js'), 'ep_return') !== false);
check('server words are written as text, never as HTML', $js !== '' && !preg_match('/innerHTML\s*[+]?=(?!\s*(\'\'|""))/', $js));
check('paying uses the same two calls as before, once each', substr_count($js, "'ep_paylink_pay'") === 1 && substr_count($js, 'EP_API.qrProcess(') === 1);
preg_match_all('/font-size:\s*([\d.]+)px/', $css, $m);
check('text sizes on the scale, no gradient', $css !== '' && !array_diff(array_map('floatval', $m[1]), array(13, 14, 16, 20, 24, 32, 40)) && strpos($css, 'gradient(') === false);
$sw = src('sw.js');
check('service worker keeps the new files, newer than v37', strpos($sw, './js/receive.js') !== false && strpos($sw, './js/qrcode.min.js') !== false && preg_match('/etelpay-v(\d+)/', $sw, $m2) && (int)$m2[1] > 37);

echo $fails ? "FAILED: $fails\n" : "ALL PASSED\n";
exit($fails ? 1 : 0);
