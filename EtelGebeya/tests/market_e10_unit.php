<?php
/**
 * E10 of the approved look: the seller panel (G18-G20).
 *  - Today: sales today and yesterday, 7 days, orders to pack, low stock, money ready, quick buttons;
 *  - bottom tabs on phones;
 *  - Orders: one card per item, To pack / On the way / Done, courier and pickup code;
 *  - Add product: no percent, ETB; "Delete product" really deletes (it saved instead).
 *
 * Run: php EtelGebeya/tests/market_e10_unit.php
 */
require __DIR__ . '/lib/harness.php';

$now = date('Y-m-d H:i:s');
$y = date('Y-m-d H:i:s', time() - 86400);
$seed = eg_seed_live_like() . "
CREATE TABLE user_roles (user_id INTEGER, role TEXT, granted_at TEXT);
CREATE TABLE couriers (id INTEGER PRIMARY KEY, name TEXT, phone TEXT);
CREATE TABLE suppliers (id INTEGER PRIMARY KEY, seller_id INTEGER, name TEXT, contact_email TEXT, contact_phone TEXT, website TEXT, notes TEXT, created_at TEXT, updated_at TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, order_ref TEXT, user_id INTEGER, status TEXT, delivery_city TEXT, payment_method TEXT, payment_status TEXT, created_at TEXT);
CREATE TABLE order_items (id INTEGER PRIMARY KEY, order_id INTEGER, product_id INTEGER, seller_id INTEGER, product_name TEXT, unit_price REAL, quantity INTEGER, total_price REAL, seller_payout REAL, status TEXT, courier_id INTEGER, tracking_number TEXT, is_dropship INTEGER, supplier_id INTEGER, forwarded_at TEXT, forward_method TEXT);
CREATE TABLE seller_payouts (id INTEGER PRIMARY KEY, seller_id INTEGER, amount REAL, status TEXT, method TEXT, requested_at TEXT);
UPDATE products SET stock_qty=9 WHERE id=1;
INSERT INTO user_roles (user_id,role) VALUES (1,'vendor');
INSERT INTO users (id,full_name,email,phone,status) VALUES (5,'Buyer One','buyer@example.test','0911000002','active');
INSERT INTO products (id,seller_id,category_id,name_en,slug,price,stock_qty,status) VALUES (2,1,1,'cable','cable',300,2,'active');
INSERT INTO orders (id,order_ref,user_id,status,delivery_city,payment_method,payment_status,created_at) VALUES (1,'EG-NEW',5,'new','Hawassa','cash','pending','$now'),(2,'EG-WAY',5,'shipped','Hawassa','cash','pending','$y'),(3,'EG-OK',5,'delivered','Hawassa','cash','paid','$y');
INSERT INTO order_items (id,order_id,product_id,seller_id,product_name,unit_price,quantity,total_price,seller_payout,status,is_dropship) VALUES (1,1,1,1,'iphone x',20000,1,20000,20000,'pending',0),(2,2,2,1,'cable',300,2,600,600,'shipped',0),(3,3,2,1,'cable',300,1,300,300,'delivered',0);
INSERT INTO seller_payouts (id,seller_id,amount,status,requested_at) VALUES (1,1,100,'completed','$y');
";
list($proc, $port) = eg_start($seed);
$c = eg_login_as($port, 1);
function page($port, $p, $c) { list($st, $h) = eg_get($port, $p, $c); return array($st, $h, eg_text($h)); }

echo "Today\n";
list($st, $html, $text) = page($port, '/vendor-panel', $c);
eg_ok($st === 200 && preg_match('#css/market-e10\.css\?v=\d#', $html) === 1, 'opens with market-e10.css');
eg_ok(preg_match('#class="t-today">ETB 20,000<#', $html) === 1, 'sales today');
eg_ok(strpos($text, 'ETB 900 yesterday') !== false, 'yesterday');
eg_ok(substr_count($html, '<i class="t-bar') === 7, 'seven days');
eg_ok(preg_match('#class="t-num">1</b>\s*<span>Orders to pack#', $html) === 1 && preg_match('#class="t-num">1</b>\s*<span>Low in stock#', $html) === 1, 'to pack and low stock');
eg_ok(strpos($text, 'ETB 200') !== false && strpos($html, 'vendor-panel/payouts"') !== false, 'money ready to request: delivered minus paid');
eg_ok(strpos($html, 'vendor-panel/products/new"') !== false && strpos($html, 'vendor-panel/catalog"') !== false && strpos($html, 'vendor-panel/deals"') !== false, 'quick buttons');
eg_ok(preg_match('#<nav class="v-tabs"#', $html) === 1 && substr_count($html, 'class="v-tab') >= 5, 'bottom tabs');

echo "Orders\n";
list($st, $html, $text) = page($port, '/vendor-panel/orders', $c);
eg_ok($st === 200 && substr_count($html, 'class="k-card"') === 1 && strpos($html, 'EG-NEW') !== false, 'To pack shows the new order only');
eg_ok(strpos($html, 'name="status" value="confirmed"') !== false && strpos($html, 'vendor-panel/orders/item-status') !== false, 'the same status form');
eg_ok(strpos($text, 'Buyer One') !== false && strpos($text, '0911000002') !== false, 'the buyer and phone');
list(, $html) = page($port, '/vendor-panel/orders?show=sent', $c);
eg_ok(substr_count($html, 'class="k-card"') === 1 && strpos($html, 'EG-WAY') !== false && strpos($html, 'value="delivered"') !== false, 'On the way');
list(, $html) = page($port, '/vendor-panel/orders?show=done', $c);
eg_ok(substr_count($html, 'class="k-card"') === 1 && strpos($html, 'EG-OK') !== false, 'Done');

echo "Product form\n";
list($st, $html) = page($port, '/vendor-panel/products/2/edit', $c);
eg_ok($st === 200 && preg_match('#<button[^>]*form="pf-delete"#', $html) === 1, 'the delete button belongs to its own form');
$main = substr($html, (int)strpos($html, 'id="pf"'));
$main = substr($main, 0, (int)strpos($main, '</form>'));
eg_ok(strpos($main, '/delete') === false, 'no form inside the form');
eg_ok(strpos($html, 'offSuffix') === false && strpos($html, "'Br '") === false, 'no percent, ETB');
foreach (array('name_en', 'name_am', 'price', 'compare_price', 'stock_qty', 'is_dropship', 'supplier_id', 'dropship_lead_days_min', 'category_id', 'status', 'file_0') as $f) {
    eg_ok(strpos($html, 'name="' . $f . '"') !== false, "field $f");
}

echo "Amharic and the layout\n";
$am = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/am.json'), true);
$en = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/en.json'), true);
foreach (array('k.sales_today', 'k.yesterday', 'k.to_pack', 'k.low', 'k.ready', 'k.add', 'k.supplier', 'k.deal', 'k.sent', 'k.done', 'k.home', 'k.shop') as $k) {
    eg_ok(!empty($en[$k]) && !empty($am[$k]), "text $k in English and Amharic");
}
$dark = file_get_contents(eg_root() . '/app/Views/_layouts/dark.php');
// E12: the admin panel shares the panel style now, the courier panel does not.
eg_ok(preg_match('#isPanel = \$roleLabel === \'vendor\' \|\| \$roleLabel === \'admin\';#', $dark) === 1 && preg_match('#if \(\$isPanel\): \?>[^\n]*market-e10\.css#', $dark) === 1, 'only the seller and admin panels load the panel style');

eg_done();
