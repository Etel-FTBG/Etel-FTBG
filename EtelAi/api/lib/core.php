<?php
// ETEL AI - shared server basics: database, plain error answers, allowed sites. ASCII only.
if (defined('ETELAI_CORE')) { return; }
define('ETELAI_CORE', 1);

ini_set('display_errors', '0');
ini_set('log_errors', '1');

require_once __DIR__ . '/../secrets.php';

function etelai_headers($methods = 'POST, GET, OPTIONS') {
    header('Content-Type: application/json; charset=utf-8');
    $o = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';
    $allowed = array('https://ethelmarket.com', 'https://etel.et', 'https://www.etel.et', 'https://id.etel.et');
    header('Access-Control-Allow-Origin: ' . (in_array($o, $allowed, true) ? $o : 'https://ethelmarket.com'));
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: ' . $methods);
    header('Access-Control-Allow-Headers: Content-Type, X-Etel-Token');
    if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }
}

// The visitor gets plain words. The details go to the server error log only.
function etelai_fail($plain, $code = 400, $detail = '') {
    if ($detail !== '') { error_log('[ETEL AI] ' . $detail); }
    http_response_code($code);
    echo json_encode(array('ok' => false, 'error' => $plain));
    exit;
}

function etelai_catch_all() {
    set_exception_handler(function ($e) {
        etelai_fail('Something went wrong. Please try again.', 500, get_class($e) . ': ' . $e->getMessage());
    });
}

function etelai_db() {
    static $pdo = null;
    if ($pdo) { return $pdo; }
    try {
        $pdo = new PDO(
            'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
            DB_USER, DB_PASS,
            array(PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC)
        );
    } catch (Exception $e) {
        etelai_fail('Something went wrong. Please try again.', 500, 'database: ' . $e->getMessage());
    }
    return $pdo;
}

function etelai_etelid_tbl($t) { return DB_PREFIX . 'etelid_' . $t; }

// The signed-in member for a session key, or null.
function etelai_member_from_token($token) {
    if (!is_string($token) || $token === '') { return null; }
    $pdo  = etelai_db();
    $stmt = $pdo->prepare(
        'SELECT s.member_id, m.etel_id, m.fin, m.full_name, m.phone, m.status
         FROM ' . etelai_etelid_tbl('sessions') . ' s
         JOIN ' . etelai_etelid_tbl('members') . ' m ON m.id = s.member_id
         WHERE s.token = ? AND s.expires_at > NOW() LIMIT 1'
    );
    $stmt->execute(array($token));
    $member = $stmt->fetch();
    if (!$member || $member['status'] !== 'active') { return null; }
    $stmt2 = $pdo->prepare('SELECT company_slug, company_name, role_at AS role FROM ' . etelai_etelid_tbl('companies') . ' WHERE member_id = ?');
    $stmt2->execute(array($member['member_id']));
    $member['companies'] = $stmt2->fetchAll();
    return $member;
}
