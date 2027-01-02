<?php
// ============================================================
// ETEL - Send a package: the two hard rules every other file asks about (2 Jan 2027).
//
// 1. PINs. A package moves assigned -> picked up -> delivered only with the sender's pickup PIN and the recipient's delivery PIN
//    (etel_package_courier_step in package_orders.php). The older ways made for SHOP orders (a shop confirming a pickup, the customer tapping
//    "I got it", a tap with the Etel card, a plain status change) are refused for a package. Staff can still correct a package by hand in Admin; that is logged.
// 2. Money. A package paid by Telebirr or bank transfer waits, like a Chapa order, until staff confirm the money. No courier is told, sees it or can take it.
//    Cash packages are not held: the courier collects the cash from the sender at pickup.
// Shop orders are not changed by this file.
// ============================================================

// Is this order a package? False when it is not, or when the database has no packages at all.
function etel_order_is_package($pdo, $order_id) {
    try {
        $q = $pdo->prepare('SELECT order_kind FROM orders WHERE id = ?');
        $q->execute(array(intval($order_id)));
        return $q->fetchColumn() === 'package';
    } catch (Exception $e) { return false; }
}

// Stops the request with a clear message when a shop-order way of confirming is used on a package. $step = 'pickup' or 'delivery'.
function etel_package_refuse_without_pin($pdo, $order_id, $step) {
    if (!etel_order_is_package($pdo, $order_id)) return;
    fail($step === 'pickup' ? 'A package is picked up only with the sender\'s pickup PIN.' : 'A package is delivered only with the recipient\'s delivery PIN.', 409);
}

// Payment methods that staff confirm by hand.
function etel_package_manual_methods() { return array('telebirr', 'abysinia', 'cbe'); }

// Pure. Must this order wait for its money before a courier may have it? $o: order_kind, payment_method, payment_status.
function etel_order_must_wait_for_money($o) {
    if (!is_array($o) || (isset($o['payment_status']) && $o['payment_status'] === 'paid')) return false;
    $m = isset($o['payment_method']) ? (string) $o['payment_method'] : '';
    if ($m === 'chapa') return true;
    return isset($o['order_kind']) && $o['order_kind'] === 'package' && in_array($m, etel_package_manual_methods(), true);
}

// The same rule as SQL, for job lists: ' AND NOT (...)'. $alias = the orders table alias. The orders table must have order_kind (etel_package_ensure_schema).
function etel_money_hold_sql($alias = 'o') {
    return " AND NOT (COALESCE($alias.payment_status, '') <> 'paid' AND ($alias.payment_method = 'chapa' OR ($alias.order_kind = 'package' AND $alias.payment_method IN ('"
        . implode("','", etel_package_manual_methods()) . "'))))";
}

// orders.pay_released_at: when a held package was let go. The courier job list hides old jobs by age; a held package starts its age here, so one that
// staff confirm hours after the booking is still shown. Returns true when the column exists (adds it once).
function etel_package_release_col($pdo) {
    static $has = null;
    if ($has !== null) return $has;
    try {
        $has = (bool) $pdo->query("SHOW COLUMNS FROM orders LIKE 'pay_released_at'")->fetch();
        if (!$has) {
            $pdo->exec('ALTER TABLE orders ADD COLUMN pay_released_at DATETIME NULL DEFAULT NULL');
            $has = true;
        }
    } catch (Exception $e) { error_log('[ETEL] pay_released_at column: ' . $e->getMessage()); $has = false; }
    return $has;
}

// The money for an order was just confirmed: a held package goes out to couriers now. Call after the payment is committed (not inside a transaction).
// Does nothing for a shop order, an unpaid order, or one that is cancelled or already has a courier. Never throws.
function etel_package_release_paid($pdo, $order_id) {
    try {
        $q = $pdo->prepare('SELECT order_kind, status, courier_id, payment_status FROM orders WHERE id = ?');
        $q->execute(array(intval($order_id)));
        $o = $q->fetch(PDO::FETCH_ASSOC);
        if (!$o || $o['order_kind'] !== 'package' || $o['status'] !== 'pending' || intval($o['courier_id']) || $o['payment_status'] !== 'paid') return false;
        if (etel_package_release_col($pdo)) $pdo->prepare('UPDATE orders SET pay_released_at = NOW() WHERE id = ?')->execute(array(intval($order_id)));
        require_once __DIR__ . '/order_dispatch.php';
        etel_dispatch_order($pdo, $order_id);
        return true;
    } catch (Exception $e) { error_log('[ETEL] package release after payment, order ' . intval($order_id) . ': ' . $e->getMessage()); }
      catch (Throwable $e) { error_log('[ETEL] package release after payment, order ' . intval($order_id) . ': ' . $e->getMessage()); }
    return false;
}

// A package booked by staff on the phone: put the payment on Admin > Payments so there is something to confirm (the app does this itself for its own bookings).
// Returns true when the payment is listed. Never throws.
function etel_package_phone_payment($pdo, $user_id, $phone, $order_id, $order_code, $method, $amount) {
    try {
        if ($method === 'telebirr') {
            $pdo->prepare("INSERT INTO telebirr_payments (user_id, order_id, amount, currency, phone, merchant_transaction_id, status, created_at) VALUES (?, ?, ?, 'ETB', ?, ?, 'pending', NOW())")
                ->execute(array(intval($user_id), intval($order_id), $amount, $phone, 'PHONE-' . $order_code));
        } elseif ($method === 'abysinia' || $method === 'cbe') {
            $pdo->prepare("INSERT INTO bank_payments (user_id, order_id, bank, amount, reference_no, status, created_at) VALUES (?, ?, ?, ?, ?, 'pending', NOW())")
                ->execute(array(intval($user_id), intval($order_id), $method, $amount, 'PHONE ' . $order_code));
        }
        return true;
    } catch (Exception $e) { error_log('[ETEL] phone package payment row, order ' . intval($order_id) . ': ' . $e->getMessage()); return false; }
}

// Staff moved a package by hand in Admin: keep who did it (order_admin_actions). Never throws.
function etel_package_log_staff_move($pdo, $order_id, $admin_id, $status) {
    try {
        if (!in_array($status, array('picked_up', 'in_transit', 'delivered'), true) || !etel_order_is_package($pdo, $order_id)) return;
        require_once __DIR__ . '/manual_dispatch.php';
        etel_dispatch_ensure_schema($pdo);
        etel_dispatch_log($pdo, $order_id, $admin_id, 'no_pin', 'Package set to ' . $status . ' by staff without the PIN');
    } catch (Exception $e) { error_log('[ETEL] package staff move log: ' . $e->getMessage()); } catch (Throwable $e) {}
}
