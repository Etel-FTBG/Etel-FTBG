<?php
// ============================================================
// ETEL TRACK - two-step login with an authenticator app (TOTP, RFC 6238)
// Works with Google Authenticator, Microsoft Authenticator, Aegis, 2FAS, FreeOTP...
// ============================================================

function trk_b32_enc($bin) {
    $a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; $bits = ''; $o = '';
    for ($i = 0; $i < strlen($bin); $i++) { $bits .= str_pad(decbin(ord($bin[$i])), 8, '0', STR_PAD_LEFT); }
    foreach (str_split($bits, 5) as $c) { $o .= $a[bindec(str_pad($c, 5, '0', STR_PAD_RIGHT))]; }
    return $o;
}
function trk_b32_dec($s) {
    $a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; $bits = ''; $s = strtoupper(preg_replace('/[^A-Za-z2-7]/', '', $s));
    for ($i = 0; $i < strlen($s); $i++) { $bits .= str_pad(decbin(strpos($a, $s[$i])), 5, '0', STR_PAD_LEFT); }
    $o = '';
    foreach (str_split($bits, 8) as $c) { if (strlen($c) === 8) { $o .= chr(bindec($c)); } }
    return $o;
}

function trk_totp_at($secretBin, $step) {
    $h = hash_hmac('sha1', pack('N', 0) . pack('N', $step), $secretBin, true);
    $o = ord($h[19]) & 15;
    $n = ((ord($h[$o]) & 0x7f) << 24) | (ord($h[$o + 1]) << 16) | (ord($h[$o + 2]) << 8) | ord($h[$o + 3]);
    return sprintf('%06d', $n % 1000000);
}

// A code is good if it matches the last, this or the next 30 seconds, and is newer than the last one used (no replay).
// Returns the time step used, or 0.
function trk_totp_check($secretB32, $lastStep, $code) {
    $code = preg_replace('/[^0-9]/', '', (string)$code);
    if (strlen($code) !== 6 || $secretB32 === '') { return 0; }
    $bin = trk_b32_dec($secretB32); $now = (int)floor(time() / 30); $hit = 0;
    for ($d = -1; $d <= 1; $d++) {
        if (hash_equals(trk_totp_at($bin, $now + $d), $code) && ($now + $d) > (int)$lastStep) { $hit = $now + $d; }
    }
    return $hit;
}

// Recovery codes: 8 one-time codes (for a lost phone). Only their hashes are stored.
function trk_rec_norm($c) { return strtolower(preg_replace('/[^A-Za-z0-9]/', '', (string)$c)); }
function trk_rec_new() {
    $al = 'abcdefghjkmnpqrstuvwxyz23456789'; $plain = array(); $hashes = array();
    for ($i = 0; $i < 8; $i++) {
        $c = '';
        for ($k = 0; $k < 8; $k++) { $c .= $al[random_int(0, strlen($al) - 1)]; }
        $plain[] = substr($c, 0, 4) . '-' . substr($c, 4);
        $hashes[] = hash('sha256', $c);
    }
    return array($plain, $hashes);
}
function trk_rec_left($row) {
    $j = isset($row['totp_rec']) && $row['totp_rec'] ? json_decode($row['totp_rec'], true) : array();
    return is_array($j) ? count($j) : 0;
}
// Uses one recovery code if it matches. Returns true or false.
function trk_rec_use($row, $code) {
    $j = $row['totp_rec'] ? json_decode($row['totp_rec'], true) : array();
    if (!is_array($j)) { return false; }
    $h = hash('sha256', trk_rec_norm($code));
    foreach ($j as $i => $x) {
        if (hash_equals($x, $h)) { unset($j[$i]); q('UPDATE trk_users SET totp_rec = ? WHERE id = ?', array(json_encode(array_values($j)), (int)$row['id'])); return true; }
    }
    return false;
}

// Does the settings say this person must use two-step login? (People who sign in with EtelID are covered by EtelID's own two-step.)
function trk_2fa_required_for($role) {
    $p = TRK_REQUIRE_2FA;
    if ($p === 'all') { return true; }
    if ($p === 'officer') { return $role === 'admin' || $role === 'officer'; }
    if ($p === 'admin') { return $role === 'admin'; }
    return false;
}
function trk_2fa_blocked($u) {
    return trk_2fa_required_for($u['role']) && (int)$u['totp_on'] !== 1 && (!isset($u['via']) || $u['via'] !== 'etelid');
}
