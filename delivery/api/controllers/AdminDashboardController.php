<?php
// ============================================================
// Admin Dashboard (Admin > Overview > Dashboard). Read only.
//   admin_dashboard { days: 1 | 7 | 30, scope: 'all' | 'rides' | 'orders' } -> see api/lib/admin_dashboard.php
// Any signed-in admin may ask. Ride numbers need rides.view; delivery numbers need orders.view
// (and an account that is not Ride-only); shops waiting need service_givers.view. The rest comes back null.
// ============================================================
require_once __DIR__ . '/../lib/admin_dashboard.php';

switch ($action) {
case 'admin_dashboard': {
    $pdo = db();
    $u = require_admin($pdo);
    $rideOnly = function_exists('etel_is_ride_only') ? etel_is_ride_only($pdo, $u) : false;
    $can = function ($cap) use ($pdo, $u) { return function_exists('user_has_capability') ? user_has_capability($pdo, $u, $cap) : true; };
    $R = $can('rides.view');
    $O = !$rideOnly && $can('orders.view');
    $S = !$rideOnly && $can('service_givers.view');
    $scope = isset($body['scope']) ? (string) $body['scope'] : 'all';
    if ($scope === 'rides') { $O = false; $S = false; }
    elseif ($scope === 'orders') { $R = false; }
    $days = isset($body['days']) ? $body['days'] : 1;
    try { ok(etel_admin_dashboard($pdo, $days, $R, $O, $S)); }
    catch (Exception $e) { error_log('[ETEL][dashboard] ' . $e->getMessage()); fail('Could not load the dashboard numbers.', 500); }
    break;
}
}
