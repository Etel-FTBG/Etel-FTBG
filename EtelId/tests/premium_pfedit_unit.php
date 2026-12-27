<?php
/* Unit test for the Premium v2 Edit profile page (templates/profile-update.php + public/js/pfedit.js + etelid-pfedit.css).
 * Run: php EtelId/tests/premium_pfedit_unit.php
 * Look and feel, plus moving the page code out of the template. Same form, same fields, same two server actions
 * (etelid_profile_update, etelid_fayda_id_submit). Two small code fixes: server messages are shown as text (not HTML),
 * and the photo check shows a message on the page instead of a pop-up. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m) { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = realpath(dirname($_SERVER['SCRIPT_FILENAME']) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
function esc_html($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_attr($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_url($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_js($s) { return addslashes((string) $s); }
function home_url($p = '') { return 'https://x' . $p; } function admin_url($p = '') { return 'https://x/wp-admin/' . $p; } function get_option($k, $d = false) { return $d; } function wp_create_nonce($a) { return 'NONCE_' . $a; }
function selected($a, $b) { if ((string) $a === (string) $b) echo ' selected="selected"'; }
function etelid_sites_root() { return 'https://x'; } function etelid_langs_script() { echo '<!--langs-->'; } function wp_redirect($u) { $GLOBALS['__redir'] = $u; throw new Exception('redirect'); }
class EtelID_Auth { static $m = null; static function get_current_member() { return self::$m; } }
class EtelID_Generator { static function companies() { return array('etel-group' => array('name' => 'Etel Group'), 'etel-pay' => array('name' => 'Etel Pay')); } static function regions() { return array('Sidama', 'Oromia'); } static function blood_types() { return array('A+', 'O+'); } }
class EtelID_DB { static $missing = array('photo', 'fayda_back'); static function missing_profile_items($m) { return self::$missing; } }
class EtelID_Labels { static function base_css_tag() { return '<link rel="stylesheet" href="base.css">'; } static function help_html() { return '<div class="eid-help-wrap">help</div>'; } static function site($s) { return $s; } }
class EtelID_UI { static function icon($n, $c = '') { return '<svg class="eid-ic ' . $c . '"><use href="#i-' . $n . '"/></svg>'; } static function sprite_url() { return 'https://x/s.svg'; } }
define('ETELID_URL', 'https://x/p/'); define('ETELID_PATH', $root . '/');
function page($m) { EtelID_Auth::$m = $m; ob_start(); try { include ETELID_PATH . 'templates/profile-update.php'; } catch (Exception $e) { ob_end_clean(); return 'REDIRECT'; } return ob_get_clean(); }
$mk = function ($o = array()) { return (object) array_merge(array('id' => 7, 'etel_id' => 'EG-2026-00007', 'full_name' => 'Hana <b>Bekele</b>', 'full_name_am' => '', 'photo_url' => '', 'tier' => '', 'issue_date' => '2026-01-01', 'expiry_date' => '2031-01-01', 'dob' => '1998-04-12', 'sex' => 'Female', 'blood_type' => 'O+', 'nationality' => 'Ethiopian', 'phone' => '+251911223344', 'email' => 'hana@example.et', 'region' => 'Sidama', 'zone' => 'Hawassa', 'woreda' => 'Tula', 'primary_company' => 'Etel Group', 'role' => 'Customer', 'department' => '', 'fin' => '1234567890123456', 'kyc_level' => 1, 'pass2_status' => '', 'pass2_review_note' => '', 'profile_limited' => 0), $o); };
t(page(null) === 'REDIRECT' && $GLOBALS['__redir'] === 'https://x/login/', 'not signed in: still sent to /login/');
$o = page($mk()); $lim = page($mk(array('profile_limited' => 1))); $pend = page($mk(array('pass2_status' => 'pending'))); $rej = page($mk(array('pass2_status' => 'rejected', 'pass2_review_note' => 'Photo too dark'))); $ver = page($mk(array('kyc_level' => 2)));
t(strlen($o) > 5000, 'the page renders');
t(strpos($o, 'etelid-auth.css') !== false && strpos($o, 'etelid-pfedit.css') !== false && strpos($o, 'etelid-theme.js') !== false && strpos($o, 'etelid-theme.css') !== false, 'uses the sign-in look (auth css), its own css and the theme script');
t(strpos($o, 'etelid-icons.css') === false && strpos($o, 'ti ti-') === false, 'no icon font; sprite icons only');
foreach (array('o' => $o, 'limited' => $lim, 'pending' => $pend, 'rejected' => $rej) as $k => $pg) t(substr_count($pg, '<style') === 0 && strpos($pg, 'style="') === false && preg_match('/<script(?![^>]*\bsrc=)[^>]*>/', $pg) === 0 && !preg_match('/\son(click|change|input|submit)=/', $pg), "($k) no inline style, no inline script, no inline handlers");
t(strpos($o, 'public/js/pfedit.js') !== false && strpos($o, 'data-nonce="NONCE_etelid_profile_update"') !== false && strpos($o, 'data-auth-nonce="NONCE_etelid_auth"') !== false && strpos($o, 'data-ajax="https://x/wp-admin/admin-ajax.php"') !== false && strpos($o, 'data-portal="https://x/portal/"') !== false, 'script gets ajax url, the two nonces and the portal url as data attributes');
t(strpos(rd("$root/templates/profile-update.php"), '<?php etelid_langs_script(); ?>') !== false && strpos($o, '<!--langs-->') !== false, 'the language picker is still loaded (same line as before)');
t(strpos($o, 'etelid-card.css') === false && strpos(rd("$root/templates/profile-update.php"), 'file_get_contents') === false, 'the old card css is no longer pasted into the page (it was not used here)');
t(strpos($o, 'Hana &lt;b&gt;Bekele') !== false && strpos($o, 'Hana <b>') === false, 'the name is escaped everywhere');
foreach (array('pf-form', 'pf-photo-btn', 'pf-photo-url', 'pf-photo-file', 'pf-photo-preview', 'pf-av-display', 'pf-display-name', 'pf-curpw-wrap', 'pf-submit-btn', 'pf-submit-lbl', 'pf-err', 'pf-ok') as $id) t(strpos($o, 'id="' . $id . '"') !== false, "id $id is unchanged");
foreach (array('photo_url', 'full_name', 'full_name_am', 'dob', 'sex', 'blood_type', 'nationality', 'phone', 'email', 'current_password', 'region', 'zone', 'woreda', 'primary_company_slug', 'role', 'department') as $f) t(strpos($o, 'name="' . $f . '"') !== false, "field name $f is unchanged");
t(preg_match('/name="phone"[^>]*readonly/', $o) === 1 || preg_match('/readonly[^>]*name="phone"/', $o) === 1, 'the phone stays read-only');
t(substr_count($o, 'readonly') >= 5, 'the four identity numbers stay read-only');
t(strpos($o, 'value="1234567890123456"') !== false, 'the member still sees their own FIN here');
t(preg_match('/<option value="Female"[^>]*selected/', $o) === 1 && preg_match('/<option value="O\+"[^>]*selected/', $o) === 1 && preg_match('/<option value="Sidama"[^>]*selected/', $o) === 1, 'saved choices (sex, blood type, region) are selected');
t(strpos($lim, 'id="limited-card"') !== false && strpos($o, 'id="limited-card"') === false, 'the Ride-only notice shows only for limited accounts');
t(strpos($lim, 'Fayda ID - front side') !== false && substr_count($lim, 'eid-lim-done') === 1, 'it lists the missing items and marks the one that is done');
t(strpos($o, 'id="fid-banner"') !== false && strpos($ver, 'id="fid-banner"') === false, 'the Fayda banner shows below level 2 and not at level 2');
t(strpos($pend, 'id="fid-upload"') === false && strpos($pend, 'waiting for admin review') !== false, 'pending review: no upload box, the waiting message');
t(strpos($rej, 'Photo too dark') !== false && strpos($rej, 'id="fid-upload"') !== false, 'rejected: the reviewer note and the upload box');
foreach (array('fid-front', 'fid-back', 'fid-preview', 'fid-submit', 'fid-msg') as $id) t(strpos($o, 'id="' . $id . '"') !== false, "Fayda id $id is there");
$js = rd("$root/public/js/pfedit.js"); $css = rd("$root/public/css/etelid-pfedit.css");
t($js !== '' && $css !== '', 'pfedit.js and etelid-pfedit.css exist');
t(strpos($js, 'etelid_profile_update') !== false && strpos($js, 'etelid_fayda_id_submit') !== false, 'calls the same two server actions');
t(preg_match_all("/action=([a-z_]+)/", $js, $m) && count(array_unique($m[1])) === 2, 'and only those two');
t(strpos($js, 'front_image=') !== false && strpos($js, 'back_image=') !== false, 'the Fayda call still sends front_image and back_image');
t(strpos($js, "new FormData(") !== false, 'the profile call still sends every field of the form');
t(strpos($js, '<?php') === false && strpos($js, 'alert(') === false && strpos($js, 'eval(') === false && strpos($js, 'confirm(') === false, 'no PHP inside, no alert, no eval, no confirm');
t(preg_match('/(msg|fmsg)\.innerHTML/', $js) === 0 && strpos($js, 'textContent') !== false, 'messages from the server are shown as text, not HTML');
$all = $css . $js . rd("$root/templates/profile-update.php");
t(preg_match('/[^\x00-\x7F]/', $all) === 0, 'ASCII only');
t(preg_match('/[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}\x{2B50}\x{2713}\x{2717}]/u', $all) === 0, 'no emoji or tick marks');
t(strpos($css, 'gradient') === false && strpos($css, 'animation') === false && !preg_match('#https?://#', $css . $js) && !preg_match('/Syne|Cormorant|JetBrains|Manrope|Poppins|Oswald/', $css), 'no gradient, no animation, no outside host, no old font');
$small = 0; if (preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $css, $fm)) foreach ($fm[1] as $x) if ((float) $x < 13) $small++;
t($small === 0, 'no font-size under 13px');
foreach (array('templates/profile-update.php', 'public/css/etelid-pfedit.css', 'public/js/pfedit.js') as $f) t(filesize("$root/$f") < 30000, "$f under 30KB (" . filesize("$root/$f") . ')');
foreach (array('class-etelid-auth-ajax.php', 'class-etelid-ajax.php', 'class-etelid-auth.php', 'class-etelid-2fa.php', 'class-etelid-webauthn.php', 'class-etelid-security.php', 'class-etelid-service-api.php') as $f) t(strpos(rd("$root/includes/$f"), 'pfedit') === false, "$f untouched");
exit($bad ? 1 : 0);
