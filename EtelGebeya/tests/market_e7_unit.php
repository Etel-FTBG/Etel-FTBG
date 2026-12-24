<?php
/**
 * E7 of the approved look: My orders, tracking, return or refund (G7, G15, G16).
 *  - one list with clear status and one main action for each order;
 *  - four honest steps; "check it, then pay" for cash orders;
 *  - EVERY buyer can report a problem (cash buyers had no button);
 *  - a supplier item shows from which day a refund can be asked;
 *  - the admin reads the whole report, and can close a cash one (no money moves).
 *
 * Run: php EtelGebeya/tests/market_e7_unit.php
 */
require __DIR__ . '/lib/harness.php';

$now = date('Y-m-d H:i:s');
$old = date('Y-m-d H:i:s', time() - 20 * 86400);
$seed = eg_seed_live_like() . "
CREATE TABLE user_roles (user_id INTEGER, role TEXT, granted_at TEXT);
CREATE TABLE user_addresses (id INTEGER PRIMARY KEY, user_id INTEGER, city TEXT, sub_city TEXT, is_default INTEGER);
CREATE TABLE couriers (id INTEGER PRIMARY KEY, name TEXT, phone TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, order_ref TEXT, user_id INTEGER, status TEXT, payment_method TEXT, payment_status TEXT, subtotal REAL, delivery_fee REAL, total_amount REAL, discount_amount REAL, delivery_name TEXT, delivery_phone TEXT, delivery_city TEXT, delivery_address TEXT, delivered_at TEXT, created_at TEXT, updated_at TEXT);
CREATE TABLE order_items (id INTEGER PRIMARY KEY, order_id INTEGER, product_id INTEGER, seller_id INTEGER, unit_price REAL, quantity INTEGER, total_price REAL, status TEXT, courier_id INTEGER, tracking_number TEXT, is_dropship INTEGER);
CREATE TABLE disputes (id INTEGER PRIMARY KEY, dispute_ref TEXT, order_id INTEGER, user_id INTEGER, seller_id INTEGER, issue_type TEXT, description TEXT, evidence_urls TEXT, amount REAL, resolution TEXT, status TEXT, opened_at TEXT, resolved_at TEXT, resolution_note TEXT);
INSERT INTO users (id,full_name,email,phone,status) VALUES (5,'Buyer One','buyer@example.test','0911000002','active');
INSERT INTO users (id,full_name,email,status) VALUES (9,'Admin User','admin@example.test','active');
INSERT INTO user_roles (user_id,role) VALUES (9,'admin');
INSERT INTO products (id,seller_id,category_id,name_en,slug,price,stock_qty,status,is_dropship,dropship_lead_days_min,dropship_lead_days_max) VALUES (2,1,2,'sweatshirt','sweatshirt',1450,5,'active',1,3,7);
INSERT INTO orders (id,order_ref,user_id,status,payment_method,payment_status,subtotal,delivery_fee,total_amount,delivery_city,delivery_address,created_at) VALUES (1,'EG-ONWAY',5,'out_for_delivery','cash','pending',20000,30,20030,'Hawassa','Piassa','$now');
INSERT INTO orders (id,order_ref,user_id,status,payment_method,payment_status,subtotal,delivery_fee,total_amount,delivery_city,delivered_at,created_at) VALUES (2,'EG-DONE',5,'delivered','cash','paid',20000,30,20030,'Hawassa','$now','$now');
INSERT INTO orders (id,order_ref,user_id,status,payment_method,payment_status,subtotal,delivery_fee,total_amount,delivery_city,delivered_at,created_at) VALUES (3,'EG-OLD',5,'delivered','cash','paid',20000,30,20030,'Hawassa','$old','$old');
INSERT INTO orders (id,order_ref,user_id,status,payment_method,payment_status,subtotal,delivery_fee,total_amount,delivery_city,created_at) VALUES (4,'EG-SUP',5,'confirmed','telebirr','paid',1450,30,1480,'Hawassa','2026-12-01 10:00:00');
INSERT INTO order_items (id,order_id,product_id,seller_id,unit_price,quantity,total_price,status,is_dropship) VALUES (1,1,1,1,20000,1,20000,'shipped',0),(2,2,1,1,20000,1,20000,'delivered',0),(3,3,1,1,20000,1,20000,'delivered',0),(4,4,2,1,1450,1,1450,'confirmed',1);
";
list($proc, $port) = eg_start($seed);
$c = eg_login_as($port, 5);
function body($port, $path, $c) { list($st, $h) = eg_get($port, $path, $c); return array($st, $h, eg_text($h)); }
function refs($html) { preg_match_all('#class="o-card" data-ref="([A-Z-]+)"#', $html, $m); sort($m[1]); return implode(',', $m[1]); }

echo "My orders\n";
list($st, $html, $text) = body($port, '/account/orders', $c);
eg_ok($st === 200 && preg_match('#css/market-e7\.css\?v=\d#', $html) === 1, 'opens with market-e7.css');
eg_ok(refs($html) === 'EG-DONE,EG-OLD,EG-ONWAY,EG-SUP', 'all four orders');
eg_ok(substr_count($html, 'class="o-act') === 4, 'one main action each');
eg_ok(strpos($text, 'On the way') !== false && strpos($text, 'Delivered') !== false && strpos($text, 'iphone x') !== false, 'clear status and the item name');
list(, $html) = body($port, '/account/orders?show=delivered', $c);
eg_ok(refs($html) === 'EG-DONE,EG-OLD', 'Delivered filter');
list(, $html) = body($port, '/account/orders?show=active', $c);
eg_ok(refs($html) === 'EG-ONWAY,EG-SUP', 'On the way filter');

echo "Track\n";
list($st, $html, $text) = body($port, '/account/orders/EG-ONWAY', $c);
eg_ok($st === 200 && substr_count($html, '<li class="o-step') === 4, 'four steps');
eg_ok(preg_match('#class="o-step now"[^>]*>\s*<i></i>\s*<span>On the way#', $html) === 1, '"out for delivery" is On the way (it showed the first step)');
eg_ok(strpos($text, 'pay ETB 20,030') !== false, 'cash order: check it, then pay');
eg_ok(strpos($html, '/account/orders/EG-ONWAY/return') !== false, 'a cash buyer can report a problem');

echo "Supplier item\n";
list(, , $text) = body($port, '/account/orders/EG-SUP', $c);
eg_ok(strpos($text, 'From 15 Dec 2026 you can ask for your money back') !== false, 'the 7-day rule with its date (order day + 7 + 7)');

$d = new PDO('sqlite:' . eg_root() . '/storage/database.sqlite');
$d->exec("UPDATE orders SET payment_method='cash' WHERE id=4");
list(, , $text) = body($port, '/account/orders/EG-SUP', $c);
eg_ok(strpos($text, 'ask for your money back') === false, 'a cash order has nothing to refund, so no such line');
$d = null;

echo "Report a problem\n";
list($st, $html, $text) = body($port, '/account/orders/EG-DONE/return', $c);
eg_ok($st === 200 && strpos($html, 'name="issue_type"') !== false && strpos($html, 'name="description"') !== false && strpos($html, 'name="refund_to"') !== false && strpos($html, 'name="photos[]"') !== false, 'reason, words, photos, where the money goes');
eg_ok(preg_match('/\b[45] days? left\b/', $text) === 1, 'days left are shown');
list(, , $text) = body($port, '/account/orders/EG-OLD/return', $c);
eg_ok(strpos($text, 'has passed') !== false, 'after 5 days it says the time has passed and points to Help');
list(, $html) = body($port, '/account/orders/EG-ONWAY/return', $c);
$tok = preg_match('#name="_token" value="([^"]+)"#', $html, $m) ? $m[1] : '';
$post = array('_token' => $tok, 'issue_type' => 'not_delivered', 'description' => 'It did not come and I waited all day at home.', 'refund_to' => 'telebirr 0911000002');
eg_post($port, '/account/orders/EG-ONWAY/dispute', $post, $c);
eg_post($port, '/account/orders/EG-ONWAY/dispute', $post, $c);
$db = new PDO('sqlite:' . eg_root() . '/storage/database.sqlite');
eg_ok((int)$db->query('SELECT COUNT(*) FROM disputes WHERE order_id=1')->fetchColumn() === 1, 'one report, not two');
eg_ok(strpos((string)$db->query('SELECT description FROM disputes WHERE order_id=1')->fetchColumn(), 'telebirr 0911000002') !== false, 'the refund choice is kept with the report');
list(, , $text) = body($port, '/account/orders/EG-ONWAY', $c);
eg_ok(strpos($text, 'our team will review it') !== false && strpos($text, 'payment stays held') === false, 'cash buyer is not told a payment is held');
eg_ok(strpos($text, 'Under Review') !== false || strpos($text, 'under review') !== false, 'the order shows it is under review');
list($st, $html) = body($port, '/account/orders?show=returns', $c);
eg_ok(refs($html) === 'EG-ONWAY', 'Returns filter');

echo "Admin\n";
$a = eg_login_as($port, 9);
list($st, $html) = eg_get($port, '/admin/disputes', $a);
eg_ok($st === 200 && strpos($html, 'I waited all day at home.') !== false && strpos($html, '0911000002') !== false, 'the whole report and the phone');
$atok = preg_match('#name="_token" value="([^"]+)"#', $html, $m) ? $m[1] : '';
eg_post($port, '/admin/disputes/close', array('_token' => $atok, 'id' => 1, 'note' => 'Called, delivered.'), $a);
eg_ok($db->query('SELECT status FROM disputes WHERE id=1')->fetchColumn() === 'resolved', 'a cash report can be closed');
list($st) = eg_get($port, '/admin/disputes', $c);
eg_ok($st !== 200, 'a buyer cannot open it');

echo "Amharic\n";
$am = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/am.json'), true);
$en = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/en.json'), true);
foreach (array('o.all', 'o.on_way', 'o.delivered', 'o.returns', 'o.track', 'o.buy_again', 'o.details', 'o.step_ordered', 'o.step_packed', 'o.step_door', 'o.at_door', 'o.problem', 'o.reason', 'o.money_back', 'o.days_left', 'o.passed', 'o.refund_from', 'o.sent') as $k) {
    eg_ok(!empty($en[$k]) && !empty($am[$k]), "text $k in English and Amharic");
}

eg_done();
