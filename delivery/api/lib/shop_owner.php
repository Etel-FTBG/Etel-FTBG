<?php
// A courier or a ride driver may ALSO own a shop (Dagi, 2 Jan 2027). The account keeps its job role; the shop is its service_givers row.
// Only inside shop actions (see boot.php, ETEL_SHOP_CONTEXT) is the owner treated as role service_giver. ASCII only. Never throws.

// The status of the shop this user owns ('' when none).
function etel_shop_status($pdo, $uid) {
    try {
        $q = $pdo->prepare('SELECT status FROM service_givers WHERE user_id = ? LIMIT 1');
        $q->execute(array(intval($uid)));
        $s = $q->fetchColumn();
        return $s === false ? '' : ($s ? (string) $s : 'pending');
    } catch (Exception $e) { return ''; }
}

function etel_shop_has_job($role) { return $role === 'courier' || $role === 'driver'; }

// The user as the shop code must see them: a courier / driver who owns a shop becomes role service_giver for this request only.
function etel_shop_view($pdo, $u) {
    if (is_array($u) && isset($u['role']) && etel_shop_has_job($u['role']) && etel_shop_status($pdo, $u['id']) !== '') {
        $u['job_role'] = $u['role'];
        $u['role'] = 'service_giver';
    }
    return $u;
}
