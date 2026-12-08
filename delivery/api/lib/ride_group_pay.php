<?php
// ============================================================
// ETEL Ride - group trips: paying a share from the Etel Pay wallet (rules in api/lib/ride_group.php).
//   Each rider can pay HIS OWN share from his wallet while the trip is on the road; he sends the share to the Etel Delivery merchant
//   account from his phone (his PIN never reaches us) and we verify the transfer server to server, once, before we record it.
//   Riders who do not pay by wallet pay their share in cash to the driver, as before.
//   When the ride is completed (lib/ride_fare.php rides_complete_and_pay) the wallet part is credited to the driver like any
//   wallet trip and only the rest counts as cash. The ride is then 'wallet' (all paid) or 'mixed'.
//   The wallet is only offered where rides_wallet_enabled() says so, the same switch as a normal ride.
// ============================================================

if (!function_exists('ride_group_pay_ensure')) {

function ride_group_pay_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $pdo->exec("CREATE TABLE IF NOT EXISTS ride_group_payments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        group_id INT NOT NULL,
        user_id INT NOT NULL,
        amount DECIMAL(10,2) NOT NULL,
        tx_ref VARCHAR(64) NOT NULL,
        created_at DATETIME NOT NULL,
        UNIQUE KEY uq_rgp_member (group_id, user_id),
        UNIQUE KEY uq_rgp_tx (tx_ref)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $done = true;
}

/* Who has paid by wallet in this group: user_id => amount. */
function ride_group_paid_map($pdo, $gid) {
    $out = array();
    try {
        ride_group_pay_ensure($pdo);
        $s = $pdo->prepare("SELECT user_id, amount FROM ride_group_payments WHERE group_id=?");
        $s->execute(array(intval($gid)));
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) $out[intval($r['user_id'])] = floatval($r['amount']);
    } catch (Exception $e) { /* no table yet: nobody has paid by wallet */ }
    return $out;
}

/* The part of this ride's fare already paid by wallet (0 for a normal ride), never more than the fare. */
function ride_group_wallet_part($pdo, $rideId, $fare) {
    try {
        ride_group_pay_ensure($pdo);
        $s = $pdo->prepare("SELECT COALESCE(SUM(p.amount),0) FROM ride_group_payments p JOIN ride_groups g ON g.id = p.group_id WHERE g.ride_id=?");
        $s->execute(array(intval($rideId)));
        return max(0.0, min(floatval($fare), floatval($s->fetchColumn())));
    } catch (Exception $e) { return 0.0; }
}

/* Is this ride a group trip? (the normal full-fare wallet payment must not be used on it) */
function ride_group_is_group_ride($pdo, $rideId) {
    try {
        $s = $pdo->prepare("SELECT 1 FROM ride_groups WHERE ride_id=? LIMIT 1");
        $s->execute(array(intval($rideId)));
        return (bool)$s->fetchColumn();
    } catch (Exception $e) { return false; }
}

/* One place that asks Etel Pay if the transfer is real. A test server may define it first (auto_prepend_file) to avoid the live wallet. */
if (!function_exists('ride_group_verify_payment')) {
function ride_group_verify_payment($txRef, $phone, $amount) {
    require_once __DIR__ . '/../etel_pay_bridge.php';
    return etel_pay_verify_tx($txRef, $phone, $amount);
}
}
if (!function_exists('ride_group_claim_payment')) {
function ride_group_claim_payment($pdo, $txRef) {
    require_once __DIR__ . '/../etel_pay_bridge.php';
    return etel_pay_claim_tx($pdo, $txRef, 'ride');
}
}

}
