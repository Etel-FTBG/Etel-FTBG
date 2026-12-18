<?php
// ============================================================
// ETEL TRACK - team (users), agencies, audit log
// ============================================================

function act_agencies_list($u) {
    $rows = q_all('SELECT id, name FROM trk_agencies ORDER BY name');
    if ((int)$u['agency_id'] !== 0) {
        $mine = array();
        foreach ($rows as $r) { if ((int)$r['id'] === (int)$u['agency_id']) { $mine[] = $r; } }
        $rows = $mine;
    }
    ok(array('agencies' => $rows));
}

function act_agency_save($u) {
    $u = trk_user('admin');
    if ((int)$u['agency_id'] !== 0) { fail('Only a national admin can manage agencies', 403); }
    $name = clean_str(arg('name', ''), 120);
    if ($name === '') { fail('Enter the agency name'); }
    $id = (int)arg('id', 0);
    if ($id > 0) {
        q('UPDATE trk_agencies SET name = ? WHERE id = ?', array($name, $id));
    } else {
        if (q_val('SELECT id FROM trk_agencies WHERE name = ?', array($name))) { fail('This agency already exists'); }
        q('INSERT INTO trk_agencies (name, created) VALUES (?,?)', array($name, time()));
        $id = q_id();
    }
    trk_audit($u, 'agency_save', $name);
    ok(array('id' => $id));
}

function act_users_list($u) {
    $u = trk_user('admin');
    $sc = trk_scope_sql($u, 'agency_id');
    $rows = q_all('SELECT id, name, email, role, agency_id, active, last_login FROM trk_users WHERE ' . $sc[0] . ' ORDER BY name', $sc[1]);
    ok(array('users' => $rows));
}

function trk_other_super_admins($exceptId) {
    return (int)q_val("SELECT COUNT(*) FROM trk_users WHERE role = 'admin' AND agency_id = 0 AND active = 1 AND id <> ?", array((int)$exceptId));
}

function act_user_save($u) {
    $u = trk_user('admin');
    $id = (int)arg('id', 0);
    $name = clean_str(arg('name', ''), 120);
    $email = strtolower(clean_str(arg('email', ''), 190));
    $role = (string)arg('role', 'viewer');
    if (!in_array($role, array('admin', 'officer', 'viewer'))) { $role = 'viewer'; }
    $agency = (int)arg('agency_id', 0);
    if ((int)$u['agency_id'] !== 0) { $agency = (int)$u['agency_id']; }
    $active = arg('active', 1) ? 1 : 0;
    $pass = (string)arg('password', '');
    if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) { fail('Enter a name and a valid email'); }
    if ($agency > 0 && !q_val('SELECT id FROM trk_agencies WHERE id = ?', array($agency))) { fail('Agency not found'); }
    if ($pass !== '' && !trk_password_ok($pass)) { fail('Password needs at least 10 characters'); }
    if (q_val('SELECT id FROM trk_users WHERE email = ? AND id <> ?', array($email, $id))) { fail('This email is already used'); }

    if ($id > 0) {
        $t = q_one('SELECT * FROM trk_users WHERE id = ?', array($id));
        if (!$t || ((int)$u['agency_id'] !== 0 && (int)$t['agency_id'] !== (int)$u['agency_id'])) { fail('User not found', 404); }
        // Never leave the system with no national admin
        $stillSuper = ($role === 'admin' && $agency === 0 && $active === 1);
        if ((int)$t['agency_id'] === 0 && $t['role'] === 'admin' && !$stillSuper && trk_other_super_admins($id) === 0) {
            fail('This is the last national admin. Make another one first.');
        }
        q('UPDATE trk_users SET name=?, email=?, role=?, agency_id=?, active=? WHERE id=?', array($name, $email, $role, $agency, $active, $id));
        if ($pass !== '') { q('UPDATE trk_users SET pass_hash = ? WHERE id = ?', array(password_hash($pass, PASSWORD_DEFAULT), $id)); }
        if ($pass !== '' || $active === 0) { q('DELETE FROM trk_sessions WHERE user_id = ?', array($id)); }
        trk_audit($u, 'user_edit', $email . ' (' . $role . ')');
        ok(array('id' => $id));
    }
    if (!trk_password_ok($pass)) { fail('Give the new user a password (10+ characters)'); }
    q('INSERT INTO trk_users (name, email, pass_hash, role, agency_id, active, created) VALUES (?,?,?,?,?,?,?)',
        array($name, $email, password_hash($pass, PASSWORD_DEFAULT), $role, $agency, $active, time()));
    $nid = q_id();
    trk_audit($u, 'user_add', $email . ' (' . $role . ')');
    ok(array('id' => $nid));
}

function act_user_delete($u) {
    $u = trk_user('admin');
    $id = (int)arg('id', 0);
    if ($id === (int)$u['id']) { fail('You cannot delete your own account'); }
    $t = q_one('SELECT * FROM trk_users WHERE id = ?', array($id));
    if (!$t || ((int)$u['agency_id'] !== 0 && (int)$t['agency_id'] !== (int)$u['agency_id'])) { fail('User not found', 404); }
    if ((int)$t['agency_id'] === 0 && $t['role'] === 'admin' && trk_other_super_admins($id) === 0) { fail('This is the last national admin.'); }
    q('DELETE FROM trk_sessions WHERE user_id = ?', array($id));
    q('DELETE FROM trk_users WHERE id = ?', array($id));
    trk_audit($u, 'user_delete', $t['email']);
    ok(true);
}

function act_audit_list($u) {
    $u = trk_user('admin');
    if ((int)$u['agency_id'] !== 0) { fail('Only a national admin can read the audit log', 403); }
    $lim = max(1, min(500, (int)arg('limit', 200)));
    ok(array('rows' => q_all('SELECT id, user_name, action, detail, ip, ts FROM trk_audit ORDER BY id DESC LIMIT ' . $lim)));
}

function act_password_change($u) {
    $u = trk_user('viewer');
    $row = q_one('SELECT pass_hash FROM trk_users WHERE id = ?', array((int)$u['id']));
    if (!password_verify((string)arg('old', ''), $row['pass_hash'])) { fail('The old password is not correct'); }
    $new = (string)arg('new', '');
    if (!trk_password_ok($new)) { fail('New password needs at least 10 characters'); }
    q('UPDATE trk_users SET pass_hash = ? WHERE id = ?', array(password_hash($new, PASSWORD_DEFAULT), (int)$u['id']));
    $keep = hash('sha256', trk_token());
    q('DELETE FROM trk_sessions WHERE user_id = ? AND token_hash <> ?', array((int)$u['id'], $keep));
    trk_audit($u, 'password_change', 'Own password');
    ok(true);
}
