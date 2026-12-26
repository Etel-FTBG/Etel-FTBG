<?php
/* Unit test for the Premium v2 "Second verification" page (templates/verify-pass2.php). Run: php EtelId/tests/premium_pass2_unit.php
 * Look and feel only. The page still posts the SAME action and the SAME fields to the SAME server code; nothing about
 * who may verify, what is saved or what it unlocks (Etel Pay) changes. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m) { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = realpath(dirname($_SERVER['SCRIPT_FILENAME']) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
function esc_html($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_attr($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_url($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_js($s) { return addslashes((string) $s); }
function home_url($p = '') { return 'https://x' . $p; } function admin_url($p = '') { return 'https://x/wp-admin/' . $p; } function get_option($k, $d = false) { return $d; } function wp_create_nonce($a) { return 'NONCE123'; }
function etelid_sites_root() { return 'https://x'; } function etelid_langs_script() { echo '<!--langs-->'; }
$GLOBALS['__redir'] = null; function wp_redirect($u) { $GLOBALS['__redir'] = $u; throw new Exception('redirect'); }
class EtelID_Auth { static $m = null; static function get_current_member() { return self::$m; } }
class EtelID_Labels { static function base_css_tag() { return '<link rel="stylesheet" href="base.css">'; } static function help_html() { return '<div class="eid-help-wrap">help</div>'; } static function site($s) { return $s; } }
class EtelID_UI { static function icon($n, $c = '') { return '<svg class="eid-ic ' . $c . '"><use href="#i-' . $n . '"/></svg>'; } static function sprite_url() { return 'https://x/s.svg'; } }
define('ETELID_URL', 'https://x/p/'); define('ETELID_PATH', $root . '/');
function page($m) { EtelID_Auth::$m = $m; ob_start(); try { include ETELID_PATH . 'templates/verify-pass2.php'; } catch (Exception $e) { ob_end_clean(); return 'REDIRECT'; } return ob_get_clean(); }
$m1 = (object) array('id' => 7, 'full_name' => 'Hana <b>Bekele</b>', 'kyc_level' => 1); $m2 = (object) array('id' => 7, 'full_name' => 'Hana Bekele', 'kyc_level' => 2);
t(page(null) === 'REDIRECT' && $GLOBALS['__redir'] === 'https://x/login/', 'not signed in: still sent to /login/ (nothing changed)');
$o = page($m1); $d = page($m2);
t(strlen($o) > 3000 && strpos($o, 'NONCE123') !== false, 'the form page renders with a nonce');
t(strpos($o, 'etelid-auth.css') !== false && strpos($o, 'etelid-pass2.css') !== false && strpos($o, 'etelid-theme.js') !== false && strpos($o, 'etelid-theme.css') !== false, 'uses the sign-in look (auth css), its own css and the theme script');
t(strpos($o, 'etelid-icons.css') === false && strpos($o, 'ti ti-') === false && strpos($d, 'ti ti-') === false, 'no icon font; sprite icons only');
t(substr_count($o, '<style') === 0 && strpos($o, 'style="') === false, 'no inline <style> and no style="" attributes (strict CSP friendly)');
t(preg_match('/<script(?![^>]*\bsrc=)[^>]*>/', $o) === 0, 'no inline script: the page logic is in public/js/pass2.js');
t(strpos($o, 'public/js/pass2.js') !== false && strpos($o, 'data-nonce="NONCE123"') !== false && strpos($o, 'data-ajax="https://x/wp-admin/admin-ajax.php"') !== false && strpos($o, 'data-portal="https://x/portal/"') !== false, 'script is loaded with ajax url, nonce and portal url as data attributes');
t(strpos($o, '<!--langs-->') !== false, 'the language switch script is on the page');
t(strpos($o, "Hana &lt;b&gt;") === false && strpos($d, 'Hana &lt;b&gt;') === false, 'a name is escaped');
t(strpos(page($m2), 'Hana Bekele') !== false, 'already verified: the page says so with the name');
t(strpos($d, 'id="p2-submit"') === false && strpos($d, 'p2-face') === false && strpos($d, 'pass2.js') === false, 'already verified: no form and no script');
foreach (array('occupation', 'income_range', 'source_of_funds', 'next_of_kin_name', 'next_of_kin_phone') as $f) t(strpos($o, 'id="' . $f . '"') !== false, "field id $f is unchanged");
foreach (array('Under 3,000 ETB', "3,000\xE2\x80\x9310,000 ETB", "30,000\xE2\x80\x9380,000 ETB", 'Over 80,000 ETB', 'Salary / Employment', 'Remittance from family', 'Other') as $v) t(strpos($o, 'value="' . $v . '"') !== false, "option value '$v' is unchanged");
$js = rd("$root/public/js/pass2.js"); $css = rd("$root/public/css/etelid-pass2.css");
t($js !== '' && $css !== '', 'pass2.js and etelid-pass2.css exist');
t(strpos($js, "'etelid_pass2_submit'") !== false, 'posts the same action etelid_pass2_submit');
foreach (array('nonce', 'face_image', 'occupation', 'income_range', 'source_of_funds', 'next_of_kin_name', 'next_of_kin_phone') as $f) t(strpos($js, "'$f'") !== false, "posts the field $f");
t(preg_match("/append\('(?!nonce|action|face_image|occupation|income_range|source_of_funds|next_of_kin_name|next_of_kin_phone)/", $js) === 0, 'posts no other field (no member id)');
t(strpos($js, 'confirm(') === false && strpos($js, 'eval(') === false && strpos($js, 'innerHTML') === false, 'no confirm, no eval, no innerHTML');
t(strpos($js, 'getUserMedia') !== false && strpos($js, 'facingMode') !== false && strpos($js, 'capture') !== false, 'camera still works (live camera, or upload a selfie)');
t(strpos($js, 'getTracks') !== false, 'the camera is switched off after capture');
$all = $o . $css . $js;
t(preg_match('/[^\x00-\x7F]/', $css . $js . rd("$root/templates/verify-pass2.php")) === 0, 'ASCII only (source files)');
t(strpos($css, 'gradient') === false && !preg_match('#https?://#', $css . $js) && !preg_match('/Syne|Cormorant|JetBrains|Manrope|Poppins|Oswald/', $css), 'no gradient in the page css, no outside host, no old font');
$small = 0; if (preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $css, $fm)) foreach ($fm[1] as $x) if ((float) $x < 13) $small++;
t($small === 0, 'no font-size under 13px');
t(preg_match('/[\x{1F300}-\x{1FAFF}]/u', $all) === 0 && strpos($css, "content:'\\") === false, 'no emoji');
t(strlen(rd("$root/templates/verify-pass2.php")) < 30000 && strlen($js) < 30000 && strlen($css) < 30000, 'files under 30KB');
foreach (array('class-etelid-auth-ajax.php', 'class-etelid-auth.php', 'class-etelid-2fa.php', 'class-etelid-webauthn.php', 'class-etelid-service-api.php', 'class-etelid-service-kyc.php') as $f) t(strpos(rd("$root/includes/$f"), 'pass2.js') === false && strpos(rd("$root/includes/$f"), 'etelid-pass2') === false, "$f untouched");
exit($bad ? 1 : 0);
