<?php
// Road directions for the courier's own delivery (api/lib/courier_route.php). Google is a stand-in here: no network, no real key.
// Throwaway test database only (api/.env). Exits 0 on pass, 1 on failure, 0 with SKIP when there is no database.
require_once __DIR__ . '/../api/env_loader.php';
$env = etel_parse_env_file(__DIR__ . '/../api/.env');
$e = function ($k, $d = '') use ($env) { return (isset($env[$k]) && $env[$k] !== '') ? $env[$k] : $d; };
try {
    $pdo = new PDO('mysql:host=' . $e('DB_HOST', '127.0.0.1') . ';dbname=' . $e('DB_NAME', 'etel_delivery') . ';charset=utf8mb4',
        $e('DB_USER'), $e('DB_PASS'), array(PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC));
} catch (Exception $ex) { echo "SKIP: no test database (" . $ex->getMessage() . ")\n"; exit(0); }
if (!defined('APP_VER')) define('APP_VER', 'route-test');
if (!is_file(__DIR__ . '/../api/lib/courier_route.php')) { echo "FAIL: api/lib/courier_route.php is missing\n"; exit(1); }
require_once __DIR__ . '/../api/lib/courier_route.php';
require_once __DIR__ . '/../api/lib/package_orders.php';
etel_package_ensure_schema($pdo);

$fails = 0; $done = false;
register_shutdown_function(function () { global $done; if (!$done) { echo "FAILED: the test stopped before it finished\n"; exit(1); } });
function check($name, $cond, $d = null) { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . ($cond || $d === null ? '' : '  -> ' . json_encode($d)) . "\n"; if (!$cond) $fails++; }

$pdo->exec('SET FOREIGN_KEY_CHECKS=0');
foreach (array('lat', 'lng') as $c) { try { $pdo->exec("ALTER TABLE service_givers ADD COLUMN $c DECIMAL(10,7) NULL"); } catch (Exception $x) {} }
foreach (array('delivery_lat', 'delivery_lng') as $c) { try { $pdo->exec("ALTER TABLE orders ADD COLUMN $c DECIMAL(10,7) NULL"); } catch (Exception $x) {} }
$tag = 'CR' . (time() % 1000000); $me = 920000 + (time() % 70000);
$pdo->prepare("INSERT INTO service_givers (user_id, business_name, service_giver_code, lat, lng) VALUES (?, ?, ?, 7.0650, 38.4790)")->execute(array($me, $tag, $tag));
$shop = intval($pdo->lastInsertId());
$order = function ($code, $extra) use ($pdo, $shop, $me) {
    $row = array_merge(array('order_code' => $code, 'customer_id' => 1, 'courier_id' => $me, 'status' => 'assigned', 'delivery_lat' => 7.0480, 'delivery_lng' => 38.4950), $extra);
    $pdo->prepare('INSERT INTO orders (' . implode(',', array_keys($row)) . ') VALUES (' . implode(',', array_fill(0, count($row), '?')) . ')')->execute(array_values($row));
    $id = intval($pdo->lastInsertId());
    if (empty($row['order_kind'])) $pdo->prepare("INSERT INTO order_assignments (order_id, service_giver_id, status, assigned_at) VALUES (?, ?, 'accepted', NOW())")->execute(array($id, $shop));
    return $id;
};
$a = $order($tag . 'A', array());
etel_route_ensure_schema($pdo);
$pdo->exec("DELETE FROM order_route_asks"); $pdo->exec("DELETE FROM ride_route_months");
$sent = array();
$google = function ($body, $key) use (&$sent) {
    $sent[] = array($body, $key);
    return array(200, json_encode(array('routes' => array(array('distanceMeters' => 1200, 'duration' => '200s', 'polyline' => array('encodedPolyline' => '_p~iF~ps|U_ulLnnqC'), 'legs' => array())))));
};
$here = array('lat' => 7.05, 'lng' => 38.49);
$ask = function ($id, $key = 'test-key', $now = 1000000, $body = null) use ($pdo, $me, $google, $here) { return etel_courier_route($pdo, $me, ($body === null ? $here : $body) + array('order_id' => $id), $key, $google, $now); };
$dest = function () use (&$sent) { return $sent[count($sent) - 1][0]['destination']['location']['latLng']; };

$r = $ask($a, '');
check('no key saved: says so, Google not asked', $r['reason'] === 'off' && !$sent, $r);
$r = $ask($a, 'test-key', 1000000, $here + array('dest_lat' => 1));
check('shop order, not picked up: the road goes to the shop, not where the phone says', $r['route'] && $r['route']['leg'] === 'pickup' && abs($dest()['latitude'] - 7.065) < 1e-6, $r);
check('the key goes only to Google', $sent[0][1] === 'test-key' && strpos(json_encode($r), 'test-key') === false);
$n = count($sent); $r = $ask($a, 'test-key', 1000005);
check('asked again after 5 seconds: wait, Google not asked', $r['reason'] === 'wait' && count($sent) === $n, $r);
$pdo->exec("UPDATE orders SET status='picked_up' WHERE id=$a");
$r = $ask($a, 'test-key', 1000007);
check('picked up: at once to the customer', $r['route'] && $r['route']['leg'] === 'dropoff' && abs($dest()['latitude'] - 7.048) < 1e-6, $r);
$p = $order($tag . 'P', array('order_kind' => 'package', 'pickup_lat' => 7.0111, 'pickup_lng' => 38.5));
$r = $ask($p, 'test-key', 1000100);
check('a package: the road goes to the sender', $r['route'] && abs($dest()['latitude'] - 7.0111) < 1e-6, $r);
$other = $order($tag . 'O', array('courier_id' => $me + 1));
$n = count($sent);
check('another courier\'s order: nothing', $ask($other, 'test-key', 1000200)['reason'] === 'no_trip' && count($sent) === $n);
$gone = $order($tag . 'D', array('status' => 'delivered'));
check('a delivered order: nothing', $ask($gone, 'test-key', 1000200)['reason'] === 'no_trip' && count($sent) === $n);
$blind = $order($tag . 'N', array('delivery_lat' => null, 'delivery_lng' => null, 'status' => 'picked_up'));
check('no place saved: says so, Google not asked', $ask($blind, 'test-key', 1000200)['reason'] === 'no_place' && count($sent) === $n);
check('a bad position is refused', $ask($a, 'test-key', 1000300, array('lat' => 'x', 'lng' => 1))['reason'] === 'no_position');
for ($i = 0; $i < 60; $i++) $r = $ask($a, 'test-key', 1001000 + $i * 20);
check('one delivery can ask only a limited number of times', $r['reason'] === 'limit' && $pdo->query("SELECT n FROM order_route_asks WHERE order_id=$a")->fetchColumn() == ETEL_ROUTE_TRIP_MAX, $r);
check('courier and driver share the month limit', intval($pdo->query("SELECT SUM(n) FROM ride_route_months")->fetchColumn()) === count($sent));

$pdo->exec("DELETE a FROM order_assignments a JOIN orders o ON o.id = a.order_id WHERE o.order_code LIKE '$tag%'");
$pdo->exec("DELETE FROM orders WHERE order_code LIKE '$tag%'");
$pdo->exec("DELETE FROM service_givers WHERE id = $shop");
$done = true;
echo $fails ? "\n$fails FAILED\n" : "\nall passed\n"; exit($fails ? 1 : 0);
