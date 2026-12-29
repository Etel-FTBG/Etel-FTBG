<?php
/* ETEL Pay: the daily limit on what a member pays out. Plain ASCII.
   It covers Send, escrow hold, QR pay, payment links and NFC tap.
   Two places can set it: Admin > Settings > "Daily send limit" (saved as etel_pay_daily_limit),
   and EP_DAILY_LIMIT in config.php. The smaller limit that is set wins; 0 or empty means "not set". */
function ep_daily_limit_pick($admin, $config) {
    $a = is_numeric($admin) ? (float)$admin : 0;
    $c = is_numeric($config) ? (float)$config : 0;
    if ($a <= 0) return $c > 0 ? $c : 0;
    if ($c <= 0) return $a;
    return min($a, $c);
}

/* Call INSIDE the money transaction, after the payer was debited and before the new row is written:
   the debit locks the payer's row, so two payments at the same moment cannot both slip under the limit.
   Returns array() when allowed, else array(message, http code). The caller then rolls back.
   Admin debits (withdraw) and dispute refunds are not the member's own payments: not counted. */
function ep_daily_limit_problem($pdo, $uid, $amount) {
    try {
        $q = $pdo->prepare('SELECT option_value FROM ' . EP_TBL_PREFIX . 'options WHERE option_name = ? LIMIT 1');
        $q->execute(array('etel_pay_daily_limit'));
        $limit = ep_daily_limit_pick($q->fetchColumn(), defined('EP_DAILY_LIMIT') ? EP_DAILY_LIMIT : 0);
        if ($limit <= 0) return array();
        $s = $pdo->prepare('SELECT COALESCE(SUM(amount),0) FROM ' . EP_TBL_TX . ' WHERE sender_ep_id = ? AND currency = "ETB" AND type NOT IN ("withdraw","refund") AND created_at >= CURDATE()');
        $s->execute(array($uid));
        if (round((float)$s->fetchColumn() + $amount, 2) > $limit) return array('Daily send limit reached (' . $limit . ' ETB)', 400);
        return array();
    } catch (Exception $e) {
        return array('Could not check the daily limit. Nothing was sent. Try again.', 503);
    }
}

/* For the Limits and safety page only (read, never decides a payment): the limit that applies and today's total.
   The same limit and the same rows as the check above. array() when it cannot be read. */
function ep_daily_limit_status($pdo, $uid) {
    try {
        $q = $pdo->prepare('SELECT option_value FROM ' . EP_TBL_PREFIX . 'options WHERE option_name = ? LIMIT 1');
        $q->execute(array('etel_pay_daily_limit'));
        $limit = ep_daily_limit_pick($q->fetchColumn(), defined('EP_DAILY_LIMIT') ? EP_DAILY_LIMIT : 0);
        $s = $pdo->prepare('SELECT COALESCE(SUM(amount),0) FROM ' . EP_TBL_TX . ' WHERE sender_ep_id = ? AND currency = "ETB" AND type NOT IN ("withdraw","refund") AND created_at >= CURDATE()');
        $s->execute(array($uid));
        return array('daily_limit' => (float)$limit, 'sent_today' => round((float)$s->fetchColumn(), 2));
    } catch (Exception $e) {
        return array();
    }
}

/* For the wallet API (not the NFC file): stop here, with the transaction undone, when the payment is over the limit. */
function ep_daily_limit_guard($pdo, $uid, $amount) {
    $p = ep_daily_limit_problem($pdo, $uid, $amount);
    if (!$p) return;
    $pdo->rollBack();
    ep_err($p[0], $p[1]);
}
