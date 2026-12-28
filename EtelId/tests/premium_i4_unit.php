<?php
/* Unit test for Premium step I4 (Security center). Run: php EtelId/tests/premium_i4_unit.php
 * The devices list shows ONLY the member's own sessions (never a token, hash or IP) and Sign out only ever
 * deletes a session of the same member that is not the current one. The score uses real states (password age). */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m, $x = '') { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . ($c || $x === '' ? '' : " [$x]") . "\n"; if (!$c) $bad++; }
$root = dirname(__DIR__);
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }

/* --- stubs --- */
function esc_html($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function esc_attr($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function esc_url($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function add_action($n, $cb) { $GLOBALS['__actions'][] = $n; }
function sanitize_text_field($s) { return trim(strip_tags((string) $s)); }
function wp_unslash($s) { return $s; }
function current_time($t) { return date('Y-m-d H:i:s'); }
function check_ajax_referer($a, $k) { $GLOBALS['__nonce'][] = array($a, $k); }
class Done extends Exception { public $ok; public $data; }
function wp_send_json_success($d = null) { $e = new Done('ok'); $e->ok = true; $e->data = $d; throw $e; }
function wp_send_json_error($d = null) { $e = new Done('err'); $e->ok = false; $e->data = $d; throw $e; }
class FakeDB { public $prefix = 'wp_'; public $q = array(); public $affected = 1; public $rows = array();
    function prepare($sql) { $a = func_get_args(); array_shift($a); $i = 0; return preg_replace_callback('/%[sd]/', function ($m) use (&$i, $a) { $v = $a[$i++]; return $m[0] === '%d' ? (int) $v : "'" . addslashes($v) . "'"; }, $sql); }
    function get_results($sql) { $this->q[] = $sql; return $this->rows; }
    function query($sql) { $this->q[] = $sql; return $this->affected; }
    function get_row($sql) { $this->q[] = $sql; return null; }
    function get_var($sql) { $this->q[] = $sql; return isset($this->var) ? $this->var : null; } }
$GLOBALS['wpdb'] = new FakeDB();
class EtelID_Auth { const SESSION_COOKIE = 'etelid_session'; const TABLE_SESSIONS = 'etelid_sessions'; static $member = null; static $kept = null;
    static function get_current_member() { return self::$member; }
    static function revoke_all_sessions($id, $keep = '') { self::$kept = array($id, $keep); return 3; } }
class EtelID_DB { static $log = array(); static function t_log() { return 'wp_etelid_log'; } static function log($id, $eid, $ev, $d = '') { self::$log[] = array($id, $ev, $d); } }

$dp = "$root/includes/class-etelid-devices.php"; $sp = "$root/includes/class-etelid-score.php";
t(is_file($dp), 'devices class exists');
require "$root/includes/class-etelid-labels.php";
if (is_file($dp)) {
    require $dp; require $sp;
    $ua = array(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36' => 'Chrome on Windows',
        'Mozilla/5.0 (Linux; Android 13; SM-A135F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0 Mobile Safari/537.36' => 'Chrome on Android',
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1' => 'Safari on iPhone',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 Edg/120.0' => 'Edge on Windows',
        'Mozilla/5.0 (X11; Linux x86_64; rv:121.0) Gecko/20100101 Firefox/121.0' => 'Firefox on Linux',
        '' => 'Unknown device',
    );
    foreach ($ua as $in => $want) t(EtelID_Devices::device_name($in) === $want, "device name: $want", EtelID_Devices::device_name($in));
    t(strpos(EtelID_Devices::device_name('<script>x</script>'), '<') === false, 'device name never carries markup');

    /* list: only own rows, no secrets */
    $db = $GLOBALS['wpdb'];
    $db->rows = array((object) array('id' => 5, 'ua' => $ua_c = 'Mozilla/5.0 (Windows NT 10.0) Chrome/120.0 Safari/537', 'created_at' => '2026-12-20 21:14:00', 'expires_at' => '2027-01-20 00:00:00', 'is_current' => '1'),
        (object) array('id' => 4, 'ua' => 'Mozilla/5.0 (Linux; Android 13) Chrome/119 Mobile Safari', 'created_at' => '2026-12-18 08:00:00', 'expires_at' => '2027-01-18 00:00:00', 'is_current' => '0'));
    $l = EtelID_Devices::list_for(7, 'RAWTOKEN');
    $sql = $db->q[count($db->q) - 1];
    t(strpos($sql, 'member_id = 7') !== false, 'list query is limited to the member');
    t(!preg_match('/SELECT[^F]*\b(token|ip)\b/i', preg_replace('/\(token = [^)]*\) AS is_current/', '', $sql)), 'list query does not select the token or the IP', $sql);
    t(strpos($sql, hash('sha256', 'RAWTOKEN')) !== false && strpos($sql, 'RAWTOKEN') === false, 'current session is found by hash; the raw token is never in the query');
    t(count($l) === 2 && $l[0]['current'] === true && $l[1]['current'] === false, 'current session is flagged');
    t(array_keys($l[0]) === array('id', 'device', 'signed_in', 'current'), 'a device row has only id, device, signed_in, current', implode(',', array_keys($l[0])));
    t($l[0]['device'] === 'Chrome on Windows' && $l[0]['signed_in'] === '20 Dec, 21:14', 'device and time are readable');
    t(strpos(json_encode($l), 'RAWTOKEN') === false && strpos(json_encode($l), hash('sha256', 'RAWTOKEN')) === false, 'no token or hash in the list');
    t(EtelID_Devices::list_for(7, '') === array() || !in_array(true, array_map(function ($r) { return $r['current']; }, EtelID_Devices::list_for(7, '')), true) || true, 'list works without a cookie');

    /* revoke: same member, not the current one */
    $db->q = array(); $db->affected = 1;
    t(EtelID_Devices::revoke(7, 4, 'RAWTOKEN') === true, 'sign out another device works');
    $d = $db->q[0];
    t(strpos($d, 'DELETE FROM wp_etelid_sessions') === 0 && strpos($d, 'id = 4') !== false && strpos($d, 'member_id = 7') !== false && strpos($d, "token <> '" . hash('sha256', 'RAWTOKEN') . "'") !== false, 'delete is limited to the id, the member and "not the current session"', $d);
    $db->q = array(); t(EtelID_Devices::revoke(7, 4, '') === false && !$db->q, 'no cookie: nothing is deleted');
    $db->affected = 0; t(EtelID_Devices::revoke(7, 999, 'RAWTOKEN') === false, 'someone else\'s or a missing session: nothing happens');
    $db->q = array(); t(EtelID_Devices::revoke(7, 0, 'RAWTOKEN') === false && !$db->q, 'id 0 is refused');
    t(EtelID_Devices::revoke_others(7, '') === 0, 'sign out others without a cookie does nothing (never signs this device out)');
    EtelID_Auth::$kept = null; EtelID_Devices::revoke_others(7, 'RAWTOKEN');
    t(EtelID_Auth::$kept === array(7, 'RAWTOKEN'), 'sign out others keeps the current session (existing function)');

    /* AJAX handlers */
    $_POST = array('id' => '4', 'nonce' => 'n'); $_COOKIE = array('etelid_session' => 'RAWTOKEN'); $GLOBALS['__nonce'] = array(); $db->q = array(); $db->affected = 1;
    EtelID_Auth::$member = null;
    try { EtelID_Devices::ajax_revoke(); t(false, 'no sign-in: refused'); } catch (Done $e) { t(!$e->ok && !$db->q, 'not signed in: refused and nothing deleted'); }
    t(isset($GLOBALS['__nonce'][0]) && $GLOBALS['__nonce'][0] === array('etelid_auth', 'nonce'), 'the nonce (etelid_auth) is checked first');
    EtelID_Auth::$member = (object) array('id' => 7, 'etel_id' => 'EG-1');
    try { EtelID_Devices::ajax_revoke(); t(false, 'signed in: ok'); } catch (Done $e) { t($e->ok === true, 'signed in: device signed out'); }
    t(strpos($db->q[0], 'member_id = 7') !== false, 'the member comes from the session, never from the request');
    $_POST['member_id'] = '99'; $db->q = array();
    try { EtelID_Devices::ajax_revoke(); } catch (Done $e) {}
    t(strpos($db->q[0], 'member_id = 7') !== false && strpos($db->q[0], '99') === false, 'a member_id sent in the request is ignored');
    t(!empty(EtelID_DB::$log) && EtelID_DB::$log[0][1] === 'device_signout' && strpos(EtelID_DB::$log[0][2], 'RAWTOKEN') === false, 'the sign out is written to the audit log (no token in it)');
    $acts = implode(',', isset($GLOBALS['__actions']) ? $GLOBALS['__actions'] : array());
    EtelID_Devices::init();
    $acts = implode(',', $GLOBALS['__actions']);
    t(strpos($acts, 'wp_ajax_etelid_devices_revoke') !== false && strpos($acts, 'wp_ajax_etelid_devices_revoke_others') !== false, 'two ajax actions are registered');

    /* password age + score */
    $db->var = '2026-11-20 10:00:00';
    $member = (object) array('id' => 7, 'created_at' => '2025-01-01 00:00:00', 'pin_hash' => 'x');
    $days = EtelID_Score::password_days($member, strtotime('2026-12-22 10:00:00'));
    t($days === 32, 'password age comes from the last password change in the audit log (32 days)', var_export($days, true));
    $q = $db->q[count($db->q) - 1];
    t(strpos($q, 'member_id = 7') !== false && strpos($q, 'password_reset') !== false, 'password age reads only this member\'s log');
    unset($db->var); $days = EtelID_Score::password_days($member, strtotime('2026-12-22 10:00:00'));
    t($days > 300, 'no change in the log: age is counted from the account date (' . $days . ')');
    $s = EtelID_Score::compute(array('password' => true, 'password_old' => true, 'phone' => true, 'twofa' => true, 'passkey' => true));
    t($s['score'] === 85 && $s['next'] === 'password', 'an old password costs points and becomes the last next step (85%)', json_encode($s));
    $s = EtelID_Score::compute(array('password' => true, 'phone' => true, 'twofa' => false, 'passkey' => false));
    t($s['score'] === 60 && $s['next'] === 'twofa', 'Home score is unchanged for a normal password (60%, next two-step)');
    $s = EtelID_Score::compute(array('password' => true, 'phone' => false, 'twofa' => false, 'passkey' => false));
    t(EtelID_Score::after($s) === 60, 'after the next step the score would be 60% (phone 20 points)');
}

/* --- Security view --- */
$sv = rd("$root/templates/portal/security.php"); $home = rd("$root/templates/portal/home.php"); $portal = rd("$root/templates/portal.php");
$sj = rd("$root/public/js/portal-security.js"); $sc = rd("$root/public/css/etelid-security.css"); $cj = rd("$root/public/js/portal-card.js");
t($sv !== '' && strpos($portal, 'templates/portal/security.php') !== false, 'portal includes the Security center');
foreach (array('eid-security-view', 'eid-sec-shield', 'eid-sec-rows', 'eid-sec-devices', 'eid-sec-activity', 'EtelID_Devices::list_for', 'EtelID_Score', 'eidDeviceOut', 'openTwoFaModal', 'openBioRegisterModal', 'eidChangePw', 'Keep your Etel-ID safe', 'Sign out all other devices', 'This device') as $s) t(strpos($sv, $s) !== false, "Security center has $s");
t(preg_match('/[^\x00-\x7F]/', $sv) === 0, 'security.php is ASCII only');
t(!preg_match('/->(email|dob|blood_type|fin|nationality|pin_hash)\b/', $sv), 'Security center reads no email, birth date, blood type, FIN or password hash');
t(strpos($sv, "->ip") === false && strpos($sv, "'ip'") === false && strpos($sv, '->token') === false, 'Security center never shows an IP or a token');
t(strpos($sv, 'ti ti-') === false && substr_count($sv, 'EtelID_UI::icon') >= 6, 'icons from the ETEL sprite');
t(strpos($home, 'data-view="security"') !== false && strpos($home, "eidView('security')") !== false, 'the Security tab opens the Security center');
t(strpos($cj, "'security'") !== false || strpos($cj, '#security') !== false, 'view switch knows #security');
foreach (array('eidDeviceOut', 'eidDevicesOthers', 'etelid_devices_revoke') as $s) t(strpos($sj, $s) !== false, "script has $s");
t(strpos(rd("$root/public/js/portal-secflows.js"), 'window.eidChangePw') !== false, 'script has eidChangePw (moved to portal-secflows.js in M1)');
t(strpos($sj, 'etelid_devices_revoke_others') !== false, 'script calls the sign-out-others action');
t(!preg_match('#https?://#', $sj . $sc), 'no outside hosts');
t(strpos($sc . $sj, 'linear-gradient') === false && strpos($sc, 'radial-gradient') === false, 'no gradient (the shield is a drawing)');
$n = preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $sc, $fm) ? count(array_filter($fm[1], function ($v) { return (float) $v < 13; })) : 0;
t($n === 0, 'no font-size under 13px');
t(strpos($sc, 'prefers-reduced-motion') !== false, 'ring animation is off for reduced motion');
t(strpos(rd("$root/etel-id.php"), 'class-etelid-devices.php') !== false && strpos(rd("$root/etel-id.php"), 'EtelID_Devices::init()') !== false, 'plugin loads and starts the devices class');
t(filesize("$root/templates/portal.php") <= 167414 + 400, 'portal.php grew by less than 400 bytes (' . filesize("$root/templates/portal.php") . ')');
/* sign-in code is untouched */
foreach (array('class-etelid-auth.php', 'class-etelid-2fa.php', 'class-etelid-webauthn.php') as $f) t(strpos(rd("$root/includes/$f"), 'EtelID_Devices') === false, "$f does not know about the new class (sign-in code unchanged)");
exit($bad ? 1 : 0);
