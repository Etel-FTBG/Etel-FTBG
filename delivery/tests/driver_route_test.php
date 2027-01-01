<?php
// Road directions for the driver's own trip (api/lib/driver_route.php). Google is a stand-in here: no network, no real key.
// Throwaway test database only (api/.env). Exits 0 on pass, 1 on failure, 0 with SKIP when there is no database.
require_once __DIR__ . '/../api/env_loader.php';
$env = etel_parse_env_file(__DIR__ . '/../api/.env');
$e = function ($k, $d = '') use ($env) { return (isset($env[$k]) && $env[$k] !== '') ? $env[$k] : $d; };
try {
    $pdo = new PDO('mysql:host=' . $e('DB_HOST', '127.0.0.1') . ';dbname=' . $e('DB_NAME', 'etel_delivery') . ';charset=utf8mb4',
        $e('DB_USER'), $e('DB_PASS'), array(PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC));
} catch (Exception $ex) { echo "SKIP: no test database (" . $ex->getMessage() . ")\n"; exit(0); }
if (!defined('APP_VER')) define('APP_VER', 'route-test');
require_once __DIR__ . '/../api/lib/driver_route.php';

$fails = 0; $done = false;
register_shutdown_function(function () { global $done; if (!$done) { echo "FAILED: the test stopped before it finished\n"; exit(1); } });
function check($name, $cond, $d = null) { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . ($cond || $d === null ? '' : '  -> ' . json_encode($d)) . "\n"; if (!$cond) $fails++; }

$drv = 900000 + (time() % 90000);
$pdo->exec("DELETE FROM rides WHERE driver_id=$drv");
etel_route_ensure_schema($pdo);
$pdo->exec("DELETE FROM ride_route_asks"); $pdo->exec("DELETE FROM ride_route_months");
$sent = array();
$google = function ($body, $key) use (&$sent) {
    $sent[] = array($body, $key);
    return array(200, json_encode(array('routes' => array(array('distanceMeters' => 2510, 'duration' => '431s', 'polyline' => array('encodedPolyline' => '_p~iF~ps|U_ulLnnqC'),
        'legs' => array(array('steps' => array(
            array('distanceMeters' => 400, 'startLocation' => array('latLng' => array('latitude' => 7.05, 'longitude' => 38.49)), 'navigationInstruction' => array('maneuver' => 'DEPART', 'instructions' => 'Head north')),
            array('distanceMeters' => 2110, 'startLocation' => array('latLng' => array('latitude' => 7.054, 'longitude' => 38.49)), 'navigationInstruction' => array('maneuver' => 'TURN_LEFT')))))))))); 
};
$me = array('lat' => 7.05, 'lng' => 38.49);
$ask = function ($body, $key = 'test-key', $now = 1000000, $fetch = null) use ($pdo, $drv, $google) { return etel_driver_route($pdo, $drv, $body, $key, $fetch ? $fetch : $google, $now); };

$r = $ask($me);
check('no trip: no road, Google not asked', $r['route'] === null && $r['reason'] === 'no_trip' && !$sent, $r);

$pdo->prepare("INSERT INTO rides (passenger_id, driver_id, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng, status, created_at) VALUES (1,?,7.061,38.476,7.048,38.495,'accepted',NOW())")->execute(array($drv));
$ride = intval($pdo->lastInsertId());
$r = $ask($me, '');
check('no key saved: says so, Google not asked', $r['route'] === null && $r['reason'] === 'off' && !$sent, $r);

$r = $ask($me + array('dest_lat' => 1, 'dest_lng' => 1));
check('accepted: the road goes to the pickup of the ride, not where the phone says', $r['route'] && $r['route']['leg'] === 'pickup' && abs($sent[0][0]['destination']['location']['latLng']['latitude'] - 7.061) < 1e-6, $r);
check('the key goes only to Google', $sent[0][1] === 'test-key' && strpos(json_encode($r), 'test-key') === false);
check('a car road, no live traffic (the cheaper kind)', $sent[0][0]['travelMode'] === 'DRIVE' && !isset($sent[0][0]['routingPreference']));
check('km, minutes, line and turns', $r['route']['km'] == 2.51 && $r['route']['min'] === 8 && $r['route']['line'] === '_p~iF~ps|U_ulLnnqC' && count($r['route']['steps']) === 2 && $r['route']['steps'][1]['turn'] === 'TURN_LEFT' && $r['route']['steps'][1]['lat'] == 7.054, $r['route']);

$n = count($sent); $r = $ask($me, 'test-key', 1000005);
check('asked again after 5 seconds: wait, Google not asked', $r['reason'] === 'wait' && count($sent) === $n, $r);

$pdo->exec("UPDATE rides SET status='in_progress' WHERE id=$ride");
$r = $ask($me, 'test-key', 1000007);
check('started: at once to the drop-off', $r['route'] && $r['route']['leg'] === 'dropoff' && abs($sent[count($sent) - 1][0]['destination']['location']['latLng']['latitude'] - 7.048) < 1e-6, $r);

foreach (array(array('lat' => 91, 'lng' => 38), array('lat' => 'x', 'lng' => 38), array()) as $bad) { $r = $ask($bad, 'test-key', 1000100); check('a bad position is refused', $r['reason'] === 'no_position', $r); }

$r = $ask($me, 'test-key', 1000200, function () { return array(403, '{"error":{"message":"API key not valid"}}'); });
check('Google refuses: no road, no error text to the phone', $r['route'] === null && $r['reason'] === 'failed' && strpos(json_encode($r), 'key') === false, $r);

for ($i = 0; $i < 60; $i++) $r = $ask($me, 'test-key', 1001000 + $i * 20);
check('one trip can ask only a limited number of times', $r['reason'] === 'limit' && $pdo->query("SELECT n FROM ride_route_asks WHERE ride_id=$ride")->fetchColumn() == ETEL_ROUTE_TRIP_MAX, $r);
$pdo->exec("DELETE FROM ride_route_asks");
$pdo->exec("UPDATE ride_route_months SET n=" . ETEL_ROUTE_MONTH_MAX);
$n = count($sent); $r = $ask($me, 'test-key', 1009000);
check('the month limit stops paid asks', $r['reason'] === 'limit' && count($sent) === $n, $r);
$pdo->exec("DELETE FROM ride_route_months");

$pdo->exec("UPDATE rides SET dropoff_lat=NULL, dropoff_lng=NULL WHERE id=$ride");
$r = $ask($me, 'test-key', 1010000);
check('a trip without a drop-off has no road', $r['reason'] === 'no_place', $r);
$pdo->exec("UPDATE rides SET status='completed' WHERE id=$ride");
check('a finished trip: nothing', $ask($me, 'test-key', 1011000)['reason'] === 'no_trip');

$pdo->exec("DELETE FROM rides WHERE driver_id=$drv"); $pdo->exec("DELETE FROM ride_route_asks"); $pdo->exec("DELETE FROM ride_route_months");
$done = true;
echo $fails ? "\nFAILED: $fails\n" : "\nALL PASS\n";
exit($fails ? 1 : 0);
