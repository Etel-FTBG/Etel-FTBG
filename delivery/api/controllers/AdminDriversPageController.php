<?php
// ============================================================
// Admin Drivers page (Admin > Ride > Drivers).
//   admin_drivers_page { tab, q, days 0/1/7/30, vehicle, sort, page, per, export } -> list (read only)
//   admin_driver_extra { id } -> one driver in full, for the side drawer (read only)
//   admin_driver_remind { user_id } -> a push and a notice to a driver who owes Etel money (once every 6 hours per driver)
// Look-ups need users.view (the same as the old Drivers page); the reminder needs users.manage.
// Suspending, letting drive again, approving and asking for changes keep their own old actions.
// ============================================================
require_once __DIR__ . '/../lib/admin_drivers_page.php';

switch ($action) {
case 'admin_drivers_page': {
    $pdo = db();
    require_admin($pdo, 'users.view');
    try { ok(etel_dp_list($pdo, $body)); }
    catch (Exception $e) { fail_ex($e, 'Could not load the drivers', 500); }
    break;
}
case 'admin_driver_extra': {
    $pdo = db();
    require_admin($pdo, 'users.view');
    $id = isset($body['id']) ? intval($body['id']) : 0;
    if ($id <= 0) fail('id required', 400);
    try { $x = etel_dp_extra($pdo, $id); }
    catch (Exception $e) { fail_ex($e, 'Could not load the driver', 500); }
    if ($x === null) fail('Driver not found', 404);
    ok($x);
    break;
}
case 'admin_driver_remind': {
    $pdo = db();
    $u = require_admin($pdo, 'users.manage');
    $id = isset($body['user_id']) ? intval($body['user_id']) : 0;
    if ($id <= 0) fail('user_id required', 400);
    $x = etel_dp_extra($pdo, $id);
    if ($x === null) fail('Driver not found', 404);
    if ($x['owed'] <= 0) fail('This driver owes nothing.', 400);
    require_once __DIR__ . '/../lib/staff_demo.php';
    etel_staff_tables($pdo);
    $s = $pdo->prepare("SELECT COUNT(*) FROM staff_audit_log WHERE action = 'driver_pay_reminder' AND target_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 6 HOUR)");
    $s->execute(array($id));
    if (intval($s->fetchColumn()) > 0) fail('A reminder was already sent in the last 6 hours.', 429);
    $title = 'Please pay what you owe';
    $text = 'You owe ETB ' . number_format($x['owed'], 0) . ' to Etel. Pay with Telebirr or EtelPay to keep taking cash trips.';
    try { $pdo->prepare("INSERT INTO notifications (user_id, title, body, type) VALUES (?, ?, ?, 'debt_reminder')")->execute(array($id, $title, $text)); } catch (Exception $e) { /* the push still goes */ }
    require_once __DIR__ . '/../push.php';
    $sent = false;
    try { $sent = etel_push_send($pdo, $id, $title, $text, array('url' => '/delivery/driver/')); } catch (Exception $e) { $sent = false; }
    etel_staff_log($pdo, $u, 'driver_pay_reminder', $id, 'Owes ETB ' . number_format($x['owed'], 0));
    ok(array('sent' => true, 'pushed' => $sent, 'owed' => $x['owed']));
    break;
}
}
