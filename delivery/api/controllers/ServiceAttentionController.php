<?php
// ============================================================
// ETEL Delivery - "Needs attention" counts for the Gebeya Super Admin bell (read only)
//   service_attention {} -> { items: [ { key, label, count, tone } ] }
// Server-to-server only. Needs the shared service key in the X-Etel-Service-Key header
// (the same key EtelID already uses). The key is NOT accepted in the address (it would end up in logs).
// Returns counts only: no names, phones, addresses or order details.
// ============================================================

switch ($action) {

case 'service_attention': {
    $configured = etel_env('ETELID_SERVICE_KEY', 'CFG_ETELID_SERVICE_KEY', '');
    if ($configured === '') fail('Service key not configured on Delivery.', 503);
    $provided = isset($_SERVER['HTTP_X_ETEL_SERVICE_KEY']) ? (string) $_SERVER['HTTP_X_ETEL_SERVICE_KEY'] : '';
    if (!hash_equals($configured, $provided)) fail('Invalid or missing service key.', 401);
    $pdo = db();
    $count = function ($sql) use ($pdo) { try { return intval($pdo->query($sql)->fetchColumn()); } catch (Exception $e) { return 0; } };
    $items = array();
    $add = function ($key, $label, $n, $tone) use (&$items) {
        if ($n > 0) $items[] = array('key' => $key, 'label' => $label, 'count' => $n, 'tone' => $tone);
    };
    $add('sos', 'Open SOS alerts', $count("SELECT COUNT(*) FROM sos_alerts WHERE status = 'open'"), 'red');
    $add('late_orders', 'Late orders', $count("SELECT COUNT(*) FROM orders WHERE (status = 'pending' AND placed_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE)) AND placed_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)"), 'red');
    $add('stuck_confirms', 'Confirmations waiting 10+ min', $count("SELECT COUNT(*) FROM order_confirmations WHERE status = 'pending' AND requested_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE)"), 'amber');
    $add('sg_pending', 'Businesses waiting for verification', $count("SELECT COUNT(*) FROM service_givers WHERE status = 'pending'"), 'amber');
    require_once __DIR__ . '/../lib/courier_approval.php';
    if (etel_courier_approval_ready($pdo)) {
        $add('couriers_pending', 'Couriers waiting for approval', $count("SELECT COUNT(*) FROM couriers WHERE approval_status = 'pending'"), 'amber');
    }
    ok(array('items' => $items));
    break;
}

}
