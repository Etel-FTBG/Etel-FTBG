<?php
/**
 * ETEL Pay Y2: the new Home (markup and files), and the small read-only "PIN set? verify level?" answer.
 *   php Etel.Pay/tests/pay_y2_unit.php
 */
$W = __DIR__ . '/../wallet';

/* one request to the real ep_home_status case, in a child process (ep_ok / ep_err exit) */
if (isset($argv[1]) && $argv[1] === 'call') {
    define('EP_TBL_USERS', 'T_users');
    $pdo = new PDO('sqlite:' . $argv[2]);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    function ep_db() { global $pdo; return $pdo; }
    function ep_ok($d = null, $m = '') { echo json_encode(array('success' => true, 'data' => $d)); exit; }
    function ep_err($m, $c = 400) { echo json_encode(array('success' => false, 'data' => array('message' => $m))); exit; }
    function ep_auth_id() { global $argv; if ($argv[3] === '0') ep_err('Sign in', 401); return (int)$argv[3]; }
    require $argv[4] . '/api/ep_pin.php';
    require $argv[4] . '/api/ep_r2.php';
    $_body = array();
    if (!ep_route_part2('ep_home_status')) echo 'unknown';
    exit;
}

$fails = 0;
function check($name, $cond) { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . "\n"; if (!$cond) $fails++; }
function src($f) { global $W; return is_file($W . '/' . $f) ? (string)file_get_contents($W . '/' . $f) : ''; }

if (in_array('sqlite', PDO::getAvailableDrivers(), true)) {
    $db = tempnam(sys_get_temp_dir(), 'etelpay_y2_');
    $hash = password_hash('1234', PASSWORD_BCRYPT, array('cost' => 4));
    $p = new PDO('sqlite:' . $db);
    $p->exec('CREATE TABLE T_users (id INTEGER PRIMARY KEY, pin_hash TEXT, etelid_kyc_level INTEGER)');
    $p->prepare('INSERT INTO T_users VALUES (1, ?, 2)')->execute(array($hash));
    $p->exec('INSERT INTO T_users VALUES (2, "ETELID_SSO", 0)');
    unset($p);
    function ask($uid) { global $db, $W; $o = (string)shell_exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__FILE__) . ' call ' . escapeshellarg($db) . ' ' . $uid . ' ' . escapeshellarg($W) . ' 2>&1'); return array($o, json_decode($o, true)); }
    list($raw, $j) = ask(1);
    check('a member with a PIN: has_pin is true, level 2', $j && $j['data'] === array('has_pin' => true, 'level' => 2));
    check('the PIN hash never leaves the server', strpos($raw, '$2') === false && strpos($raw, 'pin_hash') === false);
    list($raw, $j) = ask(2);
    check('a sign-in-only wallet has no PIN yet', $j && $j['data'] === array('has_pin' => false, 'level' => 0));
    list($raw, $j) = ask(0);
    check('not signed in: refused', $j && $j['success'] === false);
    $p = new PDO('sqlite:' . $db); $p->exec('DROP TABLE T_users'); $p->exec('CREATE TABLE T_users (id INTEGER PRIMARY KEY, pin_hash TEXT)'); $p->prepare('INSERT INTO T_users VALUES (1, ?)')->execute(array($hash)); unset($p);
    list($raw, $j) = ask(1);
    check('works before the Etel-ID level column exists', $j && $j['data'] === array('has_pin' => true, 'level' => 0));
    @unlink($db);
} else echo "SKIP: pdo_sqlite is missing\n";

$page = src('wallet.html'); $css = src('css/ep-home.css'); $js = src('js/home.js'); $base = src('css/ep-base.css');
check('the new files are there', $css !== '' && $js !== '');
foreach (array('ride', 'delivery', 'madeya', 'gebeya', 'id') as $a) check("app picture $a is in the wallet and small", is_file("$W/img/apps/$a.webp") && filesize("$W/img/apps/$a.webp") < 15000);
check('the new style base, not the old ones', strpos($page, 'css/ep-base.css') !== false && !preg_match('#css/(pay\.css|pay-theme|pay-desktop|pay-polish|etel-design)|fonts\.googleapis#', $page));
check('four actions, Send is the gold one', preg_match_all('/class="act[ "]/', $page) === 4 && preg_match('/class="act act-main"[^>]*href="send"/', $page));
check('balance card: eye button with a name', preg_match('/<button[^>]*id="bal-eye"[^>]*aria-label=/', $page));
check('loading, error and no-signal parts exist', strpos($page, 'id="bal-err"') !== false && strpos($page, 'id="tx-err"') !== false && strpos($page, 'id="off"') !== false && strpos($page, 'skel') !== false);
check('top-up notices still have their place', strpos($page, 'id="tu-alerts"') !== false && strpos($page, 'js/pay-alerts.js') !== false);
check('no floating buttons: no AI or Help bubble, the apps button has its place', !preg_match('#etel-ai-widget|etel-help-fab#', $page) && strpos($page, 'id="hd-apps"') !== false && strpos($page, '/delivery/help/?app=pay') !== false);
check('no script or click code written inside the page', $page !== '' && !preg_match('#<script(?![^>]*\ssrc=)[^>]*>|\son(click|load|change)=#i', $page));
check('no invented support numbers', !preg_match('/911 000 001|@etelpay|pay@ethelmarket/', $page . $js));
check('no emoji', !preg_match('/[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]/u', $page . $js));
check('server words are written as text, never as HTML', $js !== '' && !preg_match('/innerHTML\s*[+]?=(?!\s*(\'\'|""))/', $js));
check('Home only reads: no money action is called', $js !== '' && !preg_match('/ep_send|etel_pay_send|qr_process|paylink_pay|escrow|admin_/', $js));
preg_match_all('/font-size:\s*([\d.]+)px/', $css . $base, $m);
check('text sizes: 13, 14, 16, 20, 24, 32 (the balance 40)', $css !== '' && !array_diff(array_map('floatval', $m[1]), array(13, 14, 16, 20, 24, 32, 40)));
check('the only gradient on Home is the card hologram', substr_count($css, 'gradient(') === 1);
$sw = src('sw.js');
check('service worker keeps the new files, newer than v34', strpos($sw, './js/home.js') !== false && strpos($sw, './css/ep-home.css') !== false && preg_match('/etelpay-v(\d+)/', $sw, $m2) && (int)$m2[1] > 34);

echo $fails ? "FAILED: $fails\n" : "ALL PASSED\n";
exit($fails ? 1 : 0);
