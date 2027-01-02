<?php
// ETEL AI - which Delivery/Ride account a pass is for, with the same account rules as the apps. ASCII only.
require_once __DIR__ . '/../etelid_bridge.php';

// What EtelID says about this member right now (status, limits, phone).
if (!function_exists('etel_ai_resolve')) {
    function etel_ai_resolve($etelId) {
        $r = etelid_bridge_service_call('resolve', array('identifier' => $etelId), 8);
        return (is_array($r) && !empty($r['ok']) && !empty($r['member'])) ? $r['member'] : null;
    }
}

function etel_ai_member($pdo, $etelId, $company) {
    $m = etel_ai_resolve($etelId);
    if (!$m || !isset($m['etel_id']) || $m['etel_id'] !== $etelId) fail('Could not check this EtelID right now. Please try again.', 401);
    if (!isset($m['status']) || $m['status'] !== 'active') fail('This EtelID is not active.', 403);
    $u = etelid_bridge_local_user($pdo, $m);
    if (!$u) {
        fail(!empty($GLOBALS['etelid_link_error']) ? $GLOBALS['etelid_link_error'] : 'Could not link this EtelID to an account.', 403);
    }
    if (in_array('active', etel_table_columns($pdo, 'users'), true)) {
        $s = $pdo->prepare('SELECT active FROM users WHERE id = ?');
        $s->execute(array($u['id']));
        $a = $s->fetchColumn();
        if ($a !== false && $a !== null && intval($a) === 0) fail('This account is disabled. Please contact support.', 403);
    }
    if ($company === 'delivery') {
        if (etelid_bridge_user_is_limited($pdo, $u['id'])) etel_limited_refuse();
        if (etel_ride_scoped($pdo, $u)) fail('This account is limited to the Ride system.', 403);
    }
    return $u;
}
