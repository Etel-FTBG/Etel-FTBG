<?php
/**
 * ETEL Pay Y3: the name check for a phone number (read only), and the new Send page.
 *   php Etel.Pay/tests/pay_y3_unit.php
 * Each request runs the REAL ep_resolve_recipient case in its own process, on a test database, with a stand-in Etel-ID.
 */
$W = __DIR__ . '/../wallet';

if (isset($argv[1]) && $argv[1] === 'call') {
    $req = json_decode($argv[3], true);
    define('EP_TBL_USERS', 'T_users');
    $pdo = new PDO('sqlite:' . $argv[2]);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    function ep_db() { global $pdo; return $pdo; }
    function ep_ok($d = null, $m = '') { echo json_encode(array('success' => true, 'data' => $d)); exit; }
    function ep_err($m, $c = 400) { echo json_encode(array('success' => false, 'code' => $c, 'data' => array('message' => $m))); exit; }
    function ep_auth_id() { global $req; if (!$req['uid']) ep_err('Sign in', 401); return (int)$req['uid']; }
    function in_str($k, $d = '') { global $_body; return trim((string)(isset($_body[$k]) ? $_body[$k] : $d)); }
    function ep_normalize_phone($p) { $p = preg_replace('/\s+/', '', (string)$p); return preg_match('/^09\d{8}$/', $p) ? '+251' . substr($p, 1) : $p; }
    function ep_looks_like_code($s) { return (bool)preg_match('/^[Ee][A-Za-z0-9 _-]{3,14}$/', trim((string)$s)); }
    function etelid_resolve($id) { global $req; if ($req['etelid'] === 'down') return array('ok' => false); return array('ok' => true, 'data' => $req['etelid'] ? array('member' => $req['etelid']) : array()); }
    $_body = array('identifier' => $req['identifier']);
    if (is_file($req['wallet'] . '/api/ep_resolve.php')) require $req['wallet'] . '/api/ep_resolve.php';
    require $req['wallet'] . '/api/ep_r1.php';
    ep_route_part1('ep_resolve_recipient');
    exit;
}

$fails = 0;
function check($name, $cond) { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . "\n"; if (!$cond) $fails++; }
function src($f) { global $W; return is_file($W . '/' . $f) ? (string)file_get_contents($W . '/' . $f) : ''; }

if (in_array('sqlite', PDO::getAvailableDrivers(), true)) {
    $db = tempnam(sys_get_temp_dir(), 'etelpay_y3_');
    $p = new PDO('sqlite:' . $db);
    $p->exec('CREATE TABLE T_users (id INTEGER PRIMARY KEY, phone TEXT, full_name TEXT, status TEXT)');
    $p->exec('INSERT INTO T_users VALUES (901, "+251911000001", "Me", "active"), (902, "+251911000002", "Wallet Name", "active"), (903, "+251911000003", "Closed", "closed")');
    unset($p);
    function clean($uid) { @unlink(rtrim(sys_get_temp_dir(), '/\\') . '/ep_phone_' . $uid . '.txt'); }
    foreach (array(901, 911) as $u) clean($u);
    function look($identifier, $etelid = null, $uid = 901) {
        global $db, $W;
        $req = array('identifier' => $identifier, 'etelid' => $etelid, 'uid' => $uid, 'wallet' => $W);
        $o = (string)shell_exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__FILE__) . ' call ' . escapeshellarg($db) . ' ' . escapeshellarg(json_encode($req)) . ' 2>&1');
        $j = json_decode($o, true);
        return is_array($j) ? $j : array('success' => null, 'data' => array('message' => $o));
    }
    $m = array('full_name' => 'Abel Mekonnen', 'phone' => '0911000002', 'status' => 'active');
    $r = look('0911 000 002', $m);
    check('a phone number shows the Etel-ID name before paying', $r['success'] === true && isset($r['data']['name']) && $r['data']['name'] === 'Abel Mekonnen' && $r['data']['source'] === 'etelid' && $r['data']['phone'] === '+251911000002');
    $r = look('+251911000002', 'down');
    check('if Etel-ID cannot be asked: the wallet name, marked as such', $r['success'] === true && isset($r['data']['name']) && $r['data']['name'] === 'Wallet Name' && $r['data']['source'] === 'wallet');
    $r = look('+251911000002', array('full_name' => 'Someone Else', 'phone' => '0911999999', 'status' => 'active'));
    check('an Etel-ID answer for another number is not used', $r['success'] === true && isset($r['data']['name']) && $r['data']['name'] === 'Wallet Name');
    check('no wallet: said before any PIN', look('0911000009')['success'] === false);
    check('a closed wallet is refused', look('0911000003')['success'] === false);
    check('your own number is refused', look('0911000001')['success'] === false);
    check('a too short number is refused', look('0911')['success'] === false);
    check('not signed in: refused', look('0911000002', $m, 0)['success'] === false);
    clean(911); $last = null;
    for ($i = 0; $i < 30; $i++) $last = look('0911000002', $m, 911);
    $over = look('0911000002', $m, 911);
    check('30 look-ups an hour work, the next one is refused (429)', $last['success'] === true && $over['success'] === false && isset($over['code']) && $over['code'] === 429);
    foreach (array(901, 911) as $u) clean($u);
    @unlink($db);
} else echo "SKIP: pdo_sqlite is missing\n";

$page = src('send.html'); $css = src('css/ep-send.css'); $js = src('js/send.js');
check('the new files are there', $css !== '' && $js !== '' && src('api/ep_resolve.php') !== '');
check('the new PHP file is ASCII and small', src('api/ep_resolve.php') !== '' && !preg_match('/[^\x00-\x7F]/', src('api/ep_resolve.php')) && strlen(src('api/ep_resolve.php')) < 30000);
check('ep_r1.php did not grow', strlen(src('api/ep_r1.php')) <= 49281 + 0 && strpos(src('api/ep_r1.php'), 'ep_phone_recipient') !== false);
check('the new style base, not the old ones', strpos($page, 'css/ep-base.css') !== false && !preg_match('#css/(pay\.css|pay-theme|pay-desktop|etel-design)|fonts\.googleapis#', $page));
check('PIN sheet, receipt and Share exist', strpos($page, 'id="sheet"') !== false && strpos($page, 'id="pin-dots"') !== false && strpos($page, 'id="receipt"') !== false && strpos($page, 'id="rc-share"') !== false);
check('no script or click code written inside the page', $page !== '' && !preg_match('#<script(?![^>]*\ssrc=)[^>]*>|\son(click|load|change)=#i', $page));
check('no AI or Help bubble; the apps button has its place', !preg_match('#etel-ai-widget|etel-help-fab#', $page) && strpos($page, 'id="hd-apps"') !== false);
check('money is sent by the same call as before, in one place only', substr_count($js, 'EP_API.send(') === 1 && !preg_match('/ep_escrow|paylink|qr_process|admin_/', $js));
check('server words are written as text, never as HTML', $js !== '' && !preg_match('/innerHTML\s*[+]?=(?!\s*(\'\'|""))/', $js));
check('the PIN is never logged or saved', $js !== '' && !preg_match('/console\.|sessionStorage|setItem\([^)]*pin/i', $js));
check('no emoji', !preg_match('/[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]/u', $page . $js));
preg_match_all('/font-size:\s*([\d.]+)px/', $css, $mm);
check('text sizes: 13, 14, 16, 20, 24, 32 (the amount 40)', $css !== '' && !array_diff(array_map('floatval', $mm[1]), array(13, 14, 16, 20, 24, 32, 40)) && strpos($css, 'gradient(') === false);
$sw = src('sw.js');
check('service worker keeps the new files, newer than v35', strpos($sw, './js/send.js') !== false && strpos($sw, './css/ep-send.css') !== false && preg_match('/etelpay-v(\d+)/', $sw, $m2) && (int)$m2[1] > 35);

echo $fails ? "FAILED: $fails\n" : "ALL PASSED\n";
exit($fails ? 1 : 0);
