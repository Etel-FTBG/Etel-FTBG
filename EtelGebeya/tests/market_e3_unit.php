<?php
/**
 * E3 of the approved look: Category, Smart search, empty state (G3, G12, G10).
 *  - filters: today in Hawassa, price, rating, shop; sort;
 *  - the same product cards as Home; "N products, M shops";
 *  - suggestions while typing (products, categories, verified or not: active shops);
 *  - an honest empty page with "Tell me when it comes" (signed-in buyers),
 *    and a list of those requests for the admin.
 *
 * Run: php EtelGebeya/tests/market_e3_unit.php
 */
require __DIR__ . '/lib/harness.php';

$seed = eg_seed_live_like() . "
CREATE TABLE user_roles (user_id INTEGER, role TEXT, granted_at TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, order_ref TEXT, user_id INTEGER, total_amount REAL, payment_method TEXT, payment_status TEXT, status TEXT, created_at TEXT);
CREATE TABLE product_requests (id INTEGER PRIMARY KEY, user_id INTEGER, query TEXT, created_at TEXT, UNIQUE (user_id, query));
INSERT INTO users (id,full_name,email,phone,status) VALUES (7,'Test Buyer','buyer@example.test','0911223344','active');
INSERT INTO users (id,full_name,email,status) VALUES (9,'Admin User','admin@example.test','active');
INSERT INTO user_roles (user_id,role) VALUES (9,'admin');
INSERT INTO users (id,full_name,email,status) VALUES (2,'Other','other@example.test','active');
INSERT INTO sellers (id,user_id,store_name,store_slug,city,status) VALUES (2,2,'Adama Phones','adama','Adama','active');
INSERT INTO products (id,seller_id,category_id,name_en,name_am,slug,price,stock_qty,status) VALUES (2,2,1,'phone case','\u{12E8}\u{1235}\u{120D}\u{12AD} \u{1218}\u{12EB}\u{12E3}','phone-case',300,5,'active');
INSERT INTO products (id,seller_id,category_id,name_en,slug,price,stock_qty,status,is_dropship,dropship_lead_days_min) VALUES (3,1,1,'phone lamp','phone-lamp',800,5,'active',1,5);
";
list($proc, $port) = eg_start($seed);

function ids($html) { preg_match_all('#<article class="pc" data-id="(\d+)"#', $html, $m); sort($m[1]); return implode(',', $m[1]); }

echo "Search\n";
list($st, $html) = eg_get($port, '/search?q=phone');
eg_ok($st === 200 && strpos($html, '</html>') !== false && preg_match('#css/market-e3\.css\?v=\d#', $html) === 1, 'opens with market-e3.css');
eg_ok(ids($html) === '1,2,3', 'all three phone products (' . ids($html) . ')');
eg_ok(strpos(eg_text($html), "Products: 3 \u{00B7} Shops: 2") !== false, 'honest count of products and shops');
list(, $html) = eg_get($port, '/search?q=phone&today=1');
eg_ok(ids($html) === '1', 'Today: only in-stock own-stock products of Hawassa shops (' . ids($html) . ')');
list(, $html) = eg_get($port, '/search?q=phone&shop=2');
eg_ok(ids($html) === '2', 'shop filter (' . ids($html) . ')');
list(, $html) = eg_get($port, '/search?q=phone&price=0-500');
eg_ok(ids($html) === '2', 'price filter');
list(, $html) = eg_get($port, '/search?q=phone&sort=price_desc');
preg_match_all('#<article class="pc" data-id="(\d+)"#', $html, $m);
eg_ok(implode(',', $m[1]) === '1,3,2', 'sort by price, high first');
list(, $html) = eg_get($port, '/search?q=phone&today=1&sort=price_asc');
eg_ok(preg_match('#class="l-chip on"[^>]*href="[^"]*/search\?q=phone&amp;sort=price_asc"#', $html) === 1, 'a chip that is on turns off and keeps the other choices');
eg_ok(strpos($html, '>New<') === false && strpos($html, '>Used<') === false, 'no New/Used filter: the data has no such field');

echo "Category\n";
list($st, $html) = eg_get($port, '/category/electronics?today=1');
eg_ok($st === 200 && ids($html) === '1' && preg_match('#<h1[^>]*>\s*Electronics\s*</h1>#', $html) === 1, 'category uses the same filters');
eg_ok(strpos($html, 'noindex,follow') !== false, 'a filtered list is not indexed');

echo "Suggestions\n";
list($st, $body) = eg_get($port, '/search/suggest?q=phon');
$j = json_decode($body, true);
eg_ok($st === 200 && is_array($j) && in_array('phone case', array_column($j['products'], 'name'), true), 'product names');
eg_ok(isset($j['shops'][0]['name']) && $j['shops'][0]['name'] === 'Adama Phones', 'shop names');
list(, $body) = eg_get($port, '/search/suggest?q=' . rawurlencode("\u{1235}\u{120D}\u{12AD}"));
$j = json_decode($body, true);
eg_ok(isset($j['products'][0]), 'Amharic words find products');
list(, $body) = eg_get($port, '/search/suggest?q=electro');
$j = json_decode($body, true);
eg_ok(isset($j['categories'][0]['url']) && strpos($j['categories'][0]['url'], '/category/electronics') !== false, 'category names');
list(, $html) = eg_get($port, '/');
eg_ok(preg_match('#js/market-e3\.js\?v=\d#', $html) === 1, 'every shop page loads the search helper');

echo "Nothing found\n";
list(, $html) = eg_get($port, '/search?q=' . rawurlencode('air <b>fryer'));
$t = eg_text($html);
eg_ok(strpos($html, '<b>fryer') === false, 'words are escaped');
eg_ok(strpos($t, 'in Hawassa shops yet') !== false, 'honest heading');
eg_ok(preg_match('#class="l-tell"[^>]*href="[^"]*/login"#', $html) === 1, 'a guest is asked to sign in');
eg_ok(strpos($html, 'class="l-popular"') !== false && ids($html) !== '', 'popular real products are offered');

$cookie = eg_login_as($port, 7);
list(, $html) = eg_get($port, '/search?q=air+fryer', $cookie);
eg_ok(preg_match('#<form[^>]*action="[^"]*/search/tell".*?name="_token" value="([a-f0-9]+)"#s', $html, $tk) === 1, 'signed in: a button that saves the request');
list($st) = eg_post($port, '/search/tell', array('q' => 'air fryer'), $cookie);
$db = new PDO('sqlite:' . eg_root() . '/storage/database.sqlite');
eg_ok((int)$db->query('SELECT COUNT(*) FROM product_requests')->fetchColumn() === 0, 'no request without the form token');
$token = isset($tk[1]) ? $tk[1] : '';
eg_post($port, '/search/tell', array('q' => 'air fryer', '_token' => $token), $cookie);
eg_post($port, '/search/tell', array('q' => 'air fryer', '_token' => $token), $cookie);
eg_ok((int)$db->query("SELECT COUNT(*) FROM product_requests WHERE user_id=7 AND query='air fryer'")->fetchColumn() === 1, 'saved once');
list(, $html) = eg_get($port, '/search?q=air+fryer', $cookie);
eg_ok(strpos($html, 'class="l-saved"') !== false, 'the page says it is saved');

echo "Admin\n";
list($st, $html) = eg_get($port, '/admin/requests', eg_login_as($port, 9));
eg_ok($st === 200 && strpos($html, 'air fryer') !== false && strpos($html, '0911223344') !== false, 'the admin sees what buyers ask for and their phone');
list($st) = eg_get($port, '/admin/requests', $cookie);
eg_ok($st !== 200, 'a buyer cannot open it');

echo "Install and Amharic\n";
$sql = file_get_contents(eg_root() . '/database/deploy_schema.sql');
$mig = (string)@file_get_contents(eg_root() . '/database/migrations/product_requests.sql');
eg_ok(strpos($sql, 'CREATE TABLE IF NOT EXISTS `product_requests`') !== false && strpos($mig, 'CREATE TABLE IF NOT EXISTS `product_requests`') !== false, 'the table is in the install file and in a migration that is safe to run twice');
$am = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/am.json'), true);
$en = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/en.json'), true);
foreach (array('list.count', 'list.today', 'list.sort', 'list.none', 'list.tell', 'list.saved', 'list.try', 'list.popular', 'list.recent', 'list.clear', 'list.and_up', 'list.under', 'list.over') as $k) {
    eg_ok(!empty($en[$k]) && !empty($am[$k]), "text $k in English and Amharic");
}

eg_done();
