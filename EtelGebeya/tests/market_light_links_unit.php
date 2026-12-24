<?php
/**
 * Market: gold links readable in the light theme.
 *
 * Before: "Shop now", "Learn more", "Sell with us", the "View all" in
 * the side list, the "All categories" card, star ratings and a few more
 * used the bright gold #D4AF37 as text colour. On the white light theme
 * that is about 2:1, too pale to read.
 *
 * Checks: one token --gold-text (bright gold in the dark theme, dark gold
 * in the light theme, 4.5:1 or more on white); every one of those rules
 * uses it; the side-list "View all" no longer has an inline colour; the
 * CSS link is bumped.
 *
 * Run: php EtelGebeya/tests/market_light_links_unit.php
 */
require __DIR__ . '/lib/harness.php';

function eg_l($hex) {
    $hex = ltrim($hex, '#'); $c = array();
    foreach (array(0, 2, 4) as $i) { $v = hexdec(substr($hex, $i, 2)) / 255; $c[] = $v <= 0.03928 ? $v / 12.92 : pow(($v + 0.055) / 1.055, 2.4); }
    return 0.2126 * $c[0] + 0.7152 * $c[1] + 0.0722 * $c[2];
}
function eg_cr($a, $b) { $x = eg_l($a); $y = eg_l($b); return (max($x, $y) + 0.05) / (min($x, $y) + 0.05); }
function eg_body($css, $sel) {
    $p = strpos($css, "\n" . $sel . '{');
    if ($p === false) $p = strpos($css, "\n" . $sel . ' {');
    if ($p === false) return '';
    $s = strpos($css, '{', $p) + 1;
    return substr($css, $s, strpos($css, '}', $s) - $s);
}

$v2 = file_get_contents(eg_root() . '/public/assets/css/etel-v2.css');
$light = file_get_contents(eg_root() . '/public/assets/css/etel-theme-light.css');

echo "Token\n";
$root = eg_body($v2, ':root');
eg_ok(preg_match('/--gold-text:\s*var\(--g2\)/', $root) === 1, 'dark theme: --gold-text is the bright gold');
eg_ok(preg_match('/--gold-text:\s*(#[0-9A-Fa-f]{6})/', $light, $m) === 1 && eg_cr($m[1], '#FFFFFF') >= 4.5, 'light theme: --gold-text is a dark gold that reads 4.5:1 on white');
eg_ok(eg_cr('#D4AF37', '#FFFFFF') < 3, '(the old bright gold on white was under 3:1)');

echo "Rules that use it\n";
$sels = array(
    '.eg-promo-card-link' => '"Shop now", "Learn more", "Sell with us"',
    '.eg-cat-card-more .eg-cat-card-name' => 'the "All categories" card',
    '.eg-card-vendor-rating' => 'the shop rating on product cards',
    '.eg-card-stars' => 'the stars on product cards',
    '.eg-empty a' => 'links in empty lists',
    '.eg-footer-bottom strong' => 'the name in the footer line',
    '.eg-flash-info' => 'info messages',
    '.eg-sidebar-more' => 'the side-list "View all"',
);
foreach ($sels as $sel => $what) {
    eg_ok(preg_match('/(^|;)\s*color:\s*var\(--gold-text\)/', eg_body($v2, $sel)) === 1, $what . ' use --gold-text');
}
// E2 (approved look): Home has no side list; its "See all" link uses the same readable gold.
$e2 = (string)file_get_contents(eg_root() . '/public/assets/css/market-e2.css');
eg_ok(preg_match('/\.h-sec a \{[^}]*color: var\(--gold-text\)/', $e2) === 1, 'the Home "See all" uses --gold-text');

echo "Page\n";
list($proc, $port) = eg_start(eg_seed_live_like());
list($st, $html) = eg_get($port, '/');
eg_ok($st === 200 && strpos($html, 'class="h-sec"') !== false, 'home page opens with its section heads');
eg_ok(preg_match('#css/etel-v2\.css\?v=(\d+)#', $html, $v2) === 1 && (int)$v2[1] >= 6 && strpos($html, 'css/etel-theme-light.css?v=1.4') !== false, 'CSS links bumped (etel-v2 v6 or later, theme-light 1.4)');

eg_done();
