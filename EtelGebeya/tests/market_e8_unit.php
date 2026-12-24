<?php
/**
 * E8 of the approved look: Saved, recently viewed, For you (G17) and Deals (G11).
 *  - any verified shop can make a deal (decided 24 Dec 2026), only lower than its price;
 *  - the deal price is the price charged, and it stops when the deal ends or sells out;
 *  - savings in ETB, "N of M sold", an end time; no percent;
 *  - saved items show "Price dropped ETB X"; recently viewed and For you.
 *
 * Run: php EtelGebeya/tests/market_e8_unit.php
 */
require __DIR__ . '/lib/harness.php';

$seed = eg_seed_live_like() . "
CREATE TABLE user_roles (user_id INTEGER, role TEXT, granted_at TEXT);
CREATE TABLE user_addresses (id INTEGER PRIMARY KEY, user_id INTEGER, label TEXT, full_name TEXT, phone TEXT, city TEXT, sub_city TEXT, wereda TEXT, address_detail TEXT, is_default INTEGER);
CREATE TABLE orders (id INTEGER PRIMARY KEY, order_ref TEXT, user_id INTEGER, status TEXT, created_at TEXT);
CREATE TABLE order_items (id INTEGER PRIMARY KEY, order_id INTEGER, product_id INTEGER, seller_id INTEGER, unit_price REAL, quantity INTEGER);
CREATE TABLE wishlist (id INTEGER PRIMARY KEY, user_id INTEGER, product_id INTEGER, created_at TEXT, UNIQUE (user_id, product_id));
CREATE TABLE saved_prices (user_id INTEGER, product_id INTEGER, price REAL, PRIMARY KEY (user_id, product_id));
CREATE TABLE deals (id INTEGER PRIMARY KEY, product_id INTEGER, seller_id INTEGER, price REAL, old_price REAL, qty INTEGER, starts_at TEXT, ends_at TEXT, ended_at TEXT);
INSERT INTO user_roles (user_id,role) VALUES (1,'vendor');
INSERT INTO users (id,full_name,email,status) VALUES (5,'Buyer One','buyer@example.test','active');
INSERT INTO users (id,full_name,email,status) VALUES (9,'Admin','admin@example.test','active');
INSERT INTO user_roles (user_id,role) VALUES (9,'admin');
INSERT INTO products (id,seller_id,category_id,name_en,slug,price,stock_qty,status) VALUES (2,1,1,'headphones','headphones',2800,10,'active'),(3,1,1,'speaker','speaker',900,10,'active');
";
list($proc, $port) = eg_start($seed);
$db = new PDO('sqlite:' . eg_root() . '/storage/database.sqlite');
$shop = eg_login_as($port, 1);
$buyer = eg_login_as($port, 5);
function tok($html) { return preg_match('#name="_token" value="([^"]+)"#', $html, $m) ? $m[1] : ''; }
function n($db) { return (int)$db->query('SELECT COUNT(*) FROM deals')->fetchColumn(); }

echo "The shop makes a deal\n";
list($st, $html) = eg_get($port, '/vendor-panel/deals', $shop);
eg_ok($st === 200 && strpos($html, 'name="price"') !== false && strpos($html, 'name="ends_at"') !== false, 'the seller has a Deals page');
$t = tok($html);
$ends = date('Y-m-d\TH:i', time() + 2 * 86400);
$post = function ($pid, $price, $qty, $end) use ($port, $t, $shop) {
    eg_post($port, '/vendor-panel/deals', array('_token' => $t, 'product_id' => $pid, 'price' => $price, 'qty' => $qty, 'ends_at' => $end), $shop);
};
$post(2, 3000, 5, $ends);
eg_ok(n($db) === 0, 'a "deal" above the price is refused');
$post(2, 2300, 5, date('Y-m-d\TH:i', time() + 40 * 86400));
eg_ok(n($db) === 0, 'longer than 14 days is refused');
$db->exec("UPDATE sellers SET verified_at = NULL WHERE id = 1");
$post(2, 2300, 5, $ends);
eg_ok(n($db) === 0, 'a shop ETEL has not verified cannot');
$db->exec("UPDATE sellers SET verified_at = '2026-01-01' WHERE id = 1");
$post(2, 2300, 2, $ends);
$post(2, 2200, 2, $ends);
eg_ok(n($db) === 1, 'saved, and only one running deal for a product');

echo "Deals page and product\n";
list($st, $html) = eg_get($port, '/deals');
$text = eg_text($html);
eg_ok($st === 200 && preg_match('#css/market-e8\.css\?v=\d#', $html) === 1, 'Deals opens');
eg_ok(strpos($text, 'ETB 2,300') !== false && strpos($text, 'Save ETB 500') !== false && !preg_match('/\d\s*%/', $text), 'deal price and saving in ETB');
eg_ok(strpos($text, '0 of 2 sold') !== false && strpos($html, 'data-ends="') !== false, 'N of M sold and an end time');
list(, $html) = eg_get($port, '/product/headphones');
eg_ok(strpos(eg_text($html), 'ETB 2,300') !== false && strpos(eg_text($html), 'Deal ends') !== false, 'the product page shows the deal');
list(, $html) = eg_get($port, '/');
eg_ok(strpos($html, 'href="' . 'http://127.0.0.1:' . $port . '/deals"') !== false, 'Home links to Deals');

echo "The price charged\n";
list(, $html) = eg_get($port, '/product/headphones', $buyer);
$bt = tok($html);
eg_post($port, '/cart/add', array('_token' => $bt, 'product_id' => 2, 'qty' => 1), $buyer);
list(, $html) = eg_get($port, '/cart', $buyer);
eg_ok(strpos(eg_text($html), 'ETB 2,300.00') !== false, 'the cart charges the deal price');
eg_post($port, '/cart/update', array('product_id' => 2, 'qty' => 3), $buyer);
list(, $html) = eg_get($port, '/cart', $buyer);
eg_ok(strpos(eg_text($html), 'ETB 8,400.00') !== false, 'more than the deal has left: the normal price');
eg_post($port, '/cart/update', array('product_id' => 2, 'qty' => 1), $buyer);
list(, $html) = eg_get($port, '/cart', $buyer);
eg_ok(strpos(eg_text($html), 'ETB 2,300.00') !== false, 'back inside the deal: the deal price again');
$db->exec("UPDATE deals SET ends_at = '2000-01-01 00:00:00'");
list(, $html) = eg_get($port, '/cart', $buyer);
$text = eg_text($html);
eg_ok(strpos($text, 'ETB 2,800.00') !== false && strpos($text, 'A deal has ended') !== false, 'the deal ended: normal price, and the buyer is told');

echo "Saved and recently viewed\n";
eg_post($port, '/account/wishlist/add', array('product_id' => 3), $buyer);
$db->exec("UPDATE products SET price = 700 WHERE id = 3");
eg_get($port, '/product/iphone-x', $buyer);
list(, , $h) = eg_get($port, '/product/speaker', $buyer);
$seen = '';
foreach ($h as $line) if (preg_match('/^Set-Cookie:\s*(eg_seen=[^;]+)/i', $line, $m)) $seen = $m[1];
eg_ok($seen !== '', 'a viewed product is remembered in a cookie');
list($st, $html) = eg_get($port, '/account/wishlist', $buyer . '; ' . $seen);
$text = eg_text($html);
eg_ok($st === 200 && strpos($text, 'speaker') !== false && strpos($text, 'Price dropped ETB 200') !== false, 'saved item with its price drop');
eg_ok(strpos($html, 'class="v-seen"') !== false && strpos($html, 'class="v-foryou"') !== false, 'Recently viewed and For you');

echo "Admin, install, Amharic\n";
list($st, $html) = eg_get($port, '/admin/deals', eg_login_as($port, 9));
eg_ok($st === 200 && strpos($html, 'headphones') !== false, 'the admin sees every deal');
$sql = file_get_contents(eg_root() . '/database/deploy_schema.sql');
$mig = (string)@file_get_contents(eg_root() . '/database/migrations/deals_and_saved.sql');
foreach (array('deals', 'saved_prices') as $tb) eg_ok(strpos($sql, "CREATE TABLE IF NOT EXISTS `$tb`") !== false && strpos($mig, "CREATE TABLE IF NOT EXISTS `$tb`") !== false, "$tb in the install file and the migration");
$am = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/am.json'), true);
$en = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/en.json'), true);
foreach (array('d.deals', 'd.from_shops', 'd.ends', 'd.sold', 'd.all', 'd.none', 'd.ended', 'd.deal_ends', 'v.saved', 'v.dropped', 'v.seen', 'v.clear', 'v.foryou') as $k) {
    eg_ok(!empty($en[$k]) && !empty($am[$k]), "text $k in English and Amharic");
}

eg_done();
