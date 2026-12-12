<?php
// Guards for the manual Bank (Abysinia / CBE) and Telebirr payments (audit item C1, 11 Dec 2026).
// Used by OrderController.php: confirm_bank_payment, initiate_telebirr_payment,
// admin_list_bank_payments, admin_list_telebirr_payments, admin_confirm_bank_payment,
// admin_confirm_telebirr_payment.
//
// Rules:
//  1. The amount must not be below the order total (fare_total). A little more is fine.
//  2. An order that is already paid takes no new payment, and no payment can be confirmed for it.
//  3. A bank reference can be used once. Spaces, dashes and letter case do not make a new reference.
//  4. Part paid (Admin > Payments): staff may count a payment that is below what is due as money received. orders.paid_amount holds the
//     sum; the order stays unpaid and the customer owes only the rest (rule 1 then compares with what is still due).
// PHP5-style on purpose (shared host). ASCII only.

// Same reference in one shape: no spaces, tabs or dashes, upper case.
function etel_mp_norm_ref($ref) {
    return strtoupper(preg_replace('/[\s\-]+/', '', (string)$ref));
}

// True when the paid amount is below the order total (half a cent of slack for rounding).
function etel_mp_too_low($amount, $total) {
    return round(floatval($amount), 2) + 0.005 < round(floatval($total), 2);
}

// Make sure orders.paid_amount exists (money counted by Part paid). Safe to call often; adds the column once.
// Not inside a transaction: ALTER TABLE commits. Returns true when the column is there.
function etel_mp_ensure_paid_amount($pdo) {
    static $ready = null;
    if ($ready !== null) return $ready;
    try {
        $s = $pdo->prepare("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'paid_amount'");
        $s->execute();
        if (intval($s->fetchColumn()) === 0) $pdo->exec("ALTER TABLE orders ADD COLUMN paid_amount DECIMAL(10,2) NOT NULL DEFAULT 0");
        $ready = true;
    } catch (Exception $e) {
        error_log('[ETEL] orders.paid_amount could not be added: ' . $e->getMessage());
        $ready = false;
    }
    return $ready;
}

// What the customer still owes on an order row (fare_total minus paid_amount, never below 0).
function etel_mp_due($order) {
    $paid = isset($order['paid_amount']) ? floatval($order['paid_amount']) : 0;
    return max(0, round(floatval($order['fare_total']) - $paid, 2));
}

// One order row: id, fare_total, payment_status, paid_amount. False when there is none.
function etel_mp_order($pdo, $order_id) {
    $has = etel_mp_ensure_paid_amount($pdo);
    $s = $pdo->prepare('SELECT id, fare_total, payment_status, ' . ($has ? 'paid_amount' : '0 AS paid_amount') . ' FROM orders WHERE id=?');
    $s->execute(array(intval($order_id)));
    return $s->fetch();
}

// Plain-words reason a payment of $amount cannot be taken for this order, or '' when it can.
// $order is the row from etel_mp_order() (or any row with fare_total and payment_status).
function etel_mp_problem($order, $amount) {
    if (!$order) return 'Order not found';
    if ($order['payment_status'] === 'paid') return 'This order is already paid';
    $due = etel_mp_due($order);
    if (etel_mp_too_low($amount, $due)) {
        return floatval($order['paid_amount']) > 0
            ? 'The amount is less than what is still due (' . number_format($due, 2, '.', '') . ' ETB)'
            : 'The amount is less than the order total (' . number_format(floatval($order['fare_total']), 2, '.', '') . ' ETB)';
    }
    return '';
}

// Is this bank reference already on another payment? $statuses = which rows count
// (a new payment: pending and verified; confirming one: verified only).
// $exclude_id = the row being looked at (0 for a new payment). Returns that other row or false.
function etel_mp_ref_used($pdo, $ref, $exclude_id, $statuses) {
    $norm = etel_mp_norm_ref($ref);
    if ($norm === '') return false;
    $in = "'" . implode("','", array_map('addslashes', $statuses)) . "'";
    $s = $pdo->prepare("SELECT id, order_id FROM bank_payments
                         WHERE id <> ? AND status IN ($in)
                           AND UPPER(REPLACE(REPLACE(REPLACE(reference_no, ' ', ''), '-', ''), CHAR(9), '')) = ?
                         LIMIT 1");
    $s->execute(array(intval($exclude_id), $norm));
    return $s->fetch();
}

// Mark an order paid, but only if it is not paid yet. True when this call did it.
// Inside the confirm transaction: two confirms for one order cannot both succeed.
function etel_mp_mark_paid($pdo, $order_id) {
    $u = $pdo->prepare("UPDATE orders SET payment_status='paid' WHERE id=? AND (payment_status IS NULL OR payment_status <> 'paid')");
    $u->execute(array(intval($order_id)));
    return $u->rowCount() > 0;
}

// Put order_total and amount_low on every row of an admin list (rows have amount, order_total, and order_paid_amount when part paid).
function etel_mp_flag_rows($rows) {
    $out = array();
    foreach ($rows as $r) {
        $r['order_total'] = isset($r['order_total']) ? round(floatval($r['order_total']), 2) : 0;
        $due = max(0, $r['order_total'] - (isset($r['order_paid_amount']) ? floatval($r['order_paid_amount']) : 0));
        $r['amount_low'] = etel_mp_too_low($r['amount'], $due) ? 1 : 0;
        $out[] = $r;
    }
    return $out;
}
