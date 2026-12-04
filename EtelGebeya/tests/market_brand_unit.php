<?php
/**
 * Market: Etel family branding.
 *
 * Before: the shop header showed a plain letter in a gold box instead of
 * the Gebeya badge, the small Amharic line under the name was broken
 * (a stray combining accent, U+0308), every Market page used the ETEL
 * Group tab icon instead of its own, and the admin sidebar showed "E".
 *
 * Checks: the real badge (transparent, small) in the header, footer and
 * admin sidebar; the Amharic line reads "Etel Gebeya" in Ethiopic as on the badge; the
 * Market's own tab icon everywhere; the CSS link is bumped.
 *
 * Run: php EtelGebeya/tests/market_brand_unit.php
 */
require __DIR__ . '/lib/harness.php';

$badge = eg_root() . '/public/assets/img/etel-gebeya-badge.webp';
echo "Badge file\n";
eg_ok(is_file($badge), 'public/assets/img/etel-gebeya-badge.webp exists');
$info = is_file($badge) ? @getimagesize($badge) : false;
eg_ok($info && $info['mime'] === 'image/webp' && $info[0] === $info[1] && $info[0] >= 128 && $info[0] <= 256, 'it is a square WebP, 128-256 px');
eg_ok(is_file($badge) && filesize($badge) < 30000, 'it is small (under 30 KB)');
eg_ok(is_file($badge) && strpos(file_get_contents($badge, false, null, 0, 64), 'VP8X') !== false, 'it has transparency (WebP extended format)');

$seed = eg_seed_live_like() . "
CREATE TABLE user_roles (user_id INTEGER, role TEXT, granted_at TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, order_ref TEXT, user_id INTEGER, total_amount REAL, payment_method TEXT, payment_status TEXT, status TEXT, created_at TEXT);
INSERT INTO users (id,full_name,email,status) VALUES (9,'Admin User','admin@example.test','active');
INSERT INTO user_roles (user_id,role) VALUES (9,'admin');
";
list($proc, $port) = eg_start($seed);

echo "Shop pages\n";
list($st, $html) = eg_get($port, '/');
$head = substr($html, (int)strpos($html, 'class="eg-header"'), 1200);
eg_ok(preg_match('#class="eg-logo-mark eg-logo-badge"[^>]*>\s*<img src="[^"]*/public/assets/img/etel-gebeya-badge\.webp\?v=1"[^>]*alt=""#', $head) === 1, 'header shows the Gebeya badge (decorative, the name is next to it)');
eg_ok(strpos($head, '&#x12A4;</div>') === false, 'the plain letter mark is gone');
eg_ok(strpos($html, "\xCC\x88") === false && strpos($html, '&#x308;') === false, 'no stray combining accent (U+0308) on the page');
eg_ok(preg_match('#class="eg-logo-tag"[^>]*>\s*(.*?)\s*</div>#s', $head, $tm) === 1 && html_entity_decode($tm[1], ENT_QUOTES | ENT_HTML5, 'UTF-8') === "\u{12A2}\u{1275}\u{12A4}\u{120D} \u{1308}\u{1260}\u{12EB}", 'the Amharic line reads Etel Gebeya in Ethiopic (as on the badge)');
$foot = substr($html, (int)strpos($html, '<footer'), 1500);
eg_ok(strpos($foot, 'etel-gebeya-badge.webp') !== false, 'footer shows the badge too');
eg_ok(preg_match('#<link rel="icon" type="image/png" sizes="96x96" href="[^"]*/public/icon-96\.png\?v=3">#', $html) === 1, 'the tab icon is the Market\'s own (public/icon-96.png)');
eg_ok(strpos($html, '/EtelGroup/icons/tab-icon-96.png') === false, 'not the ETEL Group tab icon');
eg_ok(strpos($html, 'css/etel-v2.css') !== false && strpos($html, 'css/etel-v2.css?v=3') !== false, 'etel-v2.css link bumped to ?v=3');

echo "Admin panel\n";
$admin = eg_login_as($port, 9);
list($st, $html) = eg_get($port, '/admin/vendors', $admin);
eg_ok($st === 200, '/admin/vendors opens (200)');
eg_ok(preg_match('#class="sidebar-logo sidebar-logo-badge"[^>]*>\s*<img src="[^"]*etel-gebeya-badge\.webp\?v=1"#', $html) === 1, 'admin sidebar shows the badge, not "E"');
eg_ok(strpos($html, '/EtelGroup/icons/tab-icon-96.png') === false && strpos($html, '/public/icon-96.png?v=3') !== false, 'admin pages use the Market tab icon');

echo "Coming-soon page\n";
$cs = file_get_contents(eg_root() . '/app/Views/storefront/coming-soon.php');
eg_ok(strpos($cs, '/EtelGroup/icons/tab-icon-96.png') === false && strpos($cs, "/public/icon-96.png') ?>?v=3") !== false, 'coming-soon page uses the Market tab icon');

eg_done();
