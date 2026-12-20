<?php
/**
 * Courier rings only after the shop taps Start Preparing (api/lib/shop_first.php, manual_dispatch.php).
 *   php delivery/tests/shop_first_test.php
 * Uses TEMPORARY tables on the throwaway test database (api/.env), so nothing real is touched. SKIP (exit 0) when there is no database.
 */
require_once __DIR__ . '/../api/env_loader.php';
date_default_timezone_set('Africa/Addis_Ababa');
$f = __DIR__ . '/../api/lib/shop_first.php';
if (!file_exists($f)) { echo "FAIL: api/lib/shop_first.php is missing\n"; exit(1); }
$env = etel_parse_env_file(__DIR__ . '/../api/.env');
$e = function ($k, $d = '') use ($env) { return (isset($env[$k]) && $env[$k] !== '') ? $env[$k] : $d; };
try {
    $pdo = new PDO('mysql:host=' . $e('DB_HOST', '127.0.0.1') . ';dbname=' . $e('DB_NAME', 'etel_delivery') . ';charset=utf8mb4',
        $e('DB_USER'), $e('DB_PASS'), array(PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC));
} catch (Exception $ex) { echo "SKIP: no test database (" . $ex->getMessage() . ")\n"; exit(0); }
require_once $f;
require_once __DIR__ . '/../api/lib/manual_dispatch.php';

$bad = array(); $n = 0;
function chk($name, $ok, $info = '') { global $bad, $n; $n++; if (!$ok) $bad[] = $name . ($info !== '' ? ' -> ' . $info : ''); }

foreach (array('pricing_rules', 'service_givers', 'orders', 'order_assignments', 'shop_wait_reminders') as $t) { $pdo->exec("DROP TEMPORARY TABLE IF EXISTS $t"); }
$pdo->exec("CREATE TEMPORARY TABLE pricing_rules (rule_key VARCHAR(60), rule_value VARCHAR(60), description VARCHAR(200))");
$pdo->exec("CREATE TEMPORARY TABLE service_givers (id INT PRIMARY KEY, user_id INT)");
$pdo->exec("CREATE TEMPORARY TABLE orders (id INT PRIMARY KEY, order_code VARCHAR(20), status VARCHAR(20), courier_id INT NULL, order_kind VARCHAR(20) NULL,
    payment_method VARCHAR(20) NULL, payment_status VARCHAR(20) NULL, placed_at DATETIME)");
$pdo->exec("CREATE TEMPORARY TABLE order_assignments (id INT AUTO_INCREMENT PRIMARY KEY, order_id INT, service_giver_id INT, status VARCHAR(30))");
$pdo->exec("INSERT INTO service_givers VALUES (1, 0)");

// 1. the pure rule
chk('shop order, shop has not started: blocked', etel_shop_first_blocks('delivery', 1, 'pending') === true);
chk('shop order, status empty (old data): blocked', etel_shop_first_blocks('delivery', 1, '') === true && etel_shop_first_blocks('delivery', 1, null) === true);
chk('shop order, shop is preparing: free', etel_shop_first_blocks('delivery', 1, 'preparing') === false);
chk('shop order, shop marked ready: free', etel_shop_first_blocks('delivery', 1, 'accepted') === false);
chk('package: never blocked', etel_shop_first_blocks('package', 0, 'pending') === false);
chk('order with no shop: never blocked', etel_shop_first_blocks('delivery', 0, 'pending') === false);

// 2. the switch (missing row = on; 0 = off)
chk('rule is ON when there is no setting', etel_shop_first_on($pdo) === true);
chk('job list hides pending shop orders when on', strpos(etel_shop_first_statuses($pdo), "'pending'") === false && strpos(etel_shop_first_statuses($pdo), "'preparing'") !== false);
$pdo->exec("INSERT INTO pricing_rules VALUES ('courier_after_shop', '0', 'x')");
chk('rule is OFF when the admin sets 0', etel_shop_first_on($pdo) === false);
chk('job list shows pending again when off (old way)', strpos(etel_shop_first_statuses($pdo), "'pending'") !== false);
$pdo->exec("UPDATE pricing_rules SET rule_value = '1'");
chk('rule is ON again with 1', etel_shop_first_on($pdo) === true);

// 3. waiting check on real rows
$pdo->exec("INSERT INTO orders VALUES (10, 'E10', 'pending', NULL, 'delivery', 'cash', 'unpaid', NOW())");
$pdo->exec("INSERT INTO order_assignments (order_id, service_giver_id, status) VALUES (10, 1, 'pending')");
chk('order 10: waiting for the shop', etel_shop_first_waiting($pdo, 10) === true);
$pdo->exec("UPDATE order_assignments SET status = 'preparing' WHERE order_id = 10");
chk('order 10: after Start Preparing it is not waiting', etel_shop_first_waiting($pdo, 10) === false);
$pdo->exec("INSERT INTO orders VALUES (11, 'E11', 'pending', NULL, 'package', 'cash', 'unpaid', NOW())");
chk('package 11 (no shop): not waiting', etel_shop_first_waiting($pdo, 11) === false);

// 4. the shop reminders (5 minutes, then 10), once each
$pdo->exec("INSERT INTO orders VALUES (20, 'E20', 'pending', NULL, 'delivery', 'cash', 'unpaid', DATE_SUB(NOW(), INTERVAL 2 MINUTE))");
$pdo->exec("INSERT INTO order_assignments (order_id, service_giver_id, status) VALUES (20, 1, 'pending')");
$pdo->exec("INSERT INTO orders VALUES (21, 'E21', 'pending', NULL, 'delivery', 'cash', 'unpaid', DATE_SUB(NOW(), INTERVAL 6 MINUTE))");
$pdo->exec("INSERT INTO order_assignments (order_id, service_giver_id, status) VALUES (21, 1, 'pending')");
$pdo->exec("INSERT INTO orders VALUES (22, 'E22', 'pending', NULL, 'delivery', 'cash', 'unpaid', DATE_SUB(NOW(), INTERVAL 12 MINUTE))");
$pdo->exec("INSERT INTO order_assignments (order_id, service_giver_id, status) VALUES (22, 1, 'pending')");
$pdo->exec("INSERT INTO orders VALUES (23, 'E23', 'pending', NULL, 'delivery', 'cash', 'unpaid', DATE_SUB(NOW(), INTERVAL 30 MINUTE))");
$pdo->exec("INSERT INTO order_assignments (order_id, service_giver_id, status) VALUES (23, 1, 'preparing')");
etel_shopwait_sweep($pdo, true);
$rows = $pdo->query("SELECT order_id, stage FROM shop_wait_reminders ORDER BY order_id")->fetchAll();
$got = array(); foreach ($rows as $r) $got[$r['order_id']] = (int)$r['stage'];
chk('2 minutes old: no reminder yet', !isset($got[20]), json_encode($got));
chk('6 minutes old: first reminder', isset($got[21]) && $got[21] === 1, json_encode($got));
chk('12 minutes old: second reminder', isset($got[22]) && $got[22] === 2, json_encode($got));
chk('shop already preparing: no reminder', !isset($got[23]), json_encode($got));
$c1 = count($rows); etel_shopwait_sweep($pdo, true);
chk('a second sweep sends nothing twice', intval($pdo->query("SELECT COUNT(*) FROM shop_wait_reminders")->fetchColumn()) === $c1);

// 5. the admin Dispatch board
chk('board: shop waiting 4 min: nothing yet', etel_dispatch_need(array('status' => 'pending', 'courier_id' => null, 'age_min' => 4, 'shop_waiting' => true, 'shop_alert_min' => 10)) === '');
chk('board: shop waiting 11 min: Shop has not started', etel_dispatch_need(array('status' => 'pending', 'courier_id' => null, 'age_min' => 11, 'shop_waiting' => true, 'shop_alert_min' => 10)) === 'shop_waiting');
chk('board: shop started, no courier: still No courier yet', etel_dispatch_need(array('status' => 'pending', 'courier_id' => null, 'age_min' => 4)) === 'no_courier');

if ($bad) { echo "FAIL: " . count($bad) . " of $n checks\n  - " . implode("\n  - ", $bad) . "\n"; exit(1); }
echo "OK: $n checks\n";
