<?php
// ============================================================
// Street Hail by driver code (rules in api/lib/ride_hail_link.php).
//   driver_hail_code   {}                                 the driver's own short code (made on first ask) and the sticker link
//   ride_hail_link     { code, km?, lat, lng }            a rider links a trip with the driver who owns the code (km 0 or missing = open meter)
// ============================================================
if (!defined('APP_VER')) { http_response_code(403); exit; }
require_once __DIR__ . '/../push.php';
require_once __DIR__ . '/../lib/ride_hail_link.php';

$pdo = db();
$u = require_auth($pdo);
$uid = intval($u['id']);

try {
switch ($action) {

case 'driver_hail_code': {
    require_once __DIR__ . '/../lib/ride_fare.php';
    $s = $pdo->prepare("SELECT onboarded FROM ride_drivers WHERE user_id=?");
    $s->execute(array($uid));
    $row = $s->fetch();
    if (!$row || intval($row['onboarded']) !== 1) fail('Finish your driver verification first. Then you get your driver code.', 403);
    $code = etel_hail_driver_code($pdo, $uid);
    if ($code === '') fail('Could not make your driver code. Try again.', 500);
    ok(array('code' => $code, 'link' => 'https://ride.etel.et/?hail=' . $code));
    break;
}

case 'ride_hail_link': {
    /* Wrong codes are counted inside etel_hail_link(); this budget is for every try, right or wrong. */
    rate_limit_check($pdo, 'hailcode:' . $uid, 8, 3600, 3600);
    rate_limit_check($pdo, 'hailtry:' . $uid, 30, 3600, 3600);
    rate_limit_fail($pdo, 'hailtry:' . $uid);
    $km  = isset($body['km']) ? floatval($body['km']) : 0;
    $lat = isset($body['lat']) && is_numeric($body['lat']) ? floatval($body['lat']) : null;
    $lng = isset($body['lng']) && is_numeric($body['lng']) ? floatval($body['lng']) : null;
    $res = etel_hail_link($pdo, $uid, isset($body['code']) ? $body['code'] : '', $km, $lat, $lng);
    ok($res);
    break;
}

default:
    fail('Unknown action', 404);
}
} catch (PDOException $e) {
    error_log('[ETEL] hail ' . $action . ': ' . $e->getMessage());
    fail('Could not do that. Please try again.', 500);
}
