<?php
/**
 * ETEL Pay Y0: the daily send limit (the REAL ep_send + PIN check), the one name, honest words, no floating buttons.
 *   php Etel.Pay/tests/pay_y0_unit.php
 * No live database: an in-memory style SQLite file. Each send runs in its own PHP process (ep_require_pin exits).
 */
$W = __DIR__ . '/../wallet';

/* ---------------- one request, in a child process ---------------- */
if (isset($argv[1]) && $argv[1] === 'call') {
    $req = json_decode($argv[3], true);
    define('EP_TBL_PREFIX', 'T_');
    define('EP_TBL_USERS', 'T_ep_users');
    define('EP_TBL_TX', 'T_ep_transactions');
    define('EP_TBL_QR', 'T_ep_qr_codes');
    define('EP_TBL_PAY_LINKS', 'T_ep_payment_links');
    define('EP_DAILY_LIMIT', (int)$req['config']);
    define('EP_VER', 't');
    class TestPDO extends PDO {
        public static $db;
        public function __construct(...$ignored) { parent::__construct('sqlite:' . self::$db); $this->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION); $this->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC); }
        private function sq($q) {
            if (stripos($q, 'CREATE TABLE') === 0) return 'SELECT 1';
            $q = str_replace(array('INSERT IGNORE', ' FOR UPDATE', 'SELECT ROW_COUNT()'), array('INSERT OR IGNORE', '', 'SELECT changes()'), $q);
            $q = str_replace('TIMESTAMPDIFF(SECOND, NOW(), locked_until)', 'secs_left(locked_until)', $q);
            $q = str_replace('IF(? > 0, DATE_ADD(NOW(), INTERVAL ? MINUTE), NULL)', 'lock_until(?, ?)', $q);
            return str_replace('RIGHT(phone, 9)', 'last_chars(phone, 9)', $q);
        }
        #[\ReturnTypeWillChange]
        public function prepare($q, $o = array()) { return parent::prepare($this->sq($q), $o); }
        #[\ReturnTypeWillChange]
        public function query($q, ...$rest) { return parent::query($this->sq($q), ...$rest); }
        #[\ReturnTypeWillChange]
        public function exec($q) { return parent::exec($this->sq($q)); }
    }
    TestPDO::$db = $argv[2];
    $pdo = new TestPDO();
    function test_sql_functions($p) {
        $p->sqliteCreateFunction('NOW', function () { return date('Y-m-d H:i:s'); }, 0);
        $p->sqliteCreateFunction('CURDATE', function () { return date('Y-m-d'); }, 0);
        $p->sqliteCreateFunction('secs_left', function ($t) { return $t ? strtotime($t) - time() : 0; }, 1);
        $p->sqliteCreateFunction('last_chars', function ($s, $n) { return substr((string)$s, -(int)$n); }, 2);
        $p->sqliteCreateFunction('lock_until', function ($m, $n) { return $m > 0 ? date('Y-m-d H:i:s', time() + 60 * $n) : null; }, 2);
}
    test_sql_functions($pdo);
    function ep_db() { global $pdo; return $pdo; }
    function ep_out($ok, $msg, $data) { echo json_encode(array('success' => $ok, 'message' => $msg, 'data' => $data)); exit; }
    function ep_ok($d = null, $m = '') { ep_out(true, $m, $d); }
    function ep_err($m, $c = 400) { ep_out(false, $m, array('message' => $m)); }
    function in_str($k, $d = '') { global $_body; return trim((string)(isset($_body[$k]) ? $_body[$k] : $d)); }
    function in_float($k, $d = 0.0) { global $_body; return (float)(isset($_body[$k]) ? $_body[$k] : $d); }
    function ep_auth_id() { global $req; return (int)$req['uid']; }
    function ep_looks_like_code($s) { return false; }
    function ep_normalize_phone($p) { return trim($p); }
    function ep_gen_ref() { return 'TX' . mt_rand(); }
    $_body = $req['body'];
    $W = $req['wallet'];
    $action = $req['action'];
    if ($action === 'nfc') {
        /* a copy of the real NFC charge file beside a test config.php, connected to the test database */
        $dir = $req['nfcdir'];
        $code = str_replace('new PDO(', 'nfc_db(', (string)file_get_contents($W . '/api/service_nfc_charge.php'));
        file_put_contents($dir . '/service_nfc_charge.php', $code);
        file_put_contents($dir . '/config.php', '<?php define("EP_TBL_PREFIX", "T_"); define("ETELID_SERVICE_KEY", "test-key"); foreach (array("EP_DB_HOST","EP_DB_NAME","EP_DB_USER","EP_DB_PASS") as $c) define($c, "x");');
        foreach (array('ep_pin.php', 'ep_limit.php') as $f) if (is_file($W . '/api/' . $f)) copy($W . '/api/' . $f, $dir . '/' . $f);
        function nfc_db() { global $pdo; return $pdo; }
        $_SERVER['REQUEST_METHOD'] = 'POST';
        $_SERVER['HTTP_X_ETEL_SERVICE_KEY'] = 'test-key';
        $_POST = $_body;
        require $dir . '/service_nfc_charge.php';
        exit;
    }
    require $W . '/api/ep_pin.php';
    if (is_file($W . '/api/ep_limit.php')) require $W . '/api/ep_limit.php';
    if ($action === 'ep_paylink_pay') { require $W . '/api/ep_r3.php'; ep_route_part3($action); }
    else { require $W . '/api/ep_r1.php'; ep_route_part1($action); }
    exit;
}

/* ---------------- the checks ---------------- */
$fails = 0;
function check($name, $cond) { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . "\n"; if (!$cond) $fails++; }

if (in_array('sqlite', PDO::getAvailableDrivers(), true)) {
    $db = tempnam(sys_get_temp_dir(), 'etelpay_y0_');
    function reset_db($setting, $withOptions = true) {
        global $db;
        @unlink($db);
        $p = new PDO('sqlite:' . $db);
        $p->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $p->exec('CREATE TABLE T_ep_users (id INTEGER PRIMARY KEY, phone TEXT, full_name TEXT, pin_hash TEXT, balance_etb REAL, balance_usd REAL, status TEXT)');
        $p->exec('CREATE TABLE T_ep_transactions (id INTEGER PRIMARY KEY, tx_ref TEXT, type TEXT, sender_ep_id INTEGER, receiver_ep_id INTEGER, amount REAL, currency TEXT, note TEXT, status TEXT, created_at TEXT)');
        $p->exec('CREATE TABLE T_ep_pin_lock (ep_user_id INTEGER PRIMARY KEY, fails INTEGER, locked_until TEXT, updated_at TEXT)');
        $p->prepare('INSERT INTO T_ep_users VALUES (1, "+251900000001", "A", ?, 1000, 0, "active")')->execute(array(password_hash('1234', PASSWORD_BCRYPT, array('cost' => 4))));
        $p->exec('INSERT INTO T_ep_users VALUES (2, "+251900000002", "B", "x", 0, 0, "active")');
        $p->exec('CREATE TABLE T_ep_qr_codes (token TEXT, owner_id INTEGER, type TEXT, amount REAL, label TEXT, status TEXT, expires_at TEXT)');
        $p->exec('INSERT INTO T_ep_qr_codes VALUES ("qr1", 2, "static", NULL, "shop", "active", "2999-01-01 00:00:00")');
        $p->exec('CREATE TABLE T_ep_payment_links (code TEXT, user_id INTEGER, amount REAL, label TEXT, status TEXT, expires_at TEXT, times_used INTEGER)');
        $p->exec('INSERT INTO T_ep_payment_links VALUES ("L1", 2, NULL, "shop", "active", NULL, 0)');
        if ($withOptions) {
            $p->exec('CREATE TABLE T_options (option_id INTEGER PRIMARY KEY, option_name TEXT, option_value TEXT)');
            if ($setting !== null) $p->prepare('INSERT INTO T_options (option_name, option_value) VALUES ("etel_pay_daily_limit", ?)')->execute(array($setting));
        }
    }
    function call($action, $body, $config = 0, $uid = 1) {
        global $db, $W;
        $dir = sys_get_temp_dir() . '/etelpay_nfc_' . getmypid();
        if (!is_dir($dir)) mkdir($dir, 0700);
        $req = array('uid' => $uid, 'config' => $config, 'wallet' => $W, 'action' => $action, 'nfcdir' => $dir, 'body' => $body);
        $out = shell_exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__FILE__) . ' call ' . escapeshellarg($db) . ' ' . escapeshellarg(json_encode($req)) . ' 2>&1');
        $j = json_decode((string)$out, true);
        if (!is_array($j)) return array('success' => null, 'message' => 'BROKEN: ' . $out, 'data' => array('message' => $out));
        if (!isset($j['data']['message']) && isset($j['message'])) $j['data']['message'] = $j['message'];
        return $j;
    }
    function send($amount, $o = array()) {
        return call('ep_send', array('pin' => isset($o['pin']) ? $o['pin'] : '1234', 'receiver' => isset($o['to']) ? $o['to'] : '+251900000002', 'amount' => $amount), isset($o['config']) ? $o['config'] : 0);
    }
    /* the other ways a member pays */
    function pay($way, $amount, $pin = '1234', $extra = array()) {
        if ($way === 'escrow') return call('ep_escrow_send', array('pin' => $pin, 'receiver' => '+251900000002', 'amount' => $amount) + $extra);
        if ($way === 'qr') return call('ep_qr_process', array('pin' => $pin, 'token' => 'qr1', 'amount' => $amount) + $extra);
        if ($way === 'link') return call('ep_paylink_pay', array('pin' => $pin, 'code' => 'L1', 'amount' => $amount) + $extra);
        return call('nfc', array('payer_pin' => $pin, 'payer_phone' => '+251900000001', 'receiver_phone' => '+251900000002', 'amount' => $amount) + $extra);
    }
    function rows() { global $db; $p = new PDO('sqlite:' . $db); return (int)$p->query('SELECT COUNT(*) FROM T_ep_transactions')->fetchColumn(); }
    function bal($id) { global $db; $p = new PDO('sqlite:' . $db); return (float)$p->query('SELECT balance_etb FROM T_ep_users WHERE id = ' . (int)$id)->fetchColumn(); }
    function msg($r) { return isset($r['data']['message']) ? $r['data']['message'] : ''; }

    reset_db('50');
    $r = send(60);
    check('a send over the Admin daily limit is refused', $r['success'] === false && stripos(msg($r), 'Daily send limit') !== false);
    check('... and no money moved', bal(1) == 1000 && bal(2) == 0);
    $r = send(30);
    check('a send under the limit still works', $r['success'] === true && bal(1) == 970 && bal(2) == 30);
    $r = send(30);
    check('today\'s sends add up: 30 + 30 is over 50', $r['success'] === false && bal(1) == 970);
    $r = send(20);
    check('exactly the limit is allowed: 30 + 20', $r['success'] === true && bal(1) == 950);

    reset_db('0');
    check('limit 0 in Admin means no limit', send(900)['success'] === true);
    reset_db(null);
    check('no limit saved means no limit', send(900)['success'] === true);
    reset_db(null);
    check('the config.php limit still works on its own', send(60, array('config' => 50))['success'] === false && bal(1) == 1000);
    reset_db('500');
    check('two limits: the smaller one wins (config 50, Admin 500)', send(60, array('config' => 50))['success'] === false);
    reset_db('50');
    check('two limits: the smaller one wins (config 500, Admin 50)', send(60, array('config' => 500))['success'] === false);
    reset_db('50', false);
    $r = send(10);
    check('if the limit cannot be read, nothing is sent', $r['success'] === false && bal(1) == 1000);

    /* the old safety checks still hold */
    reset_db('5000');
    check('PIN is required', send(10, array('pin' => ''))['success'] === false && bal(1) == 1000);
    check('a wrong PIN is refused', send(10, array('pin' => '9999'))['success'] === false && bal(1) == 1000);
    for ($i = 0; $i < 4; $i++) send(10, array('pin' => '9999'));
    $r = send(10);
    check('after 5 wrong PINs the account is locked, even with the right PIN', $r['success'] === false && stripos(msg($r), 'Too many wrong PINs') !== false && bal(1) == 1000);
    reset_db('5000');
    check('cannot send more than the balance', send(1001)['success'] === false && bal(1) == 1000);
    check('cannot send to yourself', send(10, array('to' => '+251900000001'))['success'] === false && bal(1) == 1000);
    check('amount must be positive', send(-5)['success'] === false && send(0)['success'] === false && bal(1) == 1000);
    /* the same limit on every way of paying */
    foreach (array('escrow' => 'escrow hold', 'qr' => 'QR pay', 'link' => 'payment link', 'nfc' => 'NFC tap') as $way => $name) {
        reset_db('50');
        $r = pay($way, 60);
        check("$name over the limit is refused, nothing moves", $r['success'] === false && stripos(msg($r), 'Daily send limit') !== false && bal(1) == 1000 && bal(2) == 0 && rows() === 0);
        check("$name under the limit still works", pay($way, 30)['success'] === true && bal(1) == 970 && rows() === 1);
        check("$name counts what was already paid today", pay($way, 30)['success'] === false && bal(1) == 970);
        reset_db('5000');
        check("$name still needs the right PIN", pay($way, 10, '')['success'] === false && pay($way, 10, '9999')['success'] === false && bal(1) == 1000);
        check("$name cannot take more than the balance", pay($way, 1001)['success'] === false && bal(1) == 1000);
        reset_db('50', false);
        check("$name: if the limit cannot be read, nothing moves", pay($way, 10)['success'] === false && bal(1) == 1000 && rows() === 0);
    }
    reset_db('50');
    send(20); pay('qr', 10); pay('link', 10); pay('escrow', 5);
    check('all ways add up to one daily total', pay('nfc', 10)['success'] === false && bal(1) == 955);
    check('... and the rest of the day is still usable', pay('nfc', 5)['success'] === true && bal(1) == 950);
    reset_db('50');
    $p = new PDO('sqlite:' . $db);
    $p->exec('INSERT INTO T_ep_transactions (type, sender_ep_id, amount, currency, status, created_at) VALUES ("withdraw", 1, 500, "ETB", "completed", "' . date('Y-m-d H:i:s') . '"), ("refund", 1, 500, "ETB", "completed", "' . date('Y-m-d H:i:s') . '")');
    unset($p);
    check('an admin debit or a dispute refund is not the member\'s own payment', send(30)['success'] === true);
    reset_db('50');
    check('QR pay in another currency is refused (it would not count towards the limit)', pay('qr', 60, '1234', array('currency' => 'USD'))['success'] === false && bal(1) == 1000);
    @unlink($db);
} else {
    echo "SKIP: pdo_sqlite is missing (send tests not run)\n";
}

/* ---------------- the pages ---------------- */
function src($f) { global $W; return (string)file_get_contents($W . '/' . $f); }
$visible = array('login.html', 'wallet.html', 'history.html', 'send.html', 'qr.html', 'topup.html', 'profile.html', 'kyc.html', 'pay.html', 'pay-links.html',
    'analytics.html', 'admin.html', 'offline.html', 'updater.html', 'diag.html', 'manifest.json', 'js/config.js', 'js/desktop-shell.js', 'js/pay-desktop.js',
    'js/devpanel.js', 'js/admin-desktop.js', 'api/ep_r1.php', 'api/ep_r2.php', 'api/ep_r3.php', 'api/ep_r5.php', 'api/etelid_sso.php', 'api/etelid_kyc.php', 'api/chapa_lib.php', 'api/v2_verify.php');
$bad = array();
foreach ($visible as $f) {
    $s = preg_replace(array('#/\*.*?\*/#s', '#<!--.*?-->#s', '#^\s*(//|\#).*$#m'), '', src($f));
    $s = preg_replace('#X-Etel-App: EtelPay[^\'"]*|\[EtelPay[^\]]*\]#', '', $s);   // machine headers and server log tags, never shown
    $s = preg_replace('#window\.EtelPayTheme|EtelPayTheme#', '', $s);
    if (preg_match('/\xe1\x8a\xa2E (Pay|\xe1\x8a\xad\xe1\x8d\x8d\xe1\x8b\xab)|\xe1\x8a\xa2\xe1\x89\xb5\xe1\x8a\xa4\xe1\x88\x8d \xe1\x8a\xad|EtelPay|Etel Pay/', $s, $m)) $bad[] = $f . ' (' . $m[0] . ')';
}
check('one name "ETEL Pay" in all visible text' . ($bad ? ': ' . implode(', ', $bad) : ''), !$bad);

$all = ''; foreach ($visible as $f) $all .= src($f);
check('no "LIVE" badge', !preg_match('/>\s*LIVE\s*<|live-dot|live-badge/', src('wallet.html') . src('admin.html')));
$home = src('wallet.html') . src('js/home.js');
check('no emoji in the greeting', strpos($home, 'greet-name') !== false && !preg_match('/[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]/u', $home));
check('no "Ethiopia\'s digital wallet" claim', !preg_match('/Ethiopia(\'|\\\\\'|\x{2019})s (trusted )?digital|trusted digital/iu', $all) && strpos($all, "\xe1\x8b\xa8\xe1\x8a\xa2\xe1\x89\xb5\xe1\x8b\xae\xe1\x8c\xb5\xe1\x8b\xab \xe1\x8b\xb2\xe1\x8c\x82\xe1\x89\xb3\xe1\x88\x8d") === false);
$tu = src('topup.html');
check('Chapa says "Coming soon", not "INSTANT"', strpos($tu, '>INSTANT<') === false && preg_match('/id="m-chapa"[^>]*aria-disabled="true"/', $tu) && stripos($tu, 'Coming soon') !== false);
check('Top up asks the server if Chapa is live', strpos($tu . src('js/topup.js'), 'ep_topup_options') !== false && strpos(src('api/ep_r2.php'), "case 'ep_topup_options'") !== false);
$pt = src('css/pay-theme.css');
check('the theme button is hidden unless it has its own place', preg_match('/#ep-theme-fab\s*\{\s*display:\s*none/', $pt) && strpos($pt, '.ep-theme-slot #ep-theme-fab') !== false);
foreach (array('profile.html', 'login.html', 'admin.html') as $f) check("$f has a place for the theme button", strpos(src($f), 'ep-theme-slot') !== false);
check('no floating error-count badge', strpos(src('js/devpanel.js'), "createElement('button')") === false && strpos(src('js/devpanel.js'), '#ep-dev-badge{') === false);
check('updater backups are ignored by git', preg_match('#^Etel\.Pay/wallet/backups/$#m', (string)file_get_contents(__DIR__ . '/../../.gitignore')) === 1);
check('service worker cache is newer than v32', preg_match('/etelpay-v(\d+)/', src('sw.js'), $m) && (int)$m[1] > 32);
$lim = is_file($W . '/api/ep_limit.php') ? src('api/ep_limit.php') : '';
check('the new PHP file is ASCII and small', $lim !== '' && !preg_match('/[^\x00-\x7F]/', $lim) && strlen($lim) < 30000);

echo $fails ? "FAILED: $fails\n" : "ALL PASSED\n";
exit($fails ? 1 : 0);
