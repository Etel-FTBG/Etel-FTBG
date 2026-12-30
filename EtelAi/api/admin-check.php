<?php
// ============================================================
// ETEL AI - admin check. Required by providers.php, stats.php and usage.php.
// Admin = signed in here AND has an admin role at "etel-ai" in EtelID. ASCII only.
// ============================================================

require_once __DIR__ . '/lib/session.php';
require_once __DIR__ . '/lib/etelid.php';

// Ends the request unless the person is an admin. Changes (POST) also need the check value.
function etelai_require_admin() {
    $member = etelai_current_member();
    if (!$member) etelai_fail('Unauthorized - please sign in again', 401);
    if (!etelai_role_is_admin($member['phone'])) etelai_fail('This is for admins only.', 403);
    return $member;
}
