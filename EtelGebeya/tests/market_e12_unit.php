<?php
/**
 * E12: the admin pages in the new look, and two crashes fixed.
 *  - Payments crashed ("Cannot use object of type Closure as array");
 *  - Users asked for a "role" column that the live users table does not have;
 *  - bottom tabs on phones, no gradients, the same actions and forms.
 *
 * Run: php EtelGebeya/tests/market_e12_unit.php
 */
require __DIR__ . '/lib/harness.php';

$seed = eg_seed_live_like() . "
CREATE TABLE user_roles (user_id INTEGER, role TEXT, granted_at TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, order_ref TEXT, user_id INTEGER, status TEXT, payment_status TEXT, payment_method TEXT, total_amount REAL, delivery_name TEXT, created_at TEXT);
CREATE TABLE order_items (id INTEGER PRIMARY KEY, order_id INTEGER, product_id INTEGER, seller_id INTEGER, total_price REAL, status TEXT);
INSERT INTO users (id,full_name,email,status) VALUES (9,'Admin User','admin@example.test','active');
INSERT INTO user_roles (user_id,role) VALUES (9,'admin'),(1,'vendor');
INSERT INTO orders (id,order_ref,user_id,status,payment_status,payment_method,total_amount,delivery_name,created_at) VALUES (1,'EG-PAY',9,'new','pending','cash',500,'Buyer','2026-12-01 10:00:00');
";
list($proc, $port) = eg_start($seed);
$c = eg_login_as($port, 9);

echo "The two crashes\n";
list($st, $html) = eg_get($port, '/admin/payments', $c);
eg_ok($st === 200 && strpos($html, 'EG-PAY') !== false && strpos($html, '/admin/payments/mark-paid') !== false, 'Payments opens with the order and its "Mark paid" button');
list($st, $html) = eg_get($port, '/admin/users', $c);
$text = eg_text($html);
eg_ok($st === 200 && strpos($text, 'Admin User') !== false, 'Users opens');
eg_ok(preg_match('#badge-admin">Admin<#', $html) === 1 && preg_match('#badge-vendor">Vendor<#', $html) === 1, 'with each person\'s role');

echo "New look\n";
list($st, $html) = eg_get($port, '/admin/categories', $c);
eg_ok($st === 200 && preg_match('#css/market-e11\.css\?v=\d#', $html) === 1 && preg_match('#css/market-e12\.css\?v=\d#', $html) === 1, 'admin loads the panel styles');
eg_ok(preg_match('#<body class="eg-seller eg-admin">#', $html) === 1, 'marked as the admin panel');
eg_ok(preg_match('#<nav class="v-tabs"#', $html) === 1 && strpos($html, '/admin/vendors"') !== false, 'bottom tabs for the admin');
eg_ok(substr_count($html, '/admin/disputes"') >= 2, 'the other pages are in the Menu');
$bad = array();
foreach (glob(eg_root() . '/app/Views/admin-panel/*.php') as $f) if (preg_match('/linear-gradient|radial-gradient/', file_get_contents($f))) $bad[] = basename($f);
eg_ok(!$bad, 'no gradient in the admin pages ' . implode(',', $bad));
list(, $html) = eg_get($port, '/vendor-panel', eg_login_as($port, 1));
eg_ok(strpos($html, 'market-e12.css') === false && preg_match('#<body class="eg-seller">#', $html) === 1, 'the seller panel is not changed');

eg_done();
