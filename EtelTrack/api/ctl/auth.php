<?php
// ============================================================
// ETEL TRACK - sign in, sign out, first-time setup
// ============================================================

require_once __DIR__ . '/../lib/schema.php';
require_once __DIR__ . '/../lib/etelid.php';
require_once __DIR__ . '/../lib/totp.php';

function trk_password_ok($p) {
    return strlen($p) >= 10 && strlen($p) <= 200;
}

function act_setup_status($u) {
    $has = false; $ready = true;
    try { $has = ((int)q_val('SELECT COUNT(*) FROM trk_users') > 0); } catch (Exception $e) { $ready = false; }
    ok(array('tables_ready' => $ready, 'has_users' => $has, 'key_set' => TRK_SETUP_KEY !== '', 'etelid' => trk_etelid_enabled(), 'remember' => (int)TRK_REMEMBER_DAYS > 0));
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
    trk_ensure_profile();   // an older database gets the newer columns first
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
    // Two-step login: the password was right, now the code from the authenticator app
    if (isset($row['totp_on']) && (int)$row['totp_on'] === 1) {
        $tk = bin2hex(random_bytes(24));
        q('DELETE FROM trk_login2 WHERE expires < ?', array(time()));
        q('INSERT INTO trk_login2 (user_id, ticket_hash, expires) VALUES (?,?,?)', array((int)$row['id'], hash('sha256', $tk), time() + 300));
        ok(array('need_2fa' => true, 'ticket' => $tk));
    }
    trk_start_session($row, 'Signed in');
}

// Makes the session token and sends the answer. Used by both sign-in ways.
function trk_start_session($row, $how, $via = 'pw') {
    $tok = bin2hex(random_bytes(32));
    $ua = isset($_SERVER['HTTP_USER_AGENT']) ? clean_str($_SERVER['HTTP_USER_AGENT'], 120) : '';
    $stay = arg('stay', 0) && (int)TRK_REMEMBER_DAYS > 0;
    $sec = $stay ? max((int)TRK_SESSION_SEC, (int)TRK_REMEMBER_DAYS * 86400) : (int)TRK_SESSION_SEC;
    if ($stay) { $how .= ', stays signed in'; }
    q('INSERT INTO trk_sessions (token_hash, user_id, expires, created, via, ip, ua) VALUES (?,?,?,?,?,?,?)',
        array(hash('sha256', $tok), (int)$row['id'], time() + $sec, time(), $via, client_ip(), $ua));
    q('UPDATE trk_users SET last_login = ? WHERE id = ?', array(time(), (int)$row['id']));
    q('DELETE FROM trk_sessions WHERE expires < ?', array(time()));
    $me = array('id' => (int)$row['id'], 'name' => $row['name'], 'email' => $row['email'], 'role' => $row['role'], 'agency_id' => (int)$row['agency_id']);
    trk_audit($me, 'login', $how);
    require_once __DIR__ . '/../lib/totp.php';
    $must = trk_2fa_required_for($row['role']) && (int)$row['totp_on'] !== 1 && $via !== 'etelid';
    ok(array('token' => $tok, 'user' => $me, 'expires' => time() + $sec, 'must_2fa' => $must));
}

// Sign in with EtelID: EtelID checks the password (and the two-step code). Only people an admin linked may enter.
function act_login_etelid($u) {
    trk_ensure_profile();
    if (!trk_etelid_enabled()) { fail('Sign in with EtelID is not set up on this server', 503); }
    $ident = clean_str(arg('identifier', ''), 80);
    $pass = (string)arg('password', '');
    $code = clean_str(arg('totp_code', ''), 20);
    if ($ident === '' || $pass === '') { fail('Enter your EtelID and your password'); }
    $k1 = 'login:' . client_ip();
    $k2 = 'loginu:' . strtolower($ident);
    if (rate_hits($k1, 600) >= 20 || rate_hits($k2, 600) >= 8) { fail('Too many tries. Wait 10 minutes.', 429); }
    $r = trk_etelid_call('authenticate', array('identifier' => $ident, 'password' => $pass, 'totp_code' => $code, 'app' => 'track'), 10);
    if ($r === null) { fail('EtelID sign-in is not available right now. Try again shortly.', 503); }
    $j = $r['json'];
    if (!is_array($j) || empty($j['ok']) || empty($j['member']) || empty($j['member']['etel_id'])) {
        if (is_array($j) && !empty($j['data']['requires_2fa'])) {
            fail(isset($j['message']) ? clean_str($j['message'], 200) : 'Enter the 6-digit code', 401, array('requires_2fa' => true));
        }
        $st = (int)$r['status'];
        if ($st === 401 || $st === 404 || !is_array($j)) {
            rate_add($k1); rate_add($k2);
            trk_audit(null, 'login_failed', 'EtelID ' . $ident);
            fail('EtelID or password is not correct', 401);   // same words for "no such ID" and "wrong password"
        }
        fail(isset($j['message']) ? clean_str($j['message'], 200) : 'EtelID sign-in failed', ($st >= 400 && $st < 600) ? $st : 401);
    }
    $eid = strtolower((string)$j['member']['etel_id']);
    $row = q_one('SELECT * FROM trk_users WHERE LOWER(etel_id) = ?', array($eid));
    if (!$row || (int)$row['active'] !== 1) {
        trk_audit(null, 'login_denied', 'EtelID ' . $eid . ' has no Etel Track access');
        fail('Your EtelID is correct, but it has no access to Etel Track. Ask an administrator to add it.', 403);
    }
    trk_start_session($row, 'Signed in with EtelID', 'etelid');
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
        'agency_id' => (int)$u['agency_id'], 'agency_name' => $ag ? $ag : '-',
        'totp_on' => (int)$u['totp_on'] === 1, 'must_2fa' => (function_exists('trk_2fa_blocked') ? trk_2fa_blocked($u) : false)));
}
