<?php
/**
 * Market: section titles readable on the gold page (dark theme).
 *
 * Before: in the dark theme the homepage section titles ("Shop by
 * category", "Find exactly what you need", "See all") sat straight on
 * the gold page background, brown or gold text on gold, hard to read.
 *
 * Checks: in the dark theme each section head has its own dark plate,
 * and title, line under it and "See all" reach 4.5:1 even where the page
 * behind is brightest gold; the light theme keeps a plain head on white;
 * the CSS link is bumped.
 *
 * Run: php EtelGebeya/tests/market_section_heads_unit.php
 */
require __DIR__ . '/lib/harness.php';

function eg_rgb($hex) {
    $hex = ltrim($hex, '#');
    return array(hexdec(substr($hex, 0, 2)), hexdec(substr($hex, 2, 2)), hexdec(substr($hex, 4, 2)));
}
function eg_lum2($rgb) {
    $c = array();
    foreach ($rgb as $v) { $v = $v / 255; $c[] = $v <= 0.03928 ? $v / 12.92 : pow(($v + 0.055) / 1.055, 2.4); }
    return 0.2126 * $c[0] + 0.7152 * $c[1] + 0.0722 * $c[2];
}
function eg_ratio($a, $b) {
    $x = eg_lum2($a); $y = eg_lum2($b);
    return (max($x, $y) + 0.05) / (min($x, $y) + 0.05);
}
function eg_rule2($css, $sel) {
    $p = strpos($css, "\n" . $sel . '{');
    if ($p === false) return '';
    $s = strpos($css, '{', $p) + 1;
    return substr($css, $s, strpos($css, '}', $s) - $s);
}

$v2 = file_get_contents(eg_root() . '/public/assets/css/etel-v2.css');
$light = file_get_contents(eg_root() . '/public/assets/css/etel-theme-light.css');

echo "Dark theme plate\n";
$head = eg_rule2($v2, '.eg-sec-head');
$ok = preg_match('/background:rgba\((\d+),(\d+),(\d+),(0?\.\d+|1)\)/', $head, $m) === 1;
eg_ok($ok, 'the section head has its own background');
$plate = array(0, 0, 0);
if ($ok) {
    $gold = eg_rgb('#D4AF37'); // brightest point of the page background
    $a = (float)$m[4];
    for ($i = 0; $i < 3; $i++) $plate[$i] = (int)round($a * (int)$m[$i + 1] + (1 - $a) * $gold[$i]);
}
eg_ok(strpos($head, 'padding:') !== false && strpos($head, 'border-radius:') !== false, 'with padding and round corners');
$sub = eg_rule2($v2, '.eg-sec-sub');
eg_ok(preg_match('/color:(#[0-9a-fA-F]{6})/', $sub, $sm) === 1 && eg_ratio(eg_rgb($sm[1]), $plate) >= 4.5, 'the line under the title reads 4.5:1 on the plate, even over bright gold');
eg_ok(eg_ratio(eg_rgb('#F7EFD9'), $plate) >= 4.5, 'the title (cream) reads 4.5:1 on the plate');
$more = eg_rule2($v2, '.eg-sec-more');
eg_ok(preg_match('/color:(#[0-9a-fA-F]{6})/', $more, $mm) === 1 && eg_ratio(eg_rgb($mm[1]), $plate) >= 4.5, '"See all" reads 4.5:1 on the plate');

echo "Light theme\n";
eg_ok(preg_match('/html\[data-theme="light"\]\s*\.eg-sec-head\s*\{[^}]*background:\s*none/', $light) === 1, 'the light theme keeps a plain head (white page, no plate)');
eg_ok(preg_match('/html\[data-theme="light"\]\s*\.eg-sec-sub\s*\{[^}]*color:\s*#6B5A2E/i', $light) === 1, 'the light theme keeps its own dark line colour');
eg_ok(preg_match('/html\[data-theme="light"\]\s*\.eg-sec-more\s*\{[^}]*color:\s*#7A5500/i', $light) === 1 && eg_ratio(eg_rgb('#7A5500'), array(255, 255, 255)) >= 4.5, '"See all" is dark gold on white (4.5:1)');

echo "Page\n";
list($proc, $port) = eg_start(eg_seed_live_like());
list($st, $html) = eg_get($port, '/');
// E2 (approved look): Home has plain section heads on a plain background (market-e2.css).
eg_ok($st === 200 && strpos($html, 'class="h-sec"') !== false, 'home page opens and has section heads');
eg_ok(preg_match('#css/etel-v2\.css\?v=(\d+)#', $html, $a5) === 1 && (int)$a5[1] >= 5 && preg_match('#css/etel-theme-light\.css\?v=1\.(\d+)#', $html, $b5) === 1 && (int)$b5[1] >= 3, 'CSS links bumped (?v=5, ?v=1.3 or later)');

eg_done();
