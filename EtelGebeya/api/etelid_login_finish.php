<?php
// ============================================================
//  ETEL GEBEYA -- finish an EtelID sign-in (shared by the password
//  sign-in and the "Continue with EtelID" hand-off). Plain ASCII.
//  $member = the verified EtelID member. Checks the CURRENT Etel Group
//  role, makes or updates the admin account, opens a 30 day session.
//  Returns ['token', 'admin' => [full_name, role], 'ident'] or stops with err().
// ============================================================
function eg_finish_etelid_login(array $member): array {
    require_once __DIR__ . '/etelid_service_bridge.php';
    require_once __DIR__ . '/staff_demo.php';
    $pdo = db();
    if (!$pdo) err('Database unavailable', 500);
    eg_ensure_admin_schema($pdo);
    $s = $pdo->prepare('SELECT * FROM gebeya_admins WHERE etel_id = ? OR phone = ? LIMIT 1');
    $s->execute(array($member['etel_id'], $member['phone']));
    $admin = $s->fetch();
    eg_staff_ensure($pdo);
    if ($admin && eg_staff_is_demo($pdo, $admin)) err('No admin account found for this EtelID. Ask a super admin to add you first.', 403);   // a demo account is never reached through EtelID

    // Always check Etel Group's CURRENT role assignment - keeps the
    // role name in sync (a rename or removal in EtelGroup's Employees
    // panel takes effect on the very next login here) rather than only
    // mattering the one time an account gets auto-created.
    $egRole = eg_etelid_check_role($member['phone']);
    if (isset($egRole['__error'])) err($egRole['__error'], 502);

    if (!$admin) {
        if (!$egRole) err('No admin account found for this EtelID. Ask a super admin to add you first.', 403);
        $pdo->prepare(
            'INSERT INTO gebeya_admins (full_name, phone, password_hash, role, is_etelgroup_managed, etel_id, created_at)
             VALUES (?, ?, NULL, ?, 1, ?, NOW())'
        )->execute(array($member['full_name'], $member['phone'], $egRole['role_at'], $member['etel_id']));
        $s->execute(array($member['etel_id'], $member['phone']));
        $admin = $s->fetch();
    } else {
        // Already an existing admin account. If it's already confirmed
        // bridge-managed, EtelGroup must currently grant a role here -
        // that's how "revoke instantly" is enforced. If not yet
        // confirmed managed, this could be a true independently-created
        // admin (should stay untouched forever) - but if EtelGroup DOES
        // grant a role for this phone right now, that's the owner's
        // deliberate signal to adopt this account into managed status.
        $wasManaged = !empty($admin['is_etelgroup_managed']);
        if ($wasManaged && !$egRole) {
            err('Your Etel Group role at Etel Market has been removed. Ask a super admin to reassign it.', 403);
        }
        if ($egRole) {
            $sets = array();
            $params = array();
            if ($egRole['role_at'] !== $admin['role']) { $sets[] = 'role=?'; $params[] = $egRole['role_at']; }
            if (!$wasManaged) { $sets[] = 'is_etelgroup_managed=1'; }
            if (empty($admin['etel_id'])) { $sets[] = 'etel_id=?'; $params[] = $member['etel_id']; }
            if ($sets) {
                $params[] = $admin['id'];
                $pdo->prepare('UPDATE gebeya_admins SET ' . implode(', ', $sets) . ' WHERE id=?')->execute($params);
                $s->execute(array($member['etel_id'], $member['phone']));
                $admin = $s->fetch();
            }
        } elseif (empty($admin['etel_id'])) {
            $pdo->prepare('UPDATE gebeya_admins SET etel_id = ? WHERE id = ?')->execute(array($member['etel_id'], $admin['id']));
        }
        // No egRole and never managed: true independently-created admin - untouched.
    }
    if (!$admin) err('No admin account found for this EtelID. Ask a super admin to add you first.', 403);

    $token = bin2hex(random_bytes(32));
    $pdo->prepare('INSERT INTO gebeya_admin_sessions (admin_id, token, expires_at, created_at)
                   VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY), NOW())')
        ->execute(array($admin['id'], $token));
    return ['token' => $token, 'admin' => ['full_name' => $admin['full_name'], 'role' => $admin['role']], 'ident' => (string) ($member['etel_id'] ?? '')];
}
