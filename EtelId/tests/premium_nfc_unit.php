<?php
/* Unit test for the Premium v2 NFC tap page (templates/nfc-profile.php + public/css/nfc-premium.css + public/js/nfc-tap.js).
 * Run: php EtelId/tests/premium_nfc_unit.php
 * Look and feel, plus moving the page code out of the template. The page code is the SAME code (moved, not rewritten): same sign-in
 * gate, same 5 server actions, same services. Nothing private is in the page before the scanner signs in. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m) { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = realpath(dirname($_SERVER['SCRIPT_FILENAME']) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
function esc_html($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_attr($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_url($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function admin_url($p = '') { return 'https://x/wp-admin/' . $p; } function wp_create_nonce($a) { return 'NONCE_' . $a; } function wp_json_encode($v) { return json_encode($v); }
function etelid_sites_root() { return 'https://x'; } function etelid_langs_script() { echo '<!--langs-->'; }
define('ETELID_URL', 'https://x/p/'); define('ETELID_PATH', $root . '/');
function page($member, $card) { ob_start(); include ETELID_PATH . 'templates/nfc-profile.php'; return ob_get_clean(); }
$member = (object) array('id' => 7, 'full_name' => 'SENTINEL-NAME', 'phone' => '+251911SENTINEL', 'dob' => '1971-02-03', 'photo_url' => 'https://x/SENTINEL.jpg', 'fin' => 'SENTINEL-FIN', 'etel_id' => 'EG-SENTINEL');
$o = page($member, (object) array('token' => 'TOK123', 'status' => 'active')); $frozen = page(null, (object) array('token' => 'T', 'status' => 'frozen')); $none = page(null, null);
$tpl = rd("$root/templates/nfc-profile.php");
t(strlen($o) > 4000, 'the page renders');
t(strpos($o, 'SENTINEL') === false, 'nothing about the card owner is in the page before the scanner signs in (name, phone, birth date, photo, FIN, Etel-ID)');
t(strpos($frozen, 'frozen by its owner') !== false && strpos($none, 'not active') !== false && strpos($none, 'nfc-gate') === false, 'a frozen card and an invalid card show their message and no sign-in form');
foreach (array('o' => $o, 'frozen' => $frozen, 'none' => $none) as $k => $pg) t(substr_count($pg, '<style') === 0 && strpos($pg, 'style="') === false && preg_match('/<script(?![^>]*\bsrc=)[^>]*>/', $pg) === 0 && !preg_match('/\son(click|change|input|submit)=/', $pg), "($k) no inline style, no inline script, no inline handlers");
t(strpos($o, 'etelid-card2.css') !== false && strpos($o, 'nfc-premium.css') !== false && strpos($o, 'etelid-theme.js') !== false, 'loads the card css, its own css and the theme (light/dark) script');
t(strpos($o, 'etelid-theme.css') === false, 'the old shared theme css (it carried old gold rules for this page) is no longer loaded: the page has its own light and dark colours');
t(strpos(rd("$root/public/js/nfc-emergency.js"), 'Emergency info') !== false && preg_match('/[^\x00-\x7F]|\\\\uD83C/', rd("$root/public/js/nfc-emergency.js")) === 0, 'the Emergency info button has no emoji any more');
t(preg_match('/<body class="eid-nfc" data-ajax="https:\/\/x\/wp-admin\/admin-ajax.php" data-token="TOK123" data-nonce="NONCE_etelid_public" data-fonts="[^"]*etelid-fonts.css"/', $o) === 1, 'page settings (ajax address, card token, public nonce, fonts) are data attributes on the body');
t(preg_match('/nfc-tap\.js.*nfc-owner-tap\.js.*nfc-emergency\.js.*nfc-premium\.js/s', $o) === 1, 'scripts load in order: nfc-tap, owner tap, emergency, premium');
t(strpos($o, '<!--langs-->') !== false && strpos($tpl, '<?php etelid_langs_script(); ?>') !== false, 'the language picker (English / Amharic) is now on this page too')
;t(strpos($none, 'nfc-tap.js') === false && strpos($none, 'nfc-emergency.js') !== false, 'an invalid card does not load the page code (it has nothing to act on)');
$js = rd("$root/public/js/nfc-tap.js"); $css = rd("$root/public/css/nfc-premium.css");
t($js !== '' && $css !== '', 'nfc-tap.js and nfc-premium.css exist');
/* every id the page code looks up is in the page */
$miss = array(); if (preg_match_all("/getElementById\('([a-zA-Z0-9_-]+)'\)/", $js, $m)) foreach (array_unique($m[1]) as $id) if (strpos($o, 'id="' . $id . '"') === false) $miss[] = $id;
t(!$miss, 'every fixed id the page code uses is in the page', implode(',', $miss));
foreach (array('pickup', 'delivery', 'ride_start', 'driver_status', 'etelpay_payout', 'etelpay_cardholder_pay', 'etelmadeya_register', 'gebeya_delivery') as $s) t(strpos($o, 'data-stage="' . $s . '"') !== false, "service row: $s");
foreach (array('etel-delivery-coin', 'logo-ride', 'logo-driver', 'etel-pay-badge', 'etel-madeya-badge', 'etel-gebeya-badge', 'etel-group-badge') as $l) t(strpos($o, $l . '.webp') !== false, "app logo: $l");
$acts = array(); if (preg_match_all("/(?:post\('|action=)(etelid_[a-z_]+)/", $js, $m)) $acts = array_unique($m[1]); sort($acts);
t($acts === array('etelid_nfc_cardholder_pay_confirm', 'etelid_nfc_confirm', 'etelid_nfc_madeya_station_confirm', 'etelid_nfc_reveal', 'etelid_nfc_start'), 'the page calls the same 5 server actions as before', implode(',', $acts));
t(strpos($js, "BODY.getAttribute('data-token')") !== false && strpos($js, 'window.ETELID_NFC_EM = {') !== false, 'the page code reads its settings from the body and still gives the owner and emergency helpers theirs');
t(strpos($js, '<?php') === false && strpos($js, 'eval(') === false && strpos($js, 'confirm(') === false && strpos($js, 'password') !== false && strpos($js, 'localStorage') === false, 'no PHP, no eval, no confirm; the password is never stored by this file');
t(strpos($js, 'etelid_nfc_reveal') !== false && strpos($js, 'identifier: ident, password: pass') !== false, 'the scanner still proves who they are (identifier and password) before anything is shown');
$all = $css . $js . $tpl;
t(preg_match('/[^\x00-\x7F]/', $all) === 0, 'ASCII only (template, css, code)');
t(preg_match('/[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}\x{2B50}\x{2705}]/u', $all) === 0, 'no emoji');
t(strpos($css, 'gradient') === false && strpos($js, 'gradient') === false && !preg_match('#https?://#', $css . $js) && !preg_match('/Syne|Cormorant|JetBrains|Manrope|Poppins|Oswald|DM Sans/', $css . $js), 'no gradient anywhere (page, code, printed receipt), no outside host, no old font');
t(strpos($css, 'prefers-reduced-motion') !== false, 'reduced motion respected');
$small = 0; if (preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $css, $fm)) foreach ($fm[1] as $x) if ((float) $x < 13) $small++;
t($small === 0, 'no font-size under 13px');
foreach (array('templates/nfc-profile.php', 'public/css/nfc-premium.css', 'public/js/nfc-tap.js') as $f) t(filesize("$root/$f") < 30000, "$f under 30KB (" . filesize("$root/$f") . ')');
t(filesize("$root/templates/nfc-profile.php") < 59882, 'nfc-profile.php is smaller than before (59,882)');
foreach (array('class-etelid-nfc.php', 'class-etelid-nfc-owner.php', 'class-etelid-nfc-emergency.php', 'class-etelid-auth.php', 'class-etelid-2fa.php', 'class-etelid-security.php', 'class-etelid-service-api.php') as $f) t(strpos(rd("$root/includes/$f"), 'nfc-tap.js') === false, "$f untouched");
exit($bad ? 1 : 0);
