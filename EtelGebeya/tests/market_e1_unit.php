<?php
/**
 * E1 of the approved look: the style base.
 *  - Outfit and Noto Sans Ethiopic from our own server, no Google Fonts;
 *  - navy and gold colours, sizes from the approved set, nothing under 13px in the new parts;
 *  - a new header (badge, "Deliver to", order updates, cart with count), search bar;
 *  - bottom tabs Home / Categories / Cart / Orders / Account on phones;
 *  - the old top strip (with "ETEL Pay wallet") is gone.
 *
 * Run: php EtelGebeya/tests/market_e1_unit.php
 */
require __DIR__ . '/lib/harness.php';
$root = eg_root();

$seed = eg_seed_live_like() . "
CREATE TABLE IF NOT EXISTS user_addresses (id INTEGER PRIMARY KEY, user_id INTEGER, label TEXT, full_name TEXT, phone TEXT, city TEXT, sub_city TEXT, wereda TEXT, address_detail TEXT, is_default INTEGER, created_at TEXT);
CREATE TABLE user_roles (user_id INTEGER, role TEXT, granted_at TEXT);
INSERT INTO users (id,full_name,email,status) VALUES (7,'Test Buyer','buyer@example.test','active');
INSERT INTO user_addresses (id,user_id,label,full_name,phone,city,sub_city,is_default,created_at) VALUES (1,7,'Home','Test Buyer','0911','Hawassa','Tabor',1,'2026-01-01');
";
list($proc, $port) = eg_start($seed);

echo "Fonts from our server\n";
foreach (array('/', '/search?q=iphone', '/product/iphone-x', '/cart', '/login') as $path) {
    list($st, $html) = eg_get($port, $path);
    eg_ok($st === 200, "$path: opens");
    eg_ok(strpos($html, 'fonts.googleapis.com') === false, "$path: no Google Fonts");
    eg_ok(preg_match('#css/market-e1\.css\?v=\d#', $html) === 1, "$path: loads market-e1.css");
}
foreach (array('public/assets/css/etel-v2.css', 'public/assets/css/etel.css') as $f) {
    eg_ok(strpos(file_get_contents("$root/$f"), 'fonts.googleapis.com') === false, "$f: no Google Fonts import");
}
$fonts = (string)@file_get_contents("$root/public/assets/css/market-e1-fonts.css");
eg_ok(strpos($fonts, '/delivery/fonts/outfit-400.woff2') !== false && strpos($fonts, '/delivery/fonts/noto-sans-ethiopic-400.woff2') !== false, 'the font file uses our own Outfit and Noto Sans Ethiopic');
eg_ok(preg_match('/Sora|Syne|Cormorant|(?<!sans-)serif/', $fonts) === 0, 'no Sora, Syne, Cormorant or serif');

echo "Style base\n";
$css = (string)@file_get_contents("$root/public/assets/css/market-e1.css");
foreach (array('#061230', '#F6C22B', '#8A6100', '#B8860B', '#FDF3D3', '#0D0F14') as $c) {
    eg_ok(stripos($css, $c) !== false, "colour $c");
}
preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $css, $m);
eg_ok($m[1] && !array_diff($m[1], array('13', '14', '16', '20', '24', '32')), 'only the approved sizes');

echo "Header and tabs\n";
list($st, $html) = eg_get($port, '/');
eg_ok(strpos($html, 'class="eg-topbar"') === false, 'the old top strip is gone');
eg_ok(strpos($html, '/EtelGroup/icons/brand/etel-gebeya.webp') !== false, 'header uses the ETEL Gebeya badge');
eg_ok(preg_match('#class="eg-deliver"[^>]*>.*?Deliver to Hawassa#s', $html) === 1, 'guest: Deliver to Hawassa');
eg_ok(preg_match('#class="eg-round eg-bell"[^>]*aria-label="Order updates"#', $html) === 1, 'order updates button');
eg_ok(preg_match('#class="eg-round eg-hcart"#', $html) === 1, 'cart button');
eg_ok(preg_match('#<nav class="eg-tabs".*?</nav>#s', $html, $t) === 1, 'bottom tabs');
$tabs = isset($t[0]) ? eg_text($t[0]) : '';
eg_ok(preg_match('/Home\s*Categories\s*Cart\s*Orders\s*Account/', $tabs) === 1, 'tabs: Home, Categories, Cart, Orders, Account');
eg_ok(isset($t[0]) && preg_match('/aria-current="page"[^>]*data-tab="home"/', $t[0]) === 1, 'Home tab is current on /');
list($st, $html) = eg_get($port, '/cart');
eg_ok(preg_match('/aria-current="page"[^>]*data-tab="cart"/', $html) === 1, 'Cart tab is current on /cart');
eg_ok(preg_match('#<div id="eg-more".*?data-etel-theme-toggle.*?href="[^"]*/sell"#s', $html) === 1, 'the menu has light/dark and Sell');
eg_ok(strpos($html, 'ETEL Pay wallet') === false || strpos($html, 'class="eg-topbar"') === false, 'no wallet claim in the top strip');

$cookie = eg_login_as($port, 7);
list($st, $html) = eg_get($port, '/', $cookie);
eg_ok(strpos($html, 'Deliver to Tabor') !== false, 'signed in: Deliver to the default address area');
eg_ok(preg_match('#<div id="eg-more".*?action="[^"]*/logout"#s', $html) === 1, 'signed in: the menu has Log out');

echo "Amharic\n";
$am = json_decode(file_get_contents("$root/app/Views/i18n/am.json"), true);
$en = json_decode(file_get_contents("$root/app/Views/i18n/en.json"), true);
foreach (array('header.deliver_to', 'header.updates', 'tabs.home', 'tabs.categories', 'tabs.cart', 'tabs.orders', 'tabs.account', 'menu.theme') as $k) {
    $has = function ($a) use ($k) { list($x, $y) = explode('.', $k); return !empty($a[$x][$y]) || !empty($a[$k]); };
    eg_ok($has($en) && $has($am), "text $k in English and Amharic");
}

eg_done();
