<?php
// ============================================================
// ETEL TRACK - security: two-step login, my sessions (Phase 7)
// ============================================================

require_once __DIR__ . '/../lib/schema.php';
require_once __DIR__ . '/../lib/totp.php';
require_once __DIR__ . '/auth.php';

// Second step of signing in: the code from the authenticator app (or one recovery code).
function act_login_totp($u) {
    trk_ensure_profile();
    $kip = 'login2:' . client_ip();
    if (rate_hits($kip, 600) >= 30) { fail('Too many tries. Wait 10 minutes.', 429); }
    $tk = (string)arg('ticket', ''); $code = (string)arg('code', '');
    if (!preg_match('/^[a-f0-9]{48}$/', $tk)) { rate_add($kip); fail('Please sign in again', 401, array('restart' => true)); }
    $t = q_one('SELECT * FROM trk_login2 WHERE ticket_hash = ?', array(hash('sha256', $tk)));
    if (!$t || (int)$t['expires'] < time()) { fail('This step timed out. Please sign in again.', 401, array('restart' => true)); }
    if ((int)$t['tries'] >= 5) {
        q('DELETE FROM trk_login2 WHERE id = ?', array((int)$t['id']));
        fail('Too many wrong codes. Please sign in again.', 429, array('restart' => true));
    }
    $row = q_one('SELECT * FROM trk_users WHERE id = ?', array((int)$t['user_id']));
    if (!$row || (int)$row['active'] !== 1) { fail('Please sign in again', 401, array('restart' => true)); }
    $good = false; $how = 'Signed in (two-step)';
    $digits = preg_replace('/[^0-9]/', '', $code);
    if (strlen($digits) === 6 && strlen(trk_rec_norm($code)) === 6) {
        $step = trk_totp_check($row['totp_secret'], $row['totp_last'], $code);
        if ($step > 0) { q('UPDATE trk_users SET totp_last = ? WHERE id = ?', array($step, (int)$row['id'])); $good = true; }
    } elseif (strlen(trk_rec_norm($code)) === 8 && trk_rec_use($row, $code)) {
        $good = true; $how = 'Signed in with a recovery code';
    }
    if (!$good) {
        q('UPDATE trk_login2 SET tries = tries + 1 WHERE id = ?', array((int)$t['id']));
        rate_add($kip);
        trk_audit(null, 'login_2fa_failed', $row['email']);
        fail('The code is not correct', 401);
    }
    q('DELETE FROM trk_login2 WHERE id = ?', array((int)$t['id']));
    trk_start_session($row, $how);
}

function trk_sec_row($u) { return q_one('SELECT * FROM trk_users WHERE id = ?', array((int)$u['id'])); }

function act_sec_status($u) {
    trk_ensure_profile();
    $row = trk_sec_row($u);
    $cur = hash('sha256', trk_token());
    $ss = q_all('SELECT token_hash, created, ip, ua FROM trk_sessions WHERE user_id = ? AND expires > ? ORDER BY created DESC', array((int)$u['id'], time()));
    $sessions = array();
    foreach ($ss as $s) {
        $sessions[] = array('id' => substr($s['token_hash'], 0, 12), 'created' => (int)$s['created'], 'ip' => $s['ip'], 'ua' => $s['ua'], 'current' => hash_equals($s['token_hash'], $cur));
    }
    $out = array('totp_on' => (int)$row['totp_on'] === 1, 'recovery_left' => trk_rec_left($row), 'via' => $u['via'],
        'required' => trk_2fa_required_for($u['role']), 'policy' => TRK_REQUIRE_2FA, 'must_2fa' => trk_2fa_blocked($u), 'sessions' => $sessions);
    ok($out);
}

function act_totp_setup($u) {
    trk_ensure_profile();
    $row = trk_sec_row($u);
    if ((int)$row['totp_on'] === 1) { fail('Two-step login is already on'); }
    $secret = trk_b32_enc(random_bytes(20));
    q('UPDATE trk_users SET totp_secret = ?, totp_last = 0 WHERE id = ?', array($secret, (int)$u['id']));
    $uri = 'otpauth://totp/' . rawurlencode('Etel Track:' . $row['email']) . '?secret=' . $secret . '&issuer=' . rawurlencode('Etel Track') . '&digits=6&period=30';
    ok(array('secret' => $secret, 'uri' => $uri));
}

function act_totp_confirm($u) {
    trk_ensure_profile();
    $row = trk_sec_row($u);
    if ((int)$row['totp_on'] === 1) { fail('Two-step login is already on'); }
    if ($row['totp_secret'] === '') { fail('Start the set-up first'); }
    $k = 'totpc:' . (int)$u['id'];
    if (rate_hits($k, 600) >= 10) { fail('Too many wrong codes. Wait 10 minutes.', 429); }
    $step = trk_totp_check($row['totp_secret'], 0, arg('code', ''));
    if ($step === 0) { rate_add($k); fail('That code is not correct. Check that the phone clock is right and try the next code.'); }
    $r = trk_rec_new();
    q('UPDATE trk_users SET totp_on = 1, totp_last = ?, totp_rec = ? WHERE id = ?', array($step, json_encode($r[1]), (int)$u['id']));
    trk_audit($u, 'totp_on', 'Two-step login turned on');
    ok(array('recovery' => $r[0]));   // shown ONE time
}

// Password and a current code are needed to change two-step settings (a stolen open session is not enough).
function trk_sec_reauth($u, $allowRecovery) {
    $row = trk_sec_row($u);
    $k = 'secre:' . (int)$u['id'];
    if (rate_hits($k, 600) >= 10) { fail('Too many wrong tries. Wait 10 minutes.', 429); }
    if (!password_verify((string)arg('password', ''), $row['pass_hash'])) { rate_add($k); fail('The password is not correct'); }
    $code = (string)arg('code', '');
    $step = trk_totp_check($row['totp_secret'], $row['totp_last'], $code);
    if ($step > 0) { q('UPDATE trk_users SET totp_last = ? WHERE id = ?', array($step, (int)$u['id'])); return $row; }
    if ($allowRecovery && strlen(trk_rec_norm($code)) === 8 && trk_rec_use($row, $code)) { return trk_sec_row($u); }
    rate_add($k); fail('The code is not correct');
}

function act_totp_disable($u) {
    trk_ensure_profile();
    $row = trk_sec_row($u);
    if ((int)$row['totp_on'] !== 1) { fail('Two-step login is not on'); }
    if (trk_2fa_required_for($u['role']) && $u['via'] !== 'etelid') { fail('Your organisation requires two-step login for your role. It cannot be turned off.', 403); }
    trk_sec_reauth($u, true);
    q("UPDATE trk_users SET totp_on = 0, totp_secret = '', totp_rec = NULL, totp_last = 0 WHERE id = ?", array((int)$u['id']));
    q('DELETE FROM trk_sessions WHERE user_id = ? AND token_hash <> ?', array((int)$u['id'], hash('sha256', trk_token())));
    trk_audit($u, 'totp_off', 'Two-step login turned off');
    ok(true);
}

function act_recovery_new($u) {
    trk_ensure_profile();
    $row = trk_sec_row($u);
    if ((int)$row['totp_on'] !== 1) { fail('Two-step login is not on'); }
    trk_sec_reauth($u, false);
    $r = trk_rec_new();
    q('UPDATE trk_users SET totp_rec = ? WHERE id = ?', array(json_encode($r[1]), (int)$u['id']));
    trk_audit($u, 'recovery_new', 'New recovery codes');
    ok(array('recovery' => $r[0]));
}

function act_session_revoke($u) {
    trk_ensure_profile();
    $id = preg_replace('/[^a-f0-9]/', '', (string)arg('id', ''));
    if (strlen($id) !== 12) { fail('Session not found', 404); }
    if (strpos(hash('sha256', trk_token()), $id) === 0) { fail('This is the session you are using. Use Sign out.'); }
    q('DELETE FROM trk_sessions WHERE user_id = ? AND token_hash LIKE ?', array((int)$u['id'], $id . '%'));
    trk_audit($u, 'session_revoke', 'Signed out one device');
    ok(true);
}

function act_session_revoke_others($u) {
    trk_ensure_profile();
    q('DELETE FROM trk_sessions WHERE user_id = ? AND token_hash <> ?', array((int)$u['id'], hash('sha256', trk_token())));
    trk_audit($u, 'session_revoke', 'Signed out all other devices');
    ok(true);
}

// An admin helps someone who lost the phone: their two-step login is cleared and they are signed out everywhere.
function act_user_totp_reset($u) {
    $u = trk_user('admin');
    trk_ensure_profile();
    $t = q_one('SELECT * FROM trk_users WHERE id = ?', array((int)arg('id', 0)));
    if (!$t || ((int)$u['agency_id'] !== 0 && (int)$t['agency_id'] !== (int)$u['agency_id'])) { fail('Person not found', 404); }
    if ((int)$t['id'] === (int)$u['id']) { fail('Use "Turn off" in My security for your own account'); }
    q("UPDATE trk_users SET totp_on = 0, totp_secret = '', totp_rec = NULL, totp_last = 0 WHERE id = ?", array((int)$t['id']));
    q('DELETE FROM trk_sessions WHERE user_id = ?', array((int)$t['id']));
    q('DELETE FROM trk_login2 WHERE user_id = ?', array((int)$t['id']));
    trk_audit($u, 'user_totp_reset', $t['email']);
    ok(true);
}
