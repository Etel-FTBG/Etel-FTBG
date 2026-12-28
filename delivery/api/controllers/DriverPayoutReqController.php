<?php
// ============================================================
// Driver cash-out requests to Telebirr or a bank (Driver app, Money). The rules are in lib/driver_payout_req.php. ASCII only.
//   driver_payout_options   driver: balance, smallest amount, the ways, the last account used, the waiting request, the last 10 requests
//   driver_payout_request   driver: { amount, method telebirr|cbe|abyssinia, account_number, account_name }  holds the amount
//   driver_payout_cancel    driver: { id }  only while it is still waiting; the amount comes back
//   admin_payout_list       admin (finance.view): { status? } waiting first, with each driver's name and phone
//   admin_payout_decide     admin (finance.manage): { id, decision paid|rejected, reference (paid), note (rejected) }
// ============================================================
if (!defined('APP_VER')) { http_response_code(403); exit; }
require_once __DIR__ . '/../lib/driver_payout_req.php';

function dpr_is_driver($pdo, $uid) {
    $s = $pdo->prepare('SELECT 1 FROM ride_drivers WHERE user_id = ? LIMIT 1');
    $s->execute(array(intval($uid)));
    return (bool) $s->fetchColumn();
}

try {
switch ($action) {

case 'driver_payout_options': {
    $pdo = db();
    $u = require_auth($pdo);
    $uid = intval($u['id']);
    if (!dpr_is_driver($pdo, $uid)) fail('Only drivers can cash out.', 403);
    dpr_ensure($pdo);
    $h = $pdo->prepare('SELECT id, amount, method, account_number, account_name, status, reference, note, created_at, decided_at FROM driver_payout_requests WHERE user_id = ? ORDER BY id DESC LIMIT 10');
    $h->execute(array($uid));
    $rows = $h->fetchAll(PDO::FETCH_ASSOC);
    $open = null; $last = null;
    foreach ($rows as $r) {
        if ($open === null && $r['status'] === 'requested') $open = $r;
        if ($last === null) $last = array('method' => $r['method'], 'account_number' => $r['account_number'], 'account_name' => $r['account_name']);
    }
    $ways = array();
    foreach (dpr_methods() as $k => $label) $ways[] = array('key' => $k, 'label' => $label);
    ok(array('available' => dpr_available($pdo, $uid), 'min' => dpr_min($pdo), 'ways' => $ways, 'last' => $last, 'open' => $open, 'history' => $rows));
    break;
}

case 'driver_payout_request': {
    $pdo = db();
    $u = require_auth($pdo);
    $uid = intval($u['id']);
    if (!dpr_is_driver($pdo, $uid)) fail('Only drivers can cash out.', 403);
    $ob = $pdo->prepare('SELECT onboarded FROM ride_drivers WHERE user_id = ?'); $ob->execute(array($uid));
    if (intval($ob->fetchColumn()) !== 1) fail('Your driver account is not fully verified yet. Finish onboarding before you cash out.', 403);
    $amount = etel_validate_amount(isset($body['amount']) ? $body['amount'] : null);
    if ($amount === false) fail('amount must be a valid amount greater than 0');
    rate_limit_check($pdo, 'drv_payout_req:' . $uid, 10, 3600, 3600);
    rate_limit_fail($pdo, 'drv_payout_req:' . $uid);
    $r = dpr_request($pdo, $uid, $amount, strtolower(trim((string) (isset($body['method']) ? $body['method'] : ''))),
        isset($body['account_number']) ? $body['account_number'] : '', isset($body['account_name']) ? $body['account_name'] : '');
    if (!$r[0]) fail($r[2], $r[1]);
    try {
        if (function_exists('etel_push_send')) {
            $adm = $pdo->query("SELECT id FROM users WHERE role = 'admin' LIMIT 20")->fetchAll(PDO::FETCH_COLUMN);
            foreach ($adm as $aid) etel_push_send($pdo, intval($aid), 'Driver cash-out request', 'ETB ' . number_format($amount, 0) . ' by ' . $body['method'] . '. Open Ride Payments > Cash-outs.', array('action' => 'payout_request', 'id' => $r[3]));
        }
    } catch (Exception $e) { /* best effort */ }
    ok(array('id' => $r[3], 'amount' => $amount, 'held' => true));
    break;
}

case 'driver_payout_cancel': {
    $pdo = db();
    $u = require_auth($pdo);
    $uid = intval($u['id']);
    if (!dpr_is_driver($pdo, $uid)) fail('Only drivers can cash out.', 403);
    $id = isset($body['id']) ? intval($body['id']) : 0;
    if ($id <= 0) fail('id required');
    $r = dpr_close($pdo, $id, 'cancelled', 0, '', '', $uid);
    if (!$r[0]) fail($r[2], $r[1]);
    ok(array('cancelled' => true, 'available' => dpr_available($pdo, $uid)));
    break;
}

case 'admin_payout_list': {
    $pdo = db();
    etel_require_ride_pay($pdo, 'finance.view', 'rides.view');
    dpr_ensure($pdo);
    $st = isset($body['status']) ? (string) $body['status'] : '';
    $where = in_array($st, array('requested', 'paid', 'rejected', 'cancelled'), true) ? 'WHERE p.status = ' . $pdo->quote($st) : '';
    $rows = $pdo->query("SELECT p.id, p.user_id, p.amount, p.method, p.account_number, p.account_name, p.status, p.reference, p.note, p.created_at, p.decided_at, u.name AS driver_name, u.phone AS driver_phone
        FROM driver_payout_requests p LEFT JOIN users u ON u.id = p.user_id $where
        ORDER BY (p.status = 'requested') DESC, p.id DESC LIMIT 100")->fetchAll(PDO::FETCH_ASSOC);
    $w = $pdo->query("SELECT COUNT(*), COALESCE(SUM(amount), 0) FROM driver_payout_requests WHERE status = 'requested'")->fetch(PDO::FETCH_NUM);
    ok(array('requests' => $rows, 'waiting' => intval($w[0]), 'waiting_amount' => round(floatval($w[1]), 2)));
    break;
}

case 'admin_payout_decide': {
    $pdo = db();
    $admin = etel_require_ride_pay($pdo, 'finance.manage', 'rides.manage');
    $id = isset($body['id']) ? intval($body['id']) : 0;
    if ($id <= 0) fail('id required');
    $dec = isset($body['decision']) ? (string) $body['decision'] : '';
    if ($dec !== 'paid' && $dec !== 'rejected') fail('decision must be paid or rejected');
    $ref = isset($body['reference']) ? mb_substr(trim((string) $body['reference']), 0, 60) : '';
    $note = isset($body['note']) ? mb_substr(trim((string) $body['note']), 0, 255) : '';
    if ($dec === 'paid' && $ref === '') fail('Enter the transfer reference so the payment can be traced.');
    if ($dec === 'rejected' && $note === '') fail('Write a short reason; the driver will see it.');
    $r = dpr_close($pdo, $id, $dec, intval($admin['id']), $dec === 'paid' ? $ref : '', $note, 0);
    if (!$r[0]) fail($r[2], $r[1]);
    $row = $r[3];
    try {
        if (function_exists('etel_push_send')) {
            $title = $dec === 'paid' ? 'Cash-out paid' : 'Cash-out not paid';
            $text = $dec === 'paid' ? 'ETB ' . number_format(floatval($row['amount']), 0) . ' was sent to your ' . $row['method'] . ' account. Reference ' . $ref . '.'
                : 'Your cash-out of ETB ' . number_format(floatval($row['amount']), 0) . ' was not paid: ' . $note . ' The money is back in your balance.';
            etel_push_send($pdo, intval($row['user_id']), $title, $text, array('action' => 'payout_decided', 'id' => $id));
        }
    } catch (Exception $e) { /* best effort */ }
    ok(array('id' => $id, 'status' => $dec));
    break;
}

default:
    break;
}
} catch (Exception $e) {
    fail_ex($e, 'Cash-out request failed', 500);
}
