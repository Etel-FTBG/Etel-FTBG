<?php
// A new shop order rings the shop's phone at once (the type 'new_shop_order' is an urgent push, see api/webpush.php).
// Called from the courier search (order_dispatch.php), which runs when a cash order is placed and when a Chapa payment is verified.
// Safe to call again: each order alerts its shop once (order_push_log). Never throws and never makes the customer wait.

function etel_notify_shop_new_order($pdo, $order_id, $send = null) {
    try {
        $order_id = intval($order_id);
        $q = $pdo->prepare("SELECT o.order_code, o.status, o.payment_method, o.payment_status, o.order_kind, oa.status AS asg_status, oa.service_giver_id, sg.user_id AS owner
            FROM orders o JOIN order_assignments oa ON oa.order_id = o.id JOIN service_givers sg ON sg.id = oa.service_giver_id WHERE o.id = ? LIMIT 1");
        $q->execute(array($order_id));
        $o = $q->fetch(PDO::FETCH_ASSOC);
        if (!$o || $o['status'] !== 'pending' || $o['order_kind'] === 'package') return false;
        if (!in_array((string)$o['asg_status'], array('', 'pending'), true)) return false;          // the shop already answered
        if ($o['payment_method'] === 'chapa' && $o['payment_status'] !== 'paid') return false;      // not a real order yet

        $pdo->exec("CREATE TABLE IF NOT EXISTS order_push_log (
            order_id INT NOT NULL,
            event VARCHAR(30) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (order_id, event)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $ins = $pdo->prepare("INSERT IGNORE INTO order_push_log (order_id, event) VALUES (?, 'shop_new')");
        $ins->execute(array($order_id));
        if ($ins->rowCount() < 1) return false;

        $users = intval($o['owner']) > 0 ? array(intval($o['owner'])) : array();
        try {
            $st = $pdo->prepare('SELECT user_id FROM sg_staff WHERE service_giver_id = ? AND active = 1');
            $st->execute(array(intval($o['service_giver_id'])));
            foreach ($st->fetchAll(PDO::FETCH_COLUMN) as $uid) { if (!in_array(intval($uid), $users, true)) $users[] = intval($uid); }
        } catch (Exception $e) { /* staff table not created yet: the owner only */ }

        if ($send === null) { require_once __DIR__ . '/../push.php'; $send = 'etel_push_send_async'; }
        foreach ($users as $uid) {
            call_user_func($send, $pdo, $uid, 'New order!', 'Order ' . $o['order_code'] . ' is waiting. Open ETEL to accept it.',
                array('type' => 'new_shop_order', 'order_id' => $order_id, 'tag' => 'shop-order-' . $order_id, 'url' => '/delivery/servicegiver.html'));
        }
        return true;
    } catch (Exception $e) { error_log('[ETEL] new shop order alert: ' . $e->getMessage()); } catch (Throwable $e) { error_log('[ETEL] new shop order alert: ' . $e->getMessage()); }
    return false;
}
