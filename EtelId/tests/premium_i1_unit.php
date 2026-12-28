<?php
/* Unit test for Premium step I1 (style base + Sign in + Create account). Run: php EtelId/tests/premium_i1_unit.php
 * Checks the look (navy hero, ONE coin, one gold button, no gradients on buttons), file sizes (split under 30KB),
 * and that the sign-in / sign-up LOGIC is the same as before (same server actions, same function names, every
 * onclick has a function). Security: no new outside host, one small inline config script, passkey button
 * hidden unless this device knows a passkey. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m, $x = '') { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . ($c || $x === '' ? '' : " [$x]") . "\n"; if (!$c) $bad++; }
$root = dirname(__DIR__);
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }

$page  = rd("$root/templates/auth-page.php");
$parts = array_merge(glob("$root/templates/auth/*.php"));
$js    = array_merge(glob("$root/public/js/auth-*.js"));
$all_tpl = $page; foreach ($parts as $p) $all_tpl .= "\n" . rd($p);
$all_js = ''; foreach ($js as $p) $all_js .= "\n" . rd($p);
$css = rd("$root/public/css/etelid-auth.css");

/* --- split: every file small --- */
foreach (array('login', 'signup-1', 'signup-2', 'signup-3') as $n) t(is_file("$root/templates/auth/$n.php"), "partial templates/auth/$n.php exists");
t(count($js) >= 3, 'auth script is split into small files (' . count($js) . ')');
$big = array();
foreach (array_merge(array("$root/templates/auth-page.php", "$root/public/css/etelid-auth.css"), $parts, $js) as $f) if (filesize($f) > 30000) $big[] = basename($f) . '=' . filesize($f);
t(!$big, 'every auth file is under 30KB', implode(' ', $big));

/* --- the same server actions as before the redesign --- */
preg_match_all("/action *: *'(etelid_[a-z_0-9]+)'/", $all_tpl . $all_js, $m);
$act = array_values(array_unique($m[1])); sort($act);
$old = array('etelid_auth_login', 'etelid_auth_register', 'etelid_check_duplicate_email', 'etelid_check_duplicate_name', 'etelid_check_duplicate_phone', 'etelid_webauthn_login_options', 'etelid_webauthn_login_verify');
t($act === $old, 'sign-in and sign-up call exactly the same 7 server actions as before', implode(',', $act));
t(strpos($all_tpl . $all_js, 'etelid_auth') !== false && preg_match('/wp_create_nonce\(\s*"etelid_auth"\s*\)/', $page) === 1, 'same nonce name (etelid_auth)');
foreach (array('doLogin', 'doBioLogin', 'doRegister', 'regNext', 'regBack', 'switchTab', 'togglePw', 'populateZones', 'camFileChange', 'camRetake', 'updateAgeHint', 'post', 'setRegStep') as $fn)
    t(preg_match('/function\s+' . $fn . '\s*\(/', $all_js) === 1, "function $fn() is defined");
preg_match_all('/on(?:click|change|input)="\s*([A-Za-z_]+)\(/', $all_tpl, $mm);
$undef = array(); foreach (array_unique($mm[1]) as $fn) if (!preg_match('/function\s+' . $fn . '\s*\(/', $all_js)) $undef[] = $fn;
t(!$undef, 'every onclick / onchange in the markup has a function', implode(',', $undef));
foreach (array('login-phone', 'login-password', 'login-totp', 'login-remember', 'login-btn', 'bio-login-btn', 'reg-phone', 'reg-password', 'reg-password-confirm', 'reg-full-name', 'reg-full-name-am', 'reg-dob', 'reg-sex', 'reg-blood', 'reg-email', 'reg-region', 'reg-zone', 'reg-submit-btn', 'panel-login', 'panel-signup', 'reg-step-1', 'reg-step-2', 'reg-step-3', 'dot-1', 'dot-2', 'dot-3', 'auth-notice-err', 'auth-notice-ok', 'auth-title', 'auth-subtitle') as $id)
    t(strpos($all_tpl, 'id="' . $id . '"') !== false, "element #$id kept");
t(strpos($all_tpl, 'id="tab-login"') === false, 'old Sign In / Create Account tabs are gone (link under the card instead)');

/* --- the look --- */
t(substr_count($all_tpl, 'etel-master-coin') === 1, 'master coin shown once');
t(strpos($all_tpl, 'eid-auth-left') === false && strpos($all_tpl, 'Bank-grade') === false, 'old green brand panel and feature list removed');
t(strpos($all_tpl, "'Your'") !== false && strpos($all_tpl, 'class="eid-gold">Etel-ID</span>') !== false, 'title reads "Your Etel-ID" with gold Etel-ID');
t(strpos($css, '#061230') !== false && strpos($css, '#F6C22B') !== false && strpos($css, '#8A6100') !== false && strpos($css, '#0D0F14') !== false, 'css uses navy, gold, gold text and carbon');
t(preg_match('/\.eid-auth-submit\s*\{[^}]*background:\s*#F6C22B/', $css) === 1, 'the main button is flat gold #F6C22B');
t(strpos($css, 'linear-gradient') === false, 'no linear-gradient anywhere in the sign-in css');
t(preg_match_all('/radial-gradient/', $css) === 1 && preg_match('/\.eid-auth-hero\s*\{[^}]*radial-gradient/', $css) === 1, 'the only gradient is the soft gold light in the hero');
t(strpos($css, 'html[data-eid-theme="dark"] .eid-auth-page') !== false, 'dark theme rules exist');
$small = preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $css, $fm) ? count(array_filter($fm[1], function ($v) { return (float) $v < 13; })) : 0;
t($small === 0, 'no font-size under 13px in sign-in css');
t(preg_match('/\.eid-af-input\s*[,{][^}]*min-height:\s*(4[89]|5\d)px/', $css) === 1, 'inputs are at least 48px high (touch)');
t(preg_match('/\.eid-auth-submit\s*\{[^}]*min-height:\s*5\dpx/', $css) === 1, 'main button 50px or more high');
t(!preg_match('/Syne|Cormorant|JetBrains|Manrope|Poppins/', $css . $all_tpl . $all_js), 'no old fonts');
t(strpos($all_tpl, 'etel-ai-widget') === false && strpos($all_tpl, 'etel-help-fab') === false, 'no floating bubbles');
t(strpos($all_tpl, 'EtelID_Labels::help_html()') !== false, 'Help link in the page');
t(strpos($all_tpl, 'ti ti-') === false, 'icons come from the ETEL sprite, not the old icon font');
t(strpos($page, 'etelid-icons.css') === false, 'old icon font css not loaded on the sign-in page');
$sprite = rd("$root/public/images/etel-icons.svg");
t($sprite !== '', 'ETEL icon sprite is in the plugin');
preg_match_all('/#i-([a-z0-9-]+)/', $all_tpl . $all_js . rd("$root/includes/class-etelid-ui.php"), $im);
$noic = array(); foreach (array_unique($im[1]) as $n) if (strpos($sprite, 'id="i-' . $n . '"') === false) $noic[] = $n;
t(!$noic, 'every icon used exists in the sprite', implode(',', $noic));
preg_match_all("/icon\('([a-z0-9-]+)'/", $all_tpl, $ic);
foreach (array_unique($ic[1]) as $n) if (strpos($sprite, 'id="i-' . $n . '"') === false) $noic[] = $n;
t(!$noic, 'every icon() name in the markup exists in the sprite', implode(',', $noic));

/* --- fingerprint only when a passkey is known --- */
t(preg_match('/id="bio-login-btn"[^>]*(hidden|display:\s*none)/', $all_tpl) === 1, 'fingerprint button is hidden by default');
t(strpos($all_js, 'etelid_has_passkey') !== false, 'sign-in script looks for the passkey flag');
t(preg_match("/getItem\('etelid_has_passkey'\)[^;]*;[\s\S]{0,400}isUserVerifyingPlatformAuthenticatorAvailable|isUserVerifyingPlatformAuthenticatorAvailable[\s\S]{0,400}getItem\('etelid_has_passkey'\)/", $all_js) === 1, 'button needs BOTH a device that can do passkeys AND the flag');
t(strpos(rd("$root/public/js/portal-secflows.js"), "setItem('etelid_has_passkey'") !== false, 'portal sets the flag after a passkey is saved (now in portal-secflows.js)');
t(strpos($all_js, "etelid_has_passkey'") !== false && preg_match("/doBioLogin[\s\S]*setItem\('etelid_has_passkey'/", $all_js) === 1, 'a passkey sign-in also sets the flag');

/* --- CSP: same rules as before --- */
t(!preg_match('#https?://(?!www\.w3\.org)#', $css . $all_js . preg_replace('#<!--.*?-->|/\*.*?\*/#s', '', $all_tpl)), 'no outside hosts in sign-in css, js or markup');
t(substr_count($page, '<script>') === 1, 'one small inline script (config only) in the page');
preg_match('#<script>(.*?)</script>#s', $page, $inl);
t(isset($inl[1]) && strlen($inl[1]) < 900, 'the inline script is only the config (' . (isset($inl[1]) ? strlen($inl[1]) : 0) . ' bytes)');

/* --- brand file says navy + gold --- */
$br = rd("$root/BRANDING.md");
t(strpos($br, '#061230') !== false && strpos($br, '#F6C22B') !== false && stripos($br, 'navy') !== false, 'BRANDING.md says navy + gold');
t(stripos($br, 'forest green is') === false && strpos($br, 'Palette comes from the coin: forest green') === false, 'BRANDING.md no longer says forest green is the palette');
t(strpos(rd("$root/public/css/etelid-theme.css"), 'The green brand panel') === false, 'theme css no longer carries the old green-panel sign-in rules');

/* --- ceilings: nothing grew --- */
t(filesize("$root/templates/auth-page.php") < 12000, 'auth-page.php is now a small shell (' . filesize("$root/templates/auth-page.php") . ')');
exit($bad ? 1 : 0);
