<?php
// ETEL AI - its own sign-in session. ASCII only.
// The browser holds a random key in a cookie that pages cannot read. The database keeps only its hash.
require_once __DIR__ . '/core.php';

define('ETELAI_COOKIE', 'etelai_s');
define('ETELAI_STATE_COOKIE', 'etelai_st');
define('ETELAI_SESSION_DAYS', 30);

function etelai_session_tbl() { return DB_PREFIX . 'etelai_sessions'; }

function etelai_session_ensure($pdo) {
    static $done = false;
    if ($done) { return; }
    $pdo->exec('CREATE TABLE IF NOT EXISTS `' . etelai_session_tbl() . '` (
        key_hash CHAR(64) NOT NULL PRIMARY KEY,
        member_id INT NOT NULL,
        csrf CHAR(64) NOT NULL,
        is_admin TINYINT(1) NOT NULL DEFAULT 0,
        admin_checked INT NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL,
        expires_at DATETIME NOT NULL,
        KEY idx_member (member_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
    $done = true;
}

// $seconds 0 removes the cookie.
function etelai_cookie($name, $value, $seconds) {
    setcookie($name, $value, array(
        'expires' => $seconds ? time() + $seconds : 1,
        'path' => '/EtelAi/', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax',
    ));
}

function etelai_cookie_value($name) {
    $v = isset($_COOKIE[$name]) ? $_COOKIE[$name] : '';
    return (is_string($v) && preg_match('/^[a-f0-9]{32,64}$/', $v)) ? $v : '';
}

function etelai_session_start($memberId) {
    $pdo = etelai_db();
    etelai_session_ensure($pdo);
    $pdo->exec('DELETE FROM `' . etelai_session_tbl() . '` WHERE expires_at < NOW()');
    $key = bin2hex(random_bytes(32));
    $s = $pdo->prepare('INSERT INTO `' . etelai_session_tbl() . '` (key_hash, member_id, csrf, created_at, expires_at)
        VALUES (?, ?, ?, NOW(), DATE_ADD(NOW(), INTERVAL ' . (int) ETELAI_SESSION_DAYS . ' DAY))');
    $s->execute(array(hash('sha256', $key), (int) $memberId, bin2hex(random_bytes(32))));
    etelai_cookie(ETELAI_COOKIE, $key, ETELAI_SESSION_DAYS * 86400);
}

// The member of this browser's session, or null. An account that is no longer active has none.
function etelai_session_member() {
    static $done = false, $member = null;
    if ($done) { return $member; }
    $done = true;
    $key = etelai_cookie_value(ETELAI_COOKIE);
    if ($key === '') { return null; }
    $pdo = etelai_db();
    etelai_session_ensure($pdo);
    $s = $pdo->prepare('SELECT s.key_hash, s.csrf, s.is_admin, s.admin_checked, m.id AS member_id, m.etel_id, m.fin,
            m.full_name, m.phone, m.status
        FROM `' . etelai_session_tbl() . '` s JOIN ' . etelai_etelid_tbl('members') . ' m ON m.id = s.member_id
        WHERE s.key_hash = ? AND s.expires_at > NOW() LIMIT 1');
    $s->execute(array(hash('sha256', $key)));
    $row = $s->fetch();
    if (!$row || $row['status'] !== 'active') { return null; }
    $c = $pdo->prepare('SELECT company_slug, company_name, role_at AS role FROM ' . etelai_etelid_tbl('companies') . ' WHERE member_id = ?');
    $c->execute(array($row['member_id']));
    $row['companies'] = $c->fetchAll();
    $member = $row;
    return $member;
}

// Is the request from ETEL AI itself or from a listed Etel site? (A browser adds Origin by itself.)
function etelai_origin_ok() {
    $o = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';
    if ($o === '') { return true; }
    $host = isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : '';
    return in_array($o, etelai_allowed_origins(), true) || $o === 'https://' . $host;
}

// The signed-in member, or null for a visitor. Every change (POST) by a signed-in member
// also needs the check value that only our own pages can read.
function etelai_current_member($changes = null) {
    $member = etelai_session_member();
    if (!$member) { return null; }
    if ($changes === null) { $changes = isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'POST'; }
    if ($changes) {
        $sent = isset($_SERVER['HTTP_X_CSRF']) ? (string) $_SERVER['HTTP_X_CSRF'] : '';
        if (!etelai_origin_ok() || !hash_equals($member['csrf'], $sent)) {
            etelai_fail('Please reload the page and try again.', 403);
        }
    }
    return $member;
}

function etelai_session_end($everywhere) {
    $member = etelai_session_member();
    if ($member) {
        if ($everywhere) {
            etelai_db()->prepare('DELETE FROM `' . etelai_session_tbl() . '` WHERE member_id = ?')->execute(array($member['member_id']));
        } else {
            etelai_db()->prepare('DELETE FROM `' . etelai_session_tbl() . '` WHERE key_hash = ?')->execute(array($member['key_hash']));
        }
    }
    etelai_cookie(ETELAI_COOKIE, '', 0);
}
