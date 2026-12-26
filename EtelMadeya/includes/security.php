<?php
// ═══════════════════════════════════════════════════════════════════
// ETEL MADEYA - SECURITY FUNCTIONS
// ═══════════════════════════════════════════════════════════════════

// Problems go to the error log, never onto a page (whatever config.php says).
ini_set('display_errors', '0');
ini_set('log_errors', '1');

/**
 * Sign-in limit, counted on the server. Two counts for each time window: one for this internet address + account ($maxAttempts tries)
 * and a wider one for the address alone, because many phones can share one address. Without an account only the address counts.
 */
function rateLimitKeys($scope, $account) {
    $ip = (string)($_SERVER['REMOTE_ADDR'] ?? 'unknown');
    if (strpos($ip, ':') !== false && ($bin = @inet_pton($ip)) !== false) $ip = bin2hex(substr($bin, 0, 8));   // IPv6: one home or phone = one /64
    $keys = ['ip' => hash('sha256', $scope . '|' . $ip)];
    if ($account !== null) {
        $digits = preg_replace('/\D+/', '', (string)$account);
        $who = strlen($digits) >= 9 && !preg_match('/[a-z]/i', (string)$account) ? substr($digits, -9) : strtoupper(preg_replace('/[^a-z0-9]/i', '', (string)$account));
        $keys['account'] = hash('sha256', $scope . '|' . $ip . '|' . $who);
    }
    return $keys;
}

function checkRateLimit($scope, $maxAttempts = 5, $timeWindow = 900, $account = null) {
    db()->query("CREATE TABLE IF NOT EXISTS rate_limits (
        k CHAR(64) NOT NULL PRIMARY KEY, hits INT UNSIGNED NOT NULL, started INT UNSIGNED NOT NULL, INDEX idx_rl_started (started)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $now = time(); $old = $now - (int)$timeWindow;
    if (random_int(1, 50) === 1) db()->query("DELETE FROM rate_limits WHERE started < ?", [$now - 86400]);
    $ok = true;
    foreach (rateLimitKeys($scope, $account) as $kind => $k) {
        db()->query("INSERT INTO rate_limits (k, hits, started) VALUES (?, 1, ?)
                     ON DUPLICATE KEY UPDATE hits = IF(started <= ?, 1, hits + 1), started = IF(started <= ?, ?, started)", [$k, $now, $old, $old, $now]);
        $max = $kind === 'ip' && $account !== null ? max(20, $maxAttempts * 4) : $maxAttempts;
        if ((int)db()->fetchOne("SELECT hits FROM rate_limits WHERE k = ?", [$k])['hits'] > $max) $ok = false;
    }
    return $ok;
}

/** After a good sign-in: this account starts again at zero and the try does not count for the address. */
function clearRateLimit($scope, $account = null) {
    foreach (rateLimitKeys($scope, $account) as $kind => $k) {
        if ($kind === 'account') db()->query("DELETE FROM rate_limits WHERE k = ?", [$k]);
        else db()->query("UPDATE rate_limits SET hits = hits - 1 WHERE k = ? AND hits > 0", [$k]);
    }
}

/**
 * Generate CSRF token
 */
function generateCSRFToken() {
    if (!isset($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

/**
 * Verify CSRF token
 */
function verifyCSRFToken($token) {
    return isset($_SESSION['csrf_token']) && hash_equals($_SESSION['csrf_token'], $token);
}

/**
 * Sanitize input for SQL (additional layer, PDO handles this)
 */
function sanitizeSQL($input) {
    return htmlspecialchars(strip_tags(trim($input)), ENT_QUOTES, 'UTF-8');
}

/**
 * Validate plate number format
 */
function validatePlateNumber($plate) {
    // Ethiopian plate format: AA-3-12345
    return preg_match('/^[A-Z]{2,3}-\d{1}-\d{5}$/', $plate);
}

/**
 * Validate phone number
 */
function validatePhone($phone) {
    // Ethiopian phone format: +251-XXX-XXX-XXX or 09XX-XXX-XXX
    return preg_match('/^(\+251|0)[79]\d{8}$/', str_replace(['-', ' '], '', $phone));
}

/**
 * Validate email
 */
function validateEmail($email) {
    return filter_var($email, FILTER_VALIDATE_EMAIL);
}

/**
 * Hash password securely
 */
function hashPassword($password) {
    return password_hash($password, PASSWORD_DEFAULT);
}

/**
 * Verify password
 */
function verifyPassword($password, $hash) {
    return password_verify($password, $hash);
}

/**
 * Log security event
 */
function logSecurityEvent($event, $details = '') {
    $logFile = __DIR__ . '/../logs/security.log';
    $logDir = dirname($logFile);
    
    if (!file_exists($logDir)) {
        mkdir($logDir, 0755, true);
    }
    
    $timestamp = date('Y-m-d H:i:s');
    $ip = getClientIP();
    $message = "[$timestamp] [$ip] $event";
    
    if ($details) {
        $message .= " - $details";
    }
    
    $message .= PHP_EOL;
    
    file_put_contents($logFile, $message, FILE_APPEND);
}

/**
 * Check if user is authenticated (controller)
 */
function isControllerAuthenticated() {
    return isset($_SESSION['controller_id']);
}

/**
 * Check if admin is authenticated
 */
function isAdminAuthenticated() {
    return isset($_SESSION['admin_id']);
}

/**
 * Require controller authentication
 */
function requireControllerAuth() {
    if (!isControllerAuthenticated()) {
        jsonResponse(['success' => false, 'message' => 'Authentication required'], 401);
    }
}

/**
 * Require admin authentication
 */
function requireAdminAuth() {
    if (!isAdminAuthenticated()) {
        jsonResponse(['success' => false, 'message' => 'Admin authentication required'], 401);
    }
}

/**
 * Sanitize filename for uploads
 */
function sanitizeFilename($filename) {
    $filename = preg_replace('/[^a-zA-Z0-9._-]/', '', $filename);
    return substr($filename, 0, 255);
}

/**
 * Generate random token
 */
function generateToken($length = 8) {
    return strtoupper(substr(bin2hex(random_bytes($length)), 0, $length));
}

/**
 * XSS protection
 */
function xssClean($data) {
    if (is_array($data)) {
        return array_map('xssClean', $data);
    }
    
    return htmlspecialchars($data, ENT_QUOTES, 'UTF-8');
}

/**
 * Check for SQL injection patterns
 */
function detectSQLInjection($input) {
    $patterns = [
        '/(\bUNION\b.*\bSELECT\b)/i',
        '/(\bSELECT\b.*\bFROM\b)/i',
        '/(\bINSERT\b.*\bINTO\b)/i',
        '/(\bDELETE\b.*\bFROM\b)/i',
        '/(\bDROP\b.*\bTABLE\b)/i',
        '/(\bUPDATE\b.*\bSET\b)/i',
        '/(--|#|\/\*|\*\/)/i'
    ];
    
    foreach ($patterns as $pattern) {
        if (preg_match($pattern, $input)) {
            logSecurityEvent('SQL_INJECTION_ATTEMPT', $input);
            return true;
        }
    }
    
    return false;
}

/**
 * Prevent directory traversal
 */
function preventDirectoryTraversal($path) {
    $realPath = realpath($path);
    $basePath = realpath(__DIR__ . '/..');
    
    if ($realPath === false || strpos($realPath, $basePath) !== 0) {
        logSecurityEvent('DIRECTORY_TRAVERSAL_ATTEMPT', $path);
        return false;
    }
    
    return true;
}

/**
 * Session security
 */
function secureSession() {
    // Regenerate session ID periodically
    if (!isset($_SESSION['last_regeneration'])) {
        $_SESSION['last_regeneration'] = time();
    } elseif (time() - $_SESSION['last_regeneration'] > 1800) {
        session_regenerate_id(true);
        $_SESSION['last_regeneration'] = time();
    }
    
    // Check session timeout
    if (isset($_SESSION['last_activity']) && (time() - $_SESSION['last_activity'] > SESSION_TIMEOUT)) {
        session_unset();
        session_destroy();
        return false;
    }
    
    $_SESSION['last_activity'] = time();
    return true;
}

// Initialize session security
secureSession();
