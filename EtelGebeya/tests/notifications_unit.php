<?php
// Gebeya notification centre: rules and storage on SQLite, plus source wiring checks.
$P = 0; $F = 0;
function t($ok, $name) { global $P, $F; if ($ok) { $P++; } else { $F++; echo "FAIL: $name\n"; } }
require __DIR__ . '/../api/staff_demo.php';
require __DIR__ . '/../api/notifications.php';

$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
$pdo->exec("CREATE TABLE disputes (id INTEGER PRIMARY KEY, status TEXT)");
$pdo->exec("CREATE TABLE orders (id INTEGER PRIMARY KEY, status TEXT, created_at TEXT)");
$pdo->exec("CREATE TABLE vendor_payouts (id INTEGER PRIMARY KEY, status TEXT)");   // the fallback table name
$pdo->exec("CREATE TABLE sellers (id INTEGER PRIMARY KEY, status TEXT)");
$pdo->exec("CREATE TABLE products (id INTEGER PRIMARY KEY, status TEXT, stock_qty INT, low_stock_alert INT)");
$pdo->exec("CREATE TABLE reviews (id INTEGER PRIMARY KEY, status TEXT)");
$pdo->exec("CREATE TABLE settings (key_name TEXT PRIMARY KEY, value TEXT)");
$old = date('Y-m-d H:i:s', time() - 3 * 86400); $new = date('Y-m-d H:i:s');
$pdo->exec("INSERT INTO disputes (status) VALUES ('open'),('open'),('closed')");
$pdo->exec("INSERT INTO orders (status, created_at) VALUES ('pending','$old'),('pending','$new'),('delivered','$old')");
$pdo->exec("INSERT INTO vendor_payouts (status) VALUES ('pending')");
$pdo->exec("INSERT INTO sellers (status) VALUES ('pending'),('active')");
$pdo->exec("INSERT INTO products (status, stock_qty, low_stock_alert) VALUES ('pending',9,5),('active',2,5),('active',50,5)");
$pdo->exec("INSERT INTO reviews (status) VALUES ('pending'),('pending'),('pending')");

$all = array('*');
$c = eg_notif_counts($pdo, $all);
t($c['disputes_open'] === 2, 'disputes counted');
t($c['orders_late'] === 1, 'only old pending orders');
t($c['payouts_pending'] === 1, 'payouts fall back to vendor_payouts');
t($c['vendors_pending'] === 1 && $c['products_pending'] === 1 && $c['reviews_pending'] === 3, 'other counts');
t($c['low_stock'] === 1, 'low stock counted');

$only = eg_notif_counts($pdo, array('support.view'));
t(isset($only['disputes_open']) && isset($only['reviews_pending']) && !isset($only['orders_late']) && !isset($only['payouts_pending']), 'only the capabilities of the person');
t(eg_notif_counts($pdo, array()) === array(), 'no capability, no items');

$items = eg_notif_build($c, true, false, array());
t($items[0]['level'] === 'critical' && $items[1]['level'] === 'critical', 'critical first');
t(count($items) === 7, 'seven items');
t(strpos($items[0]['text'], '2 open dispute') === 0, 'text has the number');
t(eg_notif_build(array('disputes_open' => 0), true, false, array()) === array(), 'zero count hides the item');

$tp = eg_notif_build(array(), true, true, array());
t(count($tp) === 1 && $tp[0]['key'] === 'test_period' && $tp[0]['level'] === 'critical', 'test period item for owner');
t(eg_notif_build(array(), false, true, array()) === array(), 'no test period item for others');

// read marks
$reads = array('disputes_open' => 2);
$i2 = eg_notif_build($c, false, false, $reads);
$d = array_values(array_filter($i2, function ($x) { return $x['key'] === 'disputes_open'; }))[0];
t($d['unread'] === false, 'read item is not unread');
$c2 = $c; $c2['disputes_open'] = 3;
$d = array_values(array_filter(eg_notif_build($c2, false, false, $reads), function ($x) { return $x['key'] === 'disputes_open'; }))[0];
t($d['unread'] === true, 'unread again when the count grows');

$L = eg_notif_list($pdo, $all, 5);
t($L['unread'] === 7 && $L['critical_unread'] === 2, 'all unread at first');
eg_notif_mark($pdo, 5, 'disputes_open', $L['items']);
$L2 = eg_notif_list($pdo, $all, 5);
t($L2['unread'] === 6 && $L2['critical_unread'] === 1, 'one marked read');
t(eg_notif_list($pdo, $all, 6)['unread'] === 7, 'read marks are per person');
eg_notif_mark($pdo, 5, 'all', $L2['items']);
t(eg_notif_list($pdo, $all, 5)['unread'] === 0, 'mark all');
$pdo->exec("INSERT INTO disputes (status) VALUES ('open')");
t(eg_notif_list($pdo, $all, 5)['unread'] === 1, 'new dispute is unread again');
eg_staff_set_test($pdo, true);
t(eg_notif_list($pdo, $all, 5)['unread'] === 2, 'test period ON shows for owner');
t(eg_notif_list($pdo, array('orders.view'), 5)['unread'] === 0, 'not for others');

// wiring
$adm = file_get_contents(__DIR__ . '/../api/admin.php');
t(strpos($adm, "'notifications_mark'") !== false && strpos($adm, 'eg_notif_api') !== false, 'admin.php dispatches the bell');
$h = file_get_contents(__DIR__ . '/../admin.html');
t(strpos($h, 'id="eg-bell"') !== false && strpos($h, 'admin-notifications.js') !== false && strpos($h, 'panel-notifications') !== false, 'admin.html has the bell and page');
t(strpos($h, 'onclick="loadBadges()" title="Refresh badges"') === false, 'old refresh-only bell replaced');
t(!preg_match('/[^\x00-\x7F]/', file_get_contents(__DIR__ . '/../api/notifications.php')), 'ASCII');
echo "passed $P, failed $F\n"; exit($F ? 1 : 0);
