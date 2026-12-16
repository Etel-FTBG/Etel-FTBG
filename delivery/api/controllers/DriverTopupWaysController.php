<?php
// ============================================================
// Driver top-up ways (Driver app, Money). The admin chooses which ways a driver sees; the driver app shows only those.
//   driver_topup_ways          driver: the ways that are on, with what the driver needs (Etel Pay number, banks, office text, Chapa on/off)
//   driver_topup_chapa_init    driver: { amount } start a Chapa checkout; the balance is credited when Chapa confirms (chapa_settle, kind topup)
//   driver_topup_cash_request  driver: { amount, note? } "I will pay cash at an Etel office or agent"; lands as PENDING (source cash_agent)
//   admin_topup_ways_get       admin (finance.view): the four ways, on or off, the text, and why a way is not offered yet
//   admin_topup_ways_save      admin (finance.manage): { ways: { etelpay|chapa|bank|cash: { enabled, details } } }
// Etel Pay and bank transfer keep using driver_topup_etel_money / driver_submit_manual_topup (RideController): they stay PENDING until an
// admin approves (admin_approve_etel_topup). Chapa is the only way credited at once, because the server itself checks the amount with Chapa.
// Defaults when the admin has saved nothing: Etel Pay on, Bank on, Chapa off, Cash off (so nothing changes for drivers until the admin acts).
// ASCII only.
// ============================================================
if (!defined('APP_VER')) { http_response_code(403); exit; }
require_once __DIR__ . '/../lib/schema_helpers.php';

function dtw_keys() { return array('etelpay', 'chapa', 'bank', 'cash'); }
function dtw_defaults() { return array('etelpay' => 1, 'chapa' => 0, 'bank' => 1, 'cash' => 0); }

function dtw_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $pdo->exec("CREATE TABLE IF NOT EXISTS driver_topup_ways (
        way_key VARCHAR(12) NOT NULL,
        enabled TINYINT(1) NOT NULL DEFAULT 0,
        details VARCHAR(500) NOT NULL DEFAULT '',
        updated_by INT UNSIGNED NULL,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (way_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS driver_etel_money_topups (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        user_id INT UNSIGNED NOT NULL,
        amount DECIMAL(12,2) NOT NULL,
        tx_ref VARCHAR(40) NOT NULL,
        source VARCHAR(20) NOT NULL DEFAULT 'etelpay',
        status VARCHAR(20) NOT NULL DEFAULT 'pending',
        note VARCHAR(255) NULL,
        receipt_image_url VARCHAR(500) NULL,
        approved_by INT UNSIGNED NULL,
        approved_at DATETIME NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (id),
        UNIQUE KEY uk_tx_ref (tx_ref)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $done = true;
}

// array(key => array(enabled, details)) with the defaults filled in
function dtw_load($pdo) {
    dtw_ensure($pdo);
    $out = array();
    $def = dtw_defaults();
    foreach (dtw_keys() as $k) $out[$k] = array('enabled' => $def[$k], 'details' => '');
    foreach ($pdo->query("SELECT way_key, enabled, details FROM driver_topup_ways")->fetchAll(PDO::FETCH_ASSOC) as $r) {
        if (isset($out[$r['way_key']])) $out[$r['way_key']] = array('enabled' => intval($r['enabled']) ? 1 : 0, 'details' => (string) $r['details']);
    }
    return $out;
}

function dtw_banks($pdo) {
    try {
        return $pdo->query("SELECT display_name, account_name, account_number FROM bank_accounts WHERE active=1 ORDER BY display_name ASC")->fetchAll(PDO::FETCH_ASSOC);
    } catch (Exception $e) { return array(); }
}

function dtw_is_driver($pdo, $uid) {
    $s = $pdo->prepare("SELECT 1 FROM ride_drivers WHERE user_id=? LIMIT 1");
    $s->execute(array($uid));
    return (bool) $s->fetchColumn();
}

try {
switch ($action) {

case 'driver_topup_ways': {
    $pdo = db();
    $u = require_auth($pdo);
    if (!dtw_is_driver($pdo, intval($u['id']))) fail('Only drivers can top up.', 403);
    require_once __DIR__ . '/../chapa_bridge.php';
    $cfg = dtw_load($pdo);
    $ways = array();
    if ($cfg['etelpay']['enabled']) {
        $phone = '';
        try { require_once __DIR__ . '/../etel_pay_bridge.php'; $phone = (string) etel_pay_merchant_phone(); } catch (Exception $e) { $phone = ''; }
        $ways[] = array('key' => 'etelpay', 'phone' => $phone, 'details' => $cfg['etelpay']['details']);
    }
    if ($cfg['chapa']['enabled'] && chapa_enabled()) $ways[] = array('key' => 'chapa', 'details' => $cfg['chapa']['details']);
    $banks = dtw_banks($pdo);
    if ($cfg['bank']['enabled'] && count($banks) > 0) $ways[] = array('key' => 'bank', 'banks' => $banks, 'details' => $cfg['bank']['details']);
    if ($cfg['cash']['enabled'] && trim($cfg['cash']['details']) !== '') $ways[] = array('key' => 'cash', 'details' => $cfg['cash']['details']);
    ok(array('ways' => $ways));
    break;
}

case 'driver_topup_chapa_init': {
    $pdo = db();
    $u = require_auth($pdo);
    $uid = intval($u['id']);
    if (!dtw_is_driver($pdo, $uid)) fail('Only drivers can top up.', 403);
    require_once __DIR__ . '/../chapa_bridge.php';
    $cfg = dtw_load($pdo);
    if (!$cfg['chapa']['enabled'] || !chapa_enabled()) fail('Card and mobile money top-up is not available now. Choose another way.', 503);
    $amount = etel_validate_amount(isset($body['amount']) ? $body['amount'] : null);
    if ($amount === false) fail('amount must be a valid amount greater than 0');
    if ($amount < 10 || $amount > 50000) fail('A top-up must be between ETB 10 and ETB 50000', 400);
    rate_limit_check($pdo, 'drv_topup_chapa:' . $uid, 10, 3600, 3600);
    rate_limit_fail($pdo, 'drv_topup_chapa:' . $uid);
    chapa_ensure_table($pdo);
    $txRef = 'EDU-' . $uid . '-' . strtoupper(bin2hex(random_bytes(5)));
    $pdo->prepare("INSERT INTO chapa_payments (tx_ref, kind, target_id, user_id, amount) VALUES (?,?,?,?,?)")
        ->execute(array($txRef, 'topup', $uid, $uid, $amount));
    $base = chapa_base_url();
    $url = chapa_initialize($txRef, $amount, $u,
        $base . '/api/chapa-return.php?tx_ref=' . rawurlencode($txRef) . '&kind=topup',
        $base . '/api/chapa-callback.php');
    if (!$url) {
        $pdo->prepare("UPDATE chapa_payments SET status='failed' WHERE tx_ref=?")->execute(array($txRef));
        fail('Could not reach Chapa right now. Please try again or choose another way.', 502);
    }
    ok(array('checkout_url' => $url, 'tx_ref' => $txRef, 'amount' => $amount));
    break;
}

case 'driver_topup_cash_request': {
    $pdo = db();
    $u = require_auth($pdo);
    $uid = intval($u['id']);
    if (!dtw_is_driver($pdo, $uid)) fail('Only drivers can top up.', 403);
    $cfg = dtw_load($pdo);
    if (!$cfg['cash']['enabled']) fail('Cash top-up is not available now. Choose another way.', 503);
    $amount = etel_validate_amount(isset($body['amount']) ? $body['amount'] : null);
    if ($amount === false) fail('amount must be a valid amount greater than 0');
    $note = isset($body['note']) ? mb_substr(trim((string) $body['note']), 0, 255) : '';
    rate_limit_check($pdo, 'drv_topup_cash:' . $uid, 10, 3600, 3600);
    rate_limit_fail($pdo, 'drv_topup_cash:' . $uid);
    dtw_ensure($pdo);
    $dup = $pdo->prepare("SELECT COUNT(*) FROM driver_etel_money_topups WHERE user_id=? AND source='cash_agent' AND status='pending'");
    $dup->execute(array($uid));
    if (intval($dup->fetchColumn()) >= 3) fail('You already have cash top-ups waiting. Wait for the office to confirm them.', 429);
    $ref = 'cash-' . $uid . '-' . time() . '-' . bin2hex(random_bytes(3));
    $pdo->prepare("INSERT INTO driver_etel_money_topups (user_id, amount, tx_ref, source, status, note) VALUES (?, ?, ?, 'cash_agent', 'pending', ?)")
        ->execute(array($uid, $amount, $ref, $note));
    ok(array('id' => intval($pdo->lastInsertId()), 'amount' => $amount, 'status' => 'pending',
             'message' => 'Your cash top-up of ETB ' . number_format($amount, 2) . ' is saved. Pay it at the Etel office or agent. It is added to your balance when they confirm.'));
    break;
}

case 'admin_topup_ways_get': {
    $pdo = db();
    require_admin($pdo, 'finance.view');
    require_once __DIR__ . '/../chapa_bridge.php';
    $cfg = dtw_load($pdo);
    $nBanks = count(dtw_banks($pdo));
    $why = array('etelpay' => '', 'chapa' => chapa_enabled() ? '' : 'Chapa has no secret key yet (Admin, Payments and banks).',
                 'bank' => $nBanks > 0 ? '' : 'No active bank account yet (Admin, Payments and banks).',
                 'cash' => trim($cfg['cash']['details']) !== '' ? '' : 'Write the office or agent text first.');
    $out = array();
    foreach (dtw_keys() as $k) {
        $out[] = array('key' => $k, 'enabled' => $cfg[$k]['enabled'], 'details' => $cfg[$k]['details'], 'blocked' => $why[$k]);
    }
    ok(array('ways' => $out, 'banks' => $nBanks));
    break;
}

case 'admin_topup_ways_save': {
    $pdo = db();
    $admin = require_admin($pdo, 'finance.manage');
    $in = isset($body['ways']) && is_array($body['ways']) ? $body['ways'] : array();
    dtw_ensure($pdo);
    $n = 0;
    foreach (dtw_keys() as $k) {
        if (!isset($in[$k]) || !is_array($in[$k])) continue;
        $en = !empty($in[$k]['enabled']) ? 1 : 0;
        $det = isset($in[$k]['details']) ? trim((string) $in[$k]['details']) : '';
        if (mb_strlen($det) > 500 || preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', $det)) fail('The text for ' . $k . ' is too long or has hidden characters.', 400);
        $pdo->prepare("INSERT INTO driver_topup_ways (way_key, enabled, details, updated_by) VALUES (?,?,?,?)
                       ON DUPLICATE KEY UPDATE enabled=VALUES(enabled), details=VALUES(details), updated_by=VALUES(updated_by), updated_at=CURRENT_TIMESTAMP")
            ->execute(array($k, $en, $det, isset($admin['id']) ? intval($admin['id']) : null));
        $n++;
    }
    ok(array('saved' => $n, 'message' => 'Saved. Drivers see the new list at once.'));
    break;
}

default:
    break;
}
} catch (Exception $e) {
    fail_ex($e, 'Top-up ways failed', 500);
}
