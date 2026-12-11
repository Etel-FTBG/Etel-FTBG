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
// PHP5-style on purpose (shared host). ASCII only.

// Same reference in one shape: no spaces, tabs or dashes, upper case.
function etel_mp_norm_ref($ref) {
    return strtoupper(preg_replace('/[\s\-]+/', '', (string)$ref));
}

// True when the paid amount is below the order total (half a cent of slack for rounding).
function etel_mp_too_low($amount, $total) {
    return round(floatval($amount), 2) + 0.005 < round(floatval($total), 2);
}

// One order row: id, fare_total, payment_status. False when there is none.
function etel_mp_order($pdo, $order_id) {
    $s = $pdo->prepare('SELECT id, fare_total, payment_status FROM orders WHERE id=?');
    $s->execute(array(intval($order_id)));
    return $s->fetch();
}

// Plain-words reason a payment of $amount cannot be taken for this order, or '' when it can.
// $order is the row from etel_mp_order() (or any row with fare_total and payment_status).
function etel_mp_problem($order, $amount) {
    if (!$order) return 'Order not found';
    if ($order['payment_status'] === 'paid') return 'This order is already paid';
    if (etel_mp_too_low($amount, $order['fare_total'])) {
        return 'The amount is less than the order total (' . number_format(floatval($order['fare_total']), 2, '.', '') . ' ETB)';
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

// Put order_total and amount_low on every row of an admin list (rows have amount, order_total).
function etel_mp_flag_rows($rows) {
    $out = array();
    foreach ($rows as $r) {
        $r['order_total'] = isset($r['order_total']) ? round(floatval($r['order_total']), 2) : 0;
        $r['amount_low'] = etel_mp_too_low($r['amount'], $r['order_total']) ? 1 : 0;
        $out[] = $r;
    }
    return $out;
}
