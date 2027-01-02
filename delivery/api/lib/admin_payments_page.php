<?php
// ============================================================
// Admin Payments page (Phase 2, picture 5). Read only.
//   etel_pp_page($pdo)  the queue of Telebirr and bank payments waiting to be confirmed, with a check on every row,
//                       plus the numbers for the five tabs (admin_payments_page)
//   etel_pp_row_check() what is wrong with one payment: amount below the order total, reference used before, order already paid
// The money rules are NOT here: confirming still goes through admin_confirm_telebirr_payment / admin_confirm_bank_payment
// (lib/manual_pay_guard.php), and a rejection with a reason goes through admin_payment_reject. ASCII only.
// ============================================================
require_once dirname(__FILE__) . '/manual_pay_guard.php';
require_once dirname(__FILE__) . '/receipt_check.php';

function etel_pp_rows($pdo, $sql) {
    try {
        $s = $pdo->query($sql);
        return $s ? $s->fetchAll(PDO::FETCH_ASSOC) : array();
    } catch (Exception $e) {
        return array();
    }
}

function etel_pp_bank_name($b) {
    $map = array('abysinia' => 'Abyssinia', 'cbe' => 'CBE', 'dashen' => 'Dashen', 'other' => 'Bank');
    return isset($map[$b]) ? $map[$b] : 'Bank';
}

/* A reference used before: another verified bank payment, or another completed Telebirr payment, with the same reference.
   Returns array(order_code, when, who) or false. */
function etel_pp_ref_before($pdo, $type, $id, $ref) {
    $seen = etel_rc_used_before($pdo, $type, $id);   // the bank's own number, when a receipt check found it
    if ($seen) return $seen;
    $norm = etel_mp_norm_ref($ref);
    if ($norm === '') return false;
    try {
        if ($type === 'bank') {
            $s = $pdo->prepare("SELECT o.order_code, bp.verified_at AS at, u.name AS who
                                  FROM bank_payments bp
                                  LEFT JOIN orders o ON o.id = bp.order_id
                                  LEFT JOIN users u ON u.id = bp.verified_by
                                 WHERE bp.id <> ? AND bp.status = 'verified'
                                   AND UPPER(REPLACE(REPLACE(REPLACE(bp.reference_no, ' ', ''), '-', ''), CHAR(9), '')) = ?
                                 LIMIT 1");
        } else {
            $s = $pdo->prepare("SELECT o.order_code, tp.completed_at AS at, '' AS who
                                  FROM telebirr_payments tp
                                  LEFT JOIN orders o ON o.id = tp.order_id
                                 WHERE tp.id <> ? AND tp.status = 'completed'
                                   AND UPPER(REPLACE(REPLACE(REPLACE(tp.merchant_transaction_id, ' ', ''), '-', ''), CHAR(9), '')) = ?
                                 LIMIT 1");
        }
        $s->execute(array(intval($id), $norm));
        $r = $s->fetch(PDO::FETCH_ASSOC);
        if (!$r) return false;
        return array('order_code' => (string) $r['order_code'], 'at' => (string) $r['at'], 'who' => (string) $r['who']);
    } catch (Exception $e) {
        return false;
    }
}

/* One queue row in its final shape. $r has: id, order_id, order_code, amount, order_total, order_payment_status, reference,
   customer_name, customer_phone, created_at, method (label). */
function etel_pp_shape($pdo, $type, $r) {
    $total = round(floatval($r['order_total']), 2);
    $says = round(floatval($r['amount']), 2);
    $paid = round(floatval($r['order_paid']), 2);        // counted earlier by Part paid
    $due = max(0, round($total - $paid, 2));
    $checks = array();
    if (etel_mp_too_low($says, $due)) $checks[] = 'amount_low';
    $before = etel_pp_ref_before($pdo, $type, $r['id'], $r['reference']);
    if ($before) $checks[] = 'ref_used';
    if ($r['order_payment_status'] === 'paid') $checks[] = 'order_paid';
    return array(
        'key' => $type . ':' . intval($r['id']),
        'type' => $type,
        'id' => intval($r['id']),
        'method' => $r['method'],
        'order_id' => intval($r['order_id']),
        'order_code' => (string) $r['order_code'],
        'customer' => (string) $r['customer_name'],
        'phone' => (string) $r['customer_phone'],
        'says' => $says,
        'total' => $total,
        'paid' => $paid,
        'due' => $due,
        'missing' => $says + 0.005 < $due ? round($due - $says, 2) : 0,
        'can_part' => (!in_array('ref_used', $checks, true) && !in_array('order_paid', $checks, true) && $says > 0 && $says + 0.005 < $due) ? 1 : 0,
        'reference' => (string) $r['reference'],
        'created_at' => (string) $r['created_at'],
        'waiting_min' => max(0, intval($r['waited'])),   // counted by the database clock, so a server time zone difference cannot skew it
        'checks' => $checks,
        'ref_before' => $before ? $before : null,
        'receipt' => etel_rc_saved($pdo, $type, $r['id']),   // last receipt check, or null
        'ok' => count($checks) === 0 ? 1 : 0
    );
}

function etel_pp_queue($pdo) {
    etel_mp_ensure_paid_amount($pdo);   // adds orders.paid_amount once (Part paid)
    $out = array();
    $bank = etel_pp_rows($pdo, "SELECT bp.id, bp.order_id, bp.bank, bp.amount, bp.reference_no AS reference, bp.created_at, TIMESTAMPDIFF(MINUTE, bp.created_at, NOW()) AS waited,
                                       o.order_code, o.fare_total AS order_total, o.payment_status AS order_payment_status, o.paid_amount AS order_paid,
                                       u.name AS customer_name, u.phone AS customer_phone
                                  FROM bank_payments bp
                                  JOIN orders o ON o.id = bp.order_id
                                  JOIN users u ON u.id = bp.user_id
                                 WHERE bp.status = 'pending' ORDER BY bp.created_at ASC LIMIT 200");
    foreach ($bank as $r) {
        $r['method'] = etel_pp_bank_name($r['bank']);
        $out[] = etel_pp_shape($pdo, 'bank', $r);
    }
    $tele = etel_pp_rows($pdo, "SELECT tp.id, tp.order_id, tp.amount, tp.merchant_transaction_id AS reference, tp.created_at, TIMESTAMPDIFF(MINUTE, tp.created_at, NOW()) AS waited,
                                       o.order_code, o.fare_total AS order_total, o.payment_status AS order_payment_status, o.paid_amount AS order_paid,
                                       u.name AS customer_name, u.phone AS customer_phone
                                  FROM telebirr_payments tp
                                  JOIN orders o ON o.id = tp.order_id
                                  JOIN users u ON u.id = tp.user_id
                                 WHERE tp.status = 'pending' ORDER BY tp.created_at ASC LIMIT 200");
    foreach ($tele as $r) {
        $r['method'] = 'Telebirr';
        $out[] = etel_pp_shape($pdo, 'telebirr', $r);
    }
    // oldest first, so the one that has waited longest is on top
    usort($out, 'etel_pp_by_wait');
    return $out;
}

function etel_pp_by_wait($a, $b) {
    if ($a['waiting_min'] === $b['waiting_min']) return 0;
    return $a['waiting_min'] < $b['waiting_min'] ? 1 : -1;
}

/* The numbers on the tabs: cash to collect (delivered, not paid, not Chapa), refunds to make (Chapa paid but the order was
   cancelled), payout changes waiting. */
function etel_pp_counts($pdo) {
    $c = array('cash_count' => 0, 'cash_total' => 0, 'refunds' => 0, 'payouts' => 0);
    $r = etel_pp_rows($pdo, "SELECT COUNT(*) AS n, COALESCE(SUM(fare_total), 0) AS t FROM orders
                              WHERE status = 'delivered' AND payment_status <> 'paid' AND payment_method <> 'chapa'");
    if ($r) { $c['cash_count'] = intval($r[0]['n']); $c['cash_total'] = round(floatval($r[0]['t']), 2); }
    $r = etel_pp_rows($pdo, "SELECT COUNT(*) AS n FROM chapa_payments cp JOIN orders o ON cp.kind = 'order' AND o.id = cp.target_id
                              WHERE cp.status = 'completed' AND o.status = 'cancelled' AND cp.created_at >= DATE_SUB(NOW(), INTERVAL 90 DAY)");
    if ($r) $c['refunds'] = intval($r[0]['n']);
    $r = etel_pp_rows($pdo, "SELECT COUNT(*) AS n FROM sg_payout_change_requests WHERE status = 'pending'");
    if ($r) $c['payouts'] = intval($r[0]['n']);
    return $c;
}

function etel_pp_page($pdo) {
    $rows = etel_pp_queue($pdo);
    $c = etel_pp_counts($pdo);
    $c['confirm'] = count($rows);
    return array('rows' => $rows, 'counts' => $c, 'generated_at' => date('Y-m-d H:i:s'));
}
