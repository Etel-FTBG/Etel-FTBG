<?php
// ETEL AI - the Delivery tools. The price and every rule come from the app's own order function
// (lib/delivery_order_core.php); a quote is that function stopped before it writes anything. ASCII only.
require_once __DIR__ . '/delivery_order_core.php';

function etel_ai_find_items($pdo, $u, $a) {
    $wanted = isset($a['items']) && is_array($a['items']) ? array_slice($a['items'], 0, 10) : array();
    $found = array(); $ask = array();
    foreach ($wanted as $w) {
        $name = isset($w['name']) ? trim((string) $w['name']) : '';
        if ($name === '') continue;
        $s = $pdo->prepare('SELECT i.id, i.name, i.price, sg.business_name FROM items i JOIN service_givers sg ON i.service_giver_id = sg.id
            WHERE i.is_available = 1 AND (i.name LIKE ? OR i.category LIKE ?) ORDER BY (i.name = ?) DESC, i.name ASC LIMIT 6');
        $like = '%' . str_replace(array('%', '_'), array('\\%', '\\_'), $name) . '%';
        $s->execute(array($like, $like, $name));
        $rows = $s->fetchAll();
        $qty = isset($w['quantity']) ? max(1, min(50, intval($w['quantity']))) : 1;
        if (count($rows) === 1 || ($rows && strcasecmp($rows[0]['name'], $name) === 0)) {
            $found[] = array('item_id' => intval($rows[0]['id']), 'quantity' => $qty, 'name' => $rows[0]['name'],
                'price' => floatval($rows[0]['price']), 'shop' => $rows[0]['business_name']);
        } else {
            $ask[] = array('asked' => $name, 'choices' => array_map(function ($r) {
                return array('item_id' => intval($r['id']), 'name' => $r['name'], 'price' => floatval($r['price']), 'shop' => $r['business_name']);
            }, $rows));
        }
    }
    if (!$found && !$ask) fail('Say what you want to order.');
    return array('items' => $found, 'choose' => $ask);
}

function etel_ai_order_payload($u, $a) {
    $lat = isset($a['lat']) ? floatval($a['lat']) : 0;
    $lng = isset($a['lng']) ? floatval($a['lng']) : 0;
    if (!$lat || !$lng) fail('Your location is needed for delivery. Please turn it on.');
    $items = array();
    foreach (array_slice(isset($a['items']) && is_array($a['items']) ? $a['items'] : array(), 0, 20) as $i) {
        if (!empty($i['item_id'])) $items[] = array('item_id' => intval($i['item_id']), 'quantity' => max(1, min(50, intval(isset($i['quantity']) ? $i['quantity'] : 1))));
    }
    return array('items' => $items, 'to_zone' => 'GPS location', 'customer_lat' => $lat, 'customer_lng' => $lng,
        'delivery_lat' => $lat, 'delivery_lng' => $lng, 'recipient_name' => $u['name'], 'recipient_phone' => $u['phone'],
        'payment_method' => 'cash', 'notes' => 'Ordered in ETEL AI');
}

function etel_ai_order_run($pdo, $u, $payload) {
    try {
        return delivery_execute_order_creation($pdo, $u, $payload);
    } catch (Exception $e) {
        fail($e->getMessage(), 400);
    }
}

function etel_ai_order_quote($pdo, $u, $a) {
    $q = etel_ai_order_run($pdo, $u, etel_ai_order_payload($u, $a) + array('_dry_run' => true));
    $s = $pdo->prepare('SELECT business_name FROM service_givers WHERE id = ?');
    $s->execute(array($q['service_giver_id']));
    $lines = array();
    foreach ($q['lines'] as $l) {
        $lines[] = array('item_id' => $l['item_id'], 'name' => $l['name'], 'quantity' => $l['quantity'], 'total' => $l['subtotal']);
    }
    return array('shop' => (string) $s->fetchColumn(), 'items' => $lines, 'subtotal' => $q['subtotal'], 'delivery_fee' => $q['delivery_fee'],
        'service_charge' => $q['service_charge'], 'total' => $q['total'], 'payment_method' => 'cash', 'currency' => 'ETB');
}

// Orders only at the total on the card.
function etel_ai_order_place($pdo, $u, $a) {
    $q = etel_ai_order_quote($pdo, $u, $a);
    if (abs($q['total'] - floatval(isset($a['total']) ? $a['total'] : -1)) >= 0.005) {
        return array_merge($q, array('price_changed' => true));
    }
    // The same limit as the app's own checkout.
    rate_limit_check($pdo, 'act_customer_create_order:u' . intval($u['id']), 20, 600, 600);
    rate_limit_fail($pdo, 'act_customer_create_order:u' . intval($u['id']));
    $r = etel_ai_order_run($pdo, $u, etel_ai_order_payload($u, $a));
    return array('order_id' => intval($r['order_id']), 'order_code' => $r['order_code'], 'total' => $r['total']);
}

function etel_ai_order_status($pdo, $u, $a) {
    $s = $pdo->prepare('SELECT o.order_code, o.status, o.fare_total, o.placed_at FROM orders o WHERE o.customer_id = ? ORDER BY o.id DESC LIMIT 1');
    $s->execute(array($u['id']));
    $o = $s->fetch();
    if (!$o) return array('order' => null);
    return array('order' => array('code' => $o['order_code'], 'status' => $o['status'], 'total' => floatval($o['fare_total']),
        'placed_at' => $o['placed_at'], 'live' => !in_array($o['status'], array('delivered', 'cancelled', 'refunded'), true)));
}
