<?php
// ============================================================
// Admin Payments page (Admin > Money > Payments).
//   admin_payments_page {} -> the queue of Telebirr and bank payments waiting on a person, with a check on each, and the tab numbers (read only)
//   admin_payment_reject { type: telebirr|bank, id, reason } -> turn a payment down and keep the reason in the history
// Looking needs finance.view; rejecting needs finance.manage (the same as the old confirm and reject).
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
}
