<?php
/**
 * courier_get_route: the road to draw in the native ETEL Courier, from where the courier is to the shop or sender (not picked up yet)
 * or the customer (picked up). The server takes the destination from the courier's OWN order; the phone only says which order and where
 * it is. Same Google key, same limits and the same month counter as the driver (driver_route.php). ASCII only.
 * It is only a picture for the courier: it changes no price and no order state.
 */
if (!defined('APP_VER')) { http_response_code(403); exit; }

require_once __DIR__ . '/driver_route.php';

if (!function_exists('etel_courier_route')) {

/* array('route' => null | array(leg, line, km, min, steps), 'reason' => '' | no_trip | no_place | no_position | off | wait | limit | failed) */
function etel_courier_route($pdo, $courierId, $body, $key, $fetch = null, $now = null) {
    $none = function ($why) { return array('route' => null, 'reason' => $why); };
    $s = $pdo->prepare("SELECT o.id, o.status, o.order_kind, o.pickup_lat, o.pickup_lng, o.delivery_lat, o.delivery_lng, sg.lat AS sg_lat, sg.lng AS sg_lng
        FROM orders o LEFT JOIN order_assignments oa ON oa.order_id = o.id LEFT JOIN service_givers sg ON sg.id = oa.service_giver_id
        WHERE o.id=? AND o.courier_id=? AND o.status IN ('assigned','picked_up','in_transit') LIMIT 1");
    $s->execute(array(isset($body['order_id']) ? intval($body['order_id']) : 0, intval($courierId)));
    $o = $s->fetch(PDO::FETCH_ASSOC);
    if (!$o) return $none('no_trip');
    $leg = $o['status'] === 'assigned' ? 'pickup' : 'dropoff';
    if ($leg === 'dropoff') $to = etel_route_point($o['delivery_lat'], $o['delivery_lng']);
    elseif ($o['order_kind'] === 'package') $to = etel_route_point($o['pickup_lat'], $o['pickup_lng']);
    else $to = etel_route_point($o['sg_lat'], $o['sg_lng']);
    return etel_route_ask($pdo, 'order_route_asks', 'order_id', $o['id'], $leg, $to, $body, $key, $fetch, $now);
}

}
