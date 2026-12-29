<?php
// ============================================================
// ETEL TRACK - core helpers (database, answers, sign-in, audit)
// ASCII only. PHP5-style on purpose (same host as Delivery).
// ============================================================

define('TRK_VER', '1.0.0');

// ---- Config: api/config.php on the server; env variables for tests ----
$trkCfg = __DIR__ . '/../config.php';
if (file_exists($trkCfg)) { require_once $trkCfg; }
if (!defined('TRK_DRIVER')) { define('TRK_DRIVER', getenv('TRK_DRIVER') ? getenv('TRK_DRIVER') : 'mysql'); }
if (!defined('TRK_DB_HOST')) { define('TRK_DB_HOST', getenv('TRK_DB_HOST') ? getenv('TRK_DB_HOST') : 'localhost'); }
if (!defined('TRK_DB_PORT')) { define('TRK_DB_PORT', getenv('TRK_DB_PORT') ? getenv('TRK_DB_PORT') : '3306'); }
if (!defined('TRK_DB_NAME')) { define('TRK_DB_NAME', getenv('TRK_DB_NAME') ? getenv('TRK_DB_NAME') : ''); }
if (!defined('TRK_DB_USER')) { define('TRK_DB_USER', getenv('TRK_DB_USER') ? getenv('TRK_DB_USER') : ''); }
if (!defined('TRK_DB_PASS')) { define('TRK_DB_PASS', getenv('TRK_DB_PASS') ? getenv('TRK_DB_PASS') : ''); }
if (!defined('TRK_SQLITE')) { define('TRK_SQLITE', getenv('TRK_SQLITE') ? getenv('TRK_SQLITE') : (__DIR__ . '/../data/track.sqlite')); }
if (!defined('TRK_SETUP_KEY')) { define('TRK_SETUP_KEY', getenv('TRK_SETUP_KEY') ? getenv('TRK_SETUP_KEY') : ''); }
if (!defined('TRK_ETELID_KEY')) { define('TRK_ETELID_KEY', getenv('TRK_ETELID_KEY') ? getenv('TRK_ETELID_KEY') : ''); }
if (!defined('TRK_TRACCAR_KEY')) { define('TRK_TRACCAR_KEY', getenv('TRK_TRACCAR_KEY') ? getenv('TRK_TRACCAR_KEY') : ''); }
if (!defined('TRK_ETELID_BASE') && getenv('TRK_ETELID_BASE')) { define('TRK_ETELID_BASE', getenv('TRK_ETELID_BASE')); }
if (!defined('TRK_TG_TOKEN')) { define('TRK_TG_TOKEN', getenv('TRK_TG_TOKEN') ? getenv('TRK_TG_TOKEN') : ''); }
if (!defined('TRK_TG_BASE') && getenv('TRK_TG_BASE')) { define('TRK_TG_BASE', getenv('TRK_TG_BASE')); }
if (!defined('TRK_MAIL_FROM')) { define('TRK_MAIL_FROM', getenv('TRK_MAIL_FROM') ? getenv('TRK_MAIL_FROM') : 'Etel Track <noreply@etel.et>'); }
if (!defined('TRK_MAIL_FILE') && getenv('TRK_MAIL_FILE')) { define('TRK_MAIL_FILE', getenv('TRK_MAIL_FILE')); }
if (!defined('TRK_SMTP_HOST')) { define('TRK_SMTP_HOST', getenv('TRK_SMTP_HOST') ? getenv('TRK_SMTP_HOST') : ''); }
if (!defined('TRK_SMTP_PORT')) { define('TRK_SMTP_PORT', getenv('TRK_SMTP_PORT') ? (int)getenv('TRK_SMTP_PORT') : 465); }
if (!defined('TRK_SMTP_USER')) { define('TRK_SMTP_USER', getenv('TRK_SMTP_USER') ? getenv('TRK_SMTP_USER') : ''); }
if (!defined('TRK_SMTP_PASS')) { define('TRK_SMTP_PASS', getenv('TRK_SMTP_PASS') ? getenv('TRK_SMTP_PASS') : ''); }
if (!defined('TRK_SMTP_SECURE')) { define('TRK_SMTP_SECURE', getenv('TRK_SMTP_SECURE') ? getenv('TRK_SMTP_SECURE') : 'ssl'); }
if (!defined('TRK_SMTP_NOVERIFY')) { define('TRK_SMTP_NOVERIFY', getenv('TRK_SMTP_NOVERIFY') ? true : false); }
if (!defined('TRK_CRON_KEY')) { define('TRK_CRON_KEY', getenv('TRK_CRON_KEY') ? getenv('TRK_CRON_KEY') : ''); }
// Hardening (Phase 7). TRK_REQUIRE_2FA: '' (nobody must), 'admin', 'officer' (admins and officers) or 'all'.
if (!defined('TRK_REQUIRE_2FA')) { define('TRK_REQUIRE_2FA', getenv('TRK_REQUIRE_2FA') ? getenv('TRK_REQUIRE_2FA') : ''); }
if (!defined('TRK_BACKUP_KEY')) { define('TRK_BACKUP_KEY', getenv('TRK_BACKUP_KEY') ? getenv('TRK_BACKUP_KEY') : ''); }
if (!defined('TRK_BACKUP_KEEP')) { define('TRK_BACKUP_KEEP', 14); }              // how many daily backups to keep
if (!defined('TRK_BACKUP_POSITIONS_DAYS')) { define('TRK_BACKUP_POSITIONS_DAYS', 30); }   // GPS history inside each backup
if (!defined('TRK_KEEP_ALERTS_DAYS')) { define('TRK_KEEP_ALERTS_DAYS', 365); }
if (!defined('TRK_KEEP_AUDIT_DAYS')) { define('TRK_KEEP_AUDIT_DAYS', 730); }
if (!defined('TRK_KEEP_DAILY_DAYS')) { define('TRK_KEEP_DAILY_DAYS', 365); }
if (!defined('TRK_OFFLINE_SEC')) { define('TRK_OFFLINE_SEC', 300); }
if (!defined('TRK_SESSION_SEC')) { define('TRK_SESSION_SEC', 43200); }
// "Stay signed in on this device": how many days. 0 (in config.php) switches the choice off.
if (!defined('TRK_REMEMBER_DAYS')) { define('TRK_REMEMBER_DAYS', 30); }

date_default_timezone_set('Africa/Addis_Ababa');

function trk_headers_json() {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: no-referrer');
}

function ok($data = null) {
    echo json_encode(array('success' => true, 'data' => $data, 'v' => TRK_VER));
    exit;
}

function fail($msg, $code = 400, $extra = array()) {
    http_response_code($code);
    echo json_encode(array_merge(array('success' => false, 'message' => $msg, 'v' => TRK_VER), $extra));
    exit;
}

function fail_ex($e, $publicMsg, $code = 500) {
    error_log('[EtelTrack] ' . $publicMsg . ': ' . $e->getMessage());
    fail($publicMsg, $code);
}

function db() {
    static $pdo = null;
    if ($pdo) { return $pdo; }
    try {
        if (TRK_DRIVER === 'sqlite') {
            $dir = dirname(TRK_SQLITE);
            if (!is_dir($dir)) { @mkdir($dir, 0750, true); }
            $pdo = new PDO('sqlite:' . TRK_SQLITE);
            $pdo->exec('PRAGMA foreign_keys = OFF');
            $pdo->exec('PRAGMA journal_mode = WAL');
            $pdo->exec('PRAGMA busy_timeout = 5000');
        } else {
            if (TRK_DB_NAME === '') { fail('Not configured: copy api/config.sample.php to api/config.php', 503); }
            $pdo = new PDO('mysql:host=' . TRK_DB_HOST . ';port=' . TRK_DB_PORT . ';dbname=' . TRK_DB_NAME . ';charset=utf8mb4',
                TRK_DB_USER, TRK_DB_PASS);
        }
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    } catch (Exception $e) {
        fail_ex($e, 'Database connection failed', 500);
    }
    return $pdo;
}

function q($sql, $args = array()) {
    $st = db()->prepare($sql);
    $st->execute($args);
    return $st;
}
function q_all($sql, $args = array()) { return q($sql, $args)->fetchAll(); }
function q_one($sql, $args = array()) { $r = q($sql, $args)->fetch(); return $r ? $r : null; }
function q_val($sql, $args = array()) { $r = q($sql, $args)->fetch(PDO::FETCH_NUM); return $r ? $r[0] : null; }
function q_id() { return (int)db()->lastInsertId(); }

function body() {
    static $b = null;
    if ($b !== null) { return $b; }
    $b = array();
    $raw = file_get_contents('php://input');
    if ($raw !== '' && $raw !== false) {
        $j = json_decode($raw, true);
        if (is_array($j)) { $b = $j; }
    }
    foreach ($_POST as $k => $v) { if (!isset($b[$k])) { $b[$k] = $v; } }
    foreach ($_GET as $k => $v) { if (!isset($b[$k])) { $b[$k] = $v; } }
    return $b;
}

function arg($k, $def = '') {
    $b = body();
    return isset($b[$k]) ? $b[$k] : $def;
}

function client_ip() {
    return isset($_SERVER['REMOTE_ADDR']) ? substr($_SERVER['REMOTE_ADDR'], 0, 45) : '';
}

function clean_str($s, $max) {
    $s = trim((string)$s);
    $s = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/', '', $s);
    if (function_exists('mb_substr')) { return mb_substr($s, 0, $max, 'UTF-8'); }
    return substr($s, 0, $max);
}

// ---- Rate limit by key (rows in trk_attempts) ----
function rate_hits($key, $windowSec) {
    return (int)q_val('SELECT COUNT(*) FROM trk_attempts WHERE k = ? AND ts > ?', array($key, time() - $windowSec));
}
function rate_add($key) {
    q('INSERT INTO trk_attempts (k, ts) VALUES (?, ?)', array($key, time()));
    if (mt_rand(1, 40) === 1) { q('DELETE FROM trk_attempts WHERE ts < ?', array(time() - 86400)); }
}

// ---- Sign-in: token in header X-Track-Token (or field _t). Only a hash is stored. ----
function trk_role_level($r) {
    if ($r === 'admin') { return 3; }
    if ($r === 'officer') { return 2; }
    return 1;
}

function trk_token() {
    $t = '';
    if (isset($_SERVER['HTTP_X_TRACK_TOKEN'])) { $t = $_SERVER['HTTP_X_TRACK_TOKEN']; }
    if ($t === '') { $t = (string)arg('_t', ''); }
    return preg_match('/^[a-f0-9]{64}$/', $t) ? $t : '';
}

function trk_user($minRole = 'viewer') {
    static $u = false;
    if ($u === false) {
        $u = null;
        $t = trk_token();
        if ($t !== '') {
            $sql = 'SELECT u.id, u.name, u.email, u.role, u.agency_id, u.active, u.totp_on, s.expires, s.via
                FROM trk_sessions s JOIN trk_users u ON u.id = s.user_id WHERE s.token_hash = ?';
            try { $row = q_one($sql, array(hash('sha256', $t))); }
            catch (Exception $e) { trk_ensure_profile(); $row = q_one($sql, array(hash('sha256', $t))); }   // an older database: add the new columns first
            if ($row && (int)$row['active'] === 1 && (int)$row['expires'] > time()) { $u = $row; }
        }
    }
    if (!$u) { fail('Please sign in', 401); }
    if (trk_role_level($u['role']) < trk_role_level($minRole)) { fail('Your role cannot do this', 403); }
    return $u;
}

// Agency scope: 0 means the whole country/region (all agencies).
function trk_scope_sql($u, $col) {
    if ((int)$u['agency_id'] === 0) { return array('1=1', array()); }
    return array($col . ' = ?', array((int)$u['agency_id']));
}

function trk_can_see_vehicle($u, $v) {
    return (int)$u['agency_id'] === 0 || (int)$u['agency_id'] === (int)$v['agency_id'];
}

// "Who looked at what": the same person looking at the same thing again within 10 minutes is written once.
function trk_audit_view($u, $action, $detail) {
    $detail = clean_str($detail, 400);
    $seen = q_val('SELECT id FROM trk_audit WHERE user_id = ? AND action = ? AND detail = ? AND ts > ?', array((int)$u['id'], $action, $detail, time() - 600));
    if (!$seen) { trk_audit($u, $action, $detail); }
}

function trk_audit($u, $action, $detail) {
    q('INSERT INTO trk_audit (user_id, user_name, action, detail, ip, ts) VALUES (?,?,?,?,?,?)',
        array($u ? (int)$u['id'] : 0, $u ? $u['name'] : '-', $action, clean_str($detail, 400), client_ip(), time()));
}

function trk_vehicle_status($v) {
    if ((int)$v['last_ts'] === 0) { return 'never'; }
    if (time() - (int)$v['last_ts'] > TRK_OFFLINE_SEC) { return 'offline'; }
    if ((int)$v['last_ign'] === 0) { return 'parked'; }
    if ((float)$v['last_speed'] >= 3) { return 'moving'; }
    return 'idle';
}

function trk_public_vehicle($v) {
    return array(
        'id' => (int)$v['id'], 'agency_id' => (int)$v['agency_id'], 'plate' => $v['plate'], 'label' => $v['label'],
        'vtype' => $v['vtype'], 'driver_name' => $v['driver_name'], 'phone' => $v['phone'],
        'driver_id' => isset($v['driver_id']) ? (int)$v['driver_id'] : 0,
        'device_code' => $v['device_code'], 'speed_limit' => (int)$v['speed_limit'],
        'active' => (int)$v['active'], 'is_demo' => (int)$v['is_demo'],
        'lat' => $v['last_ts'] ? (float)$v['last_lat'] : null, 'lng' => $v['last_ts'] ? (float)$v['last_lng'] : null,
        'speed' => (float)$v['last_speed'], 'heading' => (int)$v['last_heading'],
        'ign' => (int)$v['last_ign'], 'bat' => (int)$v['last_bat'], 'last_ts' => (int)$v['last_ts'],
        'status' => trk_vehicle_status($v),
        // only for parked and engine-on: since when (0 = not known)
        'since' => in_array(trk_vehicle_status($v), array('idle', 'parked'), true) && isset($v['state_ts']) ? (int)$v['state_ts'] : 0
    );
}
