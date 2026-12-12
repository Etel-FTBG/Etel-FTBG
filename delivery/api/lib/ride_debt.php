<?php
// Driver debt limit (audit C3). The commission (5% etc.) is taken from the driver's Etel money balance on EVERY completed
// trip, cash or wallet. The balance may go below zero: that is what the driver owes Etel (a running tab). Before, the tab had
// no limit. Now: when the tab is bigger than the limit, the driver cannot take new CASH trips until they top up.
//
// The limit is the owner's setting (app_hub_settings key ride_debt_limit, ETB). Not set = 500. 0 = switched off.
// Wallet trips are never blocked (Etel holds that money, so the tab can shrink), only cash trips and street hails.
// ASCII only.

if (!function_exists('etel_ride_debt_limit')) {

function etel_ride_debt_default() { return 500; }

/* The limit in ETB; 0 means no limit. */
function etel_ride_debt_limit($pdo) {
    try {
        $s = $pdo->prepare("SELECT setting_value FROM app_hub_settings WHERE setting_key = 'ride_debt_limit'");
        $s->execute();
        $v = $s->fetchColumn();
        if ($v === false || $v === null || trim((string)$v) === '') return etel_ride_debt_default();
        $n = intval($v);
        return ($n < 0) ? etel_ride_debt_default() : $n;
    } catch (Exception $e) { return etel_ride_debt_default(); }
}

/* What the driver owes now, in ETB (0 when the balance is zero or above). */
function etel_ride_debt_owed($pdo, $uid) {
    try {
        $s = $pdo->prepare("SELECT etel_money_balance FROM ride_drivers WHERE user_id = ?");
        $s->execute(array(intval($uid)));
        $b = $s->fetchColumn();
        if ($b === false || $b === null) return 0.0;
        $b = floatval($b);
        return $b < 0 ? round(-$b, 2) : 0.0;
    } catch (Exception $e) { return 0.0; }
}

/* array(owed, limit, blocked, left). blocked = the limit is on and the tab is over it. */
function etel_ride_debt_state($pdo, $uid) {
    $limit = etel_ride_debt_limit($pdo);
    $owed = etel_ride_debt_owed($pdo, $uid);
    $blocked = ($limit > 0 && $owed > $limit);
    return array('owed' => $owed, 'limit' => $limit, 'blocked' => $blocked, 'left' => ($limit > 0 ? max(0, round($limit - $owed, 2)) : null));
}

function etel_ride_debt_message($st) {
    return 'You owe ETB ' . number_format($st['owed'], 0) . ' in commission (the limit is ETB ' . number_format($st['limit'], 0)
        . '). Top up your Etel money to take cash trips again. Wallet trips still work.';
}

/* Call before a driver takes a trip paid in $paymentMethod. Fails the request (402) when cash is blocked. */
function etel_ride_debt_gate($pdo, $uid, $paymentMethod) {
    $pm = strtolower(trim((string)$paymentMethod));
    if ($pm === 'wallet' || $pm === 'chapa') return;
    $st = etel_ride_debt_state($pdo, $uid);
    if (!$st['blocked']) return;
    fail(etel_ride_debt_message($st), 402, array('reason' => 'debt_limit', 'owed' => $st['owed'], 'limit' => $st['limit']));
}

/* For Admin > Driver trust: the limit, and the drivers who owe something (biggest first, at most 30). */
function etel_ride_debt_overview($pdo) {
    $limit = etel_ride_debt_limit($pdo);
    $out = array('limit' => $limit, 'default' => etel_ride_debt_default(), 'over' => 0, 'drivers' => array());
    try {
        $q = $pdo->query("SELECT d.user_id AS id, u.name, u.phone, d.online, (-d.etel_money_balance) AS owed
                          FROM ride_drivers d JOIN users u ON u.id = d.user_id
                          WHERE d.etel_money_balance < 0 ORDER BY d.etel_money_balance ASC LIMIT 30");
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $owed = round(floatval($r['owed']), 2);
            $over = ($limit > 0 && $owed > $limit);
            if ($over) $out['over']++;
            $out['drivers'][] = array('id' => intval($r['id']), 'name' => $r['name'], 'phone' => $r['phone'], 'online' => intval($r['online']), 'owed' => $owed, 'blocked' => $over);
        }
    } catch (Exception $e) { error_log('[ETEL][debt] ' . $e->getMessage()); }
    return $out;
}

}
