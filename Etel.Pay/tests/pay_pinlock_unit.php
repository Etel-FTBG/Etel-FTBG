<?php
/**
 * ETEL Pay: "Change PIN" must count wrong tries and lock, like payments do.
 *   php Etel.Pay/tests/pay_pinlock_unit.php
 * Runs the REAL ep_change_pin case and the REAL ep_pin.php on a test database; each request in its own process.
 */
$W = __DIR__ . '/../wallet';

if (isset($argv[1]) && $argv[1] === 'call') {
    $req = json_decode($argv[3], true);
    define('EP_TBL_PREFIX', 'T_');
    define('EP_TBL_USERS', 'T_ep_users');
    define('EP_TBL_SESSIONS', 'T_ep_sessions');
    class TestPDO extends PDO {                       // MySQL words the PIN check uses, said the SQLite way
        private function sq($q) {
            if (stripos($q, 'CREATE TABLE') === 0) return 'SELECT 1';
            $q = str_replace(array('INSERT IGNORE', ' FOR UPDATE'), array('INSERT OR IGNORE', ''), $q);
            $q = str_replace('TIMESTAMPDIFF(SECOND, NOW(), locked_until)', 'secs_left(locked_until)', $q);
            return str_replace('IF(? > 0, DATE_ADD(NOW(), INTERVAL ? MINUTE), NULL)', 'lock_until(?, ?)', $q);
        }
        #[\ReturnTypeWillChange]
        public function prepare($q, $o = array()) { return parent::prepare($this->sq($q), $o); }
        #[\ReturnTypeWillChange]
        public function exec($q) { return parent::exec($this->sq($q)); }
    }
    $pdo = new TestPDO('sqlite:' . $argv[2]);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $pdo->sqliteCreateFunction('NOW', function () { return date('Y-m-d H:i:s'); }, 0);
    $pdo->sqliteCreateFunction('secs_left', function ($t) { return $t ? strtotime($t) - time() : 0; }, 1);
    $pdo->sqliteCreateFunction('lock_until', function ($m, $n) { return $m > 0 ? date('Y-m-d H:i:s', time() + 60 * $n) : null; }, 2);
    function ep_db() { global $pdo; return $pdo; }
    function ep_ok($d = null, $m = '') { echo json_encode(array('success' => true, 'message' => $m)); exit; }
    function ep_err($m, $c = 400) { echo json_encode(array('success' => false, 'data' => array('message' => $m))); exit; }
    function ep_auth_id() { return 1; }
    function in_str($k, $d = '') { global $_body; return trim((string)(isset($_body[$k]) ? $_body[$k] : $d)); }
    $_body = $req['body'];
    require $req['wallet'] . '/api/ep_pin.php';
    require $req['wallet'] . '/api/ep_r2.php';
    ep_route_part2('ep_change_pin');
    exit;
}

$fails = 0;
function check($name, $cond) { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . "\n"; if (!$cond) $fails++; }
if (!in_array('sqlite', PDO::getAvailableDrivers(), true)) { echo "SKIP: pdo_sqlite is missing\n"; exit(0); }

$db = tempnam(sys_get_temp_dir(), 'etelpay_pin_');
function q($sql) { global $db; $p = new PDO('sqlite:' . $db); $r = $p->query($sql); return $r ? $r->fetchColumn() : null; }
function reset_db($pin = '1234') {
    global $db;
    @unlink($db);
    $p = new PDO('sqlite:' . $db);
    $p->exec('CREATE TABLE T_ep_users (id INTEGER PRIMARY KEY, pin_hash TEXT)');
    $p->exec('CREATE TABLE T_ep_sessions (ep_user_id INTEGER, token TEXT)');
    $p->exec('CREATE TABLE T_ep_pin_lock (ep_user_id INTEGER PRIMARY KEY, fails INTEGER, locked_until TEXT, updated_at TEXT)');
    $p->prepare('INSERT INTO T_ep_users VALUES (1, ?)')->execute(array($pin === null ? 'ETELID_SSO' : password_hash($pin, PASSWORD_BCRYPT, array('cost' => 4))));
    $p->exec('INSERT INTO T_ep_sessions VALUES (1, "abc")');
}
function change($old, $new = '5678', $confirm = null) {
    global $db, $W;
    $req = array('wallet' => $W, 'body' => array('old_pin' => $old, 'new_pin' => $new, 'confirm_pin' => $confirm === null ? $new : $confirm));
    $o = (string)shell_exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__FILE__) . ' call ' . escapeshellarg($db) . ' ' . escapeshellarg(json_encode($req)) . ' 2>&1');
    $j = json_decode($o, true);
    return is_array($j) ? $j : array('success' => null, 'data' => array('message' => $o));
}
function msg($r) { return isset($r['data']['message']) ? $r['data']['message'] : ''; }
function still_old() { return password_verify('1234', (string)q('SELECT pin_hash FROM T_ep_users WHERE id = 1')); }

reset_db();
for ($i = 0; $i < 5; $i++) change('0000');
$r = change('1234');
check('after 5 wrong tries the right PIN is refused too: locked', $r['success'] === false && stripos(msg($r), 'Too many wrong PINs') !== false);
check('... and the PIN did not change', still_old());

reset_db();
$r = change('0000');
check('a wrong current PIN is refused and counted', $r['success'] === false && stripos(msg($r), '4 attempts left') !== false && (int)q('SELECT fails FROM T_ep_pin_lock') === 1);
$r = change('1234');
check('the right PIN changes it and clears the count', $r['success'] === true && password_verify('5678', (string)q('SELECT pin_hash FROM T_ep_users WHERE id = 1')) && (int)q('SELECT fails FROM T_ep_pin_lock') === 0);
check('... and signs out every phone, as before', (int)q('SELECT COUNT(*) FROM T_ep_sessions') === 0);

reset_db();
check('the two new PINs must match', change('1234', '5678', '5679')['success'] === false && still_old());
check('a new PIN under 4 digits is refused', change('1234', '12')['success'] === false && still_old());
check('all fields are needed', change('', '5678')['success'] === false && still_old());

reset_db(null);
$r = change('0000');
check('a wallet with no PIN yet cannot "change" one', $r['success'] === false && q('SELECT pin_hash FROM T_ep_users WHERE id = 1') === 'ETELID_SSO');
@unlink($db);

echo $fails ? "FAILED: $fails\n" : "ALL PASSED\n";
exit($fails ? 1 : 0);
