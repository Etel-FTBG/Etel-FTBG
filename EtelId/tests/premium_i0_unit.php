<?php
/* Unit test for Premium step I0 (small fixes). Run: php EtelId/tests/premium_i0_unit.php
 * Checks: readable labels, footer site and no version, no floating help button, one coin,
 * only Outfit + Noto Sans Ethiopic, no text under 13px, files not bigger than before.
 * Security: the labels class only rewrites text; it adds no field and reads no data. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m) { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = dirname(__DIR__);
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }

/* --- labels --- */
$lp = $root . '/includes/class-etelid-labels.php';
t(is_file($lp), 'labels class exists');
if (is_file($lp)) {
    require $lp;
    t(EtelID_Labels::company('etel-delivery', '') === 'Etel Delivery', 'slug etel-delivery reads Etel Delivery');
    t(EtelID_Labels::company('', 'etel-delivery') === 'Etel Delivery', 'raw name etel-delivery reads Etel Delivery');
    t(EtelID_Labels::company('etelgebeya', 'Etelgebeya') === 'Etel Gebeya', 'Etelgebeya reads Etel Gebeya');
    t(EtelID_Labels::company('etel-id', 'Etel id') === 'Etel-ID', 'Etel id reads Etel-ID');
    t(EtelID_Labels::company('x', 'Some Shop Ltd') === 'Some Shop Ltd', 'a normal name is kept');
    t(EtelID_Labels::company('', '') === '', 'empty stays empty');
    t(EtelID_Labels::role('member') === 'Member', 'member -> Member');
    t(EtelID_Labels::role('traffic-officer') === 'Traffic Officer', 'traffic-officer -> Traffic Officer');
    t(EtelID_Labels::role('admin') === 'Admin', 'admin -> Admin');
    t(EtelID_Labels::company_role('etel-delivery', '', 'member') === 'Etel Delivery', 'plain member role is left out');
    t(EtelID_Labels::company_role('etel-delivery', '', 'driver') === 'Etel Delivery - Driver', 'company and role together');
    t(EtelID_Labels::site('etelgroup.com') === 'etel.et', 'old etelgroup.com shows as etel.et');
    t(EtelID_Labels::site('https://www.etelgroup.com/') === 'etel.et', 'www.etelgroup.com shows as etel.et');
    t(EtelID_Labels::site('') === 'etel.et', 'empty site shows etel.et');
    t(EtelID_Labels::site('etel.et') === 'etel.et', 'etel.et is kept');
    t(strpos(rd($lp), '$wpdb') === false && strpos(rd($lp), 'get_option') === false, 'labels class reads no database and no option (display only)');
}

/* --- footers --- */
$pages = array('auth-page', 'portal', 'profile-update', 'apply-form', 'verify');
foreach ($pages as $p) {
    $s = rd("$root/templates/$p.php");
    $s = preg_replace('/\/\*.*?\*\//s', '', $s);
    $s = preg_replace('/[^\n]*eid-diag-ver[^\n]*\n/', '', $s);
    t(strpos($s, 'v<?php echo ETELID_VERSION') === false, "$p: footer does not print the version");
}
t(strpos(rd("$root/templates/auth-page.php"), "'etelgroup.com'") === false, 'sign-in page does not default to etelgroup.com');
t(strpos(rd("$root/templates/print-page.php"), "'etelgroup.com'") === false, 'print page does not default to etelgroup.com');

/* --- help button is a normal link, not a floating script --- */
foreach (glob("$root/templates/*.php") as $f) {
    t(strpos(rd($f), 'etel-help-fab.js') === false, basename($f) . ': no floating help button script');
}
foreach (array('auth-page', 'apply-form') as $p) t(strpos(rd("$root/templates/$p.php"), 'EtelAi/etel-ai-widget.js') === false, "$p: no floating assistant bubble over the sign-in and sign-up forms");
t(strpos(rd("$root/public/css/etelid-base.css"), 'position:fixed') === false, 'base css has no fixed-position element');
foreach (array('auth-page', 'portal') as $p) t(strpos(rd("$root/templates/$p.php"), 'EtelID_Labels::help_html()') !== false, "$p: shows the Help link in the page");

/* --- coin once --- */
$pj = rd("$root/public/js/etelid-portal-pro.js");
t(strpos($pj, 'p-hero-logos') === false, 'portal welcome card has no coins');
t(substr_count($pj, 'etel-id-coin.webp') === 0, 'portal top bar does not repeat a second coin');
t(substr_count($pj, 'etel-master-coin-128.webp') === 1, 'portal shows the master coin once');

/* --- fonts --- */
$scan = array_merge(glob("$root/public/css/*.css"), glob("$root/public/js/*.js"), glob("$root/templates/*.php"));
$fontbad = array();
foreach ($scan as $f) {
    $b = basename($f);
    if ($b === 'etel-langs.js' || $b === 'admin-console.php' || strpos($b, 'console') !== false) continue;
    if (preg_match('/JetBrains|Syne|Manrope|Cormorant|Oswald|Poppins/', rd($f))) $fontbad[] = $b;
}
t(!$fontbad, 'no old font names in public css, js, templates', implode(',', $fontbad));
$fc = rd("$root/public/css/etelid-fonts.css");
t(preg_match_all('/font-family:\'([^\']+)\'/', $fc, $m) && !array_diff(array_unique($m[1]), array('Outfit', 'Noto Sans Ethiopic')), 'font file declares only Outfit and Noto Sans Ethiopic');
foreach (array('outfit-400', 'outfit-700', 'noto-sans-ethiopic-ethiopic-wght-normal') as $ff) t(is_file("$root/public/fonts/$ff.woff2"), "font file $ff.woff2 exists");
t(!is_file("$root/public/fonts/syne-latin-wght-normal.woff2"), 'old Syne font file removed');

/* --- text 13px or more (portal, sign-in, public pages, NFC pages; card art and print are a later step) --- */
$small = array();
$chk = array('templates/portal.php', 'templates/auth-page.php', 'templates/profile-update.php', 'templates/apply-form.php', 'templates/reset-password.php', 'templates/verify.php', 'templates/nfc-profile.php', 'templates/verify-pass2.php',
    'public/css/etelid-auth.css', 'public/css/etelid-public.css', 'public/css/etelid-portal-pro.css', 'public/css/etelid-portal-base.css', 'public/css/nfc-premium.css', 'public/css/etelid-theme.css', 'public/js/portal-main.js', 'public/js/portal-nfc-card.js', 'public/js/portal-emergency.js', 'public/js/portal-a2hs.js', 'public/js/nfc-owner-tap.js');
foreach ($chk as $f) {
    $s = rd("$root/$f");
    $n = preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $s, $mm) ? count(array_filter($mm[1], function ($v) { return (float) $v < 13; })) : 0;
    if ($n) $small[] = "$f($n)";
}
t(!$small, 'no font-size under 13px', implode(' ', $small));

/* --- big files do not grow (hard ceilings = size before I0) --- */
$ceil = array('templates/portal.php' => 175196, 'templates/apply-form.php' => 77973, 'templates/auth-page.php' => 56484, 'templates/nfc-profile.php' => 60156, 'public/js/portal-main.js' => 67750);
foreach ($ceil as $f => $max) t(filesize("$root/$f") <= $max, "$f is not bigger than before (" . filesize("$root/$f") . " <= $max)");
exit($bad ? 1 : 0);
