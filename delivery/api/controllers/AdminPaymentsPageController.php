<?php
// ============================================================
// Admin Payments page (Admin > Money > Payments).
//   admin_payments_page {} -> the queue of Telebirr and bank payments waiting on a person, with a check on each, and the tab numbers (read only)
//   admin_payment_reject { type: telebirr|bank, id, reason } -> turn a payment down and keep the reason in the history
//   admin_payment_part_paid { type, id, reason } -> count a payment below what is due as money received (orders.paid_amount); the order stays unpaid
//   admin_receipt_check { type, id, input } -> ask the bank about the receipt link or number (lib/receipt_check.php); it only advises, nothing is confirmed
// Looking needs finance.view; rejecting and part paid need finance.manage (the same as the old confirm and reject).
// Confirming keeps its old actions (admin_confirm_telebirr_payment, admin_confirm_bank_payment): they hold the money rules.
// ============================================================
require_once __DIR__ . '/../lib/admin_payments_page.php';

switch ($action) {
case 'admin_payments_page': {
    $pdo = db();
    require_admin($pdo, 'finance.view');
    try { ok(etel_pp_page($pdo)); }
    catch (Exception $e) { fail_ex($e, 'Could not load the payments', 500); }
    break;
}
case 'admin_receipt_check': {
    $pdo = db();
    $u = require_admin($pdo, 'finance.manage');
    $type = isset($body['type']) ? (string) $body['type'] : '';
    $id = isset($body['id']) ? intval($body['id']) : 0;
    $input = isset($body['input']) && is_string($body['input']) ? trim($body['input']) : '';
    if ($id <= 0 || !in_array($type, array('telebirr', 'bank'), true)) fail('type and id required', 400);
    if ($input === '' || strlen($input) > 300) fail('Paste the receipt link or number first.', 400);
    try {
        etel_rc_table($pdo);
        if ($type === 'bank') $s = $pdo->prepare('SELECT id, order_id, bank, amount, status, created_at FROM bank_payments WHERE id = ?');
        else $s = $pdo->prepare("SELECT id, order_id, 'telebirr' AS bank, amount, status, created_at FROM telebirr_payments WHERE id = ?");
        $s->execute(array($id));
        $pay = $s->fetch(PDO::FETCH_ASSOC);
        if (!$pay || $pay['status'] !== 'pending') fail('This payment was already decided, or was not found.', 409);
        $order = etel_mp_order($pdo, $pay['order_id']);
        $pay['due'] = $order ? etel_mp_due($order) : floatval($pay['amount']);
        $out = etel_rc_run($pdo, $type, $pay, $input, $u['id']);
    } catch (Exception $e) { fail_ex($e, 'Could not check the receipt', 500); }
    require_once __DIR__ . '/../lib/staff_demo.php';
    etel_staff_log($pdo, $u, 'receipt_check', $id, $type . ': ' . $out['verdict']);
    ok($out);
    break;
}
case 'admin_payment_reject': {
    $pdo = db();
    $u = require_admin($pdo, 'finance.manage');
    $type = isset($body['type']) ? (string) $body['type'] : '';
    $id = isset($body['id']) ? intval($body['id']) : 0;
    $reason = isset($body['reason']) ? trim((string) $body['reason']) : '';
    if ($id <= 0 || !in_array($type, array('telebirr', 'bank'), true)) fail('type and id required', 400);
    if (strlen($reason) < 3) fail('Please write why you are rejecting this payment.', 400);
    if (strlen($reason) > 200) $reason = substr($reason, 0, 200);
    $note = 'Rejected by admin: ' . $reason;
    try {
        if ($type === 'bank') {
            $s = $pdo->prepare("UPDATE bank_payments SET status='rejected', verified_by=?, verified_at=NOW(), notes=? WHERE id=? AND status='pending'");
            $s->execute(array($u['id'], $note, $id));
        } else {
            $s = $pdo->prepare("UPDATE telebirr_payments SET status='failed', error_message=? WHERE id=? AND status='pending'");
            $s->execute(array($note, $id));
        }
        if ($s->rowCount() < 1) fail('This payment was already decided, or was not found.', 409);
    } catch (Exception $e) { fail_ex($e, 'Could not reject the payment', 500); }
    require_once __DIR__ . '/../lib/staff_demo.php';
    etel_staff_log($pdo, $u, 'payment_reject', $id, $type . ': ' . $reason);
    ok(array('message' => 'Payment rejected', 'status' => $type === 'bank' ? 'rejected' : 'failed'));
    break;
}
case 'admin_payment_part_paid': {
    // The customer sent less than what is due (a real, checked payment). Count it as received, keep the order unpaid, record why.
    // Refused when the reference was used before (that money was already counted), when the order is paid, or when the amount covers what is due (use Confirm).
    $pdo = db();
    $u = require_admin($pdo, 'finance.manage');
    $type = isset($body['type']) ? (string) $body['type'] : '';
    $id = isset($body['id']) ? intval($body['id']) : 0;
    $reason = isset($body['reason']) ? trim((string) $body['reason']) : '';
    if ($id <= 0 || !in_array($type, array('telebirr', 'bank'), true)) fail('type and id required', 400);
    if (strlen($reason) < 3) fail('Please write why you are marking this payment as part paid.', 400);
    if (strlen($reason) > 200) $reason = substr($reason, 0, 200);
    if (!etel_mp_ensure_paid_amount($pdo)) fail('Part paid is not ready on this server yet. Try again in a minute.', 503);
    try {
        $pdo->beginTransaction();
        if ($type === 'bank') $s = $pdo->prepare('SELECT id, order_id, amount, reference_no AS ref, status FROM bank_payments WHERE id = ? FOR UPDATE');
        else $s = $pdo->prepare('SELECT id, order_id, amount, merchant_transaction_id AS ref, status FROM telebirr_payments WHERE id = ? FOR UPDATE');
        $s->execute(array($id));
        $p = $s->fetch(PDO::FETCH_ASSOC);
        if (!$p) { $pdo->rollBack(); fail('Payment not found', 404); }
        if ($p['status'] !== 'pending') { $pdo->rollBack(); fail('This payment was already ' . $p['status'], 409); }
        $o = $pdo->prepare('SELECT id, order_code, fare_total, payment_status, paid_amount FROM orders WHERE id = ? FOR UPDATE');
        $o->execute(array(intval($p['order_id'])));
        $ord = $o->fetch(PDO::FETCH_ASSOC);
        if (!$ord) { $pdo->rollBack(); fail('Order not found', 404); }
        if ($ord['payment_status'] === 'paid') { $pdo->rollBack(); fail('This order is already paid. Reject this payment.', 409); }
        $before = etel_pp_ref_before($pdo, $type, $id, $p['ref']);
        if ($before) { $pdo->rollBack(); fail('This reference was already used (order ' . $before['order_code'] . '), so no money can be counted from it. Reject this payment.', 409); }
        $due = etel_mp_due($ord);
        $amt = round(floatval($p['amount']), 2);
        if ($amt <= 0 || !etel_mp_too_low($amt, $due)) { $pdo->rollBack(); fail('This payment covers what is due. Use Confirm.', 400); }
        $note = 'Part paid: ' . $reason;
        if ($type === 'bank') $pdo->prepare("UPDATE bank_payments SET status='verified', verified_by=?, verified_at=NOW(), notes=? WHERE id=? AND status='pending'")->execute(array($u['id'], $note, $id));
        else $pdo->prepare("UPDATE telebirr_payments SET status='completed', completed_at=NOW(), error_message=? WHERE id=? AND status='pending'")->execute(array($note, $id));
        $pdo->prepare('UPDATE orders SET paid_amount = paid_amount + ? WHERE id = ?')->execute(array($amt, intval($ord['id'])));
        $pdo->commit();
    } catch (Exception $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        fail_ex($e, 'Could not save the part payment', 500);
    }
    require_once __DIR__ . '/../lib/staff_demo.php';
    $left = round($due - $amt, 2);
    etel_staff_log($pdo, $u, 'payment_part_paid', $id, $ord['order_code'] . ': ' . number_format($amt, 2, '.', '') . ' of ' . number_format($due, 2, '.', '') . ' - ' . $reason);
    ok(array('message' => 'Marked as part paid. Still due: ETB ' . number_format($left, 2, '.', ''), 'paid' => round(floatval($ord['paid_amount']) + $amt, 2), 'due' => $left));
    break;
}
}
