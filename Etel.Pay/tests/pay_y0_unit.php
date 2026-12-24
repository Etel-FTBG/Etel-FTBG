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
    define('EP_DAILY_LIMIT', (int)$req['config']);
    define('EP_VER', 't');
    class TestPDO extends PDO {
        private function sq($q) {
            if (stripos($q, 'CREATE TABLE') === 0) return 'SELECT 1';
            $q = str_replace(array('INSERT IGNORE', ' FOR UPDATE', 'SELECT ROW_COUNT()'), array('INSERT OR IGNORE', '', 'SELECT changes()'), $q);
            $q = str_replace('TIMESTAMPDIFF(SECOND, NOW(), locked_until)', 'secs_left(locked_until)', $q);
            $q = str_replace('IF(? > 0, DATE_ADD(NOW(), INTERVAL ? MINUTE), NULL)', 'lock_until(?, ?)', $q);
            return $q;
        }
        #[\ReturnTypeWillChange]
        public function prepare($q, $o = array()) { return parent::prepare($this->sq($q), $o); }
        #[\ReturnTypeWillChange]
        public function query($q, ...$rest) { return parent::query($this->sq($q), ...$rest); }
        #[\ReturnTypeWillChange]
        public function exec($q) { return parent::exec($this->sq($q)); }
    }
    $pdo = new TestPDO('sqlite:' . $argv[2]);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->sqliteCreateFunction('NOW', function () { return date('Y-m-d H:i:s'); }, 0);
    $pdo->sqliteCreateFunction('CURDATE', function () { return date('Y-m-d'); }, 0);
    $pdo->sqliteCreateFunction('secs_left', function ($t) { return $t ? strtotime($t) - time() : 0; }, 1);
    $pdo->sqliteCreateFunction('lock_until', function ($m, $n) { return $m > 0 ? date('Y-m-d H:i:s', time() + 60 * $n) : null; }, 2);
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
    require $W . '/api/ep_pin.php';
    if (is_file($W . '/api/ep_limit.php')) require $W . '/api/ep_limit.php';
    require $W . '/api/ep_r1.php';
    ep_route_part1('ep_send');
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
        if ($withOptions) {
            $p->exec('CREATE TABLE T_options (option_id INTEGER PRIMARY KEY, option_name TEXT, option_value TEXT)');
            if ($setting !== null) $p->prepare('INSERT INTO T_options (option_name, option_value) VALUES ("etel_pay_daily_limit", ?)')->execute(array($setting));
        }
    }
    function send($amount, $o = array()) {
        global $db, $W;
        $req = array('uid' => 1, 'config' => isset($o['config']) ? $o['config'] : 0, 'wallet' => $W,
            'body' => array('pin' => isset($o['pin']) ? $o['pin'] : '1234', 'receiver' => isset($o['to']) ? $o['to'] : '+251900000002', 'amount' => $amount));
        $out = shell_exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__FILE__) . ' call ' . escapeshellarg($db) . ' ' . escapeshellarg(json_encode($req)) . ' 2>&1');
        $j = json_decode((string)$out, true);
        return is_array($j) ? $j : array('success' => null, 'message' => 'BROKEN: ' . $out, 'data' => array('message' => $out));
    }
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
preg_match_all('/const greets = .*$/m', src('wallet.html'), $g);
check('no emoji in the greeting', $g[0] && !preg_match('/[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]/u', implode('', $g[0])));
check('no "Ethiopia\'s digital wallet" claim', !preg_match('/Ethiopia(\'|\\\\\'|\x{2019})s (trusted )?digital|trusted digital/iu', $all) && strpos($all, "\xe1\x8b\xa8\xe1\x8a\xa2\xe1\x89\xb5\xe1\x8b\xae\xe1\x8c\xb5\xe1\x8b\xab \xe1\x8b\xb2\xe1\x8c\x82\xe1\x89\xb3\xe1\x88\x8d") === false);
$tu = src('topup.html');
check('Chapa says "Coming soon", not "INSTANT"', strpos($tu, '>INSTANT<') === false && preg_match('/id="m-chapa"[^>]*aria-disabled="true"/', $tu) && stripos($tu, 'Coming soon') !== false);
check('Top up asks the server if Chapa is live', strpos($tu, 'ep_topup_options') !== false && strpos(src('api/ep_r2.php'), "case 'ep_topup_options'") !== false);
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
