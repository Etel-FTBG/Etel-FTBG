<?php
/**
 * E6 of the approved look: Cart and checkout (G6). Look only, plus one decided change:
 *  - ETEL Pay (with buyer protection) shows only "Coming soon" and the server refuses it;
 *  - Cash on Delivery is first; items are grouped by shop; supplier items say so with their days;
 *  - every checkout field and the order itself are unchanged; no emoji; no gradient.
 *
 * Run: php EtelGebeya/tests/market_e6_unit.php
 */
require __DIR__ . '/lib/harness.php';

$seed = eg_seed_live_like() . "
CREATE TABLE user_roles (user_id INTEGER, role TEXT, granted_at TEXT);
CREATE TABLE user_addresses (id INTEGER PRIMARY KEY, user_id INTEGER, label TEXT, full_name TEXT, phone TEXT, city TEXT, sub_city TEXT, wereda TEXT, address_detail TEXT, is_default INTEGER);
CREATE TABLE orders (id INTEGER PRIMARY KEY, order_ref TEXT, user_id INTEGER, total_amount REAL, payment_method TEXT, payment_status TEXT, status TEXT, created_at TEXT);
INSERT INTO users (id,full_name,email,phone,status) VALUES (5,'Buyer One','buyer@example.test','0911000002','active');
INSERT INTO users (id,full_name,email,status) VALUES (2,'Other','other@example.test','active');
INSERT INTO sellers (id,user_id,store_name,store_slug,phone,city,status) VALUES (2,2,'Tabor Fashion','tabor','0922000000','Hawassa','active');
INSERT INTO products (id,seller_id,category_id,name_en,slug,price,stock_qty,status,is_dropship,dropship_lead_days_min,dropship_lead_days_max) VALUES (2,2,2,'sweatshirt','sweatshirt',1450,5,'active',1,3,7);
";
list($proc, $port) = eg_start($seed, array('EG_CBE_ACCOUNT' => '', 'EG_TELEBIRR_SHORT_CODE' => '', 'EG_CHAPA_SECRET' => '', 'EG_ETELPAY_CHECKOUT' => ''));

echo "Empty cart\n";
$c = eg_login_as($port, 5);
list($st, $html) = eg_get($port, '/cart', $c);
eg_ok($st === 200 && strpos($html, 'class="c-empty"') !== false, 'a clean empty cart');

list(, $html) = eg_get($port, '/product/iphone-x', $c);
$tok = preg_match('#name="_token" value="([^"]+)"#', $html, $m) ? $m[1] : '';
foreach (array(1, 2) as $id) eg_post($port, '/cart/add', array('_token' => $tok, 'product_id' => $id, 'qty' => 1), $c);

echo "Cart\n";
list(, $html) = eg_get($port, '/cart', $c);
eg_ok(preg_match('#css/market-e6\.css\?v=\d#', $html) === 1, 'loads market-e6.css');
eg_ok(substr_count($html, 'class="c-shop"') === 2, 'items grouped by shop');
eg_ok(strpos(eg_text($html), 'From a supplier') !== false && strpos(eg_text($html), 'Arrives in 3-7 days') !== false, 'the supplier item says so');
eg_ok(strpos($html, 'id="qty-1"') !== false && strpos($html, 'id="row-2"') !== false && strpos($html, 'ETB 1,450.00') !== false, 'quantity boxes and prices in ETB');

echo "Checkout\n";
list($st, $html) = eg_get($port, '/checkout', $c);
$main = substr($html, (int)strpos($html, '<main'), (int)strpos($html, '<footer') - (int)strpos($html, '<main'));
eg_ok($st === 200 && preg_match('#css/market-e6\.css\?v=\d#', $html) === 1, 'opens with market-e6.css');
foreach (array('full_name', 'phone', 'city', 'address', 'notes', 'delivery_lat', 'delivery_lng', 'payment', 'coupon_code', 'wallet_escrow_refs', 'wallet_shipping_tx_ref', '_token') as $f) {
    eg_ok(strpos($main, 'name="' . $f . '"') !== false, "field $f is still there");
}
preg_match_all('#<input type="radio" name="payment"[^>]*value="([a-z_]+)"([^>]*)>#s', $main, $r, PREG_SET_ORDER);
eg_ok(isset($r[0]) && $r[0][1] === 'cod' && strpos($r[0][2], 'checked') !== false, 'Cash on Delivery is first and chosen');
$wallet = '';
foreach ($r as $x) if ($x[1] === 'etel_pay') $wallet = $x[2];
eg_ok(strpos($wallet, 'disabled') !== false, 'ETEL Pay cannot be chosen');
eg_ok(strpos(eg_text($main), 'Coming soon') !== false, 'it says Coming soon');
eg_ok(substr_count($main, 'class="c-shop"') === 2 && strpos(eg_text($main), 'Arrives in 3-7 days') !== false, 'items by shop, supplier days');
eg_ok(preg_match('/[\x{1F300}-\x{1FAFF}]/u', $main) === 0, 'no emoji');
eg_ok(strpos($main, 'linear-gradient') === false, 'no gradient');
eg_ok(substr_count($main, 'class="c-main"') === 1, 'one gold main button');

echo "The server\n";
$post = array('_token' => $tok, 'payment' => 'etel_pay', 'full_name' => 'Buyer One', 'phone' => '0911000002', 'city' => 'Hawassa', 'address' => 'Piassa');
list($st, , $h) = eg_post($port, '/checkout/place', $post, $c);
list(, $html) = eg_get($port, '/checkout', $c);
eg_ok($st === 302 && strpos(eg_text($html), 'ETEL Pay is coming soon') !== false, 'a forged ETEL Pay order is refused');
$db = new PDO('sqlite:' . eg_root() . '/storage/database.sqlite');
eg_ok((int)$db->query('SELECT COUNT(*) FROM orders')->fetchColumn() === 0, 'no order is made');
list(, $html) = eg_get($port, '/', $c);
eg_ok(strpos(eg_text($html), 'ETEL Pay wallet (coming soon)') !== false, 'the footer says coming soon');

echo "Amharic\n";
$am = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/am.json'), true);
$en = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/en.json'), true);
foreach (array('pay.soon', 'pay.wallet_soon', 'pay.wallet_refused', 'cart.sold_by', 'checkout.courier', 'checkout.courier_note', 'cart.delivery_estimate') as $k) {
    eg_ok(!empty($en[$k]) && !empty($am[$k]), "text $k in English and Amharic");
}

eg_done();
