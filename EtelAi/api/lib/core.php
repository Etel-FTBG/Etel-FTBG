<?php
// ETEL AI - shared server basics: database, plain error answers, allowed sites. ASCII only.
if (defined('ETELAI_CORE')) { return; }
define('ETELAI_CORE', 1);

ini_set('display_errors', '0');
ini_set('log_errors', '1');

require_once __DIR__ . '/../secrets.php';

// The only other sites that may call ETEL AI with a person's cookie. Exact names, no patterns.
function etelai_allowed_origins() {
    return array('https://ethelmarket.com', 'https://www.ethelmarket.com', 'https://etel.et', 'https://www.etel.et',
        'https://id.etel.et', 'https://pay.etel.et', 'https://ride.etel.et', 'https://delivery.etel.et',
        'https://shop.etel.et', 'https://gas.etel.et');
}

function etelai_headers($methods = 'POST, GET, OPTIONS') {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('Vary: Origin');
    $o = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';
    if (in_array($o, etelai_allowed_origins(), true)) {
        header('Access-Control-Allow-Origin: ' . $o);
        header('Access-Control-Allow-Credentials: true');
        header('Access-Control-Allow-Methods: ' . $methods);
        header('Access-Control-Allow-Headers: Content-Type, X-CSRF');
    }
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
