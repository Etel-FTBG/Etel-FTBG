<?php
// ============================================================
// Staff & demo team (Admin > System > Staff & demo team). ONLY the Super Admin may use any of these actions.
// Every action checks 'owner.only' AND '*' (an unrestricted account) AND "not a demo account" on the SERVER; hiding the menu item is not the lock.
//   admin_staff_overview            {}                                -> test period, roles, staff, other admins, audit log
//   admin_staff_demo_create         {}                                -> makes the missing demo accounts; each password is returned ONCE here
//   admin_staff_demo_reset_password { user_id }                       -> new password for one demo account, returned once
//   admin_staff_test_period_set     { on }                            -> the main switch; OFF ends every demo session at once
//   admin_staff_demo_end            { confirm: 'END TEST' }           -> removes every demo account and switches the test period off
//   admin_staff_lookup              { identifier }                    -> the EtelID member's NAME (phone or Etel Code), before anything is saved
//   admin_staff_add                 { identifier, role_name }         -> gives an EtelID member a staff role
//   admin_staff_set_role            { user_id, role_name }
//   admin_staff_set_status          { user_id, status }               -> active | suspended
//   admin_staff_remove              { user_id, confirm: true }
// A password is never stored in clear, never written to a log and never put in an address. Only users.password_hash holds it.
// Every change writes one line to staff_audit_log.
// ============================================================
require_once __DIR__ . '/../lib/staff_demo.php';
require_once __DIR__ . '/../lib/staff_roles.php';

if (!function_exists('etel_staff_boss')) {

function etel_staff_boss($pdo) {
    $u = require_admin($pdo, 'owner.only');
    if (!user_has_capability($pdo, $u, '*')) fail('Only the Super Admin can use this page.', 403);
    if (etel_is_demo($pdo, $u['id'])) fail('Demo accounts cannot use this page.', 403);
    etel_staff_tables($pdo);
    etel_staff_seed_roles($pdo);
    return $u;
}

function etel_staff_set_rule($pdo, $key, $value, $desc) {
    $pdo->prepare('INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE rule_value = VALUES(rule_value)')
        ->execute(array($key, $value, $desc));
}

function etel_staff_demo_key($name) {
    return trim(preg_replace('/[^a-z0-9]+/', '_', strtolower($name)), '_');
}

function etel_staff_is_super_user($pdo, $uid) {
    try {
        $s = $pdo->prepare('SELECT id, role, staff_role, is_etelgroup_managed FROM users WHERE id = ? LIMIT 1');
        $s->execute(array(intval($uid)));
        $r = $s->fetch(PDO::FETCH_ASSOC);
    } catch (Exception $e) { return true; }
    if (!$r) return false;
    if ($r['role'] === 'admin' && !etel_is_demo($pdo, $uid) && user_has_capability($pdo, $r, '*')) return true;
    return false;
}

function etel_staff_mask_phone($p) {
    $d = preg_replace('/[^0-9]/', '', (string) $p);
    return strlen($d) >= 3 ? '*******' . substr($d, -3) : '***';
}

/* The role must exist, must not be the locked Super Admin role and must not hold everything. Returns '' when fine, else the reason. */
function etel_staff_role_problem($pdo, $name) {
    if ($name === '') return 'Choose a role.';
    if (etel_staff_role_locked($name)) return 'The Super Admin role cannot be given on this page.';
    $caps = etel_staff_role_caps($pdo, $name);
    if ($caps === null) return 'That role does not exist. Make it in Roles first.';
    if (in_array('*', $caps, true)) return 'A role that holds everything cannot be given on this page.';
    return '';
}

function etel_staff_next_demo_phone($pdo, &$counter) {
    while ($counter < 99) {
        $counter++;
        $p = '09001000' . sprintf('%02d', $counter);
        if (!etel_phone_taken($pdo, $p)) return $p;
    }
    return '';
}

function etel_staff_insert_user($pdo, $name, $phone, $hash, $role_name) {
    $cols = etel_table_columns($pdo, 'users');
    $fields = array('name', 'phone', 'password_hash', 'role', 'staff_role', 'is_etelgroup_managed');
    $marks = array('?', '?', '?', "'admin'", '?', '1');
    $vals = array($name, $phone, $hash, $role_name);
    if (in_array('active', $cols, true)) { $fields[] = 'active'; $marks[] = '1'; }
    $fields[] = 'created_at'; $marks[] = 'NOW()';
    $pdo->prepare('INSERT INTO users (' . implode(',', $fields) . ') VALUES (' . implode(',', $marks) . ')')->execute($vals);
    return intval($pdo->lastInsertId());
}

}

switch ($action) {

case 'admin_staff_overview': {
    $pdo = db(); $adm = etel_staff_boss($pdo);
    $roles = array();
    try {
        $demoKeys = array();
        foreach ($pdo->query("SELECT demo_key FROM staff_members WHERE kind = 'demo'")->fetchAll(PDO::FETCH_COLUMN) as $k) $demoKeys[$k] = 1;
        $std = etel_staff_standard_roles();
        $rs = $pdo->query('SELECT role_name, capabilities FROM role_permissions ORDER BY role_name ASC')->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rs as $r) {
            $caps = json_decode($r['capabilities'], true);
            $roles[] = array('name' => $r['role_name'], 'capabilities' => is_array($caps) ? $caps : array(), 'standard' => isset($std[$r['role_name']]),
                'note' => etel_staff_role_note($r['role_name']), 'has_demo' => isset($demoKeys[etel_staff_demo_key($r['role_name'])]),
                'locked' => etel_staff_role_locked($r['role_name']));
        }
    } catch (Exception $e) { $roles = array(); }
    $staff = array();
    try {
        $sql = 'SELECT sm.user_id, sm.kind, sm.role_name, sm.status, sm.created_at, u.name, u.phone FROM staff_members sm LEFT JOIN users u ON u.id = sm.user_id ORDER BY sm.kind ASC, sm.id ASC';
        $staff = $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);
        foreach ($staff as &$st) {
            $st['user_id'] = intval($st['user_id']);
            $st['two_step'] = null;
            try { $q = $pdo->prepare('SELECT enabled FROM admin_2fa WHERE user_id = ? LIMIT 1'); $q->execute(array($st['user_id'])); $e2 = $q->fetchColumn(); $st['two_step'] = ($e2 !== false && intval($e2) === 1); } catch (Exception $e) { $st['two_step'] = null; }
            if ($st['kind'] === 'real') $st['phone'] = etel_staff_mask_phone($st['phone']);
        }
        unset($st);
    } catch (Exception $e) { $staff = array(); }
    $others = array();
    try {
        $q = $pdo->query("SELECT u.id, u.name, u.staff_role, u.is_etelgroup_managed FROM users u WHERE u.role = 'admin' AND u.id NOT IN (SELECT user_id FROM staff_members) ORDER BY u.id ASC LIMIT 60");
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $o) {
            $others[] = array('user_id' => intval($o['id']), 'name' => $o['name'], 'role_name' => $o['staff_role'] ? $o['staff_role'] : 'Unrestricted',
                'super' => etel_staff_is_super_user($pdo, $o['id']));
        }
    } catch (Exception $e) { $others = array(); }
    $audit = array();
    try { $audit = $pdo->query('SELECT id, actor_name, actor_demo, action, target_id, detail, created_at FROM staff_audit_log ORDER BY id DESC LIMIT 80')->fetchAll(PDO::FETCH_ASSOC); } catch (Exception $e) { $audit = array(); }
    $rule = false;
    try { require_once __DIR__ . '/../lib/admin_2fa_policy.php'; $rule = etel_admin_2fa_required($pdo); } catch (Exception $e) { $rule = false; }
    ok(array('test_period' => etel_test_period_on($pdo), 'two_step_rule' => $rule, 'roles' => $roles, 'staff' => $staff, 'others' => $others, 'audit' => $audit));
    break;
}

case 'admin_staff_demo_create': {
    $pdo = db(); $adm = etel_staff_boss($pdo);
    $cols = etel_table_columns($pdo, 'users');
    if (!in_array('staff_role', $cols, true) || !in_array('is_etelgroup_managed', $cols, true)) fail('Run the database update first (migrations 018 and 019).', 500);
    $made = array(); $skipped = array(); $failed = array();
    $counter = 0;
    foreach (etel_staff_standard_roles() as $name => $capsStd) {
        if (etel_staff_role_locked($name)) continue;   // there is no demo Super Admin
        $key = etel_staff_demo_key($name);
        $q = $pdo->prepare("SELECT user_id FROM staff_members WHERE kind = 'demo' AND demo_key = ? LIMIT 1");
        $q->execute(array($key));
        if ($q->fetchColumn()) { $skipped[] = $name; continue; }
        if (etel_staff_role_caps($pdo, $name) === null) { $failed[] = $name . ' (the role was deleted in Roles)'; continue; }
        $phone = etel_staff_next_demo_phone($pdo, $counter);
        if ($phone === '') { $failed[] = $name . ' (no free demo number)'; continue; }
        $pw = etel_staff_password();
        try {
            $uid = etel_staff_insert_user($pdo, 'Demo - ' . $name, $phone, password_hash($pw, PASSWORD_DEFAULT), $name);
            $pdo->prepare("INSERT INTO staff_members (user_id, kind, role_name, demo_key, status, created_by) VALUES (?, 'demo', ?, ?, 'active', ?)")
                ->execute(array($uid, $name, $key, intval($adm['id'])));
        } catch (Exception $e) { error_log('[ETEL][staff] demo create ' . $key . ': ' . $e->getMessage()); $failed[] = $name; continue; }
        etel_staff_log($pdo, $adm, 'demo_created', $uid, 'Demo - ' . $name);
        $made[] = array('user_id' => $uid, 'role_name' => $name, 'name' => 'Demo - ' . $name, 'phone' => $phone, 'password' => $pw);
    }
    ok(array('made' => $made, 'skipped' => $skipped, 'failed' => $failed, 'test_period' => etel_test_period_on($pdo),
        'note' => 'Each password is shown only now. Copy it. It cannot be shown again (only a reset makes a new one).'));
    break;
}

case 'admin_staff_demo_reset_password': {
    $pdo = db(); $adm = etel_staff_boss($pdo);
    $uid = isset($body['user_id']) ? intval($body['user_id']) : 0;
    $row = etel_staff_row($pdo, $uid, 1);
    if (!$row || $row['kind'] !== 'demo') fail('That is not a demo account.', 404);
    $pw = etel_staff_password();
    $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute(array(password_hash($pw, PASSWORD_DEFAULT), $uid));
    etel_staff_end_sessions($pdo, array($uid));
    etel_staff_log($pdo, $adm, 'demo_password_reset', $uid, 'New password made for ' . $row['role_name']);
    ok(array('user_id' => $uid, 'password' => $pw, 'note' => 'Shown only now. Copy it.'));
    break;
}

case 'admin_staff_test_period_set': {
    $pdo = db(); $adm = etel_staff_boss($pdo);
    $on = !empty($body['on']) ? 1 : 0;
    etel_staff_set_rule($pdo, 'demo_test_period', $on, 'Test period: 1 = demo accounts may sign in, 0 = no demo account can sign in');
    $ended = 0;
    if (!$on) {
        $ids = $pdo->query("SELECT user_id FROM staff_members WHERE kind = 'demo'")->fetchAll(PDO::FETCH_COLUMN);
        etel_staff_end_sessions($pdo, $ids);
        $ended = count($ids);
    }
    etel_staff_log($pdo, $adm, $on ? 'test_period_on' : 'test_period_off', 0, $on ? 'Demo accounts can sign in' : 'Demo sign-in off, ' . $ended . ' demo session(s) ended');
    ok(array('test_period' => (bool) $on, 'ended' => $ended));
    break;
}

case 'admin_staff_demo_end': {
    $pdo = db(); $adm = etel_staff_boss($pdo);
    if (!isset($body['confirm']) || $body['confirm'] !== 'END TEST') fail('Confirm with the words END TEST.', 400);
    $ids = $pdo->query("SELECT user_id FROM staff_members WHERE kind = 'demo'")->fetchAll(PDO::FETCH_COLUMN);
    etel_staff_set_rule($pdo, 'demo_test_period', 0, 'Test period: 1 = demo accounts may sign in, 0 = no demo account can sign in');
    etel_staff_end_sessions($pdo, $ids);
    $removed = 0; $disabled = 0;
    foreach ($ids as $id) {
        $id = intval($id);
        try {
            $pdo->prepare("DELETE FROM users WHERE id = ? AND role = 'admin'")->execute(array($id));
            $removed++;
        } catch (Exception $e) {
            try { $pdo->prepare('UPDATE users SET active = 0 WHERE id = ?')->execute(array($id)); $disabled++; } catch (Exception $e2) { /* kept as it is */ }
        }
    }
    $pdo->exec("DELETE FROM staff_members WHERE kind = 'demo'");
    etel_staff_log($pdo, $adm, 'test_ended', 0, 'Demo accounts removed: ' . $removed . ', switched off instead: ' . $disabled);
    ok(array('removed' => $removed, 'disabled' => $disabled, 'test_period' => false));
    break;
}

case 'admin_staff_lookup': {
    $pdo = db(); $adm = etel_staff_boss($pdo);
    rate_limit_check($pdo, 'staff_lookup:' . intval($adm['id']), 30, 600, 600);
    rate_limit_fail($pdo, 'staff_lookup:' . intval($adm['id']));   // every ask counts, so the list of members cannot be walked
    $ident = isset($body['identifier']) ? trim((string) $body['identifier']) : '';
    if ($ident === '') fail('Type a phone number or an Etel Code.', 400);
    require_once __DIR__ . '/../etelid_bridge.php';
    $m = etelid_bridge_find($ident);
    if (!$m) fail('No EtelID member found for that number or code (or EtelID did not answer).', 404);
    ok(array('name' => $m['full_name'], 'etel_id' => $m['etel_id'], 'phone' => etel_staff_mask_phone($m['phone']), 'phone_verified' => !etelid_bridge_phone_untrusted($m)));
    break;
}

case 'admin_staff_add': {
    $pdo = db(); $adm = etel_staff_boss($pdo);
    $ident = isset($body['identifier']) ? trim((string) $body['identifier']) : '';
    $role = isset($body['role_name']) ? trim((string) $body['role_name']) : '';
    if ($ident === '') fail('Type a phone number or an Etel Code.', 400);
    $problem = etel_staff_role_problem($pdo, $role);
    if ($problem !== '') fail($problem, 422);
    require_once __DIR__ . '/../etelid_bridge.php';
    $m = etelid_bridge_find($ident);
    if (!$m) fail('No EtelID member found for that number or code (or EtelID did not answer).', 404);
    if (etelid_bridge_phone_untrusted($m)) fail('This member has not verified their phone number yet.', 422);
    $digits = preg_replace('/[^0-9]/', '', $m['phone']);
    $last9 = strlen($digits) >= 9 ? substr($digits, -9) : $digits;
    $s = $pdo->prepare("SELECT id, role FROM users WHERE REPLACE(REPLACE(phone,'+',''),' ','') = ? OR RIGHT(REPLACE(REPLACE(phone,'+',''),' ',''), 9) = ? ORDER BY id ASC LIMIT 1");
    $s->execute(array($digits, $last9));
    $u = $s->fetch(PDO::FETCH_ASSOC);
    $uid = 0;
    if ($u) {
        $uid = intval($u['id']);
        if (etel_staff_row($pdo, $uid, 1)) fail('This person is already on the staff list.', 409);
        if ($u['role'] === 'admin') fail('This person already has an admin account. Their role is managed in Roles or in the EtelGroup Employees panel.', 409);
        if ($u['role'] !== 'customer') fail('This phone already has a ' . $u['role'] . ' account. A staff member needs a plain account.', 409);
        $pdo->prepare("UPDATE users SET role = 'admin', staff_role = ?, is_etelgroup_managed = 1 WHERE id = ?")->execute(array($role, $uid));
    } else {
        try { $uid = etel_staff_insert_user($pdo, $m['full_name'], $m['phone'], password_hash(bin2hex(random_bytes(32)), PASSWORD_DEFAULT), $role); }
        catch (Exception $e) { fail_ex($e, 'Could not add the staff member', 500); }
    }
    $pdo->prepare("INSERT INTO staff_members (user_id, kind, role_name, status, created_by) VALUES (?, 'real', ?, 'active', ?)")->execute(array($uid, $role, intval($adm['id'])));
    etel_staff_log($pdo, $adm, 'staff_added', $uid, $m['full_name'] . ' (' . $m['etel_id'] . ') as ' . $role);
    $rule = false;
    try { require_once __DIR__ . '/../lib/admin_2fa_policy.php'; $rule = etel_admin_2fa_required($pdo); } catch (Exception $e) { $rule = false; }
    ok(array('user_id' => $uid, 'name' => $m['full_name'], 'role_name' => $role, 'two_step_rule' => $rule,
        'note' => 'They sign in with their EtelID. They must set up two-step sign-in before they can open the admin pages.'));
    break;
}

case 'admin_staff_set_role': {
    $pdo = db(); $adm = etel_staff_boss($pdo);
    $uid = isset($body['user_id']) ? intval($body['user_id']) : 0;
    $role = isset($body['role_name']) ? trim((string) $body['role_name']) : '';
    $row = etel_staff_row($pdo, $uid, 1);
    if (!$row || $row['kind'] !== 'real') fail('That is not a staff member.', 404);
    if (etel_staff_is_super_user($pdo, $uid)) fail('A Super Admin cannot be changed here.', 403);
    $problem = etel_staff_role_problem($pdo, $role);
    if ($problem !== '') fail($problem, 422);
    $pdo->prepare('UPDATE users SET staff_role = ? WHERE id = ?')->execute(array($role, $uid));
    $pdo->prepare('UPDATE staff_members SET role_name = ? WHERE user_id = ?')->execute(array($role, $uid));
    etel_staff_log($pdo, $adm, 'role_changed', $uid, 'From ' . $row['role_name'] . ' to ' . $role);
    ok(array('user_id' => $uid, 'role_name' => $role));
    break;
}

case 'admin_staff_set_status': {
    $pdo = db(); $adm = etel_staff_boss($pdo);
    $uid = isset($body['user_id']) ? intval($body['user_id']) : 0;
    $status = isset($body['status']) ? (string) $body['status'] : '';
    if (!in_array($status, array('active', 'suspended'), true)) fail('Status must be active or suspended.', 400);
    $row = etel_staff_row($pdo, $uid, 1);
    if (!$row) fail('That is not a staff member.', 404);
    if (etel_staff_is_super_user($pdo, $uid)) fail('A Super Admin cannot be suspended.', 403);
    $pdo->prepare('UPDATE staff_members SET status = ? WHERE user_id = ?')->execute(array($status, $uid));
    if ($status === 'suspended') etel_staff_end_sessions($pdo, array($uid));
    etel_staff_log($pdo, $adm, $status === 'suspended' ? 'staff_suspended' : 'staff_reactivated', $uid, $row['role_name']);
    ok(array('user_id' => $uid, 'status' => $status));
    break;
}

case 'admin_staff_remove': {
    $pdo = db(); $adm = etel_staff_boss($pdo);
    $uid = isset($body['user_id']) ? intval($body['user_id']) : 0;
    if (empty($body['confirm'])) fail('Confirm the removal.', 400);
    $row = etel_staff_row($pdo, $uid, 1);
    if (!$row || $row['kind'] !== 'real') fail('That is not a staff member (demo accounts are removed with End test).', 404);
    if (etel_staff_is_super_user($pdo, $uid)) fail('A Super Admin cannot be removed.', 403);
    $pdo->prepare("UPDATE users SET role = 'customer', staff_role = NULL, is_etelgroup_managed = 0 WHERE id = ?")->execute(array($uid));
    $pdo->prepare('DELETE FROM staff_members WHERE user_id = ?')->execute(array($uid));
    etel_staff_end_sessions($pdo, array($uid));
    etel_staff_log($pdo, $adm, 'staff_removed', $uid, 'Was ' . $row['role_name']);
    ok(array('user_id' => $uid, 'removed' => true));
    break;
}

}
