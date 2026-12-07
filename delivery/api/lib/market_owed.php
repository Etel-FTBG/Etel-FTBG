<?php
// Market -> Delivery link: what the Market owes Delivery for the jobs it asked for.
//
// The Market charged its buyer the Delivery price and Delivery paid the courier as usual, so for every DELIVERED job
// the Market owes Delivery the delivery fee. This lists those jobs (by market_ref) and lets staff mark a batch repaid.
// Cancelled or unfinished jobs are never owed. Nothing here moves money by itself: it only reads and records.
//   admin_market_owed_report  {}                         (finance.view)   -> jobs not yet repaid, total, and the last repayments
//   admin_market_owed_settle  { up_to_id, reference? }   (finance.manage) -> marks every owed job with id <= up_to_id as repaid
require_once __DIR__ . '/market_link.php';

// Adds orders.market_repaid_at and orders.market_repaid_ref. Safe to call many times.
function etel_market_owed_ensure_schema($pdo) {
    static $done = false;
    if ($done) return;
    $done = true;
    try {
        etel_market_link_ensure_schema($pdo);
        $have = array();
        foreach ($pdo->query('SHOW COLUMNS FROM orders')->fetchAll() as $c) { $have[$c['Field']] = true; }
        if (empty($have['market_repaid_at'])) $pdo->exec('ALTER TABLE orders ADD COLUMN market_repaid_at DATETIME NULL DEFAULT NULL');
        if (empty($have['market_repaid_ref'])) $pdo->exec('ALTER TABLE orders ADD COLUMN market_repaid_ref VARCHAR(60) NULL DEFAULT NULL');
    } catch (Exception $e) { error_log('[ETEL] market owed schema: ' . $e->getMessage()); }
}

// Pure. Rows (id, market_ref, order_code, status, delivery_fee, delivered_at, market_repaid_at) -> the owed list and its total.
// Owed means: delivered, a Market job, a fee above zero, not yet repaid.
function etel_market_owed_summary($rows) {
    $jobs = array(); $total = 0; $max = 0;
    foreach ((array) $rows as $r) {
        if (!is_array($r)) continue;
        if (empty($r['market_ref']) || (isset($r['status']) ? $r['status'] : '') !== 'delivered') continue;
        if (!empty($r['market_repaid_at'])) continue;
        $fee = intval(round(floatval(isset($r['delivery_fee']) ? $r['delivery_fee'] : 0)));
        if ($fee <= 0) continue;
        $id = intval($r['id']);
        $jobs[] = array('order_id' => $id, 'market_ref' => (string) $r['market_ref'], 'order_code' => (string) $r['order_code'],
            'fee' => $fee, 'delivered_at' => isset($r['delivered_at']) ? $r['delivered_at'] : null);
        $total += $fee; if ($id > $max) $max = $id;
    }
    return array('jobs' => $jobs, 'total' => $total, 'count' => count($jobs), 'up_to_id' => $max);
}

// Pure. A repayment reference: letters, digits, space and - _ . / # only, up to 60 characters. Empty is allowed.
function etel_market_owed_reference($s) {
    $s = trim((string) $s);
    if ($s === '') return '';
    if (!preg_match('#^[A-Za-z0-9 _./\#-]{1,60}$#', $s)) return null;
    return $s;
}

function etel_market_owed_report($pdo) {
    etel_market_owed_ensure_schema($pdo);
    $rows = $pdo->query("SELECT id, market_ref, order_code, status, delivery_fee, delivered_at, market_repaid_at FROM orders
                         WHERE market_ref IS NOT NULL AND status = 'delivered' AND market_repaid_at IS NULL ORDER BY id ASC LIMIT 2000")->fetchAll();
    $out = etel_market_owed_summary($rows);
    $out['repaid'] = array();
    foreach ($pdo->query("SELECT market_repaid_ref AS reference, DATE(market_repaid_at) AS day, COUNT(*) AS jobs, SUM(delivery_fee) AS amount
                          FROM orders WHERE market_repaid_at IS NOT NULL GROUP BY market_repaid_ref, DATE(market_repaid_at) ORDER BY MAX(market_repaid_at) DESC LIMIT 10")->fetchAll() as $r) {
        $out['repaid'][] = array('reference' => (string) $r['reference'], 'day' => $r['day'], 'jobs' => intval($r['jobs']), 'amount' => intval(round(floatval($r['amount']))));
    }
    return $out;
}

// Marks every owed job with id <= $up_to_id as repaid. Only delivered, unpaid-back Market jobs change; one UPDATE, so a repeat does nothing.
function etel_market_owed_settle($pdo, $up_to_id, $reference) {
    etel_market_owed_ensure_schema($pdo);
    $up = intval($up_to_id);
    if ($up <= 0) return array('ok' => false, 'message' => 'Nothing to settle.');
    $ref = etel_market_owed_reference($reference);
    if ($ref === null) return array('ok' => false, 'message' => 'The reference may use letters, digits, spaces and - _ . / # only (60 at most).');
    $st = $pdo->prepare("UPDATE orders SET market_repaid_at = NOW(), market_repaid_ref = ? WHERE market_ref IS NOT NULL AND status = 'delivered' AND market_repaid_at IS NULL AND id <= ?");
    $st->execute(array($ref, $up));
    return array('ok' => true, 'settled' => intval($st->rowCount()));
}
