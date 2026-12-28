<?php
/* Unit test for Premium step I7 (public verify page, NFC tap card, emergency info). Run: php EtelId/tests/premium_i7_unit.php
 * THE RULE: what other people see may only get SMALLER. This test fills a member with sentinel private values and proves
 * none of them appear on the public verify page (valid or not valid), on the card an NFC tap shows to anyone but the owner,
 * and that emergency info can only hide more. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m, $x = '') { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . ($c || $x === '' ? '' : " [$x]") . "\n"; if (!$c) $bad++; }
$root = dirname($_SERVER['SCRIPT_FILENAME']) . '/..'; $root = realpath($root);
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
function esc_html($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function esc_attr($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function esc_url($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function home_url($p = '') { return 'https://x' . $p; }
function sanitize_text_field($s) { return trim(strip_tags((string) $s)); }
function esc_js($s) { return addslashes((string) $s); }
function etelid_sites_root() { return 'https://x'; } function etelid_langs_script() {}
$GLOBALS['__opt'] = array(); $GLOBALS['__q'] = array(); $GLOBALS['__tr'] = array();
function get_option($k, $d = false) { return isset($GLOBALS['__opt'][$k]) ? $GLOBALS['__opt'][$k] : $d; }
function update_option($k, $v, $a = null) { $GLOBALS['__opt'][$k] = $v; return true; }
function add_action() {} function get_transient($k) { return isset($GLOBALS['__tr'][$k]) ? $GLOBALS['__tr'][$k] : false; } function set_transient($k, $v, $e = 0) { $GLOBALS['__tr'][$k] = $v; }
function get_query_var($k) { return isset($GLOBALS['__q'][$k]) ? $GLOBALS['__q'][$k] : ''; }
function status_header($c) {} function wp_die($m) { throw new Exception('die'); }
define('ETELID_URL', 'https://x/p/'); define('ETELID_PATH', $root . '/'); define('ETELID_VERSION', '3.10.0');

$S = array('phone' => '+251911SENT01', 'email' => 'sent@priv.test', 'dob' => '1971-02-03', 'fin' => '9876543210987654', 'blood' => 'AB-', 'nat' => 'Zzland', 'region' => 'Regionzz', 'zone' => 'Zonezz', 'woreda' => 'Woredazz', 'serial' => '7654321', 'card' => 'CARD7654321', 'sex' => 'Sexzz', 'company' => 'Companyzz', 'role' => 'Rolezz', 'scans' => '4242', 'issued' => '2020-01-02');
function member($S, $over = array()) {
    $m = array('id' => 7, 'etel_id' => 'EG-2026-00007', 'full_name' => 'Hana Sentinel', 'full_name_am' => 'Hana-AM', 'photo_url' => 'https://x/photo.jpg', 'status' => 'active', 'tier' => 'standard',
        'expiry_date' => date('Y-m-d', strtotime('+4 years')), 'issue_date' => $S['issued'], 'phone' => $S['phone'], 'email' => $S['email'], 'dob' => $S['dob'], 'dob_eth' => '04/05/1963', 'fin' => $S['fin'], 'blood_type' => $S['blood'],
        'nationality' => $S['nat'], 'region' => $S['region'], 'zone' => $S['zone'], 'woreda' => $S['woreda'], 'serial_number' => $S['serial'], 'card_number' => $S['card'], 'sex' => $S['sex'],
        'primary_company' => $S['company'], 'role' => $S['role'], 'qr_scan_count' => $S['scans'], 'issue_date_eth' => '01/01/2012', 'expiry_date_eth' => '01/01/2019');
    foreach ($over as $k => $v) $m[$k] = $v;
    return (object) $m;
}
function leaks($out, $S) { $found = array(); foreach ($S as $k => $v) { $needle = $k === 'dob' ? '1971' : ( $k === 'issued' ? '2020-01-02' : $v ); if (strpos($out, $needle) !== false) $found[] = $k; } foreach (array('04/05/1963', 'Rolezz', '+251911', '9876', 'FIN') as $n) if (strpos($out, $n) !== false) $found[] = $n; return $found; }

require "$root/includes/class-etelid-labels.php"; require "$root/includes/class-etelid-ui.php"; require "$root/includes/class-etelid-barcode.php"; require "$root/includes/class-etelid-card.php"; require "$root/includes/class-etelid-security.php";
class EtelID_QR { static function img() { return ''; } static function src($id, $s = 0, $c = '', $b = '', $m = 0) { return 'https://x/qr.png'; } static function verify_url($id) { return 'https://x/verify/' . $id; } }
class EtelID_DB { static $m = null; static $log = 0; static function get_by_etel_id($id) { return self::$m && strtoupper(self::$m->etel_id) === strtoupper($id) ? self::$m : null; } static function increment_scan($i) { self::$log++; } static function log() { self::$log++; } static function get_companies($i) { return array((object) array('company_name' => 'Companyzz', 'role_at' => 'Rolezz')); } }

/* --- public verify page --- */
function render_verify($m, $id) { EtelID_DB::$m = $m; $GLOBALS['__q']['etelid_verify'] = $id; $GLOBALS['__tr'] = array(); ob_start(); try { include ETELID_PATH . 'templates/verify.php'; } catch (Exception $e) { ob_end_clean(); return 'DIE'; } return ob_get_clean(); }
$vsrc = rd("$root/templates/verify.php");
$cases = array('valid' => array(member($S), true), 'expired' => array(member($S, array('expiry_date' => '2020-01-01')), false), 'suspended' => array(member($S, array('status' => 'suspended')), false), 'revoked' => array(member($S, array('status' => 'revoked')), false));
foreach ($cases as $name => $c) {
    $out = render_verify($c[0], 'EG-2026-00007');
    t($out !== 'DIE' && strlen($out) > 500, "verify page renders: $name");
    t(!leaks($out, $S), "verify page ($name) shows NONE of the private values", implode(',', leaks($out, $S)));
    if ($c[1]) {
        t(strpos($out, 'Verified') !== false && strpos($out, 'Hana Sentinel') !== false && strpos($out, 'EG-2026-00007') !== false && strpos($out, 'https://x/photo.jpg') !== false, 'valid: Verified, name, Etel-ID and photo');
        t(strpos($out, 'Active') !== false && strpos($out, 'Valid to') !== false, 'valid: status and valid to');
        t(strpos($out, 'ev-ok') !== false, 'valid: green page');
    } else {
        t(strpos($out, 'Not valid') !== false && strpos($out, 'ev-bad') !== false, "$name: calm red Not valid page");
        t(strpos($out, 'Hana Sentinel') === false && strpos($out, 'photo.jpg') === false, "$name: no name and no photo for a card that is not valid");
        t(strpos($out, 'EG-2026-00007') !== false, "$name: the Etel-ID that was checked is shown");
    }
}
$out = render_verify(null, 'EG-2026-99999');
t(strpos($out, 'not found') !== false || strpos($out, 'Not found') !== false, 'unknown ID: calm not-found text');
t(strpos($out, 'EG-2026-99999') !== false, 'unknown ID: shows what was typed (escaped)');
$out = render_verify(null, '<script>alert(1)</script>'); t(strpos($out, '<script>alert') === false, 'typed ID is escaped');
/* the source itself never even reads a private field */
$cl = preg_replace('#/\*.*?\*/#s', '', $vsrc);
t(!preg_match('/->\s*(phone|email|dob|dob_eth|fin|blood_type|nationality|region|zone|woreda|serial_number|card_number|sex|primary_company|role|qr_scan_count|issue_date|issue_date_eth|expiry_date_eth)\b/', $cl), 'verify.php never reads a private field (phone, email, birth date, FIN, blood, nationality, region, serial, card number, sex, company, role, scan count, issue date)');
t(strpos($vsrc, 'card-front.php') === false && strpos($vsrc, 'card-back.php') === false, 'verify page no longer draws the old full card');
t(strpos($vsrc, 'EtelID_DB::get_companies') === false, 'verify page no longer lists companies and roles');
t(strpos($vsrc, 'rate_limit') !== false && strpos($vsrc, 'increment_scan') !== false, 'lookup limit and scan counting are kept');
t(filesize("$root/templates/verify.php") < 9000, 'verify.php is small (' . filesize("$root/templates/verify.php") . ')');
t(preg_match('/[^\x00-\x7F]/', $vsrc) === 0, 'verify.php is ASCII only');
$vc = rd("$root/public/css/etelid-verify2.css");
t($vc !== '' && strpos($vc, 'gradient') === false && !preg_match('#https?://#', $vc) && !preg_match('/Syne|Cormorant|JetBrains|Manrope|Poppins|Oswald/', $vc), 'verify css: flat colours, no outside host, no old font');
t(strpos($vc, 'prefers-reduced-motion') !== false, 'tick animation is off for reduced motion');
$n = preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $vc, $fm) ? count(array_filter($fm[1], function ($v) { return (float) $v < 13; })) : 0; t($n === 0, 'verify css: no text under 13px');

/* --- NFC tap card --- */
$f = EtelID_Card::faces(member($S), false);
t(is_array($f) && isset($f['front'], $f['back']), 'faces() gives a front and a back');
t(!leaks($f['front'] . $f['back'], $S), 'NFC tap card for anyone but the owner shows NONE of the private values', implode(',', leaks($f['front'] . $f['back'], $S)));
t(strpos($f['front'], 'Hana Sentinel') !== false && strpos($f['front'], 'EG-2026-00007') !== false, 'it still shows name and Etel-ID');
$fo = EtelID_Card::faces(member($S), true);
t(strpos($fo['back'], '03 Feb 1971') !== false, 'the OWNER tapping their own card still sees their own birth date');
$nfc = rd("$root/includes/class-etelid-nfc.php");
preg_match('/function ajax_reveal.*?\n    }\n/s', $nfc, $rv); $rv = isset($rv[0]) ? $rv[0] : '';
t(strpos($rv, 'EtelID_Card::faces(') !== false && strpos($rv, 'card-front.php') === false && strpos($rv, 'card-back.php') === false, 'ajax_reveal builds the card with faces() and no longer includes the old full card');
t(preg_match('/faces\(\s*\$courier\s*,\s*\$is_owner\s*\)/', $rv) === 1 && strpos($rv, "'is_owner'") !== false, 'it passes whether the scanner IS the owner');
t(strpos($rv, 'verify_member_password') !== false || strpos(rd("$root/includes/class-etelid-nfc.php"), 'verify_member_password($confirmer, $pass)') !== false, 'the scanner still has to prove their own password first');
$np = rd("$root/templates/nfc-profile.php");
t(strpos($np, 'etelid-card2.css') !== false && strpos($np, 'etelid-card.css') === false, 'NFC page loads the new card css, not the old one');
$npc = rd("$root/public/css/nfc-premium.css");
t(strpos($npc, '358 / 226') !== false || strpos($npc, '358/226') !== false, 'NFC card frame has the new card shape (now in nfc-premium.css)');
t(strpos($np, 'EtelAi/etel-ai-widget.js') === false, 'no floating assistant bubble on the NFC page');
t(filesize("$root/templates/nfc-profile.php") <= 60156, 'nfc-profile.php did not grow (' . filesize("$root/templates/nfc-profile.php") . ')');

/* --- emergency info: only hides more --- */
require "$root/includes/class-etelid-nfc-emergency.php";
$base = array('on' => '1', 'blood' => 'O+', 'notes' => 'penicillin', 'c_name' => 'Abel', 'c_phone' => '+251 911 22 33 44');
EtelID_NFC_Emergency::set(5, $base); $v = EtelID_NFC_Emergency::public_view(5);
t((function ($k) { sort($k); return $k === array('blood', 'c_name', 'c_phone', 'notes'); })(array_keys($v)), 'default: exactly what it showed before (all filled fields)');
EtelID_NFC_Emergency::set(5, $base + array('show_blood' => '0')); $v = EtelID_NFC_Emergency::public_view(5);
t(!isset($v['blood']) && isset($v['notes']) && isset($v['c_phone']), 'show_blood = 0 hides ONLY the blood type');
EtelID_NFC_Emergency::set(5, $base + array('show_notes' => '0', 'show_contact' => '0')); $v = EtelID_NFC_Emergency::public_view(5);
t(isset($v['blood']) && !isset($v['notes']) && !isset($v['c_phone']) && !isset($v['c_name']), 'hiding notes and contact leaves only blood');
EtelID_NFC_Emergency::set(5, $base + array('show_blood' => '0', 'show_notes' => '0', 'show_contact' => '0')); t(EtelID_NFC_Emergency::public_view(5) === null, 'everything hidden: nothing shown at all');
EtelID_NFC_Emergency::set(5, array('on' => '0') + $base); t(EtelID_NFC_Emergency::public_view(5) === null, 'master switch OFF still shows nothing');
EtelID_NFC_Emergency::set(5, $base + array('show_blood' => 'yes please', 'show_notes' => '1')); $v = EtelID_NFC_Emergency::public_view(5);
t(isset($v['notes']), 'only the exact value 0 hides a field');
$o = array(); update_option('etelid_nfc_emerg_6', array('on' => 1, 'blood' => 'A+', 'notes' => '', 'c_name' => '', 'c_phone' => '')); $v = EtelID_NFC_Emergency::public_view(6);
t($v === array('blood' => 'A+'), 'a member saved before this step (no show_ keys) shows exactly as before');
t(array_keys(EtelID_NFC_Emergency::get(5)) === array('on', 'blood', 'notes', 'c_name', 'c_phone', 'show_blood', 'show_notes', 'show_contact'), 'stored shape gains only the three show_ keys');
$em = rd("$root/includes/class-etelid-nfc-emergency.php");
t(strpos($em, "'show_blood'") !== false && preg_match("/ajax_save.*?show_contact/s", $em) === 1, 'save accepts the three switches');
t(strpos($em, 'member_or_die') !== false && preg_match('/function ajax_save\(\)\s*\{\s*\$m = self::member_or_die\(\)/', $em) === 1, 'saving still needs the signed-in owner and the nonce');
$ev = rd("$root/templates/portal/emergency.php"); $ej = rd("$root/public/js/portal-emerg.js"); $portal = rd("$root/templates/portal.php"); $prof = rd("$root/templates/portal/profile.php");
t($ev !== '' && strpos($portal, 'templates/portal/emergency.php') !== false, 'portal includes the Emergency info view');
t(strpos($prof, "eidView('emergency')") !== false, 'Profile "Manage" opens the Emergency info view');
foreach (array('etelid_nfc_emerg_save', 'show_blood', 'show_notes', 'show_contact') as $s) t(strpos($ev . $ej, $s) !== false, "emergency view uses $s");
t(strpos($ev, 'OFF until you turn it on') !== false || strpos($ev, 'off until you turn it on') !== false || stripos($ev, 'Off until you switch it on') !== false, 'the view says it is OFF until the member turns it on');
t(strpos($portal, 'p-emerg-body') === false && strpos($portal, 'portal-emergency.js') === false, 'the old emergency card and script are gone from the portal (one editor, not two)');
t(preg_match('/[^\x00-\x7F]/', $ev) === 0 && strpos($ev, 'ti ti-') === false, 'emergency view: ASCII, sprite icons');
t(!preg_match('#https?://#', $ej) && strpos($ej . $ev, 'gradient') === false, 'emergency view/script: no outside host, no gradient');
t(filesize("$root/templates/portal.php") <= 166797, 'portal.php did not grow (' . filesize("$root/templates/portal.php") . ')');
exit($bad ? 1 : 0);
