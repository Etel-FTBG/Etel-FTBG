<?php
/* Unit test: nobody can look up a member by National ID (FIN) on the public pages any more. Run: php EtelId/tests/fin_lookup_unit.php
 * Before: the public ajax lookup (etelid_verify) and the [etelid_verify] shortcode page both answered a FIN with the member's name,
 * status and company, so anyone who knew a FIN could confirm whose it is. Now only the Etel-ID works (hide only). */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m) { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = realpath(dirname($_SERVER['SCRIPT_FILENAME']) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
function sanitize_text_field($s) { return trim(strip_tags((string) $s)); } function wp_unslash($s) { return $s; }
function esc_html($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_attr($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_url($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function add_action() {} function check_ajax_referer() { return true; }
class Done extends Exception { public $ok; public $data; }
function wp_send_json_success($d = null) { $e = new Done('ok'); $e->ok = true; $e->data = $d; throw $e; }
function wp_send_json_error($d = null) { $e = new Done('err'); $e->ok = false; $e->data = $d; throw $e; }
define('ETELID_URL', 'https://x/p/'); define('ETELID_PATH', $root . '/');
$M = (object) array('id' => 7, 'etel_id' => 'EG-2026-00007', 'full_name' => 'Hana Bekele', 'status' => 'active', 'primary_company' => 'Etel Group', 'expiry_date' => '2030-12-01', 'fin' => '1234567890123456', 'card_number' => '4532007');
class EtelID_DB { static $fin_calls = 0; static $card_calls = 0; static $log = array();
    static function get_by_etel_id($q) { global $M; return strtoupper(trim($q)) === 'EG-2026-00007' ? $M : null; }
    static function get_by_fin($q) { global $M; self::$fin_calls++; return preg_replace('/\D/', '', $q) === '1234567890123456' ? $M : null; }
    static function get_by_card($q) { global $M; self::$card_calls++; return preg_replace('/\D/', '', $q) === '4532007' ? $M : null; }
    static function increment_scan($i) {} static function log($a, $b, $c, $d = '') { self::$log[] = $c; } }
class EtelID_Security { static function get_ip() { return '1.2.3.4'; } static function rate_limit() { return true; } }
class EtelID_QR { static function verify_url($i) { return 'https://x/verify/' . $i; } }
class EtelID_UI { static function icon($n, $c = '') { return '<svg class="eid-ic ' . $c . '"></svg>'; } }
require "$root/includes/class-etelid-ajax.php";

/* ajax lookup */
foreach (array('1234567890123456', '1234 5678 9012 3456', '1234-5678-9012-3456') as $fin) {
    $_POST = array('query' => $fin); EtelID_DB::$fin_calls = 0;
    try { EtelID_Ajax::verify(); t(false, 'ajax: FIN gave an answer'); } catch (Done $e) { t(!$e->ok && strpos(json_encode($e->data), 'Hana') === false, "ajax: FIN '$fin' finds nothing (no name)"); }
    t(EtelID_DB::$fin_calls === 0, 'ajax: the FIN lookup is not even run');
}
$_POST = array('query' => 'EG-2026-00007');
try { EtelID_Ajax::verify(); t(false, 'x'); } catch (Done $e) { t($e->ok && $e->data['etel_id'] === 'EG-2026-00007' && $e->data['name'] === 'Hana Bekele' && $e->data['status'] === 'active', 'ajax: the Etel-ID still works'); t(!isset($e->data['fin']) && strpos(json_encode($e->data), '1234567890123456') === false, 'ajax: the answer never contains the FIN'); }
$_POST = array('query' => '');
try { EtelID_Ajax::verify(); } catch (Done $e) { t(!$e->ok && stripos(json_encode($e->data), 'FIN') === false, 'ajax: the empty-query message no longer mentions a FIN'); }

/* shortcode page */
function page($q) { $_GET = array('eid_q' => $q); ob_start(); include ETELID_PATH . 'templates/verify-form.php'; return ob_get_clean(); }
$o = page('1234567890123456'); t(strpos($o, 'Hana') === false && strpos($o, 'No Etel-ID found') !== false, 'shortcode page: a FIN finds nothing and shows no name');
$o = page('EG-2026-00007'); t(strpos($o, 'Hana Bekele') !== false && strpos($o, '1234567890123456') === false, 'shortcode page: the Etel-ID still works and never prints the FIN');
$o = page(''); t(!preg_match('/\bFIN\b/', $o), 'shortcode page: the words "FIN" and the sample FIN are gone from the form');
t(strpos($o, '3580-1754-1932') === false, 'shortcode page: the sample FIN number is removed from the placeholder');
$src = rd("$root/templates/verify-form.php") . rd("$root/includes/class-etelid-ajax.php");
t(strpos($src, 'get_by_fin') === false, 'neither public file calls get_by_fin any more');
t(strpos(rd("$root/includes/class-etelid-db.php"), 'function get_by_fin') !== false, 'get_by_fin itself is kept (staff and admin tools may use it)');
$other = ''; foreach (glob("$root/{includes,templates,admin}/{,*/}*.php", GLOB_BRACE) as $f) { if (strpos($f, 'class-etelid-db.php') !== false) continue; if (strpos(rd($f), 'get_by_fin') !== false) $other .= basename($f) . ' '; }
t($other === '', 'no other file calls get_by_fin (' . trim($other) . ')');
foreach (array('class-etelid-auth.php', 'class-etelid-2fa.php', 'class-etelid-webauthn.php', 'class-etelid-service-api.php', 'class-etelid-service-kyc.php', 'class-etelid-nfc.php') as $f) t(strpos(rd("$root/includes/$f"), 'fin_lookup') === false, "$f untouched");
exit($bad ? 1 : 0);
