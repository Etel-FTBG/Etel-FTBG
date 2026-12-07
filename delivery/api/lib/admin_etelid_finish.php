<?php
// ============================================================
// ETEL Delivery - finish an admin EtelID sign-in (used by the password sign-in admin_etelid_login and by the
// "Continue with EtelID" hand-off admin_etelid_sso). Moved here unchanged so both ways in run the SAME checks:
// the CURRENT Etel Group role, the local staff role, account enabled, staff on/off, two-step. Plain ASCII.
//   $member = verified EtelID member, $auth = the EtelID answer (twofa_verified), $body = the request body.
// Ends the request with ok(...) or fail(...).
// ============================================================
function etel_admin_etelid_finish($pdo, $member, $auth, $body) {
    $digits = preg_replace('/[^0-9]/', '', $member['phone']);
    $last9  = strlen($digits) >= 9 ? substr($digits, -9) : $digits;
    $cols = etel_table_columns($pdo, 'users');
    $hasVer = in_array('token_version', $cols, true);
    $hasStaffRole = in_array('staff_role', $cols, true);
    $hasManaged = in_array('is_etelgroup_managed', $cols, true);
    $s = $pdo->prepare(
        "SELECT id, name, phone, role" . ($hasVer ? ", token_version" : "") . ($hasStaffRole ? ", staff_role" : "") . ($hasManaged ? ", is_etelgroup_managed" : "") . " FROM users
         WHERE REPLACE(REPLACE(phone,'+',''),' ','') = ?
            OR RIGHT(REPLACE(REPLACE(phone,'+',''),' ',''), 9) = ?
         ORDER BY (role = 'admin') DESC, id ASC
         LIMIT 1");
    $s->execute(array($digits, $last9));
    $u = $s->fetch();

    // Always check Etel Group's CURRENT role assignment, not just at
    // first-time creation - this keeps staff_role in sync (a role
    // renamed or removed in EtelGroup's Employees panel takes effect
    // on the very next login here, matching the "revoke instantly"
    // promise) instead of only mattering the one time an account gets
    // auto-created.
    $egCheck = etelid_bridge_check_role_state('etel-delivery', $member['phone']);
    $egRole  = $egCheck['role'];
    // EtelID not answering (or refusing our service key) says nothing about the role: never tell someone their role was removed because of that.
    $egUnreachable = ($egCheck['state'] === 'unreachable');
    $egUnreachableMsg = 'Could not confirm your Etel Group role right now (EtelID did not answer). Please try again in a minute.';

    if (!$u) {
        if (!$egRole && $egUnreachable) fail($egUnreachableMsg, 503);
        if (!$egRole) fail('No admin account found for this EtelID. Ask a super admin to add you first.', 403);
        $placeholderHash = password_hash(bin2hex(random_bytes(32)), PASSWORD_DEFAULT);
        $fields = "name, phone, password_hash, role"
            . ($hasStaffRole ? ", staff_role" : "") . ($hasManaged ? ", is_etelgroup_managed" : "");
        $marks  = "?,?,?, 'admin'"
            . ($hasStaffRole ? ", ?" : "") . ($hasManaged ? ", 1" : "");
        $params = array($member['full_name'], $member['phone'], $placeholderHash);
        if ($hasStaffRole) $params[] = $egRole['role_at'];
        try {
            $pdo->prepare("INSERT INTO users ($fields, active, created_at) VALUES ($marks, 1, NOW())")->execute($params);
        } catch (Exception $e) {
            $pdo->prepare("INSERT INTO users ($fields, created_at) VALUES ($marks, NOW())")->execute($params);
        }
        $s->execute(array($digits, $last9));
        $u = $s->fetch();
    } elseif ($u['role'] !== 'admin') {
        if (!$egRole && $egUnreachable) fail($egUnreachableMsg, 503);
        if (!$egRole) fail('No admin account found for this EtelID. Ask a super admin to add you first.', 403);
        $sets = array("role='admin'");
        $params = array();
        if ($hasStaffRole) { $sets[] = "staff_role=?"; $params[] = $egRole['role_at']; }
        if ($hasManaged)   { $sets[] = "is_etelgroup_managed=1"; }
        $params[] = $u['id'];
        $pdo->prepare("UPDATE users SET " . implode(', ', $sets) . " WHERE id=?")->execute($params);
        $s->execute(array($digits, $last9));
        $u = $s->fetch();
    } else {
        // Already an admin account. If it's already confirmed
        // bridge-managed, EtelGroup must currently have a role for it -
        // that's how "revoke instantly" is enforced. If it's NOT yet
        // confirmed managed, this could be a true legacy admin who
        // should stay untouched forever - but if EtelGroup DOES have a
        // role for this phone right now, that's the owner's deliberate
        // signal to adopt this account into managed status starting
        // now (this is also what corrects an account that was
        // auto-created by an older version of this bridge, before
        // is_etelgroup_managed existed).
        $wasManaged = $hasManaged && !empty($u['is_etelgroup_managed']);
        // A role given on Admin > Staff & demo team (staff_members, kind real) is the Super Admin's own choice here: EtelGroup is not asked and cannot change it.
        require_once __DIR__ . '/../lib/staff_demo.php';
        $localStaff = etel_staff_row($pdo, intval($u['id']), 1);
        $localStaff = ($localStaff && $localStaff['kind'] === 'real');
        if ($wasManaged && !$egRole && !$localStaff) {
            if ($egUnreachable) fail($egUnreachableMsg, 503);
            fail('Your Etel Group role at Etel Delivery has been removed. Ask a super admin to reassign it.', 403);
        }
        if ($egRole && !$localStaff) {
            $sets = array();
            $params = array();
            if ($hasStaffRole && $egRole['role_at'] !== $u['staff_role']) { $sets[] = "staff_role=?"; $params[] = $egRole['role_at']; }
            if ($hasManaged && !$wasManaged) { $sets[] = "is_etelgroup_managed=1"; }
            if ($sets) {
                $params[] = $u['id'];
                $pdo->prepare("UPDATE users SET " . implode(', ', $sets) . " WHERE id=?")->execute($params);
                $s->execute(array($digits, $last9));
                $u = $s->fetch();
            }
        }
        // No egRole and never managed: true legacy admin - left
        // completely untouched, exactly as before.
    }

    if (!$u || $u['role'] !== 'admin') {
        fail('No admin account found for this EtelID. Ask a super admin to add you first.', 403);
    }

    etel_assert_account_enabled($pdo, $u['id']);
    require_once __DIR__ . '/../lib/staff_demo.php';
    $staffWhy = etel_staff_login_refusal($pdo, $u['id']);
    if ($staffWhy !== '') fail($staffWhy, 403, array('code' => 'staff_off'));
    if (empty($auth['twofa_verified'])) etel_2fa_gate($pdo, $u, $body); // EtelID already checked the member's code
    $token = gen_token($u['id'], $hasVer ? intval($u['token_version']) : 0);
    if (!empty($auth['twofa_verified'])) { require_once __DIR__ . '/../lib/auth_sessions.php'; etel_sess_mark_mfa($pdo, $u['id'], $token); }   // EtelID checked the code: counts as the admin's second step
    ok(array(
        'token' => $token,
        'user'  => array('id' => $u['id'], 'name' => $u['name'], 'phone' => $u['phone'], 'role' => $u['role'], 'staff_role' => $u['staff_role'] ?? null),
    ));
}
