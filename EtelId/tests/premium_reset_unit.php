<?php
/* Unit test for the Premium v2 "Reset password" page (templates/reset-password.php). Run: php EtelId/tests/premium_reset_unit.php
 * Look and feel only. The page still calls the SAME two actions (etelid_forgot_password, etelid_reset_password) with the SAME fields
 * and the SAME nonce; the server code, the rate limits and the anti-enumeration answers are not touched. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m) { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = realpath(dirname($_SERVER['SCRIPT_FILENAME']) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
function esc_html($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_attr($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_url($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_js($s) { return addslashes((string) $s); }
function home_url($p = '') { return 'https://x' . $p; } function admin_url($p = '') { return 'https://x/wp-admin/' . $p; } function get_option($k, $d = false) { return $d; } function wp_create_nonce($a) { return 'NONCE_' . $a; }
function etelid_sites_root() { return 'https://x'; } function etelid_langs_script() { echo '<!--langs-->'; }
$GLOBALS['__redir'] = null; function wp_redirect($u) { $GLOBALS['__redir'] = $u; throw new Exception('redirect'); }
class EtelID_Auth { static $in = false; static function is_logged_in() { return self::$in; } }
class EtelID_Phone_Verify { static $ch = array('sms'); static function channels() { return self::$ch; } }
class EtelID_Labels { static function base_css_tag() { return '<link rel="stylesheet" href="base.css">'; } static function help_html() { return '<div class="eid-help-wrap">help</div>'; } static function site($s) { return $s; } }
class EtelID_UI { static function icon($n, $c = '') { return '<svg class="eid-ic ' . $c . '"><use href="#i-' . $n . '"/></svg>'; } static function sprite_url() { return 'https://x/s.svg'; } }
define('ETELID_URL', 'https://x/p/'); define('ETELID_PATH', $root . '/');
function page() { ob_start(); try { include ETELID_PATH . 'templates/reset-password.php'; } catch (Exception $e) { ob_end_clean(); return 'REDIRECT'; } return ob_get_clean(); }
EtelID_Auth::$in = true; t(page() === 'REDIRECT' && $GLOBALS['__redir'] === 'https://x/portal/', 'signed in: still sent to the portal (nothing changed)');
EtelID_Auth::$in = false; $o = page();
EtelID_Phone_Verify::$ch = array(); $o_nosms = page();
t(strlen($o) > 3000, 'the page renders for a visitor');
t(strpos($o, 'etelid-auth.css') !== false && strpos($o, 'etelid-reset.css') !== false && strpos($o, 'etelid-theme.js') !== false && strpos($o, 'etelid-theme.css') !== false, 'uses the sign-in look (auth css), its own css and the theme script');
t(strpos($o, 'etelid-icons.css') === false && strpos($o, 'ti ti-') === false, 'no icon font; sprite icons only');
t(substr_count($o, '<style') === 0 && strpos($o, 'style="') === false && strpos($o, 'onclick=') === false && strpos($o, 'oninput=') === false && strpos($o, 'onchange=') === false, 'no inline <style>, no style="" and no inline event handlers (strict CSP friendly)');
t(preg_match('/<script(?![^>]*\bsrc=)[^>]*>/', $o) === 0, 'no inline script: the logic is in public/js/reset.js');
t(strpos($o, 'public/js/reset.js') !== false && strpos($o, 'data-nonce="NONCE_etelid_public"') !== false && strpos($o, 'data-ajax="https://x/wp-admin/admin-ajax.php"') !== false && strpos($o, 'data-login="https://x/login/"') !== false, 'script gets the ajax url, the public nonce and the login url as data attributes');
t(strpos($o, '<?php etelid_langs_script(); ?>') === false && strpos($o, '<!--langs-->') !== false && strpos(rd("$root/templates/reset-password.php"), '<?php etelid_langs_script(); ?>') !== false, 'the language picker is still loaded (same line as before)');
foreach (array('rp-identifier', 'rp-code', 'rp-new-password', 'rp-confirm-password', 'rp-send-btn', 'rp-reset-btn', 'rp-resend-btn') as $id) t(strpos($o, 'id="' . $id . '"') !== false, "id $id is unchanged");
t(preg_match_all('/name="rp-channel"/', $o) === 5, 'the same 5 ways to get the code (any, email, telegram, whatsapp, sms)');
foreach (array('auto', 'email', 'telegram', 'whatsapp', 'sms') as $c) t(strpos($o, 'value="' . $c . '"') !== false, "channel $c is there");
t(preg_match('/value="whatsapp"[^>]*disabled/', $o) === 1, 'whatsapp stays disabled (not available yet)');
t(preg_match('/value="sms"[^>]*>/', $o, $m1) && strpos($m1[0], 'disabled') === false, 'sms is enabled when the phone service offers it');
t(preg_match('/value="sms"[^>]*>/', $o_nosms, $m2) && strpos($m2[0], 'disabled') !== false, 'sms is disabled when the phone service does not offer it');
t(preg_match('/value="auto"[^>]*checked/', $o) === 1, '"any available" is the default choice');
$js = rd("$root/public/js/reset.js"); $css = rd("$root/public/css/etelid-reset.css");
t($js !== '' && $css !== '', 'reset.js and etelid-reset.css exist');
t(strpos($js, 'etelid_forgot_password') !== false && strpos($js, 'etelid_reset_password') !== false, 'calls the same two actions');
foreach (array('identifier', 'channel', 'nonce', 'code', 'new_password') as $f) t(strpos($js, "$f:") !== false, "sends the field $f");
t(preg_match('/(confirm_password|member_id|user_id)/', $js) === 0, 'sends no extra field (the confirmation never leaves the browser)');
t(strpos($js, 'wait_seconds') !== false && strpos($js, 'contact_support') !== false, 'still handles the "wait" and "contact support" answers (no code was sent)');
t(strpos($js, 'length < 6') !== false || strpos($js, '< 6') !== false, 'same rule: at least 6 characters (policy not changed)');
t(strpos($js, '60') !== false && strpos($js, 'setInterval') !== false, 'resend cooldown of 60 seconds is kept');
t(strpos($js, '[^0-9]') !== false, 'code field takes digits only');
t(strpos($js, 'eval(') === false && strpos($js, 'innerHTML') === false && strpos($js, 'confirm(') === false, 'no eval, no innerHTML, no confirm');
$all = $css . $js . rd("$root/templates/reset-password.php");
t(preg_match('/[^\x00-\x7F]/', $all) === 0, 'ASCII only');
t(preg_match('/[\x{1F300}-\x{1FAFF}\x{2705}\x{2713}]/u', $all) === 0, 'no emoji');
t(strpos($css, 'gradient') === false && !preg_match('#https?://#', $css . $js) && !preg_match('/Syne|Cormorant|JetBrains|Manrope|Poppins|Oswald/', $css), 'no gradient in the page css, no outside host, no old font');
$small = 0; if (preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $css, $fm)) foreach ($fm[1] as $x) if ((float) $x < 13) $small++;
t($small === 0, 'no font-size under 13px');
t(strlen(rd("$root/templates/reset-password.php")) < 30000 && strlen($js) < 30000 && strlen($css) < 30000, 'files under 30KB');
foreach (array('class-etelid-password-reset.php', 'class-etelid-auth-ajax.php', 'class-etelid-auth.php', 'class-etelid-2fa.php', 'class-etelid-webauthn.php', 'class-etelid-security.php') as $f) t(strpos(rd("$root/includes/$f"), 'reset.js') === false && strpos(rd("$root/includes/$f"), 'etelid-reset') === false, "$f untouched");
exit($bad ? 1 : 0);
