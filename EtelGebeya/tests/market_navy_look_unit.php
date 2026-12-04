<?php
/**
 * Market: the Etel family navy and gold look.
 *
 * Before: the homepage hero was black-brown, not the navy of the Gebeya
 * badge and the group logo; the light theme used a cream background
 * (the brand rule is white); on the light theme "Become a vendor" was
 * dark gold on the dark hero (hard to read); the search button was only
 * half filled.
 *
 * Checks: navy hero and top strip (group colours #061230 / #0a1d4d),
 * readable text on them (contrast 4.5:1 or more), white light theme,
 * the hero outline button readable in both themes, the search button
 * filling its box, and the CSS links bumped.
 *
 * Run: php EtelGebeya/tests/market_navy_look_unit.php
 */
require __DIR__ . '/lib/harness.php';

function eg_lum($hex) {
    $hex = ltrim($hex, '#');
    $c = array();
    foreach (array(0, 2, 4) as $i) {
        $v = hexdec(substr($hex, $i, 2)) / 255;
        $c[] = $v <= 0.03928 ? $v / 12.92 : pow(($v + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * $c[0] + 0.7152 * $c[1] + 0.0722 * $c[2];
}
function eg_contrast($a, $b) {
    $x = eg_lum($a); $y = eg_lum($b);
    return (max($x, $y) + 0.05) / (min($x, $y) + 0.05);
}
/** The body of the first rule whose selector is exactly $sel. */
function eg_rule($css, $sel) {
    $p = strpos($css, "\n" . $sel . '{');
    if ($p === false) return '';
    $s = strpos($css, '{', $p) + 1;
    return substr($css, $s, strpos($css, '}', $s) - $s);
}
function eg_color_of($body) {
    return preg_match('/(?:^|;)\s*color:\s*(#[0-9a-fA-F]{6})/', $body, $m) ? strtolower($m[1]) : '';
}

$v2 = file_get_contents(eg_root() . '/public/assets/css/etel-v2.css');
$light = file_get_contents(eg_root() . '/public/assets/css/etel-theme-light.css');

echo "Hero\n";
$hero = eg_rule($v2, '.eg-hero');
eg_ok(stripos($hero, '#061230') !== false && stripos($hero, '#0a1d4d') !== false, 'the hero is navy (group colours #061230 / #0a1d4d)');
eg_ok(stripos($hero, '#0d0900') === false && stripos($hero, '#2a1c0a') === false, 'the old black-brown hero is gone');
$ob = eg_rule($v2, '.eg-hero .eg-btn-outline');
eg_ok(eg_color_of($ob) !== '' && eg_contrast(eg_color_of($ob), '#0a1d4d') >= 4.5, '"Become a vendor" has its own readable colour on the navy hero (4.5:1 or more)');
eg_ok(strpos($light, '.eg-hero .eg-btn-outline') === false && strpos($light, '.eg-btn-outline') === false, 'the light theme does not turn it dark again');
$hc = eg_rule($v2, '.eg-hero-card');
eg_ok(stripos($hc, 'rgba(246,194,43') !== false, 'the small hero cards have a group-gold edge');

echo "Top strip\n";
$tb = eg_rule($v2, '.eg-topbar');
eg_ok(stripos($tb, 'background:#061230') !== false, 'the top strip is navy');
eg_ok(eg_color_of($tb) !== '' && eg_contrast(eg_color_of($tb), '#061230') >= 4.5, 'its text is readable on navy (4.5:1 or more)');
$ta = eg_rule($v2, '.eg-topbar a');
eg_ok(eg_color_of($ta) !== '' && eg_contrast(eg_color_of($ta), '#061230') >= 4.5, 'its links are readable on navy');
$la = eg_rule($v2, '.eg-topbar .eg-lang a');
eg_ok(eg_color_of($la) !== '' && eg_contrast(eg_color_of($la), '#061230') >= 4.5, 'the EN / Am switch is readable on navy');
eg_ok(preg_match('/\.eg-topbar\s*,/', $light) === 0 && preg_match('/\]\s*\.eg-topbar\s*[{,]/', $light) === 0, 'the light theme keeps the top strip navy (no white override)');

echo "Light theme\n";
eg_ok(stripos($light, '#FBF6EA') === false && stripos($light, '#FFF9EA') === false && stripos($light, '#F6EBC8') === false, 'no cream background in the light theme');
eg_ok(preg_match('/\]\s*body\s*,[^{]*\{\s*background:\s*#FFFFFF/i', $light) === 1, 'the light theme background is white');

echo "Search button\n";
$sb = eg_rule($v2, '.eg-search-btn');
eg_ok(strpos($sb, 'align-self:stretch') !== false && strpos($sb, 'height:100%') === false, 'the search button fills the whole box (stretch, no height:100%)');

echo "Pages\n";
list($proc, $port) = eg_start(eg_seed_live_like());
list($st, $html) = eg_get($port, '/');
eg_ok($st === 200, 'home page opens (200)');
eg_ok(preg_match('#css/etel-v2\.css\?v=(\d+)#', $html, $v4) === 1 && (int)$v4[1] >= 4, 'etel-v2.css link bumped to ?v=4 or later');
eg_ok(preg_match('#css/etel-theme-light\.css\?v=1\.(\d+)#', $html, $l2) === 1 && (int)$l2[1] >= 2, 'etel-theme-light.css link bumped to ?v=1.2 or later');
eg_ok(strpos($html, '<meta name="theme-color" content="#061230" data-dark="#061230" data-light="#061230">') !== false, 'the phone address bar matches the navy strip in both themes');
eg_ok(strpos($html, "js/etel-theme.js?v=1.2") !== false, 'etel-theme.js link bumped to ?v=1.2');
$js = file_get_contents(eg_root() . '/public/assets/js/etel-theme.js');
eg_ok(strpos($js, "getAttribute('data-light')") !== false && stripos($js, '#FBF6EA') === false, 'the theme script uses the colour each layout names, no cream');
$dark = file_get_contents(eg_root() . '/app/Views/_layouts/dark.php');
eg_ok(preg_match("#etel-theme-light\.css'\) \?>\?v=1\.([2-9]|\d\d)#", $dark) === 1 && strpos($dark, "etel-theme.js') ?>?v=1.2") !== false, 'the admin layout asks for the same new versions');
eg_ok(strpos($dark, 'data-dark="#0A0A1A" data-light="#FFFFFF"') !== false, 'the admin address bar is white in the light theme, dark in the dark theme');

eg_done();
