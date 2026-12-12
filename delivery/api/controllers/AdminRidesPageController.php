<?php
// ============================================================
// Admin Rides page (Admin > Ride > Rides). Read only.
//   admin_rides_page { tab, q, days 0/1/7/30, vehicle, pay, driver, sort, page, per, export } -> see api/lib/admin_rides_page.php
//   admin_ride_extra { id } -> one ride in full, for the side drawer
// Needs rides.view. Cancelling, completing and booking keep their own old actions (admin_cancel_ride, admin_manual_complete_ride, admin_phone_book_ride).
// ============================================================
require_once __DIR__ . '/../lib/admin_rides_page.php';

switch ($action) {
case 'admin_rides_page': {
    $pdo = db();
    require_admin($pdo, 'rides.view');
    try { ok(etel_rp_list($pdo, $body)); }
    catch (Exception $e) { fail_ex($e, 'Could not load the rides', 500); }
    break;
}
case 'admin_ride_extra': {
    $pdo = db();
    require_admin($pdo, 'rides.view');
    $id = isset($body['id']) ? intval($body['id']) : 0;
    if ($id <= 0) fail('id required', 400);
    try { $x = etel_rp_extra($pdo, $id); }
    catch (Exception $e) { fail_ex($e, 'Could not load the ride', 500); }
    if ($x === null) fail('Ride not found', 404);
    ok($x);
    break;
}
}
