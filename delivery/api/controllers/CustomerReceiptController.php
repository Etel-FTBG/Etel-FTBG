<?php
// ============================================================
// Receipt check at checkout:  customer_receipt_check { payment_id }
// Right after a customer sends the receipt link or number of a bank payment (confirm_bank_payment), the app asks this to look it up at the bank.
// The result is saved for staff (Admin > Payments shows it). It never marks anything paid, and the customer is only told "the bank confirms it"
// or nothing more: which check failed stays with staff, so nobody can use this to learn how to pass it.
// ============================================================
require_once __DIR__ . '/../lib/manual_pay_guard.php';
require_once __DIR__ . '/../lib/receipt_check.php';

switch ($action) {
case 'customer_receipt_check': {
    $pdo = db();
    $u = require_auth($pdo);
    $id = isset($body['payment_id']) ? intval($body['payment_id']) : 0;
    if ($id <= 0) fail('payment_id is required', 400);
    try {
        $s = $pdo->prepare('SELECT id, user_id, order_id, bank, amount, reference_no, status, created_at FROM bank_payments WHERE id = ?');
        $s->execute(array($id));
        $pay = $s->fetch(PDO::FETCH_ASSOC);
        if (!$pay || intval($pay['user_id']) !== intval($u['id'])) fail('Payment record not found', 404);
        if ($pay['status'] !== 'pending') ok(array('result' => 'team_will_check'));
        etel_rc_table($pdo);
        $out = etel_rc_saved($pdo, 'bank', $id);   // one bank question per payment; staff can ask again
        if (!$out) {
            $order = etel_mp_order($pdo, $pay['order_id']);
            $pay['due'] = $order ? etel_mp_due($order) : floatval($pay['amount']);
            $out = etel_rc_run($pdo, 'bank', $pay, $pay['reference_no'], 0);
        }
        ok(array('result' => $out['verdict'] === 'match' ? 'confirmed' : 'team_will_check'));
    } catch (Exception $e) { fail_ex($e, 'Could not check the receipt', 500); }
    break;
}
}
