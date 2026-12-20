<?php
/**
 * Shop first, then courier.
 *
 * A shop order is offered to couriers only AFTER the shop taps "Start Preparing"
 * (order_assignments.status moves from 'pending' to 'preparing'). Until then the
 * shop is the only one who is told, so a courier never accepts a job the shop
 * has not started. Packages have no shop and are not affected.
 *
 * Admin switch: pricing_rules.courier_after_shop = 0 turns this off (old way:
 * couriers are told at once). A missing row means ON.
 * If the shop does nothing, the shop gets a reminder after pricing_rules
 * shop_wait_remind_min (default 5) and again, with a flag on the admin Dispatch
 * board, after shop_wait_alert_min (default 10). Nothing is cancelled or refunded
 * here: staff decide. No money is touched.
 */

function etel_shop_first_on($pdo) {
    try {
        $q = $pdo->prepare("SELECT rule_value FROM pricing_rules WHERE rule_key = 'courier_after_shop' LIMIT 1");
        $q->execute();
        $v = $q->fetchColumn();
        return ($v === false || $v === null) ? true : (intval($v) !== 0);
    } catch (Exception $e) { return true; }
}

/** Assignment statuses that already count as "the shop has started" (used by the courier job list). */
function etel_shop_first_statuses($pdo) {
    return etel_shop_first_on($pdo) ? "'preparing','assigned','accepted'" : "'pending','preparing','assigned','accepted'";
}

/** Pure: true while a shop order still waits for the shop. */
function etel_shop_first_blocks($order_kind, $service_giver_id, $asg_status) {
    if ($order_kind === 'package') return false;
    if (intval($service_giver_id) <= 0) return false;
    return ($asg_status === null || $asg_status === '' || $asg_status === 'pending');
}

/** True when this order is a shop order whose shop has not started preparing and the rule is on. */
function etel_shop_first_waiting($pdo, $order_id) {
    if (!etel_shop_first_on($pdo)) return false;
    try {
        $q = $pdo->prepare("SELECT o.order_kind, oa.service_giver_id, oa.status FROM orders o
                            LEFT JOIN order_assignments oa ON oa.order_id = o.id WHERE o.id = ? ORDER BY oa.id DESC LIMIT 1");
        $q->execute(array((int)$order_id));
        $r = $q->fetch(PDO::FETCH_ASSOC);
        return $r ? etel_shop_first_blocks($r['order_kind'], $r['service_giver_id'], $r['status']) : false;
    } catch (Exception $e) { return false; }
}

function etel_shop_first_minutes($pdo, $key, $default) {
    try {
        $q = $pdo->prepare("SELECT rule_value FROM pricing_rules WHERE rule_key = ? LIMIT 1");
        $q->execute(array($key));
        $v = $q->fetchColumn();
        if ($v !== false && $v !== null && intval($v) > 0) return intval($v);
    } catch (Exception $e) {}
    return $default;
}

/** Reminders to a shop that has not started an order. Lazy; called from etel_offers_sweep. Returns the number sent. */
function etel_shopwait_sweep($pdo, $force = false) {
    static $ran = false;
    if ($ran && !$force) return 0;
    $ran = true;
    if (!etel_shop_first_on($pdo)) return 0;
    $n = 0;
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS shop_wait_reminders (order_id INT NOT NULL, stage TINYINT NOT NULL, sent_at DATETIME NOT NULL, PRIMARY KEY (order_id, stage))");
        $m1 = etel_shop_first_minutes($pdo, 'shop_wait_remind_min', 5);
        $m2 = etel_shop_first_minutes($pdo, 'shop_wait_alert_min', 10);
        $s = $pdo->query("SELECT o.id, o.order_code, sg.user_id AS shop_user, TIMESTAMPDIFF(MINUTE, o.placed_at, NOW()) AS age_min
            FROM orders o JOIN order_assignments oa ON oa.order_id = o.id JOIN service_givers sg ON sg.id = oa.service_giver_id
            WHERE o.status = 'pending' AND (o.courier_id IS NULL OR o.courier_id = 0) AND (o.order_kind IS NULL OR o.order_kind <> 'package')
              AND (oa.status IS NULL OR oa.status = '' OR oa.status = 'pending')
              AND NOT (o.payment_method = 'chapa' AND o.payment_status <> 'paid')
              AND o.placed_at > DATE_SUB(NOW(), INTERVAL 3 HOUR) AND o.placed_at < DATE_SUB(NOW(), INTERVAL " . intval($m1) . " MINUTE)
            ORDER BY o.placed_at LIMIT 20");
        foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $stage = (intval($r['age_min']) >= $m2) ? 2 : 1;
            $ins = $pdo->prepare("INSERT IGNORE INTO shop_wait_reminders (order_id, stage, sent_at) VALUES (?, ?, NOW())");
            $ins->execute(array(intval($r['id']), $stage));
            if ($ins->rowCount() < 1) continue;   // this reminder was already sent
            try {
                require_once __DIR__ . '/../push.php';
                if (intval($r['shop_user']) > 0) {
                    etel_push_send($pdo, intval($r['shop_user']), 'Start preparing',
                        'Order ' . $r['order_code'] . ' is waiting. Tap Start Preparing so a courier can come.',
                        array('order_id' => intval($r['id']), 'type' => 'shop_wait', 'url' => '/delivery/servicegiver.html'));
                }
                $n++;
            } catch (Exception $e) { error_log('[ETEL] shop wait push: ' . $e->getMessage()); } catch (Throwable $e) {}
        }
    } catch (Exception $e) { error_log('[ETEL] shop wait sweep: ' . $e->getMessage()); }
    return $n;
}
