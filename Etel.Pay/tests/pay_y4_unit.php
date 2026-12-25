<?php
/**
 * ETEL Pay Y4: top up. No made-up account numbers; the receiving accounts come from Admin settings.
 *   php Etel.Pay/tests/pay_y4_unit.php
 * Runs the REAL ep_r2.php cases on a test database, each request in its own process.
 */
$W = __DIR__ . '/../wallet';

if (isset($argv[1]) && $argv[1] === 'call') {
    $req = json_decode($argv[3], true);
    define('EP_TBL_PREFIX', 'T_'); define('EP_TBL_USERS', 'T_users'); define('EP_TBL_SESSIONS', 'T_sessions'); define('EP_TBL_TOPUP', 'T_topup');
    class TestPDO extends PDO {
        #[\ReturnTypeWillChange]
        public function exec($q) { return stripos($q, 'CREATE TABLE') === 0 ? 0 : parent::exec($q); }
    }
    $pdo = new TestPDO('sqlite:' . $argv[2]);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->sqliteCreateFunction('NOW', function () { return date('Y-m-d H:i:s'); }, 0);
    function ep_db() { global $pdo; return $pdo; }
    function ep_ok($d = null, $m = '') { echo json_encode(array('success' => true, 'data' => $d, 'message' => $m)); exit; }
    function ep_err($m, $c = 400) { echo json_encode(array('success' => false, 'code' => $c, 'data' => array('message' => $m))); exit; }
    function ep_auth_id() { return 7; }
    function ep_get_bearer() { global $req; return $req['token']; }
    function ep_chapa_enabled() { return false; }
    function in_str($k, $d = '') { global $_body; return trim((string)(isset($_body[$k]) ? $_body[$k] : $d)); }
    function in_float($k, $d = 0.0) { global $_body; return (float)(isset($_body[$k]) ? $_body[$k] : $d); }
    $_body = $req['body'];
    require $req['wallet'] . '/api/ep_r3.php';                 // _ep_require_admin, _ep_get_settings, _ep_set_setting
    if (is_file($req['wallet'] . '/api/ep_topup.php')) require $req['wallet'] . '/api/ep_topup.php';
    require $req['wallet'] . '/api/ep_r2.php';
    if (!ep_route_part2($req['action'])) echo 'unknown';
    exit;
}

$fails = 0;
function check($name, $cond) { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . "\n"; if (!$cond) $fails++; }
function src($f) { global $W; return is_file($W . '/' . $f) ? (string)file_get_contents($W . '/' . $f) : ''; }

if (in_array('sqlite', PDO::getAvailableDrivers(), true)) {
    $db = tempnam(sys_get_temp_dir(), 'etelpay_y4_');
    $p = new PDO('sqlite:' . $db);
    $p->exec('CREATE TABLE T_users (id INTEGER PRIMARY KEY, phone TEXT, kyc_status TEXT, is_admin INTEGER)');
    $p->exec('INSERT INTO T_users VALUES (1, "+251911000001", "verified", 1), (7, "+251911000007", "verified", 0)');
    $p->exec('CREATE TABLE T_sessions (ep_user_id INTEGER, token TEXT, expires_at TEXT)');
    $p->exec('INSERT INTO T_sessions VALUES (1, "admin", "2999-01-01"), (7, "member", "2999-01-01")');
    $p->exec('CREATE TABLE T_options (option_id INTEGER PRIMARY KEY, option_name TEXT, option_value TEXT)');
    $p->exec('CREATE TABLE T_topup (id INTEGER PRIMARY KEY, user_id INTEGER, ref TEXT, amount REAL, method TEXT, status TEXT DEFAULT "pending", expires_at TEXT, created_at TEXT)');
    unset($p);
    function call($action, $body = array(), $token = 'member') {
        global $db, $W;
        $req = array('action' => $action, 'body' => $body, 'token' => $token, 'wallet' => $W);
        $o = (string)shell_exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__FILE__) . ' call ' . escapeshellarg($db) . ' ' . escapeshellarg(json_encode($req)) . ' 2>&1');
        $j = json_decode($o, true);
        return is_array($j) ? $j : array('success' => null, 'data' => array('message' => $o), 'message' => '');
    }
    function acc($r) { return isset($r['data']['accounts']) ? $r['data']['accounts'] : array(); }

    $a = acc(call('ep_topup_options'));
    check('with nothing set in Admin, no account is offered', $a && $a['telebirr'] === '' && $a['cbe'] === '' && $a['bank_account'] === '' && $a['telebirr_online'] === false);
    check('a member cannot set the accounts', call('ep_admin_save_settings', array('pay_bank_account' => '999'), 'member')['success'] === false && acc(call('ep_topup_options'))['bank_account'] === '');
    $r = call('ep_admin_save_settings', array('pay_telebirr' => '0900 111 222', 'pay_cbebirr' => '0900 333 444', 'pay_bank_name' => 'Test Bank', 'pay_bank_account' => '12345', 'pay_bank_holder' => 'Test Holder'), 'admin');
    $a = acc(call('ep_topup_options'));
    check('the admin can set them and members then see them', $r['success'] === true && $a && $a['telebirr'] === '0900 111 222' && $a['cbe'] === '0900 333 444' && $a['bank_name'] === 'Test Bank' && $a['bank_account'] === '12345' && $a['bank_holder'] === 'Test Holder');
    call('ep_admin_save_settings', array('pay_cbebirr' => ''), 'admin');
    $a = acc(call('ep_topup_options'));
    check('the admin can clear one, the others stay', $a && $a['cbe'] === '' && $a['telebirr'] === '0900 111 222');
    check('markup in an account box is refused', call('ep_admin_save_settings', array('pay_bank_holder' => '<b>x</b>'), 'admin')['success'] === false && acc(call('ep_topup_options'))['bank_holder'] === 'Test Holder');
    call('ep_admin_save_settings', array('daily_limit' => '500'), 'admin');
    check('saving other settings does not clear the accounts', acc(call('ep_topup_options'))['telebirr'] === '0900 111 222');

    $r = call('ep_topup_initiate', array('amount' => 100, 'method' => 'bank'));
    $all = json_encode($r);
    check('a request is made with a reference, waiting', $r['success'] === true && !empty($r['data']['ref']) && $r['data']['status'] === 'pending');
    check('the server sends no made-up account number', strpos($all, '1000123456789') === false);
    check('under 10 Birr is refused, as before', call('ep_topup_initiate', array('amount' => 9, 'method' => 'bank'))['success'] === false);
    $ref = isset($r['data']['ref']) ? $r['data']['ref'] : '';
    $r = call('ep_topup_confirm', array('ref' => $ref));
    $p = new PDO('sqlite:' . $db);
    check('"I have sent it" only marks it for the admin to check', $r['success'] === true && $p->query('SELECT status FROM T_topup WHERE ref = ' . $p->quote($ref))->fetchColumn() === 'processing');
    unset($p);
    check('no time is promised', $r['success'] === true && !preg_match('/minute|instant|hour/i', $r['message']));
    @unlink($db);
} else echo "SKIP: pdo_sqlite is missing\n";

$page = src('topup.html'); $css = src('css/ep-topup.css'); $js = src('js/topup.js'); $adm = src('js/admin-accounts.js');
check('the new files are there', $css !== '' && $js !== '' && $adm !== '' && src('api/ep_topup.php') !== '');
check('no made-up account, code or claim in the page or server', !preg_match('/1000123456789|XXXX|ETEL GROUP PLC|\*127\*|INSTANT|POPULAR|within minutes/', $page . $js . src('api/ep_r2.php')));
check('the new style base', strpos($page, 'css/ep-base.css') !== false && !preg_match('#css/(pay\.css|pay-theme|pay-desktop|etel-design)|fonts\.googleapis#', $page));
check('cash is for ETEL staff only: agents are not named', strpos($page, 'Cash to ETEL staff') !== false && !preg_match('/agent|\xe1\x8b\x88\xe1\x8a\xaa\xe1\x88\x8d/i', $page . $js));
check('five ways: telebirr, CBE Birr, bank, cash to staff, Chapa', preg_match_all('/id="m-(telebirr|cbe|bank|etelpay|chapa)"/', $page) === 5);
check('one gold button on each step', preg_match_all('/class="btn btn-gold"/', $page) <= 3 && strpos($page, 'id="tu-btn"') !== false && strpos($page, 'id="confirm-btn"') !== false);
check('no script or click code written inside the page', $page !== '' && !preg_match('#<script(?![^>]*\ssrc=)[^>]*>|\son(click|load|change)=#i', $page));
check('no AI or Help bubble; the apps button has its place', !preg_match('#etel-ai-widget|etel-help-fab#', $page) && strpos($page, 'id="hd-apps"') !== false);
check('words from the server are written as text', $js !== '' && !preg_match('/innerHTML\s*[+]?=(?!\s*(\'\'|""))/', $js . $adm));
check('the page cannot add money: no approve or credit call', $js !== '' && !preg_match('/topup_approve|admin_|ep_send/', $js));
check('Admin loads the account boxes and admin.html did not grow', strpos(src('admin.html'), 'js/admin-accounts.js') !== false && strlen(src('admin.html')) <= 63009);
check('new PHP is ASCII and small; ep_r2 under 30KB', src('api/ep_topup.php') !== '' && !preg_match('/[^\x00-\x7F]/', src('api/ep_topup.php')) && strlen(src('api/ep_r2.php')) < 30000);
preg_match_all('/font-size:\s*([\d.]+)px/', $css, $mm);
check('text sizes on the scale (amount 40), no gradient', $css !== '' && !array_diff(array_map('floatval', $mm[1]), array(13, 14, 16, 20, 24, 32, 40)) && strpos($css, 'gradient(') === false);
$sw = src('sw.js');
check('service worker keeps the new files, newer than v36', strpos($sw, './js/topup.js') !== false && strpos($sw, './css/ep-topup.css') !== false && preg_match('/etelpay-v(\d+)/', $sw, $m2) && (int)$m2[1] > 36);

echo $fails ? "FAILED: $fails\n" : "ALL PASSED\n";
exit($fails ? 1 : 0);
