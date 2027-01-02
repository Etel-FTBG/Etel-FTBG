<?php
// A new shop order alerts the shop at once, once (api/lib/shop_alert.php). The sender is a stand-in: no network.
// Throwaway test database only (api/.env). Exits 0 on pass, 1 on failure, 0 with SKIP when there is no database.
require_once __DIR__ . '/../api/env_loader.php';
$env = etel_parse_env_file(__DIR__ . '/../api/.env');
$e = function ($k, $d = '') use ($env) { return (isset($env[$k]) && $env[$k] !== '') ? $env[$k] : $d; };
try {
    $pdo = new PDO('mysql:host=' . $e('DB_HOST', '127.0.0.1') . ';dbname=' . $e('DB_NAME', 'etel_delivery') . ';charset=utf8mb4',
        $e('DB_USER'), $e('DB_PASS'), array(PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC));
} catch (Exception $ex) { echo "SKIP: no test database (" . $ex->getMessage() . ")\n"; exit(0); }
if (!is_file(__DIR__ . '/../api/lib/shop_alert.php')) { echo "FAIL: api/lib/shop_alert.php is missing\n"; exit(1); }
require_once __DIR__ . '/../api/lib/shop_alert.php';
require_once __DIR__ . '/../api/lib/package_orders.php';
etel_package_ensure_schema($pdo);

$fails = 0; $done = false;
register_shutdown_function(function () { global $done; if (!$done) { echo "FAILED: the test stopped before it finished\n"; exit(1); } });
function check($name, $cond, $d = null) { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . ($cond || $d === null ? '' : '  -> ' . json_encode($d)) . "\n"; if (!$cond) $fails++; }

$pdo->exec('SET FOREIGN_KEY_CHECKS=0');
$tag = 'SA' . (time() % 1000000);
$owner = 910000 + (time() % 80000); $staff = $owner + 1; $gone = $owner + 2;
$pdo->prepare("INSERT INTO service_givers (user_id, business_name, service_giver_code) VALUES (?, ?, ?)")->execute(array($owner, $tag, $tag));
$shop = intval($pdo->lastInsertId());
$pdo->exec("CREATE TABLE IF NOT EXISTS sg_staff (id INT AUTO_INCREMENT PRIMARY KEY, service_giver_id INT NOT NULL, user_id INT NOT NULL, active TINYINT NOT NULL DEFAULT 1)");
foreach (array(array($staff, 1), array($gone, 0)) as $s) $pdo->prepare('INSERT INTO sg_staff (service_giver_id, user_id, active) VALUES (?, ?, ?)')->execute(array($shop, $s[0], $s[1]));
$order = function ($code, $extra = array(), $asg = 'pending') use ($pdo, $shop) {
    $row = array_merge(array('order_code' => $code, 'customer_id' => 1, 'status' => 'pending', 'payment_method' => 'cash', 'payment_status' => 'pending'), $extra);
    $pdo->prepare('INSERT INTO orders (' . implode(',', array_keys($row)) . ') VALUES (' . implode(',', array_fill(0, count($row), '?')) . ')')->execute(array_values($row));
    $id = intval($pdo->lastInsertId());
    $pdo->prepare('DELETE FROM order_assignments WHERE order_id = ?')->execute(array($id));
    if ($asg !== null) $pdo->prepare('INSERT INTO order_assignments (order_id, service_giver_id, status, assigned_at) VALUES (?, ?, ?, NOW())')->execute(array($id, $shop, $asg));
    return $id;
};
$sent = array();
$send = function ($pdo, $uid, $title, $body, $data) use (&$sent) { $sent[] = array($uid, $title, $body, $data); };

$a = $order($tag . 'A');
$pdo->exec("DELETE FROM order_push_log WHERE order_id = $a");
etel_notify_shop_new_order($pdo, $a, $send);
$to = array(); foreach ($sent as $s) $to[] = $s[0];
check('the shop owner and active staff are told, not removed staff', $to === array($owner, $staff), $to);
check('it is a new-shop-order alert that opens the shop page', $sent && $sent[0][3]['type'] === 'new_shop_order' && $sent[0][3]['order_id'] === $a && $sent[0][3]['url'] === '/delivery/servicegiver.html', $sent);
check('it names the order', $sent && strpos($sent[0][2], $tag . 'A') !== false);
etel_notify_shop_new_order($pdo, $a, $send);
check('asked again (a second courier search): not told twice', count($sent) === 2, count($sent));

$quiet = array(
    'an unpaid Chapa order waits for the payment' => $order($tag . 'B', array('payment_method' => 'chapa')),
    'a cancelled order' => $order($tag . 'C', array('status' => 'cancelled')),
    'an order the shop already accepted' => $order($tag . 'D', array(), 'accepted'),
    'a package (no shop)' => $order($tag . 'E', array('order_kind' => 'package'), null),
);
foreach ($quiet as $name => $id) { $pdo->exec("DELETE FROM order_push_log WHERE order_id = $id"); $n = count($sent); etel_notify_shop_new_order($pdo, $id, $send); check($name . ': no alert', count($sent) === $n); }
$paid = $quiet['an unpaid Chapa order waits for the payment'];
$pdo->exec("UPDATE orders SET payment_status = 'paid' WHERE id = $paid");
$n = count($sent); etel_notify_shop_new_order($pdo, $paid, $send);
check('once Chapa is paid the shop is told', count($sent) === $n + 2);
check('the courier search tells the shop', strpos(file_get_contents(__DIR__ . '/../api/lib/order_dispatch.php'), 'etel_notify_shop_new_order($pdo, $order_id)') !== false);

$pdo->exec("DELETE FROM sg_staff WHERE service_giver_id = $shop");
$pdo->exec("DELETE FROM service_givers WHERE id = $shop");
$pdo->exec("DELETE a FROM order_assignments a JOIN orders o ON o.id = a.order_id WHERE o.order_code LIKE '$tag%'");
$pdo->exec("DELETE FROM orders WHERE order_code LIKE '$tag%'");
$done = true;
echo $fails ? "\n$fails FAILED\n" : "\nall passed\n"; exit($fails ? 1 : 0);
