<?php
// ============================================================
// ETEL TRACK - sign in, sign out, first-time setup
// ============================================================

require_once __DIR__ . '/../lib/schema.php';

function trk_password_ok($p) {
    return strlen($p) >= 10 && strlen($p) <= 200;
}

function act_setup_status($u) {
    $has = false; $ready = true;
    try { $has = ((int)q_val('SELECT COUNT(*) FROM trk_users') > 0); } catch (Exception $e) { $ready = false; }
    ok(array('tables_ready' => $ready, 'has_users' => $has, 'key_set' => TRK_SETUP_KEY !== ''));
}

// First time only: creates the tables and the first (national) admin.
function act_setup($u) {
    if (TRK_SETUP_KEY === '' || strlen(TRK_SETUP_KEY) < 12) { fail('Set TRK_SETUP_KEY (12+ characters) in api/config.php first', 403); }
    if (rate_hits_safe('setup:' . client_ip(), 600) >= 10) { fail('Too many tries. Wait 10 minutes.', 429); }
    $key = (string)arg('key', '');
    if (!hash_equals(TRK_SETUP_KEY, $key)) { rate_add_safe('setup:' . client_ip()); fail('Setup key is wrong', 403); }
    trk_migrate();
    if ((int)q_val('SELECT COUNT(*) FROM trk_users') > 0) { fail('Setup is already done. Sign in instead.', 409); }
    $name = clean_str(arg('name', ''), 120);
    $email = strtolower(clean_str(arg('email', ''), 190));
    $pass = (string)arg('password', '');
    if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) { fail('Enter a name and a valid email'); }
    if (!trk_password_ok($pass)) { fail('Password needs at least 10 characters'); }
    q('INSERT INTO trk_users (name, email, pass_hash, role, agency_id, active, created) VALUES (?,?,?,?,0,1,?)',
        array($name, $email, password_hash($pass, PASSWORD_DEFAULT), 'admin', time()));
    trk_audit(null, 'setup', 'First admin created: ' . $email);
    ok(array('created' => true));
}

function rate_hits_safe($k, $w) { try { return rate_hits($k, $w); } catch (Exception $e) { trk_migrate(); return 0; } }
function rate_add_safe($k) { try { rate_add($k); } catch (Exception $e) { } }

function act_login($u) {
    $email = strtolower(clean_str(arg('email', ''), 190));
    $pass = (string)arg('password', '');
    $k1 = 'login:' . client_ip();
    $k2 = 'loginu:' . $email;
    if (rate_hits($k1, 600) >= 20 || rate_hits($k2, 600) >= 8) { fail('Too many tries. Wait 10 minutes.', 429); }
    $row = q_one('SELECT * FROM trk_users WHERE email = ?', array($email));
    // Always run a hash check so the answer time does not reveal if the email exists
    $hash = $row ? $row['pass_hash'] : '$2y$10$abcdefghijklmnopqrstuuG6mL3o0q5sR1n3Zl0J0yGq3X9m7yH3e';
    $good = password_verify($pass, $hash);
    if (!$row || !$good || (int)$row['active'] !== 1) {
        rate_add($k1); rate_add($k2);
        trk_audit(null, 'login_failed', $email);
        fail('Email or password is not correct', 401);
    }
    $tok = bin2hex(random_bytes(32));
    q('INSERT INTO trk_sessions (token_hash, user_id, expires, created) VALUES (?,?,?,?)',
        array(hash('sha256', $tok), (int)$row['id'], time() + TRK_SESSION_SEC, time()));
    q('UPDATE trk_users SET last_login = ? WHERE id = ?', array(time(), (int)$row['id']));
    q('DELETE FROM trk_sessions WHERE expires < ?', array(time()));
    $me = array('id' => (int)$row['id'], 'name' => $row['name'], 'email' => $row['email'], 'role' => $row['role'], 'agency_id' => (int)$row['agency_id']);
    trk_audit($me, 'login', 'Signed in');
    ok(array('token' => $tok, 'user' => $me, 'expires' => time() + TRK_SESSION_SEC));
}

function act_logout($u) {
    $t = trk_token();
    if ($t !== '') { q('DELETE FROM trk_sessions WHERE token_hash = ?', array(hash('sha256', $t))); }
    ok(true);
}

function act_me($u) {
    $u = trk_user('viewer');
    $ag = (int)$u['agency_id'] ? q_val('SELECT name FROM trk_agencies WHERE id = ?', array((int)$u['agency_id'])) : 'All agencies';
    ok(array('id' => (int)$u['id'], 'name' => $u['name'], 'email' => $u['email'], 'role' => $u['role'],
        'agency_id' => (int)$u['agency_id'], 'agency_name' => $ag ? $ag : '-'));
}
