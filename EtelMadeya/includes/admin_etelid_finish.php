<?php
/* Etel Madeya admin: what happens after EtelID has said who the person is. Plain ASCII.
   Used by BOTH ways in: the password sign-in (admin_etelid_login) and the hand-off sign-in (admin_etelid_sso), so they cannot drift apart.
   The code below is moved unchanged from admin/api.php; it answers the page and stops (jsonResponse). */
function madeya_admin_etelid_finish($member) {
    // Match on the last 9 digits, not an exact string - an
    // admin phone saved locally as '0924445206' must still
    // match an EtelID phone of '+251924445206' (both valid,
    // interchangeable ways to write the same Ethiopian mobile
    // number), not be treated as a different person.
    $normalizedTarget = etelid_bridge_normalize_phone($member['phone']);
    $admin = null;
    if ($normalizedTarget !== '') {
        foreach (db()->fetchAll("SELECT * FROM admin_users WHERE is_active = 1") as $cand) {
            if (etelid_bridge_normalize_phone($cand['phone']) === $normalizedTarget) {
                $admin = $cand;
                break;
            }
        }
    }

    $egRole = etelid_bridge_check_role('etel-madeya', $member['phone']);

    // check_role() only confirms SOME role at etel-madeya - a
    // controller's role qualifies just as much as an admin's.
    // The Admin Panel must only auto-provision/keep access for
    // people whose EtelGroup role_at is specifically "admin",
    // never on the mere presence of any etel-madeya role -
    // otherwise any controller signing in here by mistake (or
    // on purpose) gets full admin access. Treat anything else
    // the same as no role at all.
    if ($egRole && strcasecmp(trim($egRole['role_at']), 'admin') !== 0) {
        $egRole = null;
    }

    if (!$admin) {
        if (!$egRole) {
            jsonResponse(['success' => false, 'message' => 'No admin account found for this EtelID. Ask a super admin to add you first.'], 403);
        }
        $placeholderHash = password_hash(bin2hex(random_bytes(32)), PASSWORD_DEFAULT);
        $adminId = db()->insert('admin_users', [
            'username'             => 'eid_' . preg_replace('/[^0-9]/', '', $member['phone']),
            'password'             => $placeholderHash,
            'full_name'            => $member['full_name'],
            'phone'                => $member['phone'],
            'role'                 => 'admin',
            'staff_role'           => $egRole['role_at'],
            'is_etelgroup_managed' => 1,
            'is_active'            => 1,
        ]);
        $admin = db()->fetchOne("SELECT * FROM admin_users WHERE id = ?", [$adminId]);
    } else {
        $wasManaged = !empty($admin['is_etelgroup_managed']);
        if ($wasManaged && !$egRole) {
            jsonResponse(['success' => false, 'message' => 'Your Etel Group role at Etel Madeya has been removed. Ask a super admin to reassign it.'], 403);
        }
        if ($egRole) {
            $updates = [];
            if ($egRole['role_at'] !== $admin['staff_role']) $updates['staff_role'] = $egRole['role_at'];
            if (!$wasManaged) $updates['is_etelgroup_managed'] = 1;
            if ($updates) {
                db()->update('admin_users', $updates, 'id = ?', [$admin['id']]);
                $admin = db()->fetchOne("SELECT * FROM admin_users WHERE id = ?", [$admin['id']]);
            }
        }
        // No egRole and never managed: true legacy admin - left untouched.
    }

    db()->update('admin_users', ['last_login' => date('Y-m-d H:i:s')], 'id = ?', [$admin['id']]);
    db()->insert('activity_log', [
        'admin_id'   => $admin['id'],
        'action'     => 'login',
        'details'    => 'Admin logged in via EtelID SSO',
        'ip_address' => getClientIP()
    ]);

    if (session_status() === PHP_SESSION_ACTIVE) session_regenerate_id(true);
    $_SESSION['admin_id']       = $admin['id'];
    $_SESSION['admin_username'] = $admin['username'];
    $_SESSION['admin_name']     = $admin['full_name'];
    $_SESSION['admin_role']     = $admin['role'];

    unset($admin['password']);
    jsonResponse(['success' => true, 'admin' => $admin, 'sso' => true]);
}
