<?php
/**
 * driver_get_route: the road to draw in the native ETEL Driver, from where the driver is to the pickup (accepted) or the drop-off (started).
 * The server takes the destination from the driver's OWN trip; the phone only says where it is. The key (Admin > Payments & banks >
 * "Google road directions", or GOOGLE_ROUTES_API_KEY in api/.env) never leaves the server.
 * It is only a picture for the driver: it changes no kilometres, no fare and no trip state.
 * Google charges for each ask after a free number each month, so: one ask each 10 seconds for a trip (at once when the leg changes),
 * at most ETEL_ROUTE_TRIP_MAX for a trip and ETEL_ROUTE_MONTH_MAX for a month. ASCII only.
 */
if (!defined('APP_VER')) { http_response_code(403); exit; }

if (!function_exists('etel_driver_route')) {

define('ETEL_ROUTE_GAP_S', 10);
define('ETEL_ROUTE_TRIP_MAX', 40);
define('ETEL_ROUTE_MONTH_MAX', 9500);

function etel_route_ensure_schema($pdo) {
    $pdo->exec("CREATE TABLE IF NOT EXISTS ride_route_asks (ride_id INT UNSIGNED NOT NULL, leg VARCHAR(8) NOT NULL DEFAULT '', n INT UNSIGNED NOT NULL DEFAULT 0, asked_at INT UNSIGNED NOT NULL DEFAULT 0, PRIMARY KEY (ride_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS order_route_asks (order_id INT UNSIGNED NOT NULL, leg VARCHAR(8) NOT NULL DEFAULT '', n INT UNSIGNED NOT NULL DEFAULT 0, asked_at INT UNSIGNED NOT NULL DEFAULT 0, PRIMARY KEY (order_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS ride_route_months (month CHAR(7) NOT NULL, n INT UNSIGNED NOT NULL DEFAULT 0, PRIMARY KEY (month)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}

/* The answer of Google: array(http code, body). */
function etel_route_google($body, $key) {
    $ch = curl_init('https://routes.googleapis.com/directions/v2:computeRoutes');
    curl_setopt_array($ch, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_POST => true, CURLOPT_POSTFIELDS => json_encode($body),
        CURLOPT_HTTPHEADER => array('Content-Type: application/json', 'X-Goog-Api-Key: ' . $key,
            'X-Goog-FieldMask: routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.legs.steps.startLocation,routes.legs.steps.distanceMeters,routes.legs.steps.navigationInstruction.maneuver')));
    $raw = curl_exec($ch); $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
    return array($code, $raw === false ? '' : $raw);
}

function etel_route_point($lat, $lng) {
    if (!is_numeric($lat) || !is_numeric($lng)) return null;
    $lat = floatval($lat); $lng = floatval($lng);
    if (abs($lat) > 90 || abs($lng) > 180 || ($lat == 0 && $lng == 0)) return null;
    return array('location' => array('latLng' => array('latitude' => $lat, 'longitude' => $lng)));
}

function etel_route_read($raw) {
    $j = json_decode($raw, true);
    $r = isset($j['routes'][0]) ? $j['routes'][0] : null;
    if (!$r || empty($r['polyline']['encodedPolyline'])) return null;
    $steps = array();
    foreach (isset($r['legs']) ? $r['legs'] : array() as $leg) {
        foreach (isset($leg['steps']) ? $leg['steps'] : array() as $s) {
            if (!isset($s['startLocation']['latLng']['latitude'], $s['startLocation']['latLng']['longitude'])) continue;
            $steps[] = array('lat' => floatval($s['startLocation']['latLng']['latitude']), 'lng' => floatval($s['startLocation']['latLng']['longitude']),
                'm' => isset($s['distanceMeters']) ? intval($s['distanceMeters']) : 0,
                'turn' => isset($s['navigationInstruction']['maneuver']) ? (string) $s['navigationInstruction']['maneuver'] : '');
        }
    }
    return array('line' => (string) $r['polyline']['encodedPolyline'], 'km' => round((isset($r['distanceMeters']) ? $r['distanceMeters'] : 0) / 1000, 2),
        'min' => max(1, (int) ceil(intval(isset($r['duration']) ? $r['duration'] : 0) / 60)), 'steps' => array_slice($steps, 0, 200));
}

/* array('route' => null | array(leg, line, km, min, steps), 'reason' => '' | no_trip | group | no_place | no_position | off | wait | limit | failed) */
function etel_driver_route($pdo, $driverId, $body, $key, $fetch = null, $now = null) {
    $none = function ($why) { return array('route' => null, 'reason' => $why); };
    $s = $pdo->prepare("SELECT id, status, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng FROM rides WHERE driver_id=? AND status IN ('accepted','in_progress','arrived') ORDER BY id DESC LIMIT 1");
    $s->execute(array(intval($driverId)));
    $ride = $s->fetch(PDO::FETCH_ASSOC);
    if (!$ride || $ride['status'] === 'arrived') return $none('no_trip');
    $leg = $ride['status'] === 'accepted' ? 'pickup' : 'dropoff';
    if ($leg === 'dropoff') {
        require_once __DIR__ . '/ride_group_pay.php';
        if (ride_group_is_group_ride($pdo, $ride['id'])) return $none('group'); // several stops: the group page leads
    }
    $to = etel_route_point($ride[$leg . '_lat'], $ride[$leg . '_lng']);
    return etel_route_ask($pdo, 'ride_route_asks', 'ride_id', $ride['id'], $leg, $to, $body, $key, $fetch, $now);
}

/* The part the driver and the courier share: the checks, the limits and the ask. $table and $col are fixed words from this code. */
function etel_route_ask($pdo, $table, $col, $id, $leg, $to, $body, $key, $fetch = null, $now = null) {
    $none = function ($why) { return array('route' => null, 'reason' => $why); };
    $now = $now === null ? time() : intval($now);
    if (!$to) return $none('no_place');
    $from = etel_route_point(isset($body['lat']) ? $body['lat'] : null, isset($body['lng']) ? $body['lng'] : null);
    if (!$from) return $none('no_position');
    if (trim((string) $key) === '') return $none('off');
    etel_route_ensure_schema($pdo);
    $q = $pdo->prepare("SELECT leg, n, asked_at FROM $table WHERE $col=?");
    $q->execute(array($id));
    $was = $q->fetch(PDO::FETCH_ASSOC);
    if ($was && $was['leg'] === $leg && $now - intval($was['asked_at']) < ETEL_ROUTE_GAP_S) return $none('wait');
    if ($was && intval($was['n']) >= ETEL_ROUTE_TRIP_MAX) return $none('limit');
    $month = date('Y-m', $now);
    $m = $pdo->prepare('SELECT n FROM ride_route_months WHERE month=?');
    $m->execute(array($month));
    if (intval($m->fetchColumn()) >= ETEL_ROUTE_MONTH_MAX) return $none('limit');
    $pdo->prepare("INSERT INTO $table ($col, leg, n, asked_at) VALUES (?,?,1,?) ON DUPLICATE KEY UPDATE leg=VALUES(leg), n=n+1, asked_at=VALUES(asked_at)")->execute(array($id, $leg, $now));
    $pdo->prepare('INSERT INTO ride_route_months (month, n) VALUES (?,1) ON DUPLICATE KEY UPDATE n=n+1')->execute(array($month));
    $fetch = $fetch ? $fetch : 'etel_route_google';
    list($code, $raw) = call_user_func($fetch, array('origin' => $from, 'destination' => $to, 'travelMode' => 'DRIVE'), trim($key));
    $route = $code === 200 ? etel_route_read($raw) : null;
    if (!$route) { error_log('[ETEL][route] no road from Google, HTTP ' . $code); return $none('failed'); }
    return array('route' => array_merge(array('leg' => $leg), $route), 'reason' => '');
}

}
