<?php
// Gebeya vendor panel look: source wiring checks (the contrast and wrapping are tested by ui_vendor_look.js, run by hand).
$P = 0; $F = 0;
function t($ok, $name) { global $P, $F; if ($ok) { $P++; } else { $F++; echo "FAIL: $name\n"; } }
$d = __DIR__ . '/..';
$css = file_get_contents("$d/public/assets/css/vendor-polish.css");
$lay = file_get_contents("$d/app/Views/_layouts/dark.php");
$dash = file_get_contents("$d/app/Views/vendor/dashboard.php");
t(strpos($lay, "css/vendor-polish.css') ?>?v=1") !== false, 'dark layout loads vendor-polish.css');
t(strpos($lay, 'etel-theme-light.css') < strpos($lay, 'vendor-polish.css'), 'polish loads after the light theme file');
t(substr_count($dash, 'class="vd-banner') === 2, 'both dashboard banners carry the vd-banner class');
t(strpos($lay, 'class="sidebar-store-name"') !== false && strpos($lay, 'color:#fff;white-space:nowrap') === false, 'sidebar store name uses a class, not a hard-coded white');
t(strpos($css, '.vd-stat-val { white-space: nowrap') !== false, 'big numbers never wrap');
t(preg_match('/html\[data-theme="light"\] \.vd-stat-val/', $css) === 1 && preg_match('/html\[data-theme="light"\] \.vd-card-title/', $css) === 1, 'light theme makes stat numbers and card titles dark');
t(!preg_match('/[^\x00-\x7F]/', $css) && strlen($css) < 30000, 'vendor-polish.css is ASCII only and under 30KB');
echo "passed $P, failed $F\n"; exit($F ? 1 : 0);
