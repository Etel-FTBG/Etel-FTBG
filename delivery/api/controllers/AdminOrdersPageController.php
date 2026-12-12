<?php
// ============================================================
// Admin Orders page (Admin > Delivery > Orders). Read only.
//   admin_orders_page { tab, q, days 0/1/7/30, pay, kind, courier, sort, page, per, export } -> see api/lib/admin_orders_page.php
//   admin_order_extra { id } -> payment proof rows and couriers online, for the side drawer
// Needs orders.view. Staff who may only see Ride accounts get nothing here.
// ============================================================
require_once __DIR__ . '/../lib/admin_orders_page.php';

switch ($action) {
case 'admin_orders_page': {
    $pdo = db();
    $u = require_admin($pdo, 'orders.view');
    if (etel_is_ride_only($pdo, $u)) fail('You can only see ride accounts', 403);
    try { ok(etel_op_list($pdo, $body)); }
    catch (Exception $e) { fail_ex($e, 'Could not load the orders', 500); }
    break;
}
case 'admin_order_extra': {
    $pdo = db();
    $u = require_admin($pdo, 'orders.view');
    if (etel_is_ride_only($pdo, $u)) fail('You can only see ride accounts', 403);
    $id = isset($body['id']) ? intval($body['id']) : 0;
    if ($id <= 0) fail('id required', 400);
    try { $x = etel_op_extra($pdo, $id); }
    catch (Exception $e) { fail_ex($e, 'Could not load the order details', 500); }
    if ($x === null) fail('Order not found', 404);
    ok($x);
    break;
}
}
