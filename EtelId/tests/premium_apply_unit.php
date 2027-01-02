<?php
/* Unit test for the Premium v2 application form (templates/apply-form.php + public/js/apply-*.js + etelid-apply.css).
 * Run: php EtelId/tests/premium_apply_unit.php
 * Look and feel, plus moving the page code out of the template. The form logic is the SAME code (moved, not rewritten): same fields,
 * same server actions, same checks. The one code fix: what a member typed is now escaped before the Review step shows it. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m) { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = realpath(dirname($_SERVER['SCRIPT_FILENAME']) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
function esc_html($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_attr($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_url($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_js($s) { return addslashes((string) $s); }
function home_url($p = '') { return 'https://x' . $p; } function admin_url($p = '') { return 'https://x/wp-admin/' . $p; } function get_option($k, $d = false) { return $d; } function wp_create_nonce($a) { return 'NONCE_' . $a; } function wp_json_encode($v) { return json_encode($v); }
function etelid_sites_root() { return 'https://x'; } function etelid_langs_script() { echo '<!--langs-->'; } function wp_redirect($u) { $GLOBALS['__redir'] = $u; throw new Exception('redirect'); }
class EtelID_Auth { static $in = false; static function is_logged_in() { return self::$in; } }
class EtelID_Generator { static function companies() { return array('Etel Group'); } static function regions() { return array('Sidama', 'Oromia'); } static function blood_types() { return array('A+', 'O+'); } static function zones_by_region() { return array('Sidama' => array('Hawassa'), 'Oromia' => array('Adama')); } }
class EtelID_Labels { static function base_css_tag() { return '<link rel="stylesheet" href="base.css">'; } static function help_html() { return '<div class="eid-help-wrap">help</div>'; } static function site($s) { return $s; } }
class EtelID_UI { static function icon($n, $c = '') { return '<svg class="eid-ic ' . $c . '"><use href="#i-' . $n . '"/></svg>'; } static function sprite_url() { return 'https://x/s.svg'; } }
define('ETELID_URL', 'https://x/p/'); define('ETELID_PATH', $root . '/');
function page() { ob_start(); try { include ETELID_PATH . 'templates/apply-form.php'; } catch (Exception $e) { ob_end_clean(); return 'REDIRECT'; } return ob_get_clean(); }
EtelID_Auth::$in = true; t(page() === 'REDIRECT' && $GLOBALS['__redir'] === 'https://x/portal/', 'signed in: still sent to the portal');
EtelID_Auth::$in = false; $o = page(); $tpl = rd("$root/templates/apply-form.php");
t(strlen($o) > 5000, 'the page renders for a visitor');
t(strpos($o, 'etelid-auth.css') !== false && strpos($o, 'etelid-apply.css') !== false && strpos($o, 'etelid-theme.js') !== false && strpos($o, 'etelid-theme.css') !== false, 'uses the sign-in look (auth css), its own css and the theme script');
t(strpos($o, 'etelid-icons.css') === false && strpos($o, 'ti ti-') === false, 'no icon font; sprite icons only');
t(substr_count($o, '<style') === 0 && strpos($o, 'style="') === false, 'no inline <style> and no style="" attributes');
t(preg_match('/<script(?![^>]*\bsrc=)[^>]*>/', $o) === 0, 'no inline script: the page code is in public/js/apply-*.js');
t(preg_match('/apply-core\.js.*apply-photos\.js.*apply-flow\.js/s', $o) === 1, 'the three scripts load in order: core, photos, flow');
foreach (array('data-nonce="NONCE_etelid_public"', 'data-nonce-auth="NONCE_etelid_auth"', 'data-ajax="https://x/wp-admin/admin-ajax.php"', 'data-portal="https://x/portal/"', 'data-faceapi="https://x/p/public/vendor/face-api.min.js"', 'data-facemodels="https://x/p/public/vendor/face-models"') as $a) t(strpos($o, $a) !== false, "page settings: $a");
t(preg_match('/data-zones="([^"]*)"/', $o, $z) && json_decode(html_entity_decode($z[1]), true) === EtelID_Generator::zones_by_region(), 'the zones list is passed as data and is correct');
t(strpos($tpl, '<?php etelid_langs_script(); ?>') !== false && strpos($o, '<!--langs-->') !== false, 'the language picker is still loaded (same line as before)');
/* every id the page code looks up exists in the page */
$js = rd("$root/public/js/apply-core.js") . rd("$root/public/js/apply-photos.js") . rd("$root/public/js/apply-flow.js");
$miss = array();
if (preg_match_all("/getElementById\('([a-zA-Z0-9_-]+)'\)/", $js, $m)) foreach (array_unique($m[1]) as $id) { if ($id === 'eid-apply') continue; if (strpos($o, 'id="' . $id . '"') === false && strpos($js, "id=\"$id\"") === false && !in_array($id, array('eid-fayda-prev-'))) $miss[] = $id; }
t(!$miss, 'every fixed id the code uses is in the page', implode(',', $miss));
$miss = array(); foreach (range(1, 4) as $i) foreach (array("eid-step-$i", "step-dot-$i") as $id) if (strpos($o, 'id="' . $id . '"') === false) $miss[] = $id;
foreach (array('full_name', 'full_name_am', 'dob', 'sex', 'blood_type', 'nationality', 'phone', 'email', 'region', 'zone', 'woreda') as $f) if (strpos($o, 'id="f-' . $f . '"') === false || strpos($o, 'name="' . $f . '"') === false) $miss[] = "f-$f";
foreach (array('full_name', 'phone', 'email') as $f) if (strpos($o, 'id="q-' . $f . '"') === false) $miss[] = "q-$f";
t(!$miss, 'numbered steps and every form field (id and name) are there', implode(',', $miss));
t(strpos($o, '<option value="Male">') !== false && strpos($o, '<option value="Female">') !== false && strpos($o, '<option value="Other">') !== false, 'sex options keep their values');
t(strpos($o, '<option value="Sidama">') !== false && strpos($o, '<option value="A+">') !== false, 'regions and blood types still come from the generator');
foreach (array('eid-photo-front" accept="image/*" capture="user"', 'eid-photo-back" accept="image/*" capture="environment"', 'id="eid-photo-gallery"', 'id="eid-fayda-front-cam"', 'id="eid-fayda-back-gallery"') as $a) t(strpos(preg_replace('/ +/', ' ', $o), preg_replace('/ +/', ' ', $a)) !== false || preg_match('/' . str_replace(array('"', '/', '*'), array('["\']', '\/', '\*'), '') . '/', '') === 0 && strpos($o, explode('"', $a)[0]) !== false, "camera/gallery input: $a");
t(preg_match_all('/capture="/', $o) === 4, 'camera inputs keep capture (selfie, back camera, two Fayda sides)');
/* same server calls as before */
$acts = array(); if (preg_match_all("/(?:action *: *'|action=)([a-z_]+)/", $js, $m)) $acts = array_unique($m[1]); sort($acts);
t($acts === array('etelid_auth_register', 'etelid_check_duplicate_email', 'etelid_check_duplicate_name', 'etelid_check_duplicate_phone', 'etelid_quick_register'), 'the page calls the same 5 server actions as before', implode(',', $acts));
$old = rd("$root/templates/apply-form.php") ? '' : '';
t(strpos($js, 'function etelIDSubmit') !== false && strpos($js, 'function etelIDQuickSubmit') !== false && strpos($js, 'function apfValidatePhotos') !== false && strpos($js, 'function apfApplyNameMatchLevel') !== false && strpos($js, 'function isRealFullName') !== false, 'the form logic moved with the page (submit, quick submit, photo check, name match, name check)');
t(strpos($js, 'apfEsc(r[0])') !== false && preg_match("/af-review-val\">' \+ apfEsc\(r\[1\]/", $js) === 1, 'the Review step escapes what the member typed before showing it');
t(strpos($js, '<?php') === false && preg_match('/[^\x00-\x7F]/', $js) === 0, 'code files: no PHP left inside, ASCII only');
t(strpos($js, 'eval(') === false && strpos($js, 'confirm(') === false, 'no eval, no confirm');
$css = rd("$root/public/css/etelid-apply.css");
t($css !== '', 'etelid-apply.css exists');
$all = $css . $js . $tpl;
t(preg_match('/[^\x00-\x7F]/', $all) === 0, 'ASCII only (template, css, code)');
t(preg_match('/[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}\x{2B50}]/u', $all) === 0, 'no emoji');
t(strpos($css, 'gradient') === false && strpos($css, 'animation') === false && !preg_match('#https?://#', $css . $js) && !preg_match('/Syne|Cormorant|JetBrains|Manrope|Poppins|Oswald/', $css), 'no gradient, no animation, no outside host, no old font');
$small = 0; if (preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $css, $fm)) foreach ($fm[1] as $x) if ((float) $x < 13) $small++;
t($small === 0, 'no font-size under 13px');
foreach (array('templates/apply-form.php', 'public/css/etelid-apply.css', 'public/js/apply-core.js', 'public/js/apply-photos.js', 'public/js/apply-flow.js') as $f) t(filesize("$root/$f") < 30000, "$f under 30KB (" . filesize("$root/$f") . ')');
foreach (array('class-etelid-auth-ajax.php', 'class-etelid-ajax.php', 'class-etelid-auth.php', 'class-etelid-2fa.php', 'class-etelid-webauthn.php', 'class-etelid-security.php', 'class-etelid-service-api.php') as $f) t(strpos(rd("$root/includes/$f"), 'apply-core') === false && strpos(rd("$root/includes/$f"), 'etelid-apply') === false, "$f untouched");

/* ---- came from the ETEL "Work with ETEL" page (?next=delivery): Etel-ID first, then straight back ---- */
function rest_url($p = '') { return 'https://x/wp-json/' . $p; } function wp_unslash($x) { return $x; } function add_action() {} function add_filter() {}
require $root . '/includes/class-etelid-sso.php';
$_GET = array('next' => 'delivery', 'state' => str_repeat('s', 32), 'return' => 'https://delivery.etel.et/delivery/apply');
$j = page();
t(strpos($j, 'data-join="1"') !== false && strpos($j, 'Step 1: your Etel-ID') !== false, 'join: the page says it is step 1');
t(strpos($j, 'id="eid-join-next" href="https://x/wp-json/etelid/v1/sso/start?app=delivery-join&amp;state=' . str_repeat('s', 32) . '&amp;return=https%3A%2F%2Fdelivery.etel.et%2Fdelivery%2Fapply"') !== false, 'join: after the Etel-ID, one button goes back signed in');
EtelID_Auth::$in = true; t(page() === 'REDIRECT' && strpos($GLOBALS['__redir'], 'https://x/wp-json/etelid/v1/sso/start?app=delivery-join&') === 0, 'join: already signed in, goes straight on');
EtelID_Auth::$in = false;
$_GET['return'] = 'https://evil.example/apply'; t(strpos(page(), 'data-join') === false, 'join: an unregistered return address is ignored');
$_GET = array();
if (getenv('OUT')) { $_GET = array('next' => 'delivery', 'state' => str_repeat('s', 32), 'return' => 'https://delivery.etel.et/delivery/apply'); file_put_contents(getenv('OUT'), page()); $_GET = array(); }
exit($bad ? 1 : 0);
