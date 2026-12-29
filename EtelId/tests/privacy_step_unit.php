<?php
/* Unit test for the privacy step: (1) the public lookups show less, (2) a member cannot change Company / Role / Department,
 * (3) unfreezing a blocked card needs the member's password.   php EtelId/tests/privacy_step_unit.php */
define('ABSPATH', '/tmp/x/');
$bad = 0;
function t($c, $m, $x = '') { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . ($c || $x === '' ? '' : " [$x]") . "\n"; if (!$c) $bad++; }
$root = realpath(dirname(__FILE__) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
$ajax = rd("$root/includes/class-etelid-ajax.php"); $db = rd("$root/includes/class-etelid-db.php"); $vf = rd("$root/templates/verify-form.php");
$au = rd("$root/includes/class-etelid-auth-ajax.php"); $pu = rd("$root/templates/profile-update.php"); $no = rd("$root/includes/class-etelid-nfc-owner.php");
$nj = rd("$root/public/js/portal-nfcmanage.js"); $np = rd("$root/templates/portal/nfcmanage.php");

/* 1. public lookups */
$i = strpos($ajax, 'public static function verify()'); $verify = substr($ajax, $i, strpos($ajax, "\n    }\n", $i) - $i);
t(strpos($verify, "'company'") === false && strpos($verify, 'primary_company') === false, 'the public ajax lookup answer has no company');
t(strpos($verify, "'etel_id'") !== false && strpos($verify, "'name'") !== false && strpos($verify, "'status'") !== false && strpos($verify, "'url'") !== false, 'it still gives Etel-ID, name, status and the verify page address');
t(strpos($verify, 'get_by_card') === false && strpos($verify, 'get_by_fin') === false, 'it never looks up by card number or FIN');
t(strpos($vf, 'get_by_card') === false && strpos($vf, 'get_by_fin') === false && strpos($vf, 'get_by_etel_id') !== false, 'the shortcode page looks up the Etel-ID only');
t(strpos($vf, "'Company'") === false && strpos($vf, 'primary_company') === false, 'the shortcode page shows no company');
t(strpos($vf, '16-digit') === false && stripos($vf, 'card number') === false, 'the shortcode page no longer talks about a card number');
t(strpos($db, 'function get_by_card') === false, 'the card-number lookup function is deleted from the database class');
t(strpos($db, 'function get_by_etel_id') !== false, '...and the Etel-ID lookup is still there');
t(strpos(rd("$root/templates/verify.php"), 'get_by_card') === false, 'the public verify page never used it');
/* 2. company, role, department */
$i = strpos($au, 'public static function profile_update()'); $pf = substr($au, $i, strpos($au, 'Name validation helpers', $i) - $i);
$j = strpos($pf, '$fields = array('); $fl = substr($pf, $j, strpos($pf, ');', $j) - $j);
t(strpos($fl, "'role'") === false && strpos($fl, "'department'") === false && strpos($fl, 'primary_company') === false, 'profile_update: role, department and company are not in the list of fields a member may save');
t(strpos($pf, 'primary_company_slug') === false && strpos($pf, "data['primary_company']") === false, 'profile_update: a posted company is ignored (no company code left)');
t(preg_match('/name="(role|department|primary_company_slug)"/', $pu) === 0, 'the Edit profile form has no field named role, department or company');
foreach (array('pf-r-co', 'pf-r-role', 'pf-r-dept') as $id) t(preg_match('/id="' . $id . '"[^>]*readonly/', $pu) === 1, "the form shows $id read-only");
t(strpos($pu, 'Set by Etel staff') !== false, 'the form says it is set by Etel staff');
/* 3. unfreeze needs the password: run the real function */
class Etelid_Nfc { const TABLE = 'etelid_nfc_cards'; }
class Stop extends Exception { public $out; function __construct($o) { $this->out = $o; } }
$GLOBALS['__o'] = array(); $GLOBALS['sec'] = array(); $GLOBALS['logs'] = array(); $GLOBALS['q'] = array();
function add_action() {} function get_option($k, $d = false) { return $d; } function update_option() {} function current_time($f) { return '2026-12-29 10:00:00'; }
function sanitize_key($s) { return strtolower($s); } function sanitize_text_field($s) { return trim(strip_tags($s)); } function wp_unslash($s) { return $s; }
function check_ajax_referer() { return true; }
function wp_send_json_error($d) { throw new Stop(array('ok' => false) + $d); } function wp_send_json_success($d) { throw new Stop(array('ok' => true, 'data' => $d)); }
class EtelID_Auth { static $m; static function get_current_member() { return self::$m; } static function verify_password($p, $h) { return $p === 'right-pass' && $h === 'HASH'; } }
class EtelID_Security { static function fail_blocked($k, $m, $w) { return !empty($GLOBALS['sec'][$k]) && $GLOBALS['sec'][$k] >= $m; } static function fail_hit($k, $w) { $GLOBALS['sec'][$k] = (isset($GLOBALS['sec'][$k]) ? $GLOBALS['sec'][$k] : 0) + 1; } static function fail_clear($k) { unset($GLOBALS['sec'][$k]); } }
class EtelID_DB { static function log($id, $e, $ev, $d) { $GLOBALS['logs'][] = $ev . ' ' . $d; } }
class FakeDB { public $prefix = 'wp_'; function prepare($sql) { $a = array_slice(func_get_args(), 1); $i = 0; return preg_replace_callback('/%[sd]/', function ($m) use (&$i, $a) { $v = $a[$i++]; return $m[0] === '%d' ? (int) $v : "'" . $v . "'"; }, $sql); } function query($s) { $GLOBALS['q'][] = $s; return 1; } function insert() { return 1; } function get_var() { return null; } function get_results() { return array(); } }
$GLOBALS['wpdb'] = new FakeDB();
require "$root/includes/class-etelid-nfc-owner.php";
EtelID_Auth::$m = (object) array('id' => 5, 'etel_id' => 'EG-1', 'pin_hash' => 'HASH');
function call($post) { $_POST = $post; $GLOBALS['q'] = array(); try { EtelID_NFC_Owner::ajax_freeze(); } catch (Stop $s) { return $s->out; } return null; }
$unfreezes = function () { $n = 0; foreach ($GLOBALS['q'] as $q) if (strpos($q, "SET status = 'active'") !== false) $n++; return $n; };
$r = call(array('freeze' => '1'));
t($r && $r['ok'] && strpos(implode(' ', $GLOBALS['q']), "SET status = 'frozen'") !== false, 'FREEZING still works with one tap and no password (a lost card must stop at once)');
$r = call(array('freeze' => '0'));
t($r && !$r['ok'] && !empty($r['need_password']) && $unfreezes() === 0, 'unfreezing with no password is refused and the card stays frozen');
$r = call(array('freeze' => '0', 'current_password' => 'wrong'));
t($r && !$r['ok'] && strpos($r['message'], 'not correct') !== false && $unfreezes() === 0, 'a wrong password is refused and the card stays frozen');
t(in_array('login_failed Wrong password when unfreezing card', $GLOBALS['logs'], true), 'a wrong password is written to the member log');
$r = call(array('freeze' => '0', 'current_password' => 'right-pass'));
t($r && $r['ok'] && $unfreezes() === 1, 'the right password unfreezes the card');
t(empty($GLOBALS['sec']['unfreeze_5']), 'a right password clears the failure count');
for ($k = 0; $k < 5; $k++) call(array('freeze' => '0', 'current_password' => 'wrong' . $k));
$r = call(array('freeze' => '0', 'current_password' => 'right-pass'));
t($r && !$r['ok'] && strpos($r['message'], 'Too many') !== false && $unfreezes() === 0, 'after 5 wrong passwords even the right one is refused for 15 minutes');
$r = call(array('freeze' => '1'));
t($r && $r['ok'], 'freezing is never blocked by the password limit');
t(strpos($no, 'ajax_tap_freeze') !== false && strpos($no, "set_frozen( \$who->id, true )") !== false, 'the tap-page freeze is still freeze-only');
/* the page */
t(strpos($np, 'id="eid-nm-pw"') !== false && strpos($np, 'type="password"') !== false && strpos($np, 'autocomplete="current-password"') !== false, 'My NFC card page has a password field for unfreezing');
t(strpos($nj, "{ freeze: '0', current_password:") !== false && strpos($nj, "{ freeze: '1' }") !== false, 'the page sends the password only when unfreezing');
t(strpos($nj, 'enter your password first') !== false, 'the page asks for the password before arming the unfreeze');
exit($bad ? 1 : 0);
