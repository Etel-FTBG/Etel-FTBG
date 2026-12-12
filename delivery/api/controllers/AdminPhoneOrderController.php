<?php
// ============================================================
// Admin Orders > "New phone order" (a customer phoned in; staff book a package for them).
//   admin_phone_order_options  {}                 -> zones, sizes, vehicles (orders.view)
//   admin_phone_order_customer { phone }          -> is this number already a customer? (orders.view, read only)
//   admin_phone_order_create   { phone, name?, pickup{}, drop{}, size, weight_kg, vehicle_class, description, recipient_name,
//                                recipient_phone, sender_name?, sender_phone?, payment_method?, speed?, notes?, ack_prohibited }
//                              -> books the package like the customer app (orders.manage). A new number gets a new customer account.
// The price quote is the existing customer_package_quote (any signed-in admin may call it).
// Staff who may only see Ride accounts are refused. See api/lib/admin_phone_order.php.
// ============================================================
require_once __DIR__ . '/../lib/admin_phone_order.php';

switch ($action) {
case 'admin_phone_order_options': {
    $pdo = db();
    $u = require_admin($pdo, 'orders.view');
    if (etel_is_ride_only($pdo, $u)) fail('You can only see ride accounts', 403);
    try { ok(etel_po_options($pdo)); }
    catch (Exception $e) { fail_ex($e, 'Could not load the form', 500); }
    break;
}
case 'admin_phone_order_customer': {
    $pdo = db();
    $u = require_admin($pdo, 'orders.view');
    if (etel_is_ride_only($pdo, $u)) fail('You can only see ride accounts', 403);
    try { $r = etel_po_find($pdo, isset($body['phone']) ? $body['phone'] : ''); }
    catch (Exception $e) { fail_ex($e, 'Could not look up the number', 500); }
    if (!$r['ok']) fail($r['message'], 400);
    ok($r);
    break;
}
case 'admin_phone_order_create': {
    $pdo = db();
    $u = require_admin($pdo, 'orders.manage');
    if (etel_is_ride_only($pdo, $u)) fail('You can only see ride accounts', 403);
    $r = etel_po_create($pdo, $u, $body);
    if (!$r['ok']) fail($r['message'], 400);
    ok($r);
    break;
}
}
