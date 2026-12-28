<?php
/* Driver cash-out REQUESTS to Telebirr or a bank (CBE, Abyssinia). ASCII only.
 * The existing driver_cashout pays the driver's earnings into his Etel Pay wallet at once. Many drivers want the money on Telebirr or in a bank account.
 * ETEL has no business API for those transfers, so staff pay by hand. This file holds the rules; the five actions are in controllers/DriverPayoutReqController.php.
 *   driver files a request  -> the amount is HELD at once (ride_drivers.total_paid_out goes up, so it cannot be cashed out twice)
 *   staff pay by hand       -> mark it paid with the transfer reference (the amount stays counted as paid out)
 *   staff reject, or the driver cancels while it is still waiting -> the amount goes back (total_paid_out goes down)
 * The status change is the claim (UPDATE ... WHERE status='requested'): two clicks, or a cancel racing a decision, can never return or pay the money twice.
 * Money maths run inside one transaction with the driver row locked; the CREATE TABLE runs before it (DDL ends a transaction in MySQL). */
if (!function_exists('dpr_methods')) {

function dpr_methods() { return array('telebirr' => 'Telebirr', 'cbe' => 'Commercial Bank of Ethiopia', 'abyssinia' => 'Bank of Abyssinia'); }

function dpr_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $pdo->exec("CREATE TABLE IF NOT EXISTS driver_payout_requests (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        user_id INT UNSIGNED NOT NULL,
        amount DECIMAL(12,2) NOT NULL,
        method VARCHAR(12) NOT NULL,
        account_number VARCHAR(40) NOT NULL,
        account_name VARCHAR(80) NOT NULL,
        status VARCHAR(12) NOT NULL DEFAULT 'requested',
        reference VARCHAR(60) NULL,
        note VARCHAR(255) NULL,
        decided_by INT UNSIGNED NULL,
        decided_at DATETIME NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        KEY idx_user_status (user_id, status),
        KEY idx_status (status, id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $done = true;
}

/* Smallest request, ETB. Owner can change it with the pricing rule driver_payout_min (default 100). */
function dpr_min($pdo) {
    require_once __DIR__ . '/ride_fare.php';
    return max(1, rides_rule_value($pdo, 'driver_payout_min', 100));
}

/* Returns array(true, cleaned number) or array(false, message). Telebirr = an Ethiopian mobile number (09.. or 07.., 10 digits). Bank = 6 to 20 digits. */
function dpr_clean_account($method, $raw) {
    $digits = preg_replace('/[^0-9]/', '', (string) $raw);
    if ($method === 'telebirr') {
        if (strpos($digits, '251') === 0 && strlen($digits) === 12) $digits = '0' . substr($digits, 3);
        if (strlen($digits) === 9 && ($digits[0] === '9' || $digits[0] === '7')) $digits = '0' . $digits;
        if (!preg_match('/^0[79][0-9]{8}$/', $digits)) return array(false, 'Enter the Telebirr phone number, for example 0911223344.');
        return array(true, $digits);
    }
    if (strlen($digits) < 6 || strlen($digits) > 20) return array(false, 'Enter the bank account number (digits only).');
    return array(true, $digits);
}

function dpr_available($pdo, $uid) {
    $s = $pdo->prepare('SELECT total_earnings, total_paid_out FROM ride_drivers WHERE user_id = ?');
    $s->execute(array(intval($uid)));
    $r = $s->fetch(PDO::FETCH_ASSOC);
    return $r ? round(floatval($r['total_earnings']) - floatval($r['total_paid_out']), 2) : 0.0;
}

/* Files a request and holds the amount. Returns array(ok, code, message, id). */
function dpr_request($pdo, $uid, $amount, $method, $acct, $name) {
    dpr_ensure($pdo);
    $uid = intval($uid);
    $m = dpr_methods();
    if (!isset($m[$method])) return array(false, 400, 'Choose Telebirr, CBE or Abyssinia.', 0);
    $c = dpr_clean_account($method, $acct);
    if (!$c[0]) return array(false, 400, $c[1], 0);
    $name = trim(preg_replace('/\s+/', ' ', (string) $name));
    if (function_exists('mb_strlen') ? (mb_strlen($name) < 2 || mb_strlen($name) > 80) : (strlen($name) < 2 || strlen($name) > 80)) return array(false, 400, 'Enter the name on the account.', 0);
    $amount = round(floatval($amount), 2);
    $min = dpr_min($pdo);
    if ($amount < $min) return array(false, 400, 'The smallest cash-out is ETB ' . number_format($min, 0) . '.', 0);
    $pdo->beginTransaction();
    try {
        $d = $pdo->prepare('SELECT total_earnings, total_paid_out FROM ride_drivers WHERE user_id = ? FOR UPDATE');
        $d->execute(array($uid));
        $row = $d->fetch(PDO::FETCH_ASSOC);
        if (!$row) { $pdo->rollBack(); return array(false, 404, 'Driver profile not found', 0); }
        $o = $pdo->prepare("SELECT COUNT(*) FROM driver_payout_requests WHERE user_id = ? AND status = 'requested'");
        $o->execute(array($uid));
        if (intval($o->fetchColumn()) > 0) { $pdo->rollBack(); return array(false, 409, 'You already have a cash-out waiting. Wait for the office to pay it, or cancel it first.', 0); }
        $avail = round(floatval($row['total_earnings']) - floatval($row['total_paid_out']), 2);
        if (round($amount - $avail, 2) > 0) { $pdo->rollBack(); return array(false, 400, 'That is more than your balance (ETB ' . number_format($avail, 2) . ').', 0); }
        $pdo->prepare('UPDATE ride_drivers SET total_paid_out = total_paid_out + ? WHERE user_id = ?')->execute(array($amount, $uid));
        $pdo->prepare("INSERT INTO driver_payout_requests (user_id, amount, method, account_number, account_name, status) VALUES (?, ?, ?, ?, ?, 'requested')")
            ->execute(array($uid, $amount, $method, $c[1], $name));
        $id = intval($pdo->lastInsertId());
        $pdo->commit();
        return array(true, 200, 'Requested', $id);
    } catch (Exception $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        error_log('[ETEL][payout_req] request failed: ' . $e->getMessage());
        return array(false, 500, 'Could not save your cash-out. Try again.', 0);
    }
}

/* Moves a WAITING request to a final status and (for cancel and reject) gives the amount back. $who = the user id deciding (0 for the driver).
   $uidOnly: when set, only that driver's own request. Returns array(ok, code, message, row). */
function dpr_close($pdo, $id, $status, $who, $reference, $note, $uidOnly) {
    dpr_ensure($pdo);
    $id = intval($id);
    $pdo->beginTransaction();
    try {
        $q = 'SELECT * FROM driver_payout_requests WHERE id = ?' . ($uidOnly ? ' AND user_id = ' . intval($uidOnly) : '') . ' FOR UPDATE';
        $s = $pdo->prepare($q); $s->execute(array($id));
        $r = $s->fetch(PDO::FETCH_ASSOC);
        if (!$r) { $pdo->rollBack(); return array(false, 404, 'Request not found', null); }
        if ($r['status'] !== 'requested') { $pdo->rollBack(); return array(false, 409, 'This request is already ' . $r['status'] . '.', $r); }
        $u = $pdo->prepare("UPDATE driver_payout_requests SET status = ?, reference = ?, note = ?, decided_by = ?, decided_at = NOW() WHERE id = ? AND status = 'requested'");
        $u->execute(array($status, $reference === '' ? null : $reference, $note === '' ? null : $note, $who ? intval($who) : null, $id));
        if ($u->rowCount() !== 1) { $pdo->rollBack(); return array(false, 409, 'This request was just decided.', $r); }
        if ($status !== 'paid') {
            $pdo->prepare('UPDATE ride_drivers SET total_paid_out = GREATEST(0, total_paid_out - ?) WHERE user_id = ?')->execute(array(floatval($r['amount']), intval($r['user_id'])));
        }
        $pdo->commit();
        $r['status'] = $status;
        return array(true, 200, 'Done', $r);
    } catch (Exception $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        error_log('[ETEL][payout_req] close failed: ' . $e->getMessage());
        return array(false, 500, 'Could not update the request. Try again.', null);
    }
}

}
