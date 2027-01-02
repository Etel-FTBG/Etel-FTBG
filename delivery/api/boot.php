<?php
/**
 * ETEL Delivery API v3.2.6 + Service Giver Extension
 * Pure PHP/MySQL  cPanel compatible  PHP 5.6+
 */

/*  CRITICAL: Buffer everything, show NO errors  */
if (ob_get_level()) ob_end_clean();
ob_start();
$GLOBALS['_etel_t0'] = microtime(true); // request start, for lib/api_perf.php
error_reporting(0);
ini_set('display_errors', '0');
ini_set('display_startup_errors', '0');

/* Catch PHP fatals (parse/require errors in controllers, OOM, etc.)
   and return JSON instead of a blank 500 - same pattern as the updater */
register_shutdown_function(function () {
    $e = error_get_last();
    if ($e && in_array($e['type'], array(E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR), true)) {
        while (ob_get_level()) { @ob_end_clean(); }
        if (!headers_sent()) {
            http_response_code(500);
            header('Content-Type: application/json; charset=utf-8');
        }
        /* C5: the answer carries NO PHP message, file or line - only "Server error" and the request id.
           The real reason goes to client_errors under the same id (below), so support can find it from the id. */
        $fatal_rid = defined('ETEL_RID') ? ETEL_RID : substr(md5(uniqid('', true)), 0, 12);
        echo json_encode(array(
            'success' => false,
            'message' => 'Server error',
            'rid'     => $fatal_rid
        ));
        /* Keep the real reason where an admin can read it (client_errors, System health); a failure to write it never matters. */
        try {
            require_once __DIR__ . '/lib/server_errors.php';
            etel_log_server_error('fatal', isset($GLOBALS['action']) ? $GLOBALS['action'] : '', $e['message'], $e['file'], $e['line'], $fatal_rid);
        } catch (Exception $logEx) { } catch (Throwable $logEx) { }
    }
});

/*  LOAD config.php  */
$_cfg_file = __DIR__ . '/config.php';
if (file_exists($_cfg_file)) {
    require_once $_cfg_file;
}

/* Centralized phone/amount validation - see validate.php for why this
   exists instead of each controller rolling its own. */
require_once __DIR__ . '/validate.php';

/*  LOAD .env  bulletproof cPanel reader
   parse_ini_file() silently fails when .env contains non-ASCII
   characters (unicode dashes, box-drawing chars in comments).
   The actual line-by-line parser now lives in env_loader.php so
   diagnose.php and etel-os.php can share it instead of each rolling
   their own (an audit found both were still using parse_ini_file(),
   the exact thing this comment warns against).
   Also works when php-fpm pools block putenv/getenv round-trips.
    */
require_once __DIR__ . '/env_loader.php';
$_etel_env = etel_parse_env_file(__DIR__ . '/.env');

/* Hex-grid spatial indexing (see lib/hexgrid.php) - used by Ride's
   driver/request matching and Delivery's courier/order matching to
   filter by nearby hex cells instead of scanning every online
   driver/courier and computing distance for each one. Pure functions,
   no side effects, so it's loaded unconditionally here rather than
   per-action like some other lib files. */
require_once __DIR__ . '/lib/hexgrid.php';
require_once __DIR__ . '/lib/order_notify.php';

/* Helper: .env array > getenv > CFG_ constant > default.
   Checks our parsed array first  never relies on putenv/getenv. */
function etel_env($key, $cfg_const, $default = '') {
    global $_etel_env;
    if (isset($_etel_env[$key]) && $_etel_env[$key] !== '') return $_etel_env[$key];
    $g = getenv($key);
    if ($g !== false && $g !== '') return $g;
    if (defined($cfg_const) && constant($cfg_const) !== '') return constant($cfg_const);
    return $default;
}

/*  CONFIG (priority: .env array > getenv > CFG_* > default)  */
if (!defined('DB_HOST'))      define('DB_HOST',      etel_env('DB_HOST',      'CFG_DB_HOST',      'localhost'));
if (!defined('DB_NAME'))      define('DB_NAME',      etel_env('DB_NAME',      'CFG_DB_NAME',      'etel_delivery'));
if (!defined('DB_USER'))      define('DB_USER',      etel_env('DB_USER',      'CFG_DB_USER',      ''));
if (!defined('DB_PASS'))      define('DB_PASS',      etel_env('DB_PASS',      'CFG_DB_PASS',      ''));
if (!defined('TOKEN_SECRET')) define('TOKEN_SECRET', etel_env('TOKEN_SECRET', 'CFG_TOKEN_SECRET', ''));

/*  Guard: refuse to serve without DB password  */
if (!DB_PASS) {
    ob_end_clean();
    header('Content-Type: application/json; charset=utf-8');
    http_response_code(500);
    echo json_encode(array(
        'success' => false,
        'message' => 'Database not configured. Set credentials in api/config.php (CFG_DB_PASS) or api/.env (DB_PASS).',
        'diag' => array(
            'config_php_present' => file_exists($_cfg_file),
            'env_present'        => file_exists(__DIR__ . '/.env'),
            'cfg_db_pass_set'    => defined('CFG_DB_PASS') && CFG_DB_PASS !== '',
            'env_db_pass_set'    => getenv('DB_PASS') ? true : false,
            'db_name'            => defined('CFG_DB_NAME') ? CFG_DB_NAME : (getenv('DB_NAME') ?: '(none)'),
            'db_user'            => defined('CFG_DB_USER') ? CFG_DB_USER : (getenv('DB_USER') ?: '(none)'),
        )
    ));
    exit;
}
// Was: auto-generate a token secret from hash('sha256', php_uname('n') .
// DB_NAME . DB_USER . 'etel2026') whenever TOKEN_SECRET wasn't set, so the
// app would still "work" without config. Two audits flagged this as a real
// weakness (one rated it high-severity): hostname, DB name, and DB user
// are all things an attacker could plausibly learn (error messages, leaked
// backups, etc.), and 'etel2026' is a fixed string baked into the source -
// so this "secret" was reconstructable, which would let an attacker forge
// valid bearer tokens for any user id. Since bearer tokens gate every
// authenticated action (including admin), a guessable signing key is a
// full auth bypass, not a minor issue - so this now fails closed with the
// same guard pattern as the missing-DB-password check above, instead of
// silently substituting a weak key. TOKEN_SECRET is already set in this
// deployment's api/.env, so this should never actually trigger here.
if (!defined('TOKEN_SECRET_FINAL')) {
    if (!TOKEN_SECRET || TOKEN_SECRET === 'YOUR_GENERATED_64_CHAR_SECRET_HERE') {
        ob_end_clean();
        header('Content-Type: application/json; charset=utf-8');
        http_response_code(500);
        echo json_encode(array(
            'success' => false,
            'message' => 'Server not configured securely. Set a real, random TOKEN_SECRET (64+ hex characters) in api/.env - e.g. run: php -r "echo bin2hex(random_bytes(32));" and paste the result as TOKEN_SECRET=... in api/.env.',
        ));
        exit;
    }
    define('TOKEN_SECRET_FINAL', TOKEN_SECRET);
}
define('APP_VER',      '3.7.4');
define('SCHEMA_VER',   '1.0');

/*  CORS HEADERS (send before anything else)  */
ob_end_clean();   // flush any buffered junk
header('Content-Type: application/json; charset=utf-8');
/* Allowed origins -- add any additional domains you serve from */
$_allowed_origins = array(
    'https://ethelmarket.com',
    'https://www.ethelmarket.com',
);
// Local test pages are only allowed outside production.
if (etel_env('APP_ENV', 'CFG_APP_ENV', 'production') !== 'production') { $_allowed_origins[] = 'http://localhost'; $_allowed_origins[] = 'http://127.0.0.1'; }
$_origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';
if (in_array($_origin, $_allowed_origins, true)) {
    header('Access-Control-Allow-Origin: ' . $_origin);
    header('Vary: Origin');
} elseif (!$_origin) {
    header('Access-Control-Allow-Origin: ' . (isset($_SERVER['HTTP_HOST']) ? 'https://' . $_SERVER['HTTP_HOST'] : 'null'));
}
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Etel-App');
header('X-App-Version: ' . APP_VER);
/* Request id: one short id per request, sent back in the X-Request-Id header and in every error answer, and written in
   front of the server error log line, so a support screenshot ("rid 3fa9c1d27b44") leads straight to the log. */
define('ETEL_RID', substr(bin2hex(function_exists('random_bytes') ? random_bytes(6) : md5(uniqid('', true), true)), 0, 12));
header('X-Request-Id: ' . ETEL_RID);
header('Access-Control-Expose-Headers: X-Request-Id');

/* -- Standard hardening headers for a JSON API: this endpoint never
   serves HTML, so there's no reason a browser should try to sniff/frame/
   leak-referrer it. Cheap, safe, and closes off a few generic attack
   classes (MIME-sniffing, clickjacking via iframe, referrer leakage). -- */
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: strict-origin-when-cross-origin');

/* -- LiteSpeed Cache: never cache API responses -- */
header('X-LiteSpeed-Cache-Control: no-cache');
header('Cache-Control: no-store, no-cache, must-revalidate');
header('Pragma: no-cache');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200); exit;
}

/* -- LiteSpeed auto-purge helper -----------------
   Call etel_purge_cache() inside any write action
   to instantly invalidate cached HTML + static files. */
function etel_purge_cache($tags = 'etel-html,etel-static') {
    if (!headers_sent()) {
        header('X-LiteSpeed-Purge: tag=' . $tags);
    }
}
/* Write actions that should trigger a cache purge */
define('ETEL_WRITE_ACTIONS', array(
    'admin_ride_offers_save','admin_ride_area_save','admin_ride_area_delete','driver_courier_apply','customer_create_order','customer_package_create','admin_package_rates_save','admin_package_type_add','admin_package_setting_save','courier_update_order_status','courier_package_pickup','courier_package_deliver','admin_update_order',
    'admin_notifications_mark',
    'admin_staff_demo_create','admin_staff_demo_reset_password','admin_staff_test_period_set','admin_staff_demo_end','admin_staff_add','admin_staff_set_role','admin_staff_set_status','admin_staff_remove',
    'admin_create_user','admin_register_person','admin_register_driver','admin_register_courier','admin_add_item','admin_update_item','admin_delete_item',
    'admin_toggle_item','admin_create_service_giver','admin_sg_update_owner','admin_sg_claim_invite','admin_sg_set_hours','admin_sg_doc_review','sg_doc_submit','sg_claim_complete','sg_self_register','admin_verify_service_giver',
    'admin_suspend_service_giver','admin_sg_set_business_tools','sg_pos_sync','sg_update_order_status','sg_complete_order',
    'sg_add_item','sg_update_item','sg_delete_item','sg_catalog_add','sg_catalog_import','admin_catalog_copy','admin_catalog_import','admin_items_import','admin_item_extras_save','courier_accept_offer','courier_decline_offer','admin_save_courier_offers','admin_catalog_save','admin_catalog_delete','admin_purge_cache',
    'admin_update_courier',
    'admin_backfill_order_service_giver_ids',
    'nfc_confirm_pickup','nfc_confirm_delivery',
    'fa_claim_ref','fa_agent_apply','fa_agent_update_profile','fa_agent_notifications_read',
    'admin_fa_settings_save','admin_fa_agent_decide','admin_fa_customer_message','admin_fa_sms_test','admin_fa_sms_template_save','admin_fa_sms_mode_save','admin_fa_earning_decide','admin_fa_run_earnings','admin_fa_payout_create','admin_fa_payout_export','admin_fa_payout_mark_paid','admin_fa_payout_cancel','admin_fa_nudge','admin_fa_digest_build','admin_fa_tiers_run',
    'fa_agent_book_ride', 'admin_fa_controls_save', 'admin_hub_apps_save', 'admin_hub_content_save', 'admin_hub_settings_save', 'admin_native_driver_save', 'admin_native_courier_save', 'admin_legal_save', 'agreement_sign', 'admin_agreement_save', 'admin_deletion_decide', 'admin_broadcast_send', 'admin_gps_clear',
    'admin_area_save','admin_area_delete','admin_areas_settings_save','admin_area_place_save','admin_area_place_delete',
    'fa_partner_save','fa_partner_submit','fa_partner_delete','admin_fa_partner_decide','admin_fa_partner_resend_sms','admin_fa_agent_set_roles',
    'vehicle_photos_save','admin_vehicle_photos_save',
    'sup_ticket_create','sup_ticket_reply','sup_ticket_close','sup_ticket_rate','admin_sup_reply','admin_sup_update','admin_sup_canned_save','admin_sup_canned_delete','admin_sup_settings_save',
));

/*  READ INPUT  */
$raw    = file_get_contents('php://input');
$body   = $raw ? @json_decode($raw, true) : array();
if (!$body || !is_array($body)) $body = array();
$action = isset($body['action'])   ? trim($body['action'])
        : (isset($_GET['action'])  ? trim($_GET['action'])  : '');
$GLOBALS['ETEL_SHOP_CONTEXT'] = (strpos($action, 'sg_') === 0 || $action === 'nfc_confirm_pickup' || $action === 'nfc_confirm_delivery');

/* Etel Shield (lib/shield.php): blocked connections, hacking tools, floods and attack patterns are stopped here, before any real work.
   Costs one tiny file write per request, no database. Never allowed to break a request. */
try { require_once __DIR__ . '/lib/shield.php'; etel_shield_guard($action, $body, $raw); } catch (Exception $e) {} catch (Throwable $e) {}

/* Admins who turned on phone alerts are told about new requests, after this answer is sent (lib/admin_push.php). Never allowed to break a request. */
try { require_once __DIR__ . '/lib/admin_push.php'; etel_admin_push_after_request(); } catch (Exception $e) {} catch (Throwable $e) {}

/* Coming Soon gate (EtelGroup/php/coming_soon.php, switched in Etel-ID > Settings): while it is ON, only the admin, chosen members, chosen IPs and chosen devices may use the API.
   Everyone else gets a 503 "coming_soon". Health checks and registration stay open. Fails OPEN on any problem. Emergency OFF: empty file EtelGroup/php/data/SOON_OFF. */
try {
    $___soon = __DIR__ . '/../../EtelGroup/php/coming_soon.php';
    if (PHP_SAPI !== 'cli' && is_file($___soon) && !in_array($action, array('ping', 'db_ping', 'version_check', 'session_ping'), true)) {
        require_once $___soon;
        $___cfg = etel_soon_load();
        $___signup = array();   // registration stays open for new drivers, couriers and service givers (lib/soon_signup.php)
        if (is_file(__DIR__ . '/lib/soon_signup.php')) { require_once __DIR__ . '/lib/soon_signup.php'; $___signup = etel_soon_signup_actions(); }
        if (etel_soon_active($___cfg) && !in_array($action, $___signup, true) && !etel_soon_request_allowed()) {
            http_response_code(503);
            header('Content-Type: application/json; charset=utf-8');
            header('Retry-After: 3600');
            echo json_encode(array('success' => false, 'coming_soon' => true, 'code' => 'coming_soon', 'message' => etel_soon_message($___cfg, 'en'), 'message_am' => etel_soon_message($___cfg, 'am')));
            exit;
        }
    }
} catch (Exception $e) {} catch (Throwable $e) {}

/* API health counters (one cheap row update per request, see lib/api_perf.php).
   Never allowed to break a request. */
try { require_once __DIR__ . '/lib/api_perf.php'; etel_perf_install($action); } catch (Exception $e) {} catch (Throwable $e) {}

/* Auto-purge LiteSpeed cache for write actions */
if ($action && in_array($action, ETEL_WRITE_ACTIONS, true)) {
    etel_purge_cache();
}

/*  HELPERS  */
function ok($data = null) {
    $json = json_encode(array('success' => true, 'data' => $data, 'v' => APP_VER));
    // Demo staff accounts see masked phones/emails and no document pictures (lib/demo_mask.php, set in etel_demo_gate).
    if (!empty($GLOBALS['ETEL_DEMO_MASK'])) { try { require_once __DIR__ . '/lib/demo_mask.php'; $json = etel_demo_mask_json($json); } catch (Exception $e) { /* send it unchanged */ } }
    // Licence photos, receipts and compliance documents are private: hand out signed, expiring links instead.
    try {
        require_once __DIR__ . '/lib/private_files.php';
        if (defined('TOKEN_SECRET_FINAL')) $json = etel_pf_rewrite_json($json, TOKEN_SECRET_FINAL);
    } catch (Exception $e) { /* serve the response unchanged */ }
    echo $json;
    exit;
}
function fail($msg, $code = 400, $extra = array()) {
    http_response_code($code);
    echo json_encode(array_merge(array('success' => false, 'message' => $msg, 'v' => APP_VER, 'rid' => ETEL_RID), $extra));
    exit;
}
/* Like fail(), but for exceptions: logs the real exception message/trace
   server-side only and sends the client a generic, non-leaking message.
   Raw PDO/DB exception text can contain table names, column names, and
   SQL fragments - none of that belongs in an HTTP response body. */
/* Returns the real column names of $table for the current database,
   cached per-request. Several inserts (new user, new courier, etc.) used
   to "discover" the schema by blindly trying several INSERT variants and
   silently swallowing whichever ones threw a PDOException - that masks
   real errors too (a duplicate-key or connection failure would look
   identical to "column doesn't exist" and just get retried/ignored).
   Checking the schema once up front lets those call sites build a single,
   correct INSERT and let genuine failures surface normally. */
function etel_table_columns($pdo, $table) {
    static $cache = array();
    if (isset($cache[$table])) return $cache[$table];
    try {
        $s = $pdo->prepare('SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?');
        $s->execute(array($table));
        $cols = $s->fetchAll(PDO::FETCH_COLUMN);
        if (!$cols) $cols = array();
    } catch (Exception $e) {
        error_log('[ETEL] etel_table_columns(' . $table . ') failed: ' . $e->getMessage());
        $cols = array();
    }
    $cache[$table] = $cols;
    return $cols;
}

/* Shop branding columns (logo_url already exists on most installs; cover_url is
   new, migration 062). Added on first use so code and migration can be deployed
   in either order; runs at most once per request and never throws. */
function etel_ensure_sg_branding_columns($pdo) {
    static $done = false;
    if ($done) return;
    $done = true;
    try {
        $cols = etel_table_columns($pdo, 'service_givers');
        if (!$cols) return;
        if (!in_array('logo_url', $cols, true)) {
            $pdo->exec("ALTER TABLE service_givers ADD COLUMN logo_url VARCHAR(512) NULL DEFAULT NULL");
        }
        if (!in_array('cover_url', $cols, true)) {
            $pdo->exec("ALTER TABLE service_givers ADD COLUMN cover_url VARCHAR(512) NULL DEFAULT NULL");
        }
    } catch (Exception $e) {
        error_log('[ETEL] etel_ensure_sg_branding_columns: ' . $e->getMessage());
    }
}

function fail_ex($e, $context, $code = 500) {
    error_log('[ETEL][rid=' . ETEL_RID . '] ' . $context . ': ' . $e->getMessage());
    http_response_code($code);
    echo json_encode(array('success' => false, 'message' => $context . ' - please try again or contact support', 'v' => APP_VER, 'rid' => ETEL_RID));
    exit;
}
/* Tokens embed the user's token_version at issue time (see migration 006).
   Bumping token_version server-side (etel_bump_token_version()) makes every
   token issued before that moment fail verification immediately - that's
   the whole revocation mechanism, no session table or per-request DB write
   needed beyond the single UPDATE at bump time. */
function gen_token($user_id, $version = 0) {
    $ts  = time();
    $sig = hash_hmac('sha256', $user_id . ':' . $ts . ':' . $version, TOKEN_SECRET_FINAL);
    return base64_encode($user_id . ':' . $ts . ':' . $version . ':' . $sig);
}
/* Returns array('uid'=>int,'version'=>int) on a structurally/cryptographically
   valid token, or null. This only checks the signature and expiry - it does
   NOT check the version against the database (get_auth_user() does that,
   since it already loads the user row on every authenticated request). */
function verify_token($token) {
    $d = @base64_decode($token);
    if (!$d) return null;
    $p = explode(':', $d);
    if (count($p) !== 4) return null; // old 3-part tokens (pre-revocation) fail closed, not open; extra parts are refused so a token cannot be re-spelled
    $uid = $p[0]; $ts = $p[1]; $version = $p[2]; $sig = $p[3];
    if ((time() - intval($ts)) > 86400 * 7) return null;
    $expected = hash_hmac('sha256', $uid . ':' . $ts . ':' . $version, TOKEN_SECRET_FINAL);
    $match = function_exists('hash_equals') ? hash_equals($expected, $sig) : ($sig === $expected);
    return $match ? array('uid' => intval($uid), 'version' => intval($version)) : null;
}
/* Invalidate every outstanding token for a user immediately. Call this on
   logout, and reuse it from any future password-reset or account-suspend
   flow - it's the single point that actually revokes access, independent
   of how a token was originally issued. */
function etel_bump_token_version($pdo, $user_id) {
    try {
        if (!in_array('token_version', etel_table_columns($pdo, 'users'), true)) return false;
        $pdo->prepare('UPDATE users SET token_version = token_version + 1 WHERE id = ?')
            ->execute(array($user_id));
        return true;
    } catch (Exception $e) {
        error_log('[ETEL] etel_bump_token_version failed for uid=' . $user_id . ': ' . $e->getMessage());
        return false;
    }
}
function get_bearer() {
    $h = isset($_SERVER['HTTP_AUTHORIZATION']) ? $_SERVER['HTTP_AUTHORIZATION'] : '';
    if (!$h && isset($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) $h = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
    if (!$h && function_exists('getallheaders')) {
        $hdrs = getallheaders();
        if (isset($hdrs['Authorization'])) $h = $hdrs['Authorization'];
        elseif (isset($hdrs['authorization'])) $h = $hdrs['authorization'];
    }
    /* SSE: EventSource cannot set headers  accept token via GET for sse_* actions.
       Also accept it for *_beacon_ping actions: navigator.sendBeacon (used for a
       best-effort "still here" ping when a tab backgrounds) cannot set custom
       headers either, only a body. Both are narrow, explicitly-named, idempotent
       actions - this does not open the token param up for general use. */
    /* The login token is kept out of web addresses (lib/stream_ticket.php): a stream uses a 2-minute sealed ticket (?ticket=), a beacon sends the token in its body.
       A token in the address still works for apps that are not updated yet, until the owner sets url_token_mode to refuse (Etel Shield). */
    if (!$h && isset($_GET['action']) && (strpos($_GET['action'], 'sse_') === 0 || substr($_GET['action'], -12) === '_beacon_ping')) {
        try {
            require_once __DIR__ . '/lib/stream_ticket.php';
            if (isset($_GET['ticket'])) {
                $tk = etel_ticket_open($_GET['ticket'], $_GET['action'], isset($_GET['id']) ? $_GET['id'] : '');
                if ($tk !== '') return $tk;
            }
            if (substr($_GET['action'], -12) === '_beacon_ping' && isset($GLOBALS['body']['token']) && is_string($GLOBALS['body']['token']) && $GLOBALS['body']['token'] !== '') {
                return trim($GLOBALS['body']['token']);
            }
            if (isset($_GET['token']) && etel_url_token_note($_GET['action'])) return trim($_GET['token']);
        } catch (Exception $e) { } catch (Throwable $e) { }
    }
    return (strpos($h, 'Bearer ') === 0) ? substr($h, 7) : '';
}
function get_auth_user($pdo) {
    $t = get_bearer(); if (!$t) return null;
    $tok = verify_token($t); if (!$tok) return null;
    $cols = etel_table_columns($pdo, 'users');
    $hasVersionCol = in_array('token_version', $cols, true);
    $hasStaffRole  = in_array('staff_role', $cols, true);
    $hasManagedCol = in_array('is_etelgroup_managed', $cols, true);
    $hasLimitedCol = in_array('etelid_limited', $cols, true);
    $hasEtelIdCol  = in_array('etel_id', $cols, true);
    $s = $pdo->prepare('SELECT id,name,phone,role' . ($hasVersionCol ? ',token_version' : '') . ($hasStaffRole ? ',staff_role' : '') . ($hasManagedCol ? ',is_etelgroup_managed' : '') . ($hasLimitedCol ? ',etelid_limited' : '') . ($hasLimitedCol && $hasEtelIdCol ? ',etel_id' : '') . (in_array('active', $cols, true) ? ',active' : '') . ' FROM users WHERE id=?');
    $s->execute(array($tok['uid']));
    $u = $s->fetch(PDO::FETCH_ASSOC);
    if (!$u) return null;
    // A disabled account (users.active = 0) is signed out everywhere, even if it still holds an unexpired token.
    if (array_key_exists('active', $u) && $u['active'] !== null && intval($u['active']) === 0) return null;
    // Staff and demo team (lib/staff_demo.php): a suspended staff member, or a demo account while the Test period is OFF, is signed out at once.
    if ($u['role'] === 'admin') {
        try { require_once __DIR__ . '/lib/staff_demo.php'; if (etel_staff_session_blocked($pdo, intval($u['id']))) return null; } catch (Exception $e) { /* never lock anyone out because of this check */ }
    }
    // If the migration hasn't run yet, there's nothing to check the version
    // against - fail open on that specific gap rather than locking everyone
    // out, since a missing column is an ops issue, not a compromised token.
    if ($hasVersionCol && intval($u['token_version']) !== $tok['version']) return null;
    // A device the person signed out (Profile > Signed-in devices) is refused. Fails open if the devices table cannot be read.
    try {
        require_once __DIR__ . '/lib/auth_sessions.php';
        if (!etel_sess_touch($pdo, $u['id'], $t)) return null;
    } catch (Exception $e) { /* never lock anyone out because of the device list */ }
    // Signed out for not using the app (lib/idle_session.php): only sessions whose app has reported activity before, never couriers / drivers who are working. Fails open.
    try {
        require_once __DIR__ . '/lib/idle_session.php';
        if (etel_idle_expired($pdo, intval($u['id']), (string) $u['role'], $t)) { $GLOBALS['ETEL_IDLE_EXPIRED'] = 1; return null; }
    } catch (Exception $e) { /* never lock anyone out because of this check */ }
    /* Limited (Ride-only) EtelID accounts: only Ride is open. Controllers for
       everything else (orders, service givers, equb, courier) set
       $GLOBALS['ETEL_LIMITED_BLOCK'] in the dispatch below before they load,
       so this one check covers every authenticated action they contain. */
    if (!empty($GLOBALS['ETEL_LIMITED_BLOCK']) && !empty($u['etelid_limited'])) {
        /* A courier the desk registered may do courier work without a Fayda ID (lib/desk_etelid.php); nothing else opens for them. */
        require_once __DIR__ . '/lib/desk_etelid.php';
        if (etel_desk_courier_ok($pdo, $u, isset($GLOBALS['action']) ? $GLOBALS['action'] : '')) return $u;
        require_once __DIR__ . '/etelid_bridge.php';
        if (etelid_bridge_still_limited($pdo, $u)) etel_limited_refuse();
    }
    /* A courier or driver who owns a shop is its owner inside shop actions only (lib/shop_owner.php). */
    if (!empty($GLOBALS['ETEL_SHOP_CONTEXT'])) { require_once __DIR__ . '/lib/shop_owner.php'; $u = etel_shop_view($pdo, $u); }
    return $u;
}
/* Sign-in must refuse a disabled account (users.active = 0). Unset/NULL counts as enabled, so older rows are unaffected.
   Call after the password / EtelID check has passed, so the answer does not reveal which numbers have accounts. */
function etel_assert_account_enabled($pdo, $user_id) {
    try {
        if (!in_array('active', etel_table_columns($pdo, 'users'), true)) return;
        $s = $pdo->prepare('SELECT active FROM users WHERE id=?');
        $s->execute(array(intval($user_id)));
        $a = $s->fetchColumn();
        if ($a !== false && $a !== null && intval($a) === 0) fail('This account is disabled. Please contact support.', 403);
    } catch (PDOException $e) { /* column or table missing: nothing to enforce */ }
}

/* A finished order (delivered, cancelled, refunded) is never moved again by a courier, shop or customer action.
   Returns the order's current status. */
function etel_order_assert_open($pdo, $order_id) {
    $s = $pdo->prepare('SELECT status FROM orders WHERE id=?');
    $s->execute(array(intval($order_id)));
    $st = $s->fetchColumn();
    if ($st === false) fail('Order not found', 404);
    if (in_array($st, array('delivered', 'cancelled', 'refunded'), true)) fail('This order is already ' . $st . ' and cannot be changed.', 409);
    return $st;
}

/* 403 for a limited (Ride-only) EtelID trying to use anything but Ride. */
function etel_limited_refuse() {
    http_response_code(403);
    echo json_encode(array(
        'success' => false,
        'profile_incomplete' => true,
        'message' => 'Your Etel-ID is limited to Ride. Add your profile photo and both sides of your Fayda ID in the EtelID portal to unlock Delivery and all other Etel services.',
        'v' => APP_VER,
    ));
    exit;
}
function require_auth($pdo) {
    $u = get_auth_user($pdo);
    if (!$u && !empty($GLOBALS['ETEL_IDLE_EXPIRED'])) fail('You were signed out because the app was not used for a while. Please sign in again.', 401, array('code' => 'idle_expired'));
    if (!$u) fail('Unauthorized  please login again', 401);
    etel_admin_2fa_enforce($pdo, $u);
    etel_demo_gate($pdo, $u);
    return $u;
}

/* Demo accounts (lib/staff_demo.php): refused on Roles, Staff, Danger zone, Updater, the 2FA rule and payouts whatever their role says,
   and every write they make goes to the staff audit log with the DEMO flag. Fails open on any error. */
function etel_demo_gate($pdo, $u) {
    global $action;
    if (empty($u['role']) || $u['role'] !== 'admin') return;
    try {
        require_once __DIR__ . '/lib/staff_demo.php';
        if (!etel_is_demo($pdo, intval($u['id']))) return;
        $GLOBALS['ETEL_DEMO_MASK'] = 1;   // ok() masks phones and removes document pictures for this request
        $a = isset($action) ? (string) $action : '';
        if (etel_demo_denied_action($a)) {
            etel_staff_log($pdo, $u, 'demo_refused', 0, $a);
            fail('Demo accounts cannot use this.', 403, array('code' => 'demo_refused'));
        }
        if (strpos($a, 'admin_') === 0 && !preg_match('/^admin_(get|list|view|check|search|stats|live|ping|2fa_status)/', $a)) etel_staff_log($pdo, $u, 'demo_action', 0, $a);
    } catch (Exception $e) { /* never lock anyone out because of the log */ }
}

/* Two-step sign-in is REQUIRED for every admin and staff account (lib/admin_2fa_policy.php: default on, owner can switch it off,
   emergency switch ADMIN_2FA_REQUIRED=0 in api/.env). An admin who has not turned it on cannot use the admin_* actions until they do.
   Everything else (sign-in, the 2FA set-up screens, the health page, the rider/driver apps) is untouched, so nobody is locked out of
   setting it up. Fails open on any error. */
function etel_admin_2fa_enforce($pdo, $u) {
    global $action;
    if (empty($u['role']) || $u['role'] !== 'admin') return;
    try { require_once __DIR__ . '/lib/staff_demo.php'; if (etel_is_demo($pdo, intval($u['id']))) return; } catch (Exception $e) { /* not a demo account as far as we can tell */ }   // demo accounts: strong own password, only while the Test period is ON, no money or owner powers
    $a = isset($action) ? (string) $action : '';
    if (strpos($a, 'admin_') !== 0 || strpos($a, 'admin_2fa_') === 0 || $a === 'admin_system_health' || $a === 'admin_set_2fa_required' || $a === 'admin_get_2fa_rule' || $a === 'admin_get_my_capabilities') return;   // capabilities: the admin page asks it first; refusing it sent a not-yet-enrolled admin back to the login page
    try {
        require_once __DIR__ . '/lib/admin_2fa_policy.php';
        if (!etel_admin_2fa_required($pdo)) return;
        require_once __DIR__ . '/lib/totp.php';
        if (etel_2fa_is_enabled($pdo, intval($u['id']))) return;
        /* Signed in through EtelID with its authenticator code checked: that code is the second step (the person is asked once). */
        require_once __DIR__ . '/lib/auth_sessions.php';
        if (etel_sess_mfa_ok($pdo, intval($u['id']), get_bearer())) return;
    } catch (Exception $e) { return; }
    fail('Two-step sign-in is required for admins and staff. Turn on "Admin two-step" in the menu, or sign in with EtelID and its two-step code.', 403, array('code' => '2fa_setup_required'));
}

// Loads the capability list for a user.
// - Not EtelGroup-managed (is_etelgroup_managed=0, the real signal -
//   NOT "staff_role happens to be empty", which can't distinguish a
//   true legacy account from a managed one that hasn't synced staff_role
//   under an older code version) -> unrestricted, unchanged forever.
// - EtelGroup-managed with a current staff_role -> look up that role's
//   permissions (or a safe read-only baseline if the role name has no
//   configured row yet).
// - EtelGroup-managed with NO current staff_role (their EtelGroup role
//   was removed) -> zero capabilities. Access is revoked, not silently
//   left at whatever it was.
function user_capabilities($pdo, $u) {
    $caps = user_capabilities_raw($pdo, $u);
    // A demo account never holds the owner/money capabilities, even if its role is edited later (lib/staff_demo.php).
    try {
        require_once __DIR__ . '/lib/staff_demo.php';
        if (is_array($u) && !empty($u['id']) && etel_is_demo($pdo, intval($u['id']))) {
            if (in_array('*', $caps, true)) $caps = etel_staff_all_caps();
            $caps = array_values(array_diff($caps, etel_demo_denied_caps()));
        }
    } catch (Exception $e) { /* keep the list as it is */ }
    return $caps;
}
function user_capabilities_raw($pdo, $u) {
    $managed = !empty($u['is_etelgroup_managed']);
    if (!$managed) return array('*');
    if (empty($u['staff_role'])) return array();
    try {
        $s = $pdo->prepare('SELECT capabilities FROM role_permissions WHERE LOWER(role_name) = LOWER(?) LIMIT 1');
        $s->execute(array($u['staff_role']));
        $row = $s->fetch();
    } catch (Exception $e) { $row = null; }
    if (!$row) return array('orders.view', 'rides.view');
    $caps = json_decode($row['capabilities'], true);
    return is_array($caps) ? $caps : array();
}
function user_has_capability($pdo, $u, $capability) {
    $caps = user_capabilities($pdo, $u);
    return in_array('*', $caps, true) || in_array($capability, $caps, true);
}

// True for staff whose only scope is the Ride system: a rides.* capability and no Delivery/commerce capability.
function etel_is_ride_only($pdo, $u) {
    // Some callers hold a trimmed user row (id/name/phone/role only); load the staff fields so a
    // limited admin is never mistaken for a legacy unrestricted one.
    if (!is_array($u)) return false;
    if (!array_key_exists('is_etelgroup_managed', $u) && !empty($u['id'])) {
        try {
            $q = $pdo->prepare('SELECT is_etelgroup_managed, staff_role FROM users WHERE id=? LIMIT 1');
            $q->execute(array(intval($u['id'])));
            $row = $q->fetch(PDO::FETCH_ASSOC);
            if ($row) $u = array_merge($u, $row);
        } catch (Exception $e) { /* columns not present: legacy install, unrestricted */ }
    }
    $caps = user_capabilities($pdo, $u);
    if (in_array('*', $caps, true)) return false;
    $ride = false;
    foreach ($caps as $c) { if (strpos($c, 'rides.') === 0) { $ride = true; break; } }
    if (!$ride) return false;
    foreach (array('orders.view','orders.manage','items.view','items.manage','service_givers.view','service_givers.manage','analytics.view','finance.view','finance.manage') as $c) {
        if (in_array($c, $caps, true)) return false;
    }
    return true;
}

// True when the account is scoped to the Ride system only: a limited (Ride-only) admin, or a user listed in
// ride_scoped_accounts (the audit test passengers/drivers). Such accounts are refused on the Delivery
// customer / courier / service-giver sign-in tabs and cannot place or read Delivery orders. Fails open (false)
// if the table does not exist, so nothing changes until the audit set-up SQL has been run.
/* Ride payments (driver Etel Money top-ups, payouts) are Ride-owned, so staff with the
   rides capability may handle them without holding Delivery finance capabilities. */
function etel_require_ride_pay($pdo, $finance_cap, $ride_cap) {
    $u = require_auth($pdo);
    if ($u['role'] !== 'admin') fail('Admin access required', 403);
    if (!user_has_capability($pdo, $u, $finance_cap) && !user_has_capability($pdo, $u, $ride_cap)) {
        fail("You don't have permission to do this (requires: $ride_cap)", 403);
    }
    return $u;
}
function etel_ride_scoped($pdo, $u) {
    if (!is_array($u) || empty($u['id'])) return false;
    if (isset($u['role']) && $u['role'] === 'admin' && etel_is_ride_only($pdo, $u)) return true;
    try {
        $q = $pdo->prepare('SELECT 1 FROM ride_scoped_accounts WHERE user_id=? LIMIT 1');
        $q->execute(array(intval($u['id'])));
        return (bool)$q->fetchColumn();
    } catch (Exception $e) { return false; }
}

function require_admin($pdo, $capability = null) {
    $u = require_auth($pdo);
    if ($u['role'] !== 'admin') fail('Admin access required', 403);
    if ($capability !== null && !user_has_capability($pdo, $u, $capability)) {
        fail("You don't have permission to do this (requires: $capability)", 403);
    }
    return $u;
}
require_once __DIR__ . '/lib/courier_approval.php';   // etel_courier_approval_ready / _approved_sql / _requires_approval
/* Refuses a courier whose account is not approved. courier_get_profile and going offline stay open so the app can say why. */
function etel_courier_assert_approved($pdo, $u) {
    global $action;
    if (!etel_courier_approval_ready($pdo)) return;
    if (in_array($action, array('courier_get_profile', 'courier_go_offline'), true)) return;
    try {
        $q = $pdo->prepare('SELECT approval_status FROM couriers WHERE user_id = ? ORDER BY id DESC LIMIT 1');
        $q->execute(array(intval($u['id'])));
        $st = $q->fetchColumn();
    } catch (Exception $e) { return; }
    if ($st === 'pending') fail('Your courier account is waiting for approval. We will let you know as soon as it is approved.', 403);
    if ($st === 'rejected') fail('Your courier application was not approved. Please contact support.', 403);
}
function require_courier($pdo) {
    $u = require_auth($pdo);
    if ($u['role'] !== 'courier' && ($u['role'] !== 'admin' || etel_is_ride_only($pdo, $u))) fail('Courier access required', 403);
    if ($u['role'] === 'courier') etel_courier_assert_approved($pdo, $u);
    return $u;
}
function get_or_create_courier_profile($pdo, $user_id) {
    try {
        $s = $pdo->prepare('SELECT id, zone, home_zone, status FROM couriers WHERE user_id=?');
        $s->execute(array($user_id));
        $courier = $s->fetch();
    } catch (Exception $e) { $courier = null; }
    if (!$courier) {
        $code = 'C-' . str_pad($user_id, 5, '0', STR_PAD_LEFT);
        try {
            $pdo->prepare("INSERT IGNORE INTO couriers (user_id,courier_code,status,rating,total_deliveries,active,created_at) VALUES (?,?,'online',0.00,0,1,NOW())")
                ->execute(array($user_id, $code));
            $s = $pdo->prepare('SELECT id, zone, home_zone, status FROM couriers WHERE user_id=?');
            $s->execute(array($user_id));
            $courier = $s->fetch();
        } catch (Exception $e) {
            error_log('[ETEL] get_or_create_courier_profile failed for uid=' . $user_id . ': ' . $e->getMessage());
        }
    }
    return $courier;
}

/*  DB  */
function db() {
    static $pdo = null;
    if ($pdo) return $pdo;
    try {
        $pdo = new PDO(
            'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
            DB_USER, DB_PASS,
            array(
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            )
        );
    // Align MySQL's NOW() with PHP's Africa/Addis_Ababa clock (the host's
    // MySQL runs on server time, ~2 h behind), so every timestamp the app
    // writes and every PHP time()/strtotime() comparison use one clock.
    // Set ETEL_DB_TZ_SYNC=false in config to switch this off.
    try { if (!defined('ETEL_DB_TZ_SYNC') || ETEL_DB_TZ_SYNC) $pdo->exec("SET time_zone = '" . date('P') . "'"); } catch (Exception $e) { /* keep the server zone */ }
    $GLOBALS['_etel_pdo'] = $pdo; // lets the API health counter reuse this connection
    } catch (PDOException $e) {
        // Log real error to server log, never expose to browser
        error_log('[ETEL] DB connect failed: ' . $e->getMessage());
        fail('Database connection failed. Please check api/.env credentials and ensure the database exists in cPanel.', 503);
    }
    return $pdo;
}

/* 
   RATE LIMITING (login brute-force protection)
 */
function rate_limit_check($pdo, $identifier, $max_attempts = 5, $window_seconds = 600, $lockout_seconds = 900) {
    /* Silently skip if login_attempts table does not exist yet */
    try {
        $ip  = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '0.0.0.0';
        $key = substr($identifier . '|' . $ip, 0, 120);
        $now = time();
        $pdo->prepare('DELETE FROM login_attempts WHERE attempted_at < ?')
            ->execute(array(date('Y-m-d H:i:s', $now - $lockout_seconds)));
        $s = $pdo->prepare(
            'SELECT COUNT(*) as cnt, MAX(attempted_at) as last_attempt
             FROM login_attempts WHERE identifier = ? AND attempted_at > ?'
        );
        $s->execute(array($key, date('Y-m-d H:i:s', $now - $window_seconds)));
        $row = $s->fetch();
        if ((int)$row['cnt'] >= $max_attempts) {
            $last = strtotime($row['last_attempt']);
            $wait = max(0, ($last + $lockout_seconds) - $now);
            $mins = ceil($wait / 60);
            fail("Too many failed attempts. Try again in {$mins} minute(s).", 429);
        }
    } catch (Exception $e) { /* table not yet created -- allow through */ }
}
function rate_limit_fail($pdo, $identifier) {
    try {
        $ip  = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '0.0.0.0';
        $key = substr($identifier . '|' . $ip, 0, 120);
        $pdo->prepare('INSERT INTO login_attempts (identifier, attempted_at) VALUES (?, NOW())')
            ->execute(array($key));
    } catch (Exception $e) { error_log('[ETEL] rate_limit_fail failed: ' . $e->getMessage()); }
}
function rate_limit_clear($pdo, $identifier) {
    try {
        $ip  = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '0.0.0.0';
        $key = substr($identifier . '|' . $ip, 0, 120);
        $pdo->prepare('DELETE FROM login_attempts WHERE identifier = ?')
            ->execute(array($key));
    } catch (Exception $e) { error_log('[ETEL] rate_limit_clear failed: ' . $e->getMessage()); }
}

/* Account-only lockout. rate_limit_check()/rate_limit_fail() above key on
   "identifier|IP", so an attacker who rotates IPs gets a fresh allowance per
   address and can keep guessing one account's password or reset code. These
   two key on the account alone (no IP). The cap is deliberately generous
   (30 failures/hour by default) so it stops sustained guessing without
   letting a stranger lock a real user out after a handful of tries. */
function rate_limit_account_check($pdo, $identifier, $max_attempts = 30, $window_seconds = 3600, $lockout_seconds = 3600) {
    try {
        $key = substr('acct:' . $identifier, 0, 120);
        $now = time();
        $s = $pdo->prepare('SELECT COUNT(*) as cnt, MAX(attempted_at) as last_attempt FROM login_attempts WHERE identifier = ? AND attempted_at > ?');
        $s->execute(array($key, date('Y-m-d H:i:s', $now - $window_seconds)));
        $row = $s->fetch();
        if ((int)$row['cnt'] >= $max_attempts) {
            $wait = max(0, (strtotime($row['last_attempt']) + $lockout_seconds) - $now);
            fail('Too many failed attempts for this account. Try again in ' . ceil($wait / 60) . ' minute(s).', 429);
        }
    } catch (Exception $e) { /* table not yet created -- allow through */ }
}
function rate_limit_account_fail($pdo, $identifier) {
    try {
        $pdo->prepare('INSERT INTO login_attempts (identifier, attempted_at) VALUES (?, NOW())')
            ->execute(array(substr('acct:' . $identifier, 0, 120)));
    } catch (Exception $e) { error_log('[ETEL] rate_limit_account_fail failed: ' . $e->getMessage()); }
}

/* 
   ROUTES
 */
// Marks a referral reward as paid once the REFERRED user (not the
// referrer) completes their first order or ride. Safe to call after
// every completion, not just the first: the WHERE clause only matches
// while status is still 'pending', so a reward already paid is a
// no-op on every subsequent call - no separate "is this their first
// completion" counting needed, since customer_referral_rewards has a
// UNIQUE constraint on referred_user_id (one row per referred person).
function etel_maybe_pay_referral_reward($pdo, $completed_user_id) {
    try {
        $pdo->prepare("UPDATE customer_referral_rewards SET status='paid', paid_at=NOW() WHERE referred_user_id=? AND status='pending'")
            ->execute(array($completed_user_id));
    } catch (Exception $e) {
        // customer_referral_rewards / paid_at may not exist yet on an
        // unmigrated install - never let this break order/ride completion.
    }
}

// Delivery-only admin data (orders, couriers, shops/items, promos, chats, payments).
// These actions used to need only "is an admin", so a ride-only role could read every
// Delivery record through the API even with the tabs hidden. They now need at least one
// Delivery/commerce capability (roles holding * are unaffected).
$ETEL_DELIVERY_ONLY_ACTIONS = array(
    'admin_get_orders','get_orders','admin_get_couriers','admin_get_live_couriers','admin_update_courier',
    'admin_ratings_report',
    'admin_refunds_report','admin_refund_mark','admin_courier_cash_report','admin_cash_remit',
    'admin_market_owed_report','admin_market_owed_settle',
    'admin_dispatch_board','admin_assign_courier','admin_take_back_order','admin_cancel_order',
    'admin_package_rates_get','admin_package_rates_save','admin_package_type_add','admin_package_setting_save',
    'admin_get_service_givers','admin_get_service_givers_list','admin_get_service_giver','admin_get_service_giver_statistics',
    'admin_create_service_giver','admin_sg_update_owner','admin_sg_claim_invite','admin_sg_set_hours','admin_sg_doc_review','admin_register_courier','admin_verify_service_giver','admin_suspend_service_giver','admin_assign_service_giver',
    'admin_get_all_items','admin_add_item','admin_update_item','admin_delete_item','admin_toggle_item',
    'admin_catalog_list','admin_catalog_save','admin_catalog_delete','admin_catalog_copy','admin_catalog_import','admin_items_import','admin_item_extras_save',
    'admin_list_promos','admin_save_promo','admin_toggle_promo','admin_chat_threads',
    'admin_get_order_issues','admin_resolve_order_issue','admin_get_order_receipt','admin_update_order',
    'admin_get_confirmations','admin_force_confirm','admin_list_telebirr_payments','admin_list_bank_payments',
    'admin_confirm_telebirr_payment','admin_confirm_bank_payment','admin_list_support_threads','admin_get_support_thread',
    'admin_reply_support_message','admin_financial_report','admin_analytics',
    'admin_list_payout_requests','admin_review_payout_request','admin_duplicate_phones','admin_list_chapa_payments','admin_unpaid_delivered','admin_mark_order_paid','admin_photo_coverage','admin_set_shop_branding','admin_get_stale_assign','admin_save_stale_assign','admin_get_courier_pay','admin_save_courier_pay','admin_preview_courier_pay','admin_get_order_pay','admin_set_order_pay'
);
if (in_array($action, $ETEL_DELIVERY_ONLY_ACTIONS, true)) {
    $pdo = db(); $u = require_admin($pdo);
    $ok = false;
    foreach (array('orders.view','orders.manage','items.view','items.manage','service_givers.view','service_givers.manage','analytics.view','finance.view','finance.manage') as $c) {
        if (user_has_capability($pdo, $u, $c)) { $ok = true; break; }
    }
    if (!$ok) fail("You don't have permission to do this (Delivery data)", 403);
}

// Delivery order actions a Ride-scoped account (limited admin or audit test user) must not use.
$ETEL_DELIVERY_CUSTOMER_ACTIONS = array(
    'customer_create_order','schedule_order',
    'customer_package_options','customer_package_quote','customer_package_create','customer_package_recent','customer_package_proof','customer_package_contacts','customer_package_contact_save','customer_package_contact_delete',
    'cancel_scheduled_order','get_scheduled_orders','customer_reorder_items','customer_get_orders',
    'customer_get_order_issues','submit_order_issue','track_order','rate_order','get_order_ratings',
    'order_chat_get','order_chat_inbox','order_chat_send'
);
if (in_array($action, $ETEL_DELIVERY_CUSTOMER_ACTIONS, true)) {
    $pdo = db(); $au = get_auth_user($pdo);
    if ($au && etel_ride_scoped($pdo, $au)) fail('This account is limited to the Ride system.', 403);
}

// Per-user throttle for actions a bot or a stuck client could hammer. Counts every call (not just failures)
// and answers 429 once the budget for the window is spent. Fails open on any error so it can never block a real order.
$ETEL_THROTTLED_ACTIONS = array(
    // action => array(max calls, window seconds)
    'customer_create_order' => array(20, 600),
    'customer_package_create' => array(20, 600), 'customer_package_quote' => array(60, 600), 'public_track_package' => array(40, 600), 'customer_package_recent' => array(60, 600), 'customer_package_proof' => array(60, 600), 'customer_package_contacts' => array(60, 600), 'customer_package_contact_save' => array(30, 600), 'customer_package_contact_delete' => array(30, 600), 'courier_package_proof' => array(20, 600),
    'customer_validate_promo' => array(30, 600), 'submit_order_issue' => array(10, 600), 'courier_report_problem' => array(20, 600),
    'order_chat_send' => array(60, 300), 'customer_reorder_items' => array(20, 600),
    'schedule_order' => array(20, 600), 'initiate_telebirr_payment' => array(15, 600),
    'etel_code_whois' => array(40, 600),
    'confirm_bank_payment' => array(15, 600), 'customer_receipt_check' => array(15, 600), 'rate_order' => array(30, 600),
    // Field Agents: brute-forcing referral codes and mass-applying are both capped per IP / per user.
    'fa_ref_lookup' => array(40, 600), 'fa_claim_ref' => array(20, 3600), 'fa_agent_apply' => array(6, 3600),
    'fa_agent_book_ride' => array(30, 3600), 'fa_agent_quote' => array(120, 3600), 'fa_partner_save' => array(200, 3600), 'vehicle_photos_save' => array(40, 3600), 'fa_partner_check' => array(600, 3600), 'fa_partner_submit' => array(30, 3600),
    'sup_ticket_create' => array(10, 3600), 'sup_ticket_reply' => array(60, 3600), 'sup_ticket_rate' => array(20, 3600),
);
if (isset($ETEL_THROTTLED_ACTIONS[$action])) {
    try {
        $pdo = db(); $tu = get_auth_user($pdo);
        $tid = $tu ? 'u' . intval($tu['id']) : 'anon';
        $lim = $ETEL_THROTTLED_ACTIONS[$action];
        rate_limit_check($pdo, 'act_' . $action . ':' . $tid, $lim[0], $lim[1], $lim[1]);
        rate_limit_fail($pdo, 'act_' . $action . ':' . $tid);
    } catch (Exception $e) { /* never block on a throttle error */ }
}

/* Etel Code (E1616) in place of a phone number. For the actions below the typed number names ANOTHER existing person (a
   customer an agent books for, a member an admin adds to Equb or links as an investor), so an Etel Code is turned into that
   member's phone here, once, before the action runs. A phone number starts with a digit or +, so a code can never be one.
   Not applied to sign-up, profile or payout phone fields (those must stay what the person typed). */
$etelCodeFields = array(
    'fa_agent_book_ride' => 'phone', 'admin_phone_book_ride' => 'phone',
    'equb_admin_add_member' => 'phone', 'equb_admin_grant_access' => 'phone',
    'equity_link_investor_user' => 'phone', 'admin_set_etelpay_override' => 'phone',
);
if (isset($etelCodeFields[$action]) && isset($body[$etelCodeFields[$action]]) && is_string($body[$etelCodeFields[$action]])
    && preg_match('/^[Ee][A-Za-z0-9 _-]{3,14}$/', trim($body[$etelCodeFields[$action]]))) {
    /* Only for someone who may use this action (an admin, or an approved agent for agent booking). A stranger or a customer would
       otherwise learn which codes exist from the answer ("Etel Code not found" against "Unauthorized"), at no cost. For them the value
       is left as typed and the action's own sign-in check answers, saying nothing about codes. */
    $codeAllowed = false;
    try {
        $codePdo = db(); $codeUser = get_auth_user($codePdo);
        if ($codeUser && $action === 'fa_agent_book_ride') {
            $cq = $codePdo->prepare("SELECT 1 FROM fa_agents WHERE user_id = ? AND status = 'approved' LIMIT 1");
            $cq->execute(array(intval($codeUser['id'])));
            $codeAllowed = (bool) $cq->fetchColumn();
        } elseif ($codeUser) {
            $codeAllowed = (isset($codeUser['role']) && $codeUser['role'] === 'admin');
        }
    } catch (Exception $e) { $codeAllowed = false; }
    if ($codeAllowed) {
        require_once __DIR__ . '/etelid_bridge.php';
        $codePhone = etelid_bridge_code_to_phone($body[$etelCodeFields[$action]]);
        if ($codePhone === '') fail('Etel Code not found. Check it, or use the phone number.', 404);
        $body[$etelCodeFields[$action]] = $codePhone;
    }
}

switch ($action) {
    case 'admin_purge_cache': {
        $pdo = db(); require_admin($pdo);
        etel_purge_cache('*');
        ok(array('purged' => true, 'ts' => time()));
        break;
    }
    case 'etel_code_whois': {
        /* Shows WHO owns an Etel Code before it is used, so an agent, driver or admin can see the name and catch a typo.
           Only for staff who may already use a code (admin, approved agent, driver); anyone else gets the same plain
           answer as a wrong code, so codes cannot be guessed. Throttled above. Read-only. */
        $pdo = db(); $wu = get_auth_user($pdo);
        $wOk = false;
        if ($wu) {
            $wr = isset($wu['role']) ? $wu['role'] : '';
            if ($wr === 'admin' || $wr === 'driver') { $wOk = true; }
            else {
                $wq = $pdo->prepare("SELECT 1 FROM fa_agents WHERE user_id = ? AND status = 'approved' LIMIT 1");
                $wq->execute(array(intval($wu['id'])));
                $wOk = (bool) $wq->fetchColumn();
            }
        }
        $wCode = isset($_GET['code']) ? trim((string)$_GET['code']) : (isset($body['code']) ? trim((string)$body['code']) : '');
        if (!$wu) fail('Unauthorized', 401);
        if (!$wOk || !preg_match('/^[Ee][A-Za-z0-9 _-]{3,14}$/', $wCode)) ok(array('found' => false));
        require_once __DIR__ . '/etelid_bridge.php';
        $wm = etelid_bridge_find($wCode);
        if (!$wm || empty($wm['full_name'])) ok(array('found' => false));
        ok(array('found' => true, 'name' => (string)$wm['full_name']));
        break;
    }
    case 'get_my_notifications': {
        // Polled every 60s by courier.js (and potentially other apps)
        // but no notifications system exists anywhere in this codebase
        // yet - this was a real 404, not a whitelist gap. Rather than
        // fabricate fake notification content, this returns honest
        // zero data so the poll succeeds cleanly. Replace with a real
        // notifications table/query when an actual notifications
        // feature gets built.
        require_auth(db());
        ok(array('unread' => 0, 'notifications' => array()));
        break;
    }
    case 'ping': case 'db_ping': {
        $dbOk = false; $dbMsg = '';
        try { db(); $dbOk = true; $dbMsg = 'connected'; }
        catch (Exception $e) { error_log('[ETEL] db_ping failed: ' . $e->getMessage()); $dbMsg = 'error'; }
        ok(array('db' => $dbOk ? 'connected' : 'error', 'db_message' => $dbMsg,
                 'version' => APP_VER, 'php' => PHP_VERSION, 'time' => date('Y-m-d H:i:s')));
        break;
    }
    case 'version_check':
        ok(array('api_version' => 'v' . APP_VER, 'schema_version' => SCHEMA_VER));
        break;
    case 'logout': {
        // Actually revoke the token server-side (bump token_version) instead
        // of just telling the client to forget it - a stolen token used to
        // stay valid up to 7 days after "logout" regardless.
        $pdo = db();
        $u = get_auth_user($pdo);
        if ($u) etel_bump_token_version($pdo, $u['id']);
        ok(array('logged_out' => true));
        break;
    }
    case 'get_config': {
        $key = etel_env('GOOGLE_MAPS_API_KEY', 'CFG_MAPS_KEY', '');
        ok(array('google_maps_api_key' => $key));
        break;
    }
    case 'get_patch_info': {
        // Was a permanent stub - always reported patches_available:false
        // regardless of anything, which is why core.js's silentPatchCheck()
        // (fully built: polls this, compares versions, would show
        // #update-banner) could never actually fire - there was no real
        // data behind it, AND no page had an #update-banner element in
        // its HTML to show anyway. Now backed by the real canary/release
        // system in lib/app_releases.php: resolves the version THIS
        // specific user should be on for the named app (canary testers
        // get the canary build if one is set, everyone else gets
        // stable), and reports it against whatever version the client
        // says it currently has loaded.
        require_once __DIR__ . '/lib/app_releases.php';
        $pdo = db();
        $u = require_auth($pdo);
        $app = isset($_GET['app']) ? trim($_GET['app']) : (isset($body['app']) ? trim($body['app']) : '');
        if (!in_array($app, app_releases_valid_app_names(), true)) {
            // Unknown/missing app name - fail soft rather than hard, since
            // this is called from a generic page-load hook and a bad
            // response here should never block the page. Older core.js
            // callers that don't send `app` at all also land here.
            ok(array('version' => APP_VER, 'schema_version' => SCHEMA_VER,
                     'patches_available' => false, 'last_check' => date('Y-m-d H:i:s')));
            break;
        }
        $resolved = app_releases_resolve_version_for_user($pdo, $app, $u['id']);
        $currentVersion = isset($_GET['current_version']) ? trim($_GET['current_version']) : (isset($body['current_version']) ? trim($body['current_version']) : '');
        ok(array(
            'app' => $app,
            'version' => $resolved['version'],
            'is_canary_tester' => $resolved['is_canary_tester'],
            'on_canary_build' => $resolved['on_canary_build'],
            'patches_available' => ($currentVersion !== '' && $currentVersion !== $resolved['version']),
            'schema_version' => SCHEMA_VER,
            'last_check' => date('Y-m-d H:i:s'),
        ));
        break;
    }
    case 'get_profile': case 'my_profile': {
        $pdo = db();
        $u = require_auth($pdo);
        ok(array('user' => $u));
        break;
    }
    case 'get_zones': {
        // Was a hardcoded array here - now reads from delivery_zones
        // (migration 007) so an admin can add/rename/deactivate zones
        // from the panel without a code deploy. Falls back to the old
        // hardcoded list if the table doesn't exist yet or is empty, so
        // this action never returns nothing.
        $zones = array();
        try {
            $pdo = db();
            $s = $pdo->query("SELECT name FROM delivery_zones WHERE active=1 ORDER BY sort_order ASC, name ASC");
            $zones = array_column($s->fetchAll(PDO::FETCH_ASSOC), 'name');
        } catch (Exception $e) { /* table may not exist yet - fall back below */ }
        if (!$zones) {
            $zones = array(
                'Mehal Ketema','Tabor','Addis Ketema','Haik Dar','Tulu Dimtu',
                'Misrak','Referral','Hawela Teklehaimanot','Dore Bafana',
                'Stadium','Liqe Mender','University'
            );
        }
        // The neighbourhood list is Hawassa's; other cities are priced by GPS distance, so they get no Hawassa names.
        $zArea = isset($_GET['area']) ? strtolower(trim((string)$_GET['area'])) : '';
        if ($zArea !== '' && $zArea !== 'hawassa') $zones = array();
        ok(array('zones' => $zones));
        break;
    }
    case 'get_delivery_tiers': {
        // Public (no auth) - powers the customer checkout tier picker
        // (moto / car / express cargo). Same DB-first, hardcoded-fallback
        // pattern as get_zones above.
        $tiers = array();
        try {
            $pdo = db();
            $s = $pdo->query("SELECT tier_key, label, icon, multiplier, eta_delta_min FROM delivery_tiers WHERE active=1 ORDER BY sort_order ASC, label ASC");
            $tiers = $s->fetchAll(PDO::FETCH_ASSOC);
        } catch (Exception $e) { /* table may not exist yet - fall back below */ }
        if (!$tiers) {
            require_once __DIR__ . '/config-etb.php';
            global $DELIVERY_TIERS;
            foreach ($DELIVERY_TIERS as $key => $t) {
                $tiers[] = array(
                    'tier_key' => $key, 'label' => $t['label'], 'icon' => $t['icon'],
                    'multiplier' => $t['multiplier'], 'eta_delta_min' => $t['eta_delta']
                );
            }
        }
        $vehicles = array();
        try { require_once __DIR__ . '/lib/vehicle_catalog.php'; $vehicles = etel_vc_cart_vehicles(db()); } catch (Exception $e) { error_log('[ETEL] cart vehicles: ' . $e->getMessage()); }
        // The cart needs the service charge percent (the admin sets it; free by default) and whether delivery fees are by distance (Admin > Delivery fees).
        $fees = array('service_pct' => 0, 'distance_on' => false);
        try { require_once __DIR__ . '/lib/delivery_fees.php'; $fs = etel_dfee_settings(db()); $fees = array('service_pct' => $fs['service_pct'], 'distance_on' => !empty($fs['enabled'])); } catch (Exception $e) { error_log('[ETEL] cart fees: ' . $e->getMessage()); }
        ok(array('tiers' => $tiers, 'vehicles' => $vehicles, 'fees' => $fees));
        break;
    }
    case 'get_bank_accounts': {
        // Public (no auth) - powers the customer checkout bank-transfer
        // account display. No hardcoded fallback here on purpose: if the
        // table is missing/empty, the client shows nothing rather than a
        // stale/fake account number nobody should be wiring money to.
        $accounts = array();
        try {
            $pdo = db();
            $s = $pdo->query("SELECT bank_key, display_name, account_name, account_number FROM bank_accounts WHERE active=1");
            $accounts = $s->fetchAll(PDO::FETCH_ASSOC);
        } catch (Exception $e) { /* table may not exist yet - return empty */ }
        ok(array('accounts' => $accounts));
        break;
    }
    case 'register': case 'login': case 'sg_login': case 'etelid_login': case 'work_apply_sso': case 'admin_etelid_login': case 'admin_etelid_sso': case 'change_password': case 'admin_reset_user_2fa': case 'user_2fa_status': case 'user_2fa_begin': case 'user_2fa_enable': case 'user_2fa_disable': case 'my_devices': case 'device_sign_out': case 'devices_sign_out_others': case 'user_2fa_backup_codes': case 'admin_2fa_status': case 'admin_2fa_begin': case 'admin_2fa_enable': case 'admin_2fa_disable': case 'admin_2fa_backup_codes':
        require __DIR__ . '/controllers/AuthController.php';
        break;
    case 'set_user_language': {
        // Persists the caller's one-click language choice (currently 'en',
        // 'am', 'om', 'ti', 'so' or 'aa') to their account, so it follows them across devices -
        // the client also keeps it in localStorage for instant effect
        // and for signed-out pages. Whitelisted values only; never trust
        // an arbitrary string into a column read back and rendered as a
        // language code elsewhere.
        $pdo = db(); $u = require_auth($pdo);
        $body = json_decode(file_get_contents('php://input'), true);
        $lang = isset($body['lang']) ? trim($body['lang']) : '';
        if (!in_array($lang, array('en', 'am', 'om', 'ti', 'so', 'aa'), true)) fail('Unsupported language', 400);
        if (!in_array('lang', etel_table_columns($pdo, 'users'), true)) fail('Language preference not supported on this install', 501);
        $pdo->prepare('UPDATE users SET lang = ? WHERE id = ?')->execute(array($lang, $u['id']));
        ok(array('lang' => $lang));
        break;
    }
    case 'admin_get_service_givers': case 'admin_get_service_givers_list': {
        $pdo = db(); require_admin($pdo);
        $status = isset($_GET['status']) ? trim($_GET['status']) : '';
        $limit  = isset($_GET['limit'])  ? intval($_GET['limit']) : 200;
        $where = 'WHERE 1=1'; $params = array();
        if ($status && in_array($status, array('pending','verified','suspended'))) { $where .= ' AND sg.status = ?'; $params[] = $status; }
        try {
            $s = $pdo->prepare("SELECT sg.id, sg.service_giver_code, sg.business_name, sg.service_type, sg.vehicle_type, sg.zone, sg.address, sg.status, sg.is_online, sg.average_rating, sg.completed_deliveries, sg.total_earnings, sg.created_at, u.name, u.phone FROM service_givers sg JOIN users u ON sg.user_id=u.id $where ORDER BY sg.created_at DESC LIMIT $limit");
            $s->execute($params);
            $sgs = $s->fetchAll(PDO::FETCH_ASSOC);
        } catch(Exception $e) { $sgs = array(); }
        ok(array('service_givers' => $sgs, 'count' => count($sgs)));
        break;
    }
    case 'admin_get_users': {
        $pdo = db(); $u = require_admin($pdo);
        $role  = isset($_GET['role'])  ? trim($_GET['role'])  : '';
        $limit = isset($_GET['limit']) ? intval($_GET['limit']) : 200;
        $where = 'WHERE 1=1'; $params = array();
        if ($role && in_array($role, array('customer','courier','admin','service_giver'))) { $where .= ' AND role = ?'; $params[] = $role; }
        // Ride-only staff see rider and driver accounts only - not couriers, shop owners or other admins.
        if (etel_is_ride_only($pdo, $u)) { $where .= " AND role IN ('customer','driver')"; }
        try { $s = $pdo->prepare("SELECT id,name,phone,role,active,created_at FROM users $where ORDER BY created_at DESC LIMIT $limit"); $s->execute($params); $users = $s->fetchAll(PDO::FETCH_ASSOC); } catch(Exception $e) { $users = array(); }
        ok(array('users' => $users, 'count' => count($users)));
        break;
    }
    case 'order_chat_get': {
        // GET/POST order_id [, after_id] -> the order's chat (only for people attached to the order,
        // plus admins). Returns messages newer than after_id and marks them read for the caller.
        $GLOBALS['ETEL_LIMITED_BLOCK'] = true;
        $pdo = db(); $au = require_auth($pdo);
        require_once __DIR__ . '/lib/order_chat.php';
        etel_ensure_chat_tables($pdo);
        $oid = isset($_GET['order_id']) ? intval($_GET['order_id']) : (isset($body['order_id']) ? intval($body['order_id']) : 0);
        $after = isset($_GET['after_id']) ? intval($_GET['after_id']) : (isset($body['after_id']) ? intval($body['after_id']) : 0);
        if ($oid <= 0) fail('order_id required', 400);
        try {
            $order = etel_chat_order($pdo, $oid);
            if (!$order) fail('Order not found', 404);
            $role = etel_chat_role($order, $au);
            if (!$role) fail('You are not part of this order', 403);
            $shopName = '';
            if (!empty($order['sg_id'])) { $sn = $pdo->prepare('SELECT business_name FROM service_givers WHERE id = ?'); $sn->execute(array($order['sg_id'])); $shopName = (string)$sn->fetchColumn(); }
            $m = $pdo->prepare("SELECT m.id, m.sender_id, m.sender_role, m.body, m.created_at, SUBSTRING_INDEX(u.name, ' ', 1) AS first_name
                                FROM order_messages m LEFT JOIN users u ON u.id = m.sender_id
                                WHERE m.order_id = ? AND m.id > ? ORDER BY m.id ASC LIMIT 100");
            $m->execute(array($oid, $after));
            $rows = $m->fetchAll(PDO::FETCH_ASSOC);
            $msgs = array(); $last = $after;
            foreach ($rows as $r) {
                $label = $r['sender_role'] === 'shop' ? ($shopName !== '' ? $shopName : 'Shop')
                       : ($r['sender_role'] === 'support' ? 'ETEL Support' : ($r['first_name'] !== null && $r['first_name'] !== '' ? $r['first_name'] : ucfirst($r['sender_role'])));
                $msgs[] = array('id' => intval($r['id']), 'role' => $r['sender_role'], 'label' => $label, 'mine' => intval($r['sender_id']) === intval($au['id']),
                                'body' => $r['body'], 'created_at' => $r['created_at']);
                $last = max($last, intval($r['id']));
            }
            if ($last > $after) etel_chat_mark_read($pdo, $oid, $au['id'], $last);
        } catch (Exception $e) { fail_ex($e, 'Could not load the chat', 500); }
        ok(array('order' => array('id' => $oid, 'code' => $order['order_code'], 'status' => $order['status']),
                 'my_role' => $role, 'can_send' => etel_chat_is_open($order['status'], $order['delivered_at']),
                 'has_courier' => $order['courier_user_id'] > 0, 'messages' => $msgs, 'last_id' => $last));
        break;
    }
    case 'order_chat_send': {
        // POST order_id, body -> add a message to the order's chat and notify everyone else on the order.
        $GLOBALS['ETEL_LIMITED_BLOCK'] = true;
        $pdo = db(); $au = require_auth($pdo);
        require_once __DIR__ . '/lib/order_chat.php';
        etel_ensure_chat_tables($pdo);
        $oid = isset($body['order_id']) ? intval($body['order_id']) : 0;
        $text = etel_chat_clean_body(isset($body['body']) ? $body['body'] : '');
        if ($oid <= 0) fail('order_id required', 400);
        if ($text === '') fail('Write a message first', 400);
        try {
            $order = etel_chat_order($pdo, $oid);
            if (!$order) fail('Order not found', 404);
            $role = etel_chat_role($order, $au);
            if (!$role) fail('You are not part of this order', 403);
            if (!etel_chat_is_open($order['status'], $order['delivered_at'])) fail('This chat is closed', 409);
            $rl = $pdo->prepare('SELECT COUNT(*) FROM order_messages WHERE sender_id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL 1 MINUTE)');
            $rl->execute(array($au['id']));
            if (intval($rl->fetchColumn()) >= ETEL_CHAT_RATE_PER_MIN) fail('Slow down a little - too many messages', 429);
            $pdo->prepare('INSERT INTO order_messages (order_id, sender_id, sender_role, body) VALUES (?, ?, ?, ?)')->execute(array($oid, $au['id'], $role, $text));
            $mid = intval($pdo->lastInsertId());
            etel_chat_mark_read($pdo, $oid, $au['id'], $mid);
        } catch (Exception $e) { fail_ex($e, 'Could not send the message', 500); }
        // Notify the others (best effort - never fails the send).
        try {
            require_once __DIR__ . '/push.php';
            $who = $role === 'shop' ? 'Shop' : ($role === 'courier' ? 'Courier' : ($role === 'support' ? 'ETEL Support' : 'Customer'));
            $preview = function_exists('mb_substr') ? mb_substr($text, 0, 100) : substr($text, 0, 100);
            foreach (etel_chat_recipients($order, $au['id']) as $rid) {
                $isCustomer = ($rid === intval($order['customer_id']));
                if ($isCustomer) {
                    $us = $pdo->prepare('SELECT settings_json FROM users WHERE id = ?'); $us->execute(array($rid));
                    $cfg = json_decode((string)$us->fetchColumn(), true);
                    if (is_array($cfg) && isset($cfg['notif_order_updates']) && !$cfg['notif_order_updates']) continue;
                }
                $url = $isCustomer ? '/delivery/customer.html?order=' . $oid . '&chat=1'
                     : ($rid === intval($order['courier_user_id']) ? '/delivery/courier/' : '/delivery/servicegiver.html');
                etel_push_send($pdo, $rid, '💬 ' . $who . ' · ' . $order['order_code'], $preview,
                    array('type' => 'order_chat', 'order_id' => $oid, 'tag' => 'chat-' . $oid . '-' . $rid, 'url' => $url));
            }
        } catch (Exception $e) { error_log('[ETEL] order chat push failed (non-fatal): ' . $e->getMessage()); }
        ok(array('id' => $mid, 'role' => $role, 'body' => $text, 'created_at' => date('Y-m-d H:i:s')));
        break;
    }
    case 'order_chat_inbox': {
        // GET -> the signed-in person's open chats (customer / courier / shop staff): one row per active order,
        // with the latest message and an unread count. Used for the inbox button in the courier and shop apps.
        $GLOBALS['ETEL_LIMITED_BLOCK'] = true;
        $pdo = db(); $au = require_auth($pdo);
        require_once __DIR__ . '/lib/order_chat.php';
        etel_ensure_chat_tables($pdo);
        $uid = intval($au['id']);
        $openCond = "o.status <> 'cancelled' AND (o.status <> 'delivered' OR o.delivered_at >= DATE_SUB(NOW(), INTERVAL " . ETEL_CHAT_AFTER_DELIVERY_MIN . " MINUTE))";
        $sql = function ($withStaff) use ($openCond) {
            return "SELECT o.id, o.order_code, o.status,
                    (SELECT MAX(m.id) FROM order_messages m WHERE m.order_id = o.id) AS last_id,
                    (SELECT COUNT(*) FROM order_messages m WHERE m.order_id = o.id AND m.sender_id <> ?
                        AND m.id > COALESCE((SELECT r.last_read_id FROM order_message_reads r WHERE r.order_id = o.id AND r.user_id = ?), 0)) AS unread
                FROM orders o LEFT JOIN order_assignments oa ON oa.order_id = o.id
                WHERE ($openCond) AND (o.customer_id = ?
                    OR o.courier_id IN (SELECT id FROM couriers WHERE user_id = ?)
                    OR oa.service_giver_id IN (SELECT id FROM service_givers WHERE user_id = ?)"
                    . ($withStaff ? " OR oa.service_giver_id IN (SELECT service_giver_id FROM sg_staff WHERE user_id = ? AND active = 1)" : "") . ")
                GROUP BY o.id ORDER BY o.id DESC LIMIT 30";
        };
        try {
            try {
                $q = $pdo->prepare($sql(true));
                $q->execute(array($uid, $uid, $uid, $uid, $uid, $uid));
            } catch (Exception $e) {   // sg_staff table missing on this deployment
                $q = $pdo->prepare($sql(false));
                $q->execute(array($uid, $uid, $uid, $uid, $uid));
            }
            $rows = $q->fetchAll(PDO::FETCH_ASSOC);
            $chats = array(); $total = 0;
            foreach ($rows as $r) {
                $last = null;
                if (!empty($r['last_id'])) {
                    $lm = $pdo->prepare('SELECT body, sender_role, created_at FROM order_messages WHERE id = ?');
                    $lm->execute(array($r['last_id']));
                    $last = $lm->fetch(PDO::FETCH_ASSOC);
                }
                $total += intval($r['unread']);
                $chats[] = array('order_id' => intval($r['id']), 'order_code' => $r['order_code'], 'status' => $r['status'],
                                 'unread' => intval($r['unread']), 'last' => $last ? $last : null);
            }
        } catch (Exception $e) { fail_ex($e, 'Could not load your chats', 500); }
        ok(array('chats' => $chats, 'unread_total' => $total));
        break;
    }
    case 'customer_loyalty': {
        // GET -> points balance, what it is worth, simple stats and recent activity for the signed-in customer.
        $GLOBALS['ETEL_LIMITED_BLOCK'] = true;
        $pdo = db(); $au = require_auth($pdo);
        require_once __DIR__ . '/lib/loyalty.php';
        etel_ensure_loyalty_tables($pdo);
        try {
            $bal = etel_loyalty_balance($pdo, $au['id']);
            $c = $pdo->prepare("SELECT COUNT(*) AS orders, COALESCE(SUM(COALESCE(discount,0) + COALESCE(points_discount,0)),0) AS saved FROM orders WHERE customer_id = ? AND status <> 'cancelled'");
            $c->execute(array($au['id']));
            $st = $c->fetch(PDO::FETCH_ASSOC);
            $h = $pdo->prepare('SELECT points, kind, note, created_at FROM loyalty_points WHERE user_id = ? ORDER BY id DESC LIMIT 15');
            $h->execute(array($au['id']));
            $hist = $h->fetchAll(PDO::FETCH_ASSOC);
        } catch (Exception $e) { fail_ex($e, 'Could not load your points', 500); }
        ok(array('points' => $bal, 'value_etb' => round($bal / ETEL_POINTS_STEP, 2),
                 'min_redeem' => ETEL_POINTS_MIN_REDEEM, 'step' => ETEL_POINTS_STEP,
                 'orders' => intval($st['orders']), 'saved_etb' => round(floatval($st['saved']), 2), 'history' => $hist));
        break;
    }
    case 'customer_get_promos': {
        // GET, no login. Read-only. Tells the Home screen the LOWEST basket size at which a live free-delivery rule applies,
        // so the "Free delivery over ETB X" tag is only ever shown for a rule that really works today. Never returns a promo code,
        // and ignores rules that are off, not started, expired, used up or for first orders only.
        $min = null;
        try {
            $pdo = db();
            $r = $pdo->query("SELECT MIN(min_subtotal) FROM promo_codes WHERE is_active = 1 AND discount_type = 'free_delivery' AND first_order_only = 0"
                . " AND (starts_at IS NULL OR starts_at <= NOW()) AND (expires_at IS NULL OR expires_at >= NOW())"
                . " AND (max_uses IS NULL OR used_count < max_uses)")->fetchColumn();
            if ($r !== false && $r !== null) $min = floatval($r);
        } catch (Exception $e) { $min = null; }
        ok(array('free_delivery_min' => $min));
        break;
    }
    case 'customer_validate_promo': {
        // POST: code, subtotal, delivery_fee  -> live preview for the checkout box. Read-only:
        // the real discount is recomputed from the actual basket when the order is placed.
        $GLOBALS['ETEL_LIMITED_BLOCK'] = true;
        $pdo = db(); $au = require_auth($pdo);
        require_once __DIR__ . '/lib/promo.php';
        try {
            $r = etel_promo_check($pdo, isset($body['code']) ? $body['code'] : '', $au['id'],
                isset($body['subtotal']) ? floatval($body['subtotal']) : 0,
                isset($body['delivery_fee']) ? floatval($body['delivery_fee']) : 0);
        } catch (Exception $e) { fail_ex($e, 'Could not check that code', 500); }
        if (!$r['ok']) fail($r['error'], 422);
        ok(array('code' => $r['promo']['code'], 'discount' => $r['discount'], 'type' => $r['promo']['discount_type'],
                 'description' => $r['promo']['description']));
        break;
    }
    case 'admin_list_promos': {
        $pdo = db(); require_admin($pdo);
        require_once __DIR__ . '/lib/promo.php';
        etel_ensure_promo_tables($pdo);
        try {
            $rows = $pdo->query("SELECT p.*, COALESCE((SELECT SUM(r.discount) FROM promo_redemptions r WHERE r.promo_id = p.id),0) AS total_discount
                                 FROM promo_codes p ORDER BY p.is_active DESC, p.id DESC")->fetchAll(PDO::FETCH_ASSOC);
        } catch (Exception $e) { fail_ex($e, 'Could not load promo codes', 500); }
        ok(array('promos' => $rows));
        break;
    }
    case 'admin_save_promo': {
        // POST: id? (update), code, discount_type, value, min_subtotal, max_discount, starts_at, expires_at,
        //       max_uses, per_user_limit, first_order_only, is_active, description
        $pdo = db(); require_admin($pdo, 'owner.only');
        require_once __DIR__ . '/lib/promo.php';
        etel_ensure_promo_tables($pdo);
        $id   = isset($body['id']) ? intval($body['id']) : 0;
        $code = etel_promo_normalize(isset($body['code']) ? $body['code'] : '');
        $type = isset($body['discount_type']) ? $body['discount_type'] : 'percent';
        if (!in_array($type, array('percent','fixed','free_delivery'), true)) fail('Invalid discount type', 400);
        if (strlen($code) < 3 || strlen($code) > 40) fail('Code must be 3-40 letters/numbers', 400);
        $value = isset($body['value']) ? floatval($body['value']) : 0;
        if ($type === 'percent' && ($value <= 0 || $value > 100)) fail('Percent must be between 1 and 100', 400);
        if ($type === 'fixed' && $value <= 0) fail('Fixed amount must be more than 0', 400);
        $nn = function ($k) use ($body) { return (isset($body[$k]) && $body[$k] !== '' && $body[$k] !== null) ? $body[$k] : null; };
        $min = $nn('min_subtotal') !== null ? max(0, floatval($body['min_subtotal'])) : 0;
        $max = $nn('max_discount') !== null ? max(0, floatval($body['max_discount'])) : null;
        $starts = $nn('starts_at'); $exp = $nn('expires_at');
        foreach (array($starts, $exp) as $dt) { if ($dt !== null && strtotime($dt) === false) fail('Invalid date', 400); }
        $maxUses = $nn('max_uses') !== null ? max(1, intval($body['max_uses'])) : null;
        $perUser = max(1, intval(isset($body['per_user_limit']) ? $body['per_user_limit'] : 1));
        $first = !empty($body['first_order_only']) ? 1 : 0;
        $active = (!isset($body['is_active']) || !empty($body['is_active'])) ? 1 : 0;
        $desc = isset($body['description']) ? substr(trim($body['description']), 0, 255) : null;
        try {
            if ($id > 0) {
                $u = $pdo->prepare('UPDATE promo_codes SET code=?, description=?, discount_type=?, value=?, min_subtotal=?, max_discount=?, starts_at=?, expires_at=?, max_uses=?, per_user_limit=?, first_order_only=?, is_active=? WHERE id=?');
                $u->execute(array($code, $desc, $type, $value, $min, $max, $starts, $exp, $maxUses, $perUser, $first, $active, $id));
            } else {
                $i = $pdo->prepare('INSERT INTO promo_codes (code, description, discount_type, value, min_subtotal, max_discount, starts_at, expires_at, max_uses, per_user_limit, first_order_only, is_active) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
                $i->execute(array($code, $desc, $type, $value, $min, $max, $starts, $exp, $maxUses, $perUser, $first, $active));
                $id = intval($pdo->lastInsertId());
            }
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') fail('That code already exists', 409);
            fail_ex($e, 'Could not save the promo code', 500);
        }
        ok(array('id' => $id, 'code' => $code));
        break;
    }
    case 'admin_toggle_promo': {
        $pdo = db(); require_admin($pdo, 'owner.only');
        require_once __DIR__ . '/lib/promo.php';
        etel_ensure_promo_tables($pdo);
        $id = isset($body['id']) ? intval($body['id']) : 0;
        if ($id <= 0) fail('id required', 400);
        try { $pdo->prepare('UPDATE promo_codes SET is_active = ? WHERE id = ?')->execute(array(!empty($body['is_active']) ? 1 : 0, $id)); }
        catch (Exception $e) { fail_ex($e, 'Could not update the promo code', 500); }
        ok(array('id' => $id));
        break;
    }
    case 'admin_duplicate_phones': {
        // Read-only report: accounts that share ONE phone number written in different
        // forms (0924445206 vs +251924445206). Changes nothing - an admin decides
        // which account is the real one. Shops owned by an admin account are flagged
        // (they are the placeholder shops created when an admin opens the Service
        // dashboard, not real businesses).
        $pdo = db(); require_admin($pdo);
        $key = "RIGHT(REPLACE(REPLACE(REPLACE(u.phone,'+',''),' ',''),'-',''),9)";
        try {
            $q = $pdo->query("SELECT u.id, u.name, u.phone, u.role, u.created_at, $key AS pkey,
                                     sg.id AS shop_id, sg.business_name, sg.status AS shop_status
                              FROM users u LEFT JOIN service_givers sg ON sg.user_id = u.id
                              WHERE $key IN (
                                  SELECT k FROM (
                                      SELECT RIGHT(REPLACE(REPLACE(REPLACE(phone,'+',''),' ',''),'-',''),9) AS k
                                      FROM users WHERE phone IS NOT NULL AND phone <> ''
                                      GROUP BY k HAVING COUNT(*) > 1
                                  ) d
                              )
                              ORDER BY pkey, u.id");
            $rows = $q->fetchAll(PDO::FETCH_ASSOC);
        } catch (Exception $e) { fail_ex($e, 'Could not build the duplicate-phone report', 500); }
        $groups = array();
        foreach ($rows as $r) {
            $k = $r['pkey'];
            if (!isset($groups[$k])) $groups[$k] = array('key' => $k, 'accounts' => array());
            $groups[$k]['accounts'][] = array(
                'id' => (int)$r['id'], 'name' => $r['name'], 'phone' => $r['phone'], 'role' => $r['role'],
                'created_at' => $r['created_at'],
                'shop_id' => $r['shop_id'] ? (int)$r['shop_id'] : null,
                'business_name' => $r['business_name'], 'shop_status' => $r['shop_status'],
                'admin_placeholder_shop' => ($r['role'] === 'admin' && $r['shop_id']) ? true : false
            );
        }
        ok(array('groups' => array_values($groups), 'count' => count($groups)));
        break;
    }
    case 'admin_delete_placeholder_shop': {
        // POST: shop_id, inspect?, delete_items?
        //  inspect=1      -> changes nothing; returns what (if anything) blocks the removal and
        //                    lists the shop's own items.
        //  (default)      -> removes the shop. Only a shop owned by an ADMIN account, and only when
        //                    nothing else uses it. Its own items are deleted with it ONLY when
        //                    delete_items=1 and no order line references any of them.
        // Never deletes a user account.
        $pdo = db(); require_admin($pdo, 'owner.only');
        $shopId = isset($body['shop_id']) ? intval($body['shop_id']) : 0;
        if ($shopId <= 0) fail('shop_id required', 400);
        try {
            $q = $pdo->prepare('SELECT sg.id, sg.business_name, sg.user_id, u.role FROM service_givers sg LEFT JOIN users u ON u.id = sg.user_id WHERE sg.id = ?');
            $q->execute(array($shopId));
            $shop = $q->fetch(PDO::FETCH_ASSOC);
        } catch (Exception $e) { fail_ex($e, 'Could not look up the shop', 500); }
        if (!$shop) fail('Shop not found', 404);
        if ($shop['role'] !== 'admin') fail('Only a placeholder shop owned by an admin account can be removed here.', 409);
        $counts = array(); $itemRefs = array(); $itemList = array();
        try {
            $t = $pdo->query("SELECT TABLE_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND COLUMN_NAME = 'service_giver_id' AND TABLE_NAME <> 'service_givers'");
            foreach ($t->fetchAll(PDO::FETCH_COLUMN) as $tbl) {
                if (!preg_match('/^[A-Za-z0-9_]+$/', $tbl)) continue;
                $c = $pdo->prepare('SELECT COUNT(*) FROM `' . $tbl . '` WHERE service_giver_id = ?');
                $c->execute(array($shopId));
                $counts[$tbl] = intval($c->fetchColumn());
            }
            if (!empty($counts['items'])) {
                $li = $pdo->prepare('SELECT id, name, price FROM items WHERE service_giver_id = ? ORDER BY id LIMIT 50');
                $li->execute(array($shopId));
                $itemList = $li->fetchAll(PDO::FETCH_ASSOC);
                // any other table that holds an item_id (order lines, carts, favorites...) must have none for these items
                $t2 = $pdo->query("SELECT TABLE_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND COLUMN_NAME = 'item_id' AND TABLE_NAME <> 'items'");
                foreach ($t2->fetchAll(PDO::FETCH_COLUMN) as $tbl) {
                    if (!preg_match('/^[A-Za-z0-9_]+$/', $tbl)) continue;
                    $c = $pdo->prepare('SELECT COUNT(*) FROM `' . $tbl . '` WHERE item_id IN (SELECT id FROM items WHERE service_giver_id = ?)');
                    $c->execute(array($shopId));
                    $itemRefs[$tbl] = intval($c->fetchColumn());
                }
            }
        } catch (Exception $e) { fail_ex($e, 'Could not check what uses this shop', 500); }
        $plan = etel_placeholder_shop_plan($counts, $itemRefs);
        if (!empty($body['inspect'])) {
            ok(array('shop' => array('id' => (int)$shop['id'], 'business_name' => $shop['business_name']),
                     'can_delete' => $plan['can_delete'], 'blockers' => $plan['blockers'],
                     'item_count' => $plan['items'], 'items' => $itemList));
        }
        if (!$plan['can_delete']) fail('This shop is in use (' . implode(', ', $plan['blockers']) . ') so it was not removed.', 409);
        $deleteItems = !empty($body['delete_items']);
        if ($plan['items'] > 0 && !$deleteItems) fail('This shop still has ' . $plan['items'] . ' item(s). Confirm deleting them too, or remove them first.', 409);
        try {
            $pdo->beginTransaction();
            if ($plan['items'] > 0) { $pdo->prepare('DELETE FROM items WHERE service_giver_id = ?')->execute(array($shopId)); }
            $pdo->prepare('DELETE FROM service_givers WHERE id = ? LIMIT 1')->execute(array($shopId));
            $pdo->commit();
        } catch (Exception $e) {
            if ($pdo->inTransaction()) $pdo->rollBack();
            fail_ex($e, 'Could not remove the shop', 500);
        }
        error_log('[ETEL][admin] placeholder shop #' . $shopId . ' (' . $shop['business_name'] . ') removed with ' . $plan['items'] . ' item(s)');
        ok(array('removed' => true, 'shop_id' => $shopId, 'items_deleted' => $plan['items']));
        break;
    }
    case 'admin_get_couriers': {
        $pdo = db(); require_admin($pdo);
        $limit = isset($_GET['limit']) ? intval($_GET['limit']) : 100;
        $apx = etel_courier_approval_ready($pdo) ? ',c.approval_status,c.approval_note,c.user_id' : '';
        try { $s = $pdo->prepare("SELECT c.id,c.courier_code,c.vehicle_type,c.plate_number,c.home_zone,c.zone,c.status,c.rating,c.total_deliveries,c.active,c.created_at,u.name,u.phone$apx FROM couriers c JOIN users u ON c.user_id=u.id ORDER BY " . ($apx ? "(c.approval_status = 'pending') DESC, " : '') . "c.created_at DESC LIMIT $limit"); $s->execute(array()); $couriers = $s->fetchAll(PDO::FETCH_ASSOC); } catch(Exception $e) { $couriers = array(); }
        ok(array('couriers' => $couriers, 'count' => count($couriers)));
        break;
    }
    case 'admin_update_courier': {
        // Direct admin control over a courier's vehicle type, zone,
        // plate number, and active/suspended status - the courier
        // never sets these themselves once an admin has assigned them.
        // Accepts both POST body and GET query params (defensive
        // fallback matching courier_get_kpi_summary's pattern) - this
        // is a write action and should normally be POSTed, but a
        // stray isGet=true frontend call shouldn't hard-fail with a
        // confusing "required" error if the value was actually sent
        // as a query param instead.
        $pdo = db(); require_admin($pdo, 'users.manage');
        require_once __DIR__ . '/lib/courier_schema.php'; etel_ensure_courier_vehicle_column($pdo);
        $courierId = isset($body['courier_id']) ? intval($body['courier_id']) : (isset($_GET['courier_id']) ? intval($_GET['courier_id']) : 0);
        if ($courierId <= 0) fail('courier_id is required', 400);
        $fields = array(); $params = array();
        $vtRaw = isset($body['vehicle_type']) ? $body['vehicle_type'] : (isset($_GET['vehicle_type']) ? $_GET['vehicle_type'] : null);
        if ($vtRaw !== null) {
            if (!is_string($vtRaw) || !preg_match('/^[a-z][a-z0-9_]{1,29}$/', $vtRaw)) fail('Invalid vehicle_type', 400);
            $fields[] = 'vehicle_type=?'; $params[] = $vtRaw;
        }
        $plateRaw = isset($body['plate_number']) ? $body['plate_number'] : (isset($_GET['plate_number']) ? $_GET['plate_number'] : null);
        if ($plateRaw !== null) { $fields[] = 'plate_number=?'; $params[] = trim($plateRaw); }
        $zoneRaw = isset($body['zone']) ? $body['zone'] : (isset($_GET['zone']) ? $_GET['zone'] : null);
        if ($zoneRaw !== null) { $fields[] = 'zone=?'; $params[] = trim($zoneRaw); }
        $homeZoneRaw = isset($body['home_zone']) ? $body['home_zone'] : (isset($_GET['home_zone']) ? $_GET['home_zone'] : null);
        if ($homeZoneRaw !== null) { $fields[] = 'home_zone=?'; $params[] = trim($homeZoneRaw); }
        $activeRaw = isset($body['active']) ? $body['active'] : (isset($_GET['active']) ? $_GET['active'] : null);
        if ($activeRaw !== null) { $fields[] = 'active=?'; $params[] = $activeRaw ? 1 : 0; }
        if (empty($fields)) fail('Nothing to update', 400);
        $params[] = $courierId;
        try {
            $pdo->prepare('UPDATE couriers SET ' . implode(', ', $fields) . ' WHERE id=?')->execute($params);
            ok(array('message' => 'Courier updated'));
        } catch (Exception $e) {
            fail_ex($e, 'Could not update courier', 500);
        }
        break;
    }
    case 'admin_get_live_couriers': {
        // Mirrors admin_get_live_drivers' exact shape/pattern for the
        // Couriers Management live map - couriers already have real
        // last_lat/last_lng/last_seen columns, just never had a
        // dedicated admin endpoint exposing them for map plotting.
        $pdo = db(); require_admin($pdo);
        try {
            $s = $pdo->query("SELECT c.id, c.courier_code, c.vehicle_type, c.zone, c.status, c.last_lat, c.last_lng, c.last_seen, u.name
                FROM couriers c JOIN users u ON u.id = c.user_id
                WHERE c.status IN ('online','busy') AND c.last_lat IS NOT NULL AND c.last_lng IS NOT NULL");
            $couriers = $s->fetchAll(PDO::FETCH_ASSOC);
        } catch (Exception $e) {
            fail_ex($e, 'Could not load live couriers', 500);
        }
        ok(array('couriers' => $couriers));
        break;
    }
    case 'admin_get_orders':
    case 'get_orders': {
        $pdo = db(); require_admin($pdo);
        $status = isset($_GET['status']) ? trim($_GET['status']) : '';
        $wm = 'WHERE 1=1'; $ws = 'WHERE 1=1'; $params = array();
        if ($status && in_array($status, array('pending','assigned','picked_up','in_transit','delivered','cancelled'))) { $wm .= ' AND o.status=?'; $ws .= ' AND status=?'; $params[] = $status; }
        try {
            $s = $pdo->prepare("SELECT o.id,o.order_code,o.from_zone,o.to_zone,o.package_type,o.recipient_name,o.recipient_phone,o.fare_total,o.status,o.placed_at,o.delivered_at,o.notes,
                (SELECT oc.status FROM order_confirmations oc WHERE oc.order_id=o.id AND oc.type='pickup' ORDER BY oc.id DESC LIMIT 1) AS pickup_conf,
                (SELECT oc.status FROM order_confirmations oc WHERE oc.order_id=o.id AND oc.type='delivery' ORDER BY oc.id DESC LIMIT 1) AS delivery_conf,
                (SELECT oc.responded_at FROM order_confirmations oc WHERE oc.order_id=o.id AND oc.type='pickup' ORDER BY oc.id DESC LIMIT 1) AS pickup_conf_at,
                (SELECT oc.responded_at FROM order_confirmations oc WHERE oc.order_id=o.id AND oc.type='delivery' ORDER BY oc.id DESC LIMIT 1) AS delivery_conf_at
                FROM orders o $wm ORDER BY o.placed_at DESC LIMIT 200");
            $s->execute($params); $orders = $s->fetchAll(PDO::FETCH_ASSOC);
        } catch(Exception $e) {
            try { $s = $pdo->prepare("SELECT id,order_code,from_zone,to_zone,package_type,recipient_name,recipient_phone,fare_total,status,placed_at,delivered_at,notes,NULL AS pickup_conf,NULL AS delivery_conf,NULL AS pickup_conf_at,NULL AS delivery_conf_at FROM orders $ws ORDER BY placed_at DESC LIMIT 200"); $s->execute($params); $orders = $s->fetchAll(PDO::FETCH_ASSOC); }
            catch(Exception $e2) { $orders = array(); }
        }
        ok(array('orders' => $orders, 'count' => count($orders)));
        break;
    }
    case 'admin_catalog_list': {
        // GET [status=active|pending|hidden|all] [q] -> every catalog dish with how many shops sell it.
        $pdo = db(); require_admin($pdo, 'items.manage');
        require_once __DIR__ . '/lib/menu_catalog.php';
        etel_ensure_catalog_schema($pdo);
        $status = isset($_GET['status']) ? $_GET['status'] : 'all';
        $q = trim(isset($_GET['q']) ? $_GET['q'] : '');
        $w = '1=1'; $params = array();
        if (in_array($status, array('active', 'pending', 'hidden'), true)) { $w .= ' AND c.status = ?'; $params[] = $status; }
        if ($q !== '') { $w .= ' AND (c.name LIKE ? OR c.name_am LIKE ?)'; $params[] = '%' . $q . '%'; $params[] = '%' . $q . '%'; }
        try {
            $st = $pdo->prepare("SELECT c.*, (SELECT COUNT(*) FROM items i WHERE i.catalog_id = c.id) AS shops,
                                        (SELECT business_name FROM service_givers sg WHERE sg.user_id = c.suggested_by LIMIT 1) AS suggested_by_name
                                 FROM menu_catalog c WHERE $w
                                 ORDER BY (c.status = 'pending') DESC, c.category, COALESCE(c.cuisine,''), c.sort_order, c.name LIMIT 800");
            $st->execute($params);
            $rows = $st->fetchAll(PDO::FETCH_ASSOC);
            $pending = (int)$pdo->query("SELECT COUNT(*) FROM menu_catalog WHERE status = 'pending'")->fetchColumn();
            ok(array('catalog' => $rows, 'pending' => $pending));
        } catch (Exception $e) { fail_ex($e, 'Could not load the catalog', 500); }
        break;
    }
    case 'admin_catalog_save': {
        // POST [id] name, name_am, description, description_am, category, cuisine, packs, image_url, prep_time, status
        // (no id = create). Approving a pending suggestion = save it with status 'active'.
        $pdo = db(); require_admin($pdo, 'items.manage');
        require_once __DIR__ . '/lib/menu_catalog.php';
        etel_ensure_catalog_schema($pdo);
        $id = isset($body['id']) ? (int)$body['id'] : 0;
        $name = trim(isset($body['name']) ? $body['name'] : '');
        $cat = isset($body['category']) ? trim($body['category']) : 'food';
        $status = isset($body['status']) ? $body['status'] : 'active';
        if ($name === '') fail('Dish name is required', 400);
        if (!in_array($cat, etel_catalog_categories(), true)) fail('Invalid category', 400);
        if (!in_array($status, array('active', 'pending', 'hidden'), true)) fail('Invalid status', 400);
        $f = array(
            substr($name, 0, 150),
            ($v = trim(isset($body['name_am']) ? $body['name_am'] : '')) !== '' ? substr($v, 0, 150) : null,
            trim(isset($body['description']) ? $body['description'] : ''),
            ($v = trim(isset($body['description_am']) ? $body['description_am'] : '')) !== '' ? $v : null,
            $cat,
            ($v = trim(isset($body['cuisine']) ? $body['cuisine'] : '')) !== '' ? substr($v, 0, 40) : null,
            ($v = etel_catalog_clean_packs(isset($body['packs']) ? $body['packs'] : '')) !== '' ? $v : null,
            ($v = trim(isset($body['image_url']) ? $body['image_url'] : '')) !== '' ? substr($v, 0, 500) : null,
            max(1, min(240, isset($body['prep_time']) ? (int)$body['prep_time'] : 20)),
            $status
        );
        try {
            if ($id > 0) {
                $f[] = $id;
                $pdo->prepare('UPDATE menu_catalog SET name=?, name_am=?, description=?, description_am=?, category=?, cuisine=?, packs=?, image_url=?, prep_time=?, status=? WHERE id=?')->execute($f);
            } else {
                $pdo->prepare('INSERT INTO menu_catalog (name, name_am, description, description_am, category, cuisine, packs, image_url, prep_time, status) VALUES (?,?,?,?,?,?,?,?,?,?)')->execute($f);
                $id = (int)$pdo->lastInsertId();
            }
        } catch (PDOException $e) {
            if ($e->getCode() == 23000) fail('That dish already exists in this category', 409);
            fail_ex($e, 'Could not save the dish', 500);
        }
        ok(array('id' => $id));
        break;
    }
    case 'admin_get_courier_offers': {
        // GET -> {seconds, max_attempts, pending, recent:{accepted,declined,expired}} for the Couriers screen.
        $pdo = db(); require_admin($pdo, 'orders.manage');
        require_once __DIR__ . '/lib/courier_offers.php';
        $st = etel_offer_settings($pdo);
        $recent = array('accepted' => 0, 'declined' => 0, 'expired' => 0); $pending = 0;
        try {
            foreach ($pdo->query("SELECT response, COUNT(*) n FROM order_courier_offers WHERE offered_at > DATE_SUB(NOW(), INTERVAL 7 DAY) GROUP BY response")->fetchAll(PDO::FETCH_ASSOC) as $r) {
                if ($r['response'] === 'pending') $pending = (int)$r['n']; elseif (isset($recent[$r['response']])) $recent[$r['response']] = (int)$r['n'];
            }
        } catch (Exception $e) {}
        ok(array('seconds' => $st['seconds'], 'max_attempts' => $st['max_attempts'], 'pending' => $pending, 'recent' => $recent));
        break;
    }
    case 'admin_save_courier_offers': {
        // POST seconds (0 = off, else 15..300), max_attempts (1..10)
        $pdo = db(); require_admin($pdo, 'orders.manage');
        require_once __DIR__ . '/lib/courier_offers.php';
        try { ok(etel_offer_save_settings($pdo, isset($body['seconds']) ? $body['seconds'] : 0, isset($body['max_attempts']) ? $body['max_attempts'] : 3)); }
        catch (Exception $e) { fail_ex($e, 'Could not save the job offer settings', 500); }
        break;
    }
    case 'admin_catalog_import': {
        // POST rows:[{name, [name_am], [description], [category], [cuisine], [packs], [prep_time], [status], [sort_order], [image_url|image_file]}] (max 500),
        // [mode skip|update], [dry_run] -> adds many dishes at once. dry_run saves nothing and returns the same counts.
        $pdo = db(); require_admin($pdo, 'items.manage');
        require_once __DIR__ . '/lib/menu_catalog.php';
        $rows = isset($body['rows']) ? $body['rows'] : null;
        if (!is_array($rows) || !count($rows)) fail('The file has no rows to import', 400);
        if (count($rows) > 500) fail('Import up to 500 dishes at a time', 400);
        try { ok(etel_catalog_admin_import($pdo, $rows, isset($body['mode']) ? $body['mode'] : 'skip', !empty($body['dry_run']))); }
        catch (Exception $e) { fail_ex($e, 'Could not import the dishes', 500); }
        catch (Throwable $e) { fail_ex($e, 'Could not import the dishes', 500); }
        break;
    }
    case 'admin_catalog_copy': {
        // POST from_sg, to_sg, [percent -50..200], [include_hidden] -> copies one shop's menu to another shop.
        $pdo = db(); require_admin($pdo, 'items.manage');
        require_once __DIR__ . '/lib/menu_catalog.php';
        $from = isset($body['from_sg']) ? (int)$body['from_sg'] : 0;
        $to   = isset($body['to_sg']) ? (int)$body['to_sg'] : 0;
        if ($from <= 0 || $to <= 0) fail('Choose both shops', 400);
        if ($from === $to) fail('Choose two different shops', 400);
        try {
            $chk = $pdo->prepare('SELECT COUNT(*) FROM service_givers WHERE id IN (?, ?)'); $chk->execute(array($from, $to));
            if ((int)$chk->fetchColumn() !== 2) fail('Shop not found', 404);
            ok(etel_catalog_copy_menu($pdo, $from, $to, array('percent' => isset($body['percent']) ? $body['percent'] : 0, 'include_hidden' => !empty($body['include_hidden']))));
        } catch (Exception $e) { fail_ex($e, 'Could not copy the menu', 500); }
        break;
    }
    case 'admin_catalog_delete': {
        // POST id -> removes a dish; if shops already sell it, it is hidden instead (their items keep working).
        $pdo = db(); require_admin($pdo, 'items.manage');
        require_once __DIR__ . '/lib/menu_catalog.php';
        etel_ensure_catalog_schema($pdo);
        $id = isset($body['id']) ? (int)$body['id'] : 0;
        if ($id <= 0) fail('id is required', 400);
        try {
            $u = $pdo->prepare('SELECT COUNT(*) FROM items WHERE catalog_id = ?'); $u->execute(array($id));
            if ((int)$u->fetchColumn() > 0) { $pdo->prepare("UPDATE menu_catalog SET status='hidden' WHERE id=?")->execute(array($id)); ok(array('hidden' => true)); }
            else { $pdo->prepare('DELETE FROM menu_catalog WHERE id=?')->execute(array($id)); ok(array('deleted' => true)); }
        } catch (Exception $e) { fail_ex($e, 'Could not delete the dish', 500); }
        break;
    }
    case 'admin_platform_pulse': {
        // GET/POST days=1|7|30 -> platform-wide snapshot for the admin Dashboard (read-only, see lib/platform_pulse.php).
        // Platform-wide order/sales/courier/shop numbers: needs an order or analytics capability.
        // This used to check only "is an admin", so a ride-only role (e.g. one holding just
        // rides.view) could read every Delivery figure on the dashboard.
        $pdo = db(); $u = require_admin($pdo);
        if (!user_has_capability($pdo, $u, 'orders.view') && !user_has_capability($pdo, $u, 'analytics.view')) {
            fail("You don't have permission to do this (requires: orders.view or analytics.view)", 403);
        }
        require_once __DIR__ . '/lib/platform_pulse.php';
        $d = isset($_GET['days']) ? $_GET['days'] : (isset($body['days']) ? $body['days'] : 7);
        try { ok(etel_platform_pulse($pdo, $d)); } catch (Exception $e) { fail_ex($e, 'Could not build the platform snapshot', 500); }
        break;
    }
    case 'admin_chat_threads': {
        // GET/POST [q] [filter=all|waiting] -> orders that have chat messages, newest activity first, for the admin
        // "Order chats" screen. "waiting" = the last message is from the customer, is over 10 minutes old, and the
        // order is still open for chat - i.e. a customer who may be waiting for an answer.
        $pdo = db(); require_admin($pdo, 'orders.view');
        require_once __DIR__ . '/lib/order_chat.php';
        etel_ensure_chat_tables($pdo);
        $q = trim(isset($_GET['q']) ? $_GET['q'] : (isset($body['q']) ? $body['q'] : ''));
        $filter = isset($_GET['filter']) ? $_GET['filter'] : (isset($body['filter']) ? $body['filter'] : 'all');
        $where = '1=1'; $params = array();
        if ($q !== '') { $where .= ' AND o.order_code LIKE ?'; $params[] = '%' . $q . '%'; }
        try {
            $st = $pdo->prepare("SELECT o.id, o.order_code, o.status, o.delivered_at, COUNT(m.id) AS msgs, MAX(m.id) AS last_id
                                 FROM order_messages m JOIN orders o ON o.id = m.order_id
                                 WHERE $where GROUP BY o.id, o.order_code, o.status, o.delivered_at ORDER BY last_id DESC LIMIT 60");
            $st->execute($params);
            $rows = $st->fetchAll(PDO::FETCH_ASSOC);
            $threads = array();
            foreach ($rows as $r) {
                $lm = $pdo->prepare('SELECT body, sender_role, created_at FROM order_messages WHERE id = ?');
                $lm->execute(array($r['last_id']));
                $last = $lm->fetch(PDO::FETCH_ASSOC);
                $open = etel_chat_is_open($r['status'], $r['delivered_at']);
                $waiting = $last && $last['sender_role'] === 'customer' && $open && (time() - strtotime($last['created_at'])) > 600;
                if ($filter === 'waiting' && !$waiting) continue;
                $threads[] = array('order_id' => intval($r['id']), 'order_code' => $r['order_code'], 'status' => $r['status'],
                                   'messages' => intval($r['msgs']), 'open' => $open, 'waiting' => $waiting, 'last' => $last ? $last : null);
            }
        } catch (Exception $e) { fail_ex($e, 'Could not load the chats', 500); }
        ok(array('threads' => $threads));
        break;
    }
    case 'admin_dashboard_stats': {
        $pdo = db(); $u = require_admin($pdo);
        $deliveryCaps = array('orders.view','orders.manage','items.view','items.manage','service_givers.view','service_givers.manage','analytics.view','finance.view','finance.manage');
        $hasDelivery = false;
        foreach ($deliveryCaps as $c) { if (user_has_capability($pdo, $u, $c)) { $hasDelivery = true; break; } }
        if (!$hasDelivery) {
            // Ride-only staff get Ride figures only - never the Delivery order/courier/revenue numbers.
            $rs = array('ride_only'=>true,'orders'=>0,'pending'=>0,'delivered'=>0,'users'=>0,'couriers'=>0,'revenue'=>0.0,'service_givers'=>0);
            try {
                $rs['orders']    = intval($pdo->query('SELECT COUNT(*) FROM rides')->fetchColumn());
                $rs['pending']   = intval($pdo->query("SELECT COUNT(*) FROM rides WHERE status IN ('searching','accepted','in_progress','arrived')")->fetchColumn());
                $rs['delivered'] = intval($pdo->query("SELECT COUNT(*) FROM rides WHERE status='completed'")->fetchColumn());
                $rs['revenue']   = round(floatval($pdo->query("SELECT COALESCE(SUM(fare_paid),0) FROM rides WHERE status='completed'")->fetchColumn()),2);
                $rs['users']     = intval($pdo->query('SELECT COUNT(*) FROM users')->fetchColumn());
                $rs['couriers']  = intval($pdo->query('SELECT COUNT(*) FROM ride_drivers')->fetchColumn());
            } catch(Exception $e){ error_log('[ETEL] admin_dashboard_stats ride query failed: ' . $e->getMessage()); }
            ok($rs);
            break;
        }
        $stats = array('orders'=>0,'pending'=>0,'delivered'=>0,'users'=>0,'couriers'=>0,'revenue'=>0.0,'service_givers'=>0);
        try {
            $stats['orders']    = intval($pdo->query('SELECT COUNT(*) FROM orders')->fetchColumn());
            $stats['pending']   = intval($pdo->query("SELECT COUNT(*) FROM orders WHERE status='pending'")->fetchColumn());
            $stats['delivered'] = intval($pdo->query("SELECT COUNT(*) FROM orders WHERE status='delivered'")->fetchColumn());
            $stats['revenue']   = round(floatval($pdo->query("SELECT COALESCE(SUM(fare_total),0) FROM orders WHERE status='delivered'")->fetchColumn()),2);
            $stats['users']     = intval($pdo->query('SELECT COUNT(*) FROM users')->fetchColumn());
            $stats['couriers']  = intval($pdo->query('SELECT COUNT(*) FROM couriers')->fetchColumn());
            try { $stats['service_givers'] = intval($pdo->query('SELECT COUNT(*) FROM service_givers')->fetchColumn()); } catch(Exception $e2){}
        } catch(Exception $e){ error_log('[ETEL] admin_dashboard_stats query failed: ' . $e->getMessage()); }
        ok($stats);
        break;
    }
    case 'admin_verify_service_giver': {
        $pdo = db(); require_admin($pdo, 'service_givers.manage');
        $sg_id = isset($body['id']) ? intval($body['id']) : 0;
        if (!$sg_id) fail('Service giver ID required', 400);
        try { $u = $pdo->prepare('UPDATE service_givers SET status="verified" WHERE id=?'); $u->execute(array($sg_id)); if ($u->rowCount()===0) fail('Service giver not found',404); ok(array('message'=>'Verified','id'=>$sg_id)); } catch(Exception $e){ fail_ex($e, 'Update failed', 500); }
        break;
    }
    case 'admin_suspend_service_giver': {
        $pdo = db(); require_admin($pdo, 'service_givers.manage');
        $sg_id = isset($body['id']) ? intval($body['id']) : 0;
        if (!$sg_id) fail('Service giver ID required', 400);
        try { $u = $pdo->prepare('UPDATE service_givers SET status="suspended",is_online=0 WHERE id=?'); $u->execute(array($sg_id)); if ($u->rowCount()===0) fail('Not found',404); ok(array('message'=>'Suspended','id'=>$sg_id)); } catch(Exception $e){ fail_ex($e, 'Operation failed', 500); }
        break;
    }
    case 'admin_create_service_giver': {
        $pdo = db(); $sgAdmin = require_admin($pdo);
        $desk = null;   // the owner found by their Etel-ID: name and phone come from EtelID (lib/desk_register.php)
        if (!empty($body['etel_id']) && empty($body['draft'])) { require_once __DIR__ . '/lib/desk_register.php'; $desk = etel_desk_start($pdo, $body, 'service_giver'); }
        $name = isset($body['name']) ? trim($body['name']) : '';
        $phone = isset($body['phone']) ? preg_replace('/[^0-9+]/','',trim($body['phone'])) : '';
        $pw = isset($body['password']) ? $body['password'] : '';
        $business_name = isset($body['business_name']) ? trim($body['business_name']) : '';
        $service_type = isset($body['service_type']) ? trim($body['service_type']) : 'retail';
        $vehicle_type = isset($body['vehicle_type']) ? trim($body['vehicle_type']) : 'on_foot';
        $zone = isset($body['zone']) ? trim($body['zone']) : 'Mehal Ketema';
        $id_number = isset($body['identification_number']) ? trim($body['identification_number']) : '';
        $address = isset($body['address']) ? trim($body['address']) : '';
        $lat = (isset($body['lat']) && $body['lat']!=='') ? floatval($body['lat']) : null;
        $lng = (isset($body['lng']) && $body['lng']!=='') ? floatval($body['lng']) : null;
        // A draft is a business pre-registered before its owner agrees: no password and no real phone yet, waiting
        // (status "pending", so it can neither sign in nor show to customers) until the owner claims it and admin verifies it.
        $draft = !empty($body['draft']);
        require_once __DIR__ . '/lib/sg_claim.php';
        require_once __DIR__ . '/lib/sg_docs.php';
        $sgPics = array();   // the shop place picture and the shopping center picture become approved papers (private documents folder)
        foreach (array('place_photo' => 'place_photo_url', 'center_photo' => 'center_photo_url') as $pdt => $pk) {
            $pu = isset($body[$pk]) ? trim((string) $body[$pk]) : '';
            if ($pu === '') continue;
            if (!etel_sg_doc_url_ok($pu)) fail('A shop picture is not valid. Upload it again.', 400);
            $sgPics[$pdt] = $pu;
        }
        if ($sgPics) etel_sg_docs_ensure($pdo);   // creating a table commits, so it must not happen inside the transaction below
        $placeholder = false;
        if ($draft) {
            if (!$name) $name = $business_name;
            if (!$phone) { $phone = etel_sg_placeholder_phone($pdo); $placeholder = true; if (!$phone) fail('Could not pick a spare number, try again',500); }
            if (!$pw) $pw = bin2hex(random_bytes(16));
            etel_sg_claim_ensure($pdo);   // creating a table commits, so it must not happen inside the transaction below
        }
        if (!$name) fail('Name is required',400);
        if (!$phone) fail('Phone is required',400);
        if (!$pw || strlen($pw)<8) fail('Password must be at least 8 characters',400);
        // Any written form of the number counts (0924.., +251924.., 924..): same person, same account.
        if (!etel_phone_lock($pdo, $phone)) fail('Please try again in a moment', 429);
        if (!($desk && $desk['upgrade']) && etel_phone_taken($pdo, $phone)) fail('Phone number already registered',409);
        try { $pdo->query('SELECT lat,lng FROM service_givers LIMIT 1'); } catch(Exception $e) { try { $pdo->exec('ALTER TABLE service_givers ADD COLUMN lat DECIMAL(10,7) NULL, ADD COLUMN lng DECIMAL(10,7) NULL'); } catch(Exception $e2){} }
        try {
            $pdo->beginTransaction();
            $hash = password_hash($pw, PASSWORD_DEFAULT);
            $iu = $pdo->prepare('INSERT INTO users (name,phone,password_hash,role,active,created_at) VALUES (?,?,?,"service_giver",1,NOW())');
            if ($desk && $desk['upgrade']) {   // their customer account becomes the business account
                $user_id = $desk['upgrade'];
                $pdo->prepare("UPDATE users SET role = 'service_giver' WHERE id = ? AND role = 'customer'")->execute(array($user_id));
            } else {
                $iu->execute(array($name,$phone,$hash));
                $user_id = intval($pdo->lastInsertId());
            }
            if (!$user_id) { $pdo->rollBack(); fail('Failed to create user',500); }
            $sg_code = 'SG-'.str_pad($user_id,5,'0',STR_PAD_LEFT);
            $isg = $pdo->prepare('INSERT INTO service_givers (user_id,service_giver_code,business_name,service_type,vehicle_type,zone,address,identification_number,status,is_online,average_rating,total_deliveries,completed_deliveries,failed_deliveries,total_earnings,rating_count,created_at) VALUES (?,?,?,?,?,?,?,?,?,0,0.00,0,0,0,0.00,0,NOW())');
            $isg->execute(array($user_id,$sg_code,$business_name,$service_type,$vehicle_type,$zone,$address,$id_number,$draft ? 'pending' : 'verified'));
            $sg_id = intval($pdo->lastInsertId());
            if ($lat!==null && $lng!==null) { try { $pdo->prepare('UPDATE service_givers SET lat=?,lng=? WHERE id=?')->execute(array($lat,$lng,$sg_id)); } catch(Exception $e){ error_log('[ETEL] admin_create_service_giver lat/lng update failed for sg_id=' . $sg_id . ': ' . $e->getMessage()); } }
            foreach ($sgPics as $pdt => $pu) {
                $pdo->prepare("INSERT INTO sg_documents (sg_id, doc_type, file_url, status, uploaded_by, reviewed_at) VALUES (?,?,?, 'approved', ?, NOW()) ON DUPLICATE KEY UPDATE file_url = VALUES(file_url), status = 'approved', reviewed_at = NOW()")->execute(array($sg_id, $pdt, $pu, intval($sgAdmin['id'])));
            }
            $claim = $draft ? etel_sg_claim_issue($pdo, $sg_id, $user_id, $placeholder) : null;
            if ($desk) etel_desk_mark($pdo, $user_id, $desk['member']['etel_id']);
            $pdo->commit();
            if ($desk) etel_desk_flag_limited($pdo, $user_id, $desk['member']);
            ok(array('message'=>$draft ? 'Business pre-registered' : 'Service giver created','user_id'=>$user_id,'service_giver_id'=>$sg_id,'code'=>$sg_code,
                     'draft'=>$draft,'claim_code'=>$claim ? $claim['code'] : null,'claim_expires_at'=>$claim ? $claim['expires_at'] : null));
        } catch(Exception $e) { $pdo->rollBack(); fail_ex($e, 'Creation failed', 500); }
        break;
    }
    case 'admin_run_code_audit': case 'admin_get_audit_settings': case 'admin_save_audit_settings': case 'get_feature_flags': case 'admin_toggle_feature': case 'admin_list_etelpay_overrides': case 'admin_set_etelpay_override': case 'admin_remove_etelpay_override': case 'admin_list_support_threads': case 'admin_get_support_thread': case 'admin_reply_support_message': case 'admin_create_user': case 'admin_assign_service_giver': case 'admin_get_all_items': case 'admin_add_item': case 'admin_item_extras_save': case 'admin_items_import': case 'admin_update_item': case 'admin_delete_item': case 'admin_toggle_item': case 'get_service_givers': case 'admin_get_service_giver': case 'admin_get_service_giver_statistics': case 'admin_get_confirmations': case 'admin_force_confirm': case 'admin_backfill_order_service_giver_ids': case 'admin_update_order': case 'admin_get_order_receipt': case 'admin_analytics': case 'admin_ride_growth': case 'admin_backfill_cash_commission': case 'admin_topup_etel_money': case 'admin_get_pending_etel_topups': case 'admin_ride_payments': case 'admin_approve_etel_topup': case 'admin_reject_etel_topup': case 'admin_get_ride_fare_rules': case 'admin_update_ride_fare_rule': case 'admin_add_vehicle_type': case 'admin_delete_vehicle_type': case 'admin_update_ride_surge_multiplier': case 'admin_get_ride_peak_windows': case 'admin_update_ride_peak_windows': case 'admin_get_zones': case 'admin_update_zone': case 'admin_add_zone': case 'admin_delete_zone': case 'admin_list_role_permissions': case 'admin_update_role_permissions': case 'admin_delete_role_permissions': case 'admin_get_my_capabilities':
    case 'admin_get_delivery_tiers': case 'admin_update_delivery_tier':
    case 'admin_get_bank_accounts': case 'admin_update_bank_account': case 'admin_create_announcement': case 'admin_get_announcements': case 'admin_delete_announcement': case 'admin_get_launch_checklist_state': case 'admin_toggle_launch_checklist_item': case 'admin_get_ride_issues': case 'admin_resolve_ride_issue': case 'admin_get_order_issues': case 'admin_resolve_order_issue': case 'admin_get_sos_alerts': case 'admin_resolve_sos': case 'admin_get_commission_plan': case 'admin_save_commission_plan': case 'admin_get_incentive_plan': case 'admin_save_incentive_plan': case 'admin_void_incentive': case 'admin_get_goal_tiers': case 'admin_save_goal_tier': case 'admin_delete_goal_tier': case 'admin_run_system_test':
    case 'admin_list_release_channels': case 'admin_set_release_channel': case 'admin_promote_canary_to_stable': case 'admin_rollback_stable': case 'admin_add_canary_tester': case 'admin_remove_canary_tester': case 'admin_search_canary_candidates':
        require __DIR__ . '/controllers/AdminController.php';
        break;
    case 'equity_get_settings': case 'equity_update_settings': case 'equity_list_investors': case 'equity_add_investor': case 'equity_update_investor': case 'equity_delete_investor': case 'equity_get_dashboard': case 'equity_preview_distribution': case 'equity_distribute_profit': case 'equity_list_distributions': case 'equity_get_distribution': case 'equity_export_investors_csv': case 'equity_regenerate_investor_token': case 'equity_link_investor_user': case 'equity_unlink_investor_user': case 'investor_portal_am_i_investor': case 'investor_portal_get_my_view': case 'investor_portal_get_my_growth_planner_data':
        // Separate controller, not folded into AdminController.php - this
        // is real founder financial/ownership data behind its own
        // 'equity.view'/'equity.manage' capabilities, not a generic admin
        // feature, so it deliberately doesn't share AdminController.php's
        // blast radius. investor_portal_get_my_* actions here are the
        // EtelID-authenticated self-service versions (any logged-in
        // user, gated by whether they're linked to an investor row) -
        // separate from InvestorPortalController.php's older, unauthenticated
        // token-link versions, which stay as a fallback for investors
        // without an EtelID account at all.
        require __DIR__ . '/controllers/EquityController.php';
        break;
    case 'system_reset_preview': case 'system_reset_backup': case 'system_reset_execute':
        // DANGER ZONE - full production data wipe. Gated behind
        // 'system.reset', a capability NOT included by a generic Owner
        // grant and which must be added explicitly in the Roles panel
        // as a deliberate extra step. See SystemResetController.php's
        // header comment for the forced preview -> backup -> confirm
        // sequence this enforces.
        require __DIR__ . '/controllers/SystemResetController.php';
        break;
    case 'equb_create_group': case 'equb_join_group': case 'equb_leave_group': case 'equb_start_group': case 'equb_get_my_groups': case 'equb_get_group_detail': case 'equb_admin_list_groups': case 'equb_admin_group_detail': case 'equb_am_i_permitted': case 'equb_list_open_groups': case 'equb_admin_grant_access': case 'equb_admin_revoke_access': case 'equb_admin_list_participants': case 'equb_admin_force_process_round': case 'equb_admin_add_member': case 'equb_admin_create_package': case 'equb_admin_update_package': case 'equb_admin_list_packages': case 'equb_list_packages': case 'equb_select_package':
        // Group creation and starting are admin-only (equb.manage) -
        // regular permitted users can only join/leave/browse. The
        // actual per-round money movement lives in
        // lib/equb_processing.php, shared with the standalone
        // equb_cron.php, so there's exactly one place that logic can
        // exist - never duplicated between the scheduled job and the
        // admin's manual "force process" button.
        $GLOBALS['ETEL_LIMITED_BLOCK'] = true; // limited (Ride-only) EtelIDs are refused here - see get_auth_user()
        require __DIR__ . '/controllers/EqubController.php';
        break;
    case 'planning_list_hires': case 'planning_add_hire': case 'planning_update_hire': case 'planning_delete_hire': case 'planning_get_notes': case 'planning_save_notes': case 'planning_reset_and_seed_demo':
        // Business Plan tab: persists the hiring plan + free-text
        // notes. The capital-requirement calculation itself is
        // computed client-side from REAL data already fetched via
        // equity_get_settings and platform_economics_get_costs
        // (both already exist) - not duplicated here.
        require __DIR__ . '/controllers/PlanningController.php';
        break;
    case 'admin_docs_list': case 'admin_docs_get': case 'admin_docs_create_text': case 'admin_docs_update_text':
    case 'admin_docs_update_meta': case 'admin_docs_restore_version': case 'admin_docs_delete':
        // Admin Documents library (browse/view/edit/version PDFs, Office
        // files, Markdown, XML/.rels, etc). Binary upload/replace and
        // file streaming live in the separate documents_upload.php /
        // documents_download.php - boot.php can't parse multipart bodies
        // or stream raw bytes (it always sends a JSON content-type
        // header up front), same reason upload.php/admin-branding.php
        // already stay standalone. See migration 056_admin_documents.sql.
        require __DIR__ . '/controllers/DocumentsController.php';
        break;
    case 'platform_economics_get_costs': case 'platform_economics_update_costs': case 'platform_economics_get_summary':
    case 'platform_economics_get_growth_assumptions': case 'platform_economics_save_growth_assumptions': case 'platform_economics_reset_growth_assumptions':
        // Real-revenue-vs-real-cost-assumptions calculator. Own
        // capabilities (platform_economics.view/.manage), not reused
        // from finance.view (which is specifically "bank accounts").
        require __DIR__ . '/controllers/PlatformEconomicsController.php';
        break;
    case 'investor_portal_get_view': case 'investor_portal_get_growth_planner_data':
        // Token-gated, not admin-gated - see InvestorPortalController.php's
        // header comment. Its own file so this access model (personal
        // token, not staff login) is never confused with the admin
        // capability system.
        require __DIR__ . '/controllers/InvestorPortalController.php';
        break;
    case 'driver_add_fuel_log': case 'driver_list_fuel_logs': case 'driver_delete_fuel_log': case 'driver_get_fuel_summary':
        require __DIR__ . '/controllers/DriverFuelController.php';
        break;
    case 'admin_get_role_sync': case 'admin_run_role_sync':
        require __DIR__ . '/controllers/RoleSyncController.php';
        break;
    case 'admin_get_order_sms': case 'admin_save_order_sms': case 'admin_get_ride_sms': case 'admin_save_ride_sms':
        require __DIR__ . '/controllers/OrderSmsController.php';
        break;
    case 'admin_get_stale_assign': case 'admin_save_stale_assign':
        require __DIR__ . '/controllers/DispatchController.php';
        break;
    case 'admin_ratings_report':
        require __DIR__ . '/controllers/RatingsAdminController.php';
        break;
    case 'admin_refunds_report': case 'admin_refund_mark': case 'admin_courier_cash_report': case 'admin_cash_remit': case 'courier_get_cash_held':
        require __DIR__ . '/controllers/MoneyLedgerController.php';
        break;
    case 'admin_market_owed_report': case 'admin_market_owed_settle':
        require __DIR__ . '/controllers/MarketOwedController.php';
        break;
    case 'admin_dispatch_board': case 'admin_assign_courier': case 'admin_take_back_order': case 'admin_cancel_order':
        require __DIR__ . '/controllers/ManualDispatchController.php';
        break;
    case 'admin_ride_offers_get': case 'admin_ride_offers_save': case 'admin_ride_area_save': case 'admin_ride_area_delete':
        require __DIR__ . '/controllers/RideOffersAdminController.php';
        break;
    case 'admin_ride_groups': case 'admin_ride_group_cancel': case 'admin_ride_groups_save':
        require __DIR__ . '/controllers/RideGroupAdminController.php';
        break;
    case 'ride_group_sos': case 'admin_ride_group_limits_save': case 'admin_ride_group_blocks': case 'admin_ride_group_block': case 'admin_ride_group_unblock': case 'admin_ride_group_sos_resolve':
        require __DIR__ . '/controllers/RideGroupSafetyController.php';
        break;
    case 'admin_shield_get': case 'admin_shield_save': case 'admin_shield_events': case 'admin_shield_bans': case 'admin_shield_ban': case 'admin_shield_unban': case 'admin_shield_geo_check':
        require __DIR__ . '/controllers/ShieldController.php';
    case 'session_ping': case 'stream_ticket': case 'admin_idle_get': case 'admin_idle_save': case 'admin_app_session':
        require __DIR__ . '/controllers/SessionController.php';
        break;
    case 'courier_job_geo':
        require __DIR__ . '/controllers/CourierJobGeoController.php';
        break;
    case 'delivery_fee_quote': case 'admin_dfee_get': case 'admin_dfee_save':
        require __DIR__ . '/controllers/DeliveryFeeController.php';
        break;
    case 'driver_courier_status': case 'driver_courier_apply':
        require __DIR__ . '/controllers/DriverCourierController.php';
        break;
    case 'customer_package_options': case 'customer_package_quote': case 'customer_package_create': case 'customer_package_recent': case 'customer_package_proof': case 'customer_package_contacts': case 'customer_package_contact_save': case 'customer_package_contact_delete': case 'courier_package_proof': case 'public_track_package': case 'admin_package_rates_get': case 'admin_package_rates_save': case 'admin_package_type_add': case 'admin_package_setting_save': case 'courier_package_pickup': case 'courier_package_deliver':
        require __DIR__ . '/controllers/PackageController.php';
        break;

    case 'admin_attention':
        require __DIR__ . '/controllers/AdminAttentionController.php';
        break;
    case 'service_attention':
        // Gebeya Super Admin bell reads these counts server-to-server (service key). Counts only.
        require __DIR__ . '/controllers/ServiceAttentionController.php';
        break;
    case 'admin_notifications': case 'admin_notifications_mark': case 'admin_push_alerts':
        require __DIR__ . '/controllers/NotificationController.php';
        break;
    case 'admin_global_search':
        require __DIR__ . '/controllers/GlobalSearchController.php';
        break;
    case 'admin_orders_board': case 'admin_order_detail':
        require __DIR__ . '/controllers/OrderAdminController.php';
        break;
    case 'admin_couriers_board': case 'admin_courier_detail': case 'admin_service_givers_board': case 'admin_service_giver_detail':
        require __DIR__ . '/controllers/PartnerAdminController.php';
        break;
    case 'sg_golive': case 'sg_docs_list': case 'sg_doc_submit': case 'admin_sg_doc_review':
        require __DIR__ . '/controllers/SgDocsController.php';
        break;
    case 'sg_self_register':
        require __DIR__ . '/controllers/SgSelfRegisterController.php';
        break;
    case 'work_apply_status': case 'work_apply_courier': case 'work_apply_business': case 'work_apply_driver_info': case 'work_apply_driver':
        require __DIR__ . '/controllers/WorkApplyController.php';
        break;
    case 'admin_register_person': case 'admin_register_driver': case 'admin_register_courier': case 'admin_etelid_person':
        require __DIR__ . '/controllers/PeopleRegisterController.php';
        break;
    case 'admin_sg_update_owner': case 'admin_sg_claim_invite': case 'admin_sg_set_hours': case 'sg_claim_info': case 'sg_claim_complete':
        // The two sg_claim_* actions are public (the owner has no account yet): the one-time claim code is the credential. See lib/sg_claim.php.
        require __DIR__ . '/controllers/SgClaimController.php';
        break;

    case 'admin_customers_list': case 'admin_customer_get': case 'admin_customer_set_active':
        require __DIR__ . '/controllers/CustomerAdminController.php';
        break;
    case 'admin_people_list': case 'admin_person_get': case 'admin_person_set_active': case 'admin_person_force_logout': case 'admin_courier_set_approval': case 'admin_courier_approval_mode':
        require __DIR__ . '/controllers/UserAdminController.php';
        break;

    case 'admin_integrations_get': case 'admin_integrations_save': case 'admin_integrations_test': case 'admin_integrations_add': case 'admin_integrations_remove':
        require __DIR__ . '/controllers/IntegrationController.php';
        break;
    case 'get_language_config': case 'admin_get_languages': case 'admin_save_languages':
        require __DIR__ . '/controllers/LangController.php';
        break;
    case 'get_tip_options': case 'admin_get_courier_pay': case 'admin_save_courier_pay': case 'admin_preview_courier_pay': case 'admin_get_order_pay': case 'admin_set_order_pay':
        require __DIR__ . '/controllers/CourierPayController.php';
        break;
    case 'admin_photo_coverage': case 'admin_set_shop_branding':
        require __DIR__ . '/controllers/PhotoController.php';
        break;
    case 'admin_unpaid_delivered': case 'admin_mark_order_paid':
        require __DIR__ . '/controllers/CashController.php';
        break;
    case 'chapa_init': case 'chapa_status': case 'admin_list_chapa_payments':
        require __DIR__ . '/controllers/ChapaController.php';
        break;
    case 'courier_add_fuel_log': case 'courier_list_fuel_logs': case 'courier_delete_fuel_log': case 'courier_get_fuel_summary':
        $GLOBALS['ETEL_LIMITED_BLOCK'] = true; // limited (Ride-only) EtelIDs are refused here - see get_auth_user()
        require __DIR__ . '/controllers/CourierFuelController.php';
        break;
    case 'customer_create_order': case 'customer_cancel_order': case 'customer_get_orders': case 'customer_reorder_items': case 'submit_order_issue': case 'customer_get_order_issues': case 'courier_report_problem': case 'courier_get_demand': case 'courier_get_route': case 'courier_get_available_orders': case 'courier_accept_order': case 'courier_accept_offer': case 'courier_decline_offer': case 'courier_update_order_status': case 'courier_get_my_orders': case 'courier_earnings_summary': case 'courier_get_statement': case 'courier_get_profile': case 'courier_go_online': case 'courier_go_offline': case 'courier_update_location': case 'courier_get_kpi_summary': case 'rate_order': case 'get_order_ratings': case 'track_order': case 'get_shop_reviews': case 'schedule_order': case 'get_scheduled_orders': case 'cancel_scheduled_order': case 'request_pickup_confirmation': case 'check_pickup_confirmation': case 'sg_pending_confirmations': case 'sg_confirm_pickup': case 'request_delivery_confirmation': case 'check_delivery_confirmation': case 'customer_pending_confirmations': case 'customer_confirm_delivery': case 'customer_wallet_history': case 'initiate_telebirr_payment': case 'check_telebirr_payment': case 'admin_list_telebirr_payments': case 'admin_confirm_telebirr_payment': case 'confirm_bank_payment': case 'admin_list_bank_payments': case 'admin_confirm_bank_payment': case 'admin_financial_report': case 'get_payment_method_logos': case 'admin_set_payment_logo':
    case 'customer_get_favorites': case 'customer_toggle_favorite': case 'customer_get_addresses': case 'customer_add_address': case 'customer_update_address': case 'customer_delete_address': case 'customer_get_messages': case 'customer_send_message': case 'customer_get_referral_info': case 'customer_get_settings': case 'customer_update_settings':
        $GLOBALS['ETEL_LIMITED_BLOCK'] = true; // limited (Ride-only) EtelIDs are refused here - see get_auth_user()
        require __DIR__ . '/controllers/OrderController.php';
        break;
    case 'sg_business_state': case 'sg_business_report': case 'sg_stock_history': case 'sg_pos_sync': case 'admin_sg_set_business_tools':
    case 'sg_profile': case 'sg_update_profile': case 'sg_orders': case 'sg_accept_order': case 'sg_update_order_status': case 'sg_get_kitchen_ticket': case 'sg_order_detail': case 'sg_scan_qr': case 'sg_complete_order': case 'sg_stats': case 'sg_set_online': case 'sg_set_hours': case 'sg_sold_out': case 'sg_reject_order': case 'sg_notifications': case 'sg_add_item': case 'sg_catalog_list': case 'sg_catalog_add': case 'sg_catalog_import': case 'sg_get_my_items': case 'sg_update_item': case 'sg_delete_item': case 'sg_get_staff': case 'sg_add_staff': case 'sg_remove_staff': case 'sg_update_staff_role': case 'sg_list_roles': case 'sg_save_role': case 'sg_delete_role': case 'sg_my_role': case 'sg_sales_report': case 'sg_reviews': case 'sg_reply_review': case 'sg_financial_report': case 'sg_get_pending_payout_request': case 'admin_list_payout_requests': case 'admin_review_payout_request':
        $GLOBALS['ETEL_LIMITED_BLOCK'] = true; // limited (Ride-only) EtelIDs are refused here - see get_auth_user()
        require __DIR__ . '/controllers/ServiceGiverController.php';
        break;
    case 'market_delivery_quote': case 'market_delivery_create': case 'market_delivery_status':
        require __DIR__ . '/controllers/MarketLinkController.php';
        break;
    case 'agent_call':   // ETEL AI, with a short signed pass
        require __DIR__ . '/controllers/AgentController.php';
        break;
    case 'driver_trip_still_waiting': case 'driver_cash_received': case 'driver_get_pull_requests': case 'book_ride': case 'admin_phone_book_ride': case 'ride_status': case 'my_active_ride': case 'cancel_ride': case 'rate_ride': case 'ride_history': case 'driver_get_ride_history': case 'driver_go_online': case 'driver_go_offline': case 'driver_update_location': case 'driver_location_batch': case 'driver_alert_opened': case 'driver_get_route': case 'driver_get_demand': case 'driver_get_nearby_requests': case 'driver_get_profile': case 'driver_get_earnings_for_date': case 'driver_get_kpi_summary': case 'driver_beacon_ping': case 'driver_accept_ride': case 'driver_decline_ride': case 'driver_start_ride': case 'driver_complete_ride': case 'driver_cancel_ride': case 'passenger_get_ride_history': case 'driver_hail_customer': case 'driver_arrived': case 'customer_confirm_arrival': case 'driver_update_profile': case 'driver_cashout': case 'driver_topup_etel_money': case 'driver_submit_manual_topup': case 'driver_get_topup_history': case 'get_etelpay_merchant': case 'admin_get_rides': case 'admin_backup_download': case 'admin_system_health': case 'admin_set_2fa_required': case 'admin_get_2fa_rule': case 'admin_set_ride_pin_required': case 'rider_get_announcements': case 'rider_mark_announcement_read': case 'ride_pin_get': case 'ride_receipt': case 'admin_ride_watch': case 'admin_get_ride_stats': case 'admin_cancel_ride': case 'admin_manual_complete_ride': case 'admin_get_drivers': case 'admin_get_live_drivers': case 'admin_get_suspended_drivers': case 'admin_suspend_driver': case 'admin_unsuspend_driver': case 'send_ride_message': case 'get_ride_messages': case 'ping_ride_typing': case 'driver_get_announcements': case 'driver_mark_announcement_read': case 'driver_get_referral_info': case 'submit_ride_issue': case 'sos_trigger': case 'ride_chat_unread': case 'ride_safety_get': case 'ride_safety_save': case 'ride_safety_checkin_missed': case 'ride_get_favorite_routes': case 'ride_add_favorite_route': case 'ride_delete_favorite_route': case 'ride_get_messages': case 'ride_tip_info': case 'ride_tip_give': case 'ride_tip_chapa_init': case 'hub_counts': case 'admin_client_errors': case 'admin_client_errors_clear': case 'ride_offer_bounds': case 'ride_wallet_status': case 'driver_counter_offer': case 'ride_counter_list': case 'ride_counter_accept': case 'ride_counter_decline': case 'ride_raise_offer': case 'driver_get_statement': case 'driver_get_tips': case 'admin_ride_tip_list': case 'admin_ride_tip_review': case 'ride_promo_check': case 'ride_promo_propose': case 'ride_promo_mine': case 'admin_ride_promo_list': case 'admin_ride_promo_review': case 'admin_ride_promo_save': case 'ride_estimate_fare': case 'passenger_get_nearby_drivers': case 'ride_get_vehicle_types': case 'driver_toggle_wait': case 'driver_get_goal_tiers': case 'driver_get_commission': case 'get_ride_path': case 'driver_get_pending_vehicle_change': case 'admin_get_pending_vehicle_changes': case 'admin_approve_vehicle_change': case 'admin_reject_vehicle_change': case 'admin_get_flagged_identities': case 'admin_approve_driver_identity': case 'admin_reject_driver_identity':
    case 'admin_list_driver_compliance': case 'admin_update_driver_compliance':
    case 'driver_get_compliance_status': case 'driver_submit_compliance_document':
    case 'admin_get_pending_compliance_requests': case 'admin_approve_compliance_document': case 'admin_reject_compliance_document':
    case 'rate_rider': case 'ride_get_share_link': case 'ride_stop_sharing':
    case 'ride_schedule': case 'ride_get_scheduled': case 'ride_cancel_scheduled':
    case 'ride_notify_me': case 'ride_notify_cancel': case 'ride_notify_status':
        require __DIR__ . '/controllers/RideController.php';
        break;
    case 'driver_hail_code': case 'ride_hail_link':
        require __DIR__ . '/controllers/RideHailController.php';
        break;
    case 'ride_lost_item':
        require __DIR__ . '/controllers/RideLostController.php';
        break;
    case 'ride_change_dropoff':
        require __DIR__ . '/controllers/RideChangeDropController.php';
        break;
    case 'driver_payout_options': case 'driver_payout_request': case 'driver_payout_cancel': case 'admin_payout_list': case 'admin_payout_decide':
        require __DIR__ . '/controllers/DriverPayoutReqController.php';
        break;
    case 'driver_topup_ways': case 'driver_topup_chapa_init': case 'driver_topup_cash_request': case 'admin_topup_ways_get': case 'admin_topup_ways_save':
        require __DIR__ . '/controllers/DriverTopupWaysController.php';
        break;
    case 'ride_group_chat_list': case 'ride_group_chat_send': case 'ride_group_change_drop': case 'ride_group_rate': case 'ride_group_to_rate':
        require __DIR__ . '/controllers/RideGroupRiderController.php';
        break;
    case 'driver_group_lock': case 'driver_group_remove_rider': case 'driver_group_message':
        require __DIR__ . '/controllers/RideGroupDriverController.php';
        break;
    case 'ride_group_quote': case 'ride_group_join_quote': case 'ride_group_create': case 'ride_group_nearby': case 'ride_group_join': case 'ride_group_leave': case 'ride_group_book': case 'ride_group_cancel': case 'ride_group_mine': case 'driver_group_post': case 'ride_group_pay_wallet': case 'ride_group_watch': case 'driver_group_tags': case 'driver_group_mine': case 'driver_group_cancel':
        require __DIR__ . '/controllers/RideGroupController.php';
        break;
    case 'save_push_subscription': case 'remove_push_subscription': case 'get_vapid_public_key': case 'test_send_push': case 'save_push_token': case 'remove_push_token':
        require __DIR__ . '/controllers/PushController.php';
        break;
    case 'fa_ref_lookup': case 'fa_claim_ref': case 'fa_agent_apply': case 'fa_agent_me': case 'fa_agent_referrals': case 'fa_agent_payouts': case 'fa_agent_update_profile': case 'fa_agent_notifications': case 'fa_agent_notifications_read':
        require __DIR__ . '/controllers/FieldAgentController.php';
        break;
    case 'fa_agent_dashboard':
        require __DIR__ . '/controllers/FieldAgentDashboardController.php';
        break;
    case 'admin_fa_controls_list': case 'admin_fa_controls_save':
        require __DIR__ . '/controllers/FieldAgentControlController.php';
        break;
    case 'admin_staff_overview': case 'admin_staff_demo_create': case 'admin_staff_demo_reset_password': case 'admin_staff_test_period_set': case 'admin_staff_demo_end': case 'admin_staff_lookup': case 'admin_staff_add': case 'admin_staff_set_role': case 'admin_staff_set_status': case 'admin_staff_remove':
        require __DIR__ . '/controllers/StaffController.php';
        break;
    case 'get_hub_apps': case 'app_status': case 'admin_hub_apps_get': case 'admin_hub_apps_save': case 'admin_hub_content_get': case 'admin_hub_content_save': case 'admin_hub_settings_save': case 'admin_native_driver_get': case 'admin_driver_week_report': case 'admin_native_driver_save': case 'admin_native_courier_get': case 'admin_native_courier_save': case 'driver_app_state':
        require __DIR__ . '/controllers/HubAppsController.php';
        break;
    case 'admin_driver_ask_changes': case 'admin_driver_fix_status': case 'driver_get_fix_request': case 'driver_fix_close':
        require __DIR__ . '/controllers/RideDriverFixController.php';
        break;
    case 'courier_docs_get': case 'courier_docs_save': case 'admin_courier_docs_status': case 'admin_courier_ask_changes':
        require __DIR__ . '/controllers/CourierDocsController.php';
        break;
    case 'admin_driver_trust': case 'admin_gps_clear': case 'driver_get_debt':
        require __DIR__ . '/controllers/TrustController.php';
        break;
    case 'admin_live_ops':
        require __DIR__ . '/controllers/LiveOpsController.php';
        break;
    case 'admin_dashboard':
        require __DIR__ . '/controllers/AdminDashboardController.php';
        break;
    case 'admin_orders_page': case 'admin_order_extra':
        require __DIR__ . '/controllers/AdminOrdersPageController.php';
        break;
    case 'admin_phone_order_options': case 'admin_phone_order_customer': case 'admin_phone_order_create':
        require __DIR__ . '/controllers/AdminPhoneOrderController.php';
        break;
    case 'admin_rides_page': case 'admin_ride_extra':
        require __DIR__ . '/controllers/AdminRidesPageController.php';
        break;
    case 'admin_drivers_page': case 'admin_driver_extra': case 'admin_driver_remind':
        require __DIR__ . '/controllers/AdminDriversPageController.php';
        break;
    case 'customer_receipt_check':
        require __DIR__ . '/controllers/CustomerReceiptController.php';
        break;
    case 'admin_payments_page': case 'admin_receipt_check': case 'admin_payment_reject': case 'admin_payment_part_paid':
        require __DIR__ . '/controllers/AdminPaymentsPageController.php';
        break;
    case 'admin_broadcast_preview': case 'admin_broadcast_send': case 'admin_broadcast_list':
        require __DIR__ . '/controllers/BroadcastController.php';
        break;
    case 'agreement_mine': case 'agreement_get': case 'agreement_sign': case 'agreement_copy': case 'admin_agreement_get': case 'admin_agreement_save': case 'admin_agreement_copy':
        require __DIR__ . '/controllers/AgreementController.php';
        break;
    case 'get_legal_doc': case 'admin_legal_get': case 'admin_legal_save': case 'admin_deletion_list': case 'admin_deletion_decide':
        require __DIR__ . '/controllers/LegalController.php';
        break;
    case 'admin_fa_agent_set_roles': case 'admin_fa_settings_get': case 'admin_fa_settings_save': case 'admin_fa_agents_list': case 'admin_fa_agent_get': case 'admin_fa_agent_decide': case 'admin_fa_customer_message': case 'admin_fa_sms_test': case 'admin_fa_sms_templates_get': case 'admin_fa_sms_template_save': case 'admin_fa_sms_mode_save': case 'admin_fa_earnings_list': case 'admin_fa_earning_decide': case 'admin_fa_run_earnings': case 'admin_fa_stats': case 'admin_fa_payouts_list': case 'admin_fa_payout_create': case 'admin_fa_payout_export': case 'admin_fa_payout_mark_paid': case 'admin_fa_payout_cancel': case 'admin_fa_audit_list': case 'admin_fa_reports': case 'admin_fa_payout_items':
        require __DIR__ . '/controllers/FieldAgentAdminController.php';
        break;
    case 'fa_partner_list': case 'fa_partner_check': case 'fa_partner_get': case 'fa_partner_save': case 'fa_partner_submit': case 'fa_partner_delete': case 'admin_fa_partners_list': case 'admin_fa_partners_stats': case 'admin_fa_partner_resend_sms': case 'admin_fa_partner_get': case 'admin_fa_partner_decide':
        require __DIR__ . '/controllers/FieldAgentPartnerController.php';
        break;
    case 'vehicle_photos_get': case 'vehicle_photos_save': case 'admin_vehicle_photos_save':
        require __DIR__ . '/controllers/VehiclePhotosController.php';
        break;
    case 'fa_agent_vehicles': case 'fa_agent_quote': case 'fa_agent_book_ride': case 'fa_agent_bookings':
        require __DIR__ . '/controllers/AgentBookingController.php';
        break;
    case 'sup_meta': case 'sup_ticket_create': case 'sup_my_tickets': case 'sup_ticket_get': case 'sup_ticket_reply': case 'sup_ticket_close': case 'sup_ticket_rate':
        require __DIR__ . '/controllers/SupportController.php';
        break;
    case 'admin_sup_list': case 'admin_sup_get': case 'admin_sup_reply': case 'admin_sup_update': case 'admin_sup_canned_list': case 'admin_sup_canned_save': case 'admin_sup_canned_delete': case 'admin_sup_stats': case 'admin_sup_settings_get': case 'admin_sup_settings_save':
        require __DIR__ . '/controllers/SupportAdminController.php';
        break;
    case 'admin_fa_insights': case 'admin_fa_nudge': case 'admin_fa_digest_list': case 'admin_fa_digest_build': case 'admin_fa_tiers_run':
        require __DIR__ . '/controllers/FieldAgentInsightsController.php';
        break;
    case 'get_service_areas': case 'admin_areas_list': case 'admin_area_save': case 'admin_area_delete': case 'admin_areas_settings_save': case 'get_area_places': case 'admin_area_places': case 'admin_area_place_save': case 'admin_area_place_delete':
        require __DIR__ . '/controllers/ServiceAreaController.php';
        break;
    case 'get_brand_colors': case 'admin_brand_colors_check': case 'admin_brand_colors_save': case 'admin_brand_colors_reset':
        require __DIR__ . '/controllers/BrandColorsController.php';
        break;
    case 'get_display_prefs': case 'save_display_prefs':
        require __DIR__ . '/controllers/DisplayPrefsController.php';
        break;
    case 'nfc_list_courier_orders': case 'nfc_confirm_pickup': case 'nfc_confirm_delivery':
    case 'nfc_driver_status': case 'nfc_start_ride':
        // Service-key gated (EtelID calls these server-to-server after an
        // NFC card scan) - see NfcController.php's own header comment.
        require __DIR__ . '/controllers/NfcController.php';
        break;
    case 'get_items': case 'customer_get_items': {
        $pdo = db();
        etel_ensure_sg_branding_columns($pdo);
        require_once __DIR__ . '/lib/menu_catalog.php';
        etel_ensure_catalog_schema($pdo);
        require_once __DIR__ . '/lib/shop_hours.php';
        etel_hours_ensure_columns($pdo);
        $cat = isset($_GET['category']) ? trim($_GET['category']) : '';
        $sgid = isset($_GET['service_giver_id']) ? intval($_GET['service_giver_id']) : 0;
        $q = isset($_GET['q']) ? trim($_GET['q']) : '';
        $w = "WHERE sg.status = 'verified'"; $p = array();
        $vc = array('food','grocery','pharmacy','laundry','parcel','gift','package','flower');
        if ($cat && in_array($cat, $vc, true)) { $w .= ' AND i.category = ?'; $p[] = $cat; }
        if ($sgid > 0) { $w .= ' AND i.service_giver_id = ?'; $p[] = $sgid; }
        if ($q !== '') { $w .= ' AND (i.name LIKE ? OR sg.business_name LIKE ?)'; $lk='%'.$q.'%'; $p[]=$lk; $p[]=$lk; }
        try {
            // Older installs named a few columns differently (stock_qty, prep_time_min, active, rating, category). Only the ones the
            // database really has are mentioned, so a missing legacy column can no longer make the whole query fail.
            $ic = etel_table_columns($pdo, 'items'); $sc = etel_table_columns($pdo, 'service_givers');
            $co = function ($alias, $names, $have, $tail) { $p = array(); foreach ($names as $n) { if (in_array($n, $have, true)) $p[] = $alias . '.' . $n; } $p[] = $tail; return count($p) > 1 ? 'COALESCE(' . implode(',', $p) . ')' : $tail; };
            // City scope: only shops in the customer's own area. The area comes from ?area=code or from ?lat=&lng=; with neither, nothing is filtered.
            $areaOut = null;
            try {
                require_once __DIR__ . '/lib/service_areas.php';
                if (etel_areas_enforced($pdo)) {
                    $reqArea = null; $acode = isset($_GET['area']) ? trim((string)$_GET['area']) : '';
                    $alat = isset($_GET['lat']) ? floatval($_GET['lat']) : 0; $alng = isset($_GET['lng']) ? floatval($_GET['lng']) : 0;
                    if ($acode !== '') $reqArea = etel_area_by_code($pdo, $acode);
                    elseif ($alat || $alng) {
                        $reqArea = etel_area_for_point($pdo, $alat, $alng);
                        if (!$reqArea) { $chk = etel_area_check_point($pdo, $alat, $alng, 'location'); ok(array('items' => array(), 'count' => 0, 'outside_area' => true, 'message' => $chk['message'], 'message_am' => $chk['message_am'])); }
                    }
                    if ($reqArea) { $aw = etel_area_shop_where($reqArea, $sc, 'sg', etel_areas_list($pdo, true)); if ($aw[0] !== '') { $w .= $aw[0]; $p = array_merge($p, $aw[1]); } $areaOut = $reqArea['code']; }
                }
            } catch (PDOException $e) { /* the area check never blocks the menu */ }
            $x_stock = $co('i', array('stock_quantity', 'stock_qty'), $ic, '100');
            $x_prep = $co('i', array('preparation_time', 'prep_time_min'), $ic, '15');
            $x_avail = $co('i', array('is_available', 'active'), $ic, '1');
            $x_type = $co('sg', array('service_type', 'category'), $sc, "'general'");
            $x_rate = $co('sg', array('average_rating', 'rating'), $sc, '0');
            $st = $pdo->prepare("SELECT i.id,i.name,i.name_am,i.description,i.description_am,i.category,i.price,
                COALESCE(i.original_price,i.price) AS original_price,i.image_url,
                $x_stock AS stock_quantity,
                $x_prep AS preparation_time,
                $x_avail AS is_available, i.quality, i.`portion`, i.menu_section, i.is_popular, i.gallery,
                i.service_giver_id,sg.business_name,COALESCE(sg.zone,'') AS zone,
                $x_type AS service_type,
                $x_rate AS rating,
                COALESCE(sg.logo_url,'') AS logo_url, COALESCE(sg.cover_url,'') AS cover_url,
                COALESCE(sg.is_online,0) AS is_online, sg.opens_at, sg.closes_at, i.sold_out_date,
                (SELECT COALESCE(SUM(oi.quantity),0) FROM order_items oi WHERE oi.item_id=i.id) AS times_ordered
                FROM items i JOIN service_givers sg ON i.service_giver_id=sg.id $w
                ORDER BY rating DESC,i.id DESC LIMIT 200");
            $st->execute($p); $feed = etel_shop_feed_apply($st->fetchAll(), date('H:i'), date('Y-m-d'));
            // Extras the customer can tick ("Mayonnaise +50") and the extra photos for the carousel, attached to each item.
            $xr = etel_item_extras_for($pdo, array_map(function ($f) { return isset($f['id']) ? $f['id'] : 0; }, $feed));
            foreach ($feed as &$fi) {
                $fi['extras'] = isset($xr[(int)$fi['id']]) ? $xr[(int)$fi['id']] : array();
                $g = isset($fi['gallery']) && $fi['gallery'] !== null && $fi['gallery'] !== '' ? json_decode($fi['gallery'], true) : null;
                $fi['gallery'] = is_array($g) ? array_values($g) : array();
            }
            unset($fi);
            ok(array('items'=>$feed,'count'=>count($feed),'area'=>$areaOut));
        } catch(PDOException $e) {
            try {
                $fb=$pdo->prepare("SELECT i.id,i.name,i.description,i.category,i.price,
                    i.price AS original_price,i.image_url,100 AS stock_quantity,
                    15 AS preparation_time,1 AS is_available,i.service_giver_id,
                    sg.business_name,'' AS zone,'general' AS service_type,0 AS rating
                    FROM items i JOIN service_givers sg ON i.service_giver_id=sg.id
                    ORDER BY i.id DESC LIMIT 200");
                $fb->execute(); ok(array('items'=>$fb->fetchAll(),'count'=>$fb->rowCount()));
            } catch(PDOException $e2) { fail_ex($e2, 'Operation failed', 500); }
        }
        break;
    }
    case 'etelid_members_list': {
        $configured_key = etel_env('ETELID_SERVICE_KEY', 'CFG_ETELID_SERVICE_KEY', '');
        if (!$configured_key) fail('Service key not configured on Delivery.', 500);
        $provided = '';
        if (isset($_SERVER['HTTP_X_ETEL_SERVICE_KEY'])) {
            $provided = $_SERVER['HTTP_X_ETEL_SERVICE_KEY'];
        } elseif (function_exists('getallheaders')) {
            $hdrs = getallheaders();
            foreach ($hdrs as $hk => $hv) {
                if (strcasecmp($hk, 'X-Etel-Service-Key') === 0) { $provided = $hv; break; }
            }
        }
        $match = function_exists('hash_equals') ? hash_equals($configured_key, (string)$provided) : ($provided === $configured_key);
        if (!$match) fail('Invalid or missing service key.', 401);
        $pdo = db();
        $limit = isset($_GET['limit']) ? max(1, min(500, (int)$_GET['limit'])) : 200;
        try {
            $rows = $pdo->query('SELECT id, name, phone, role, active, created_at FROM users ORDER BY id DESC LIMIT ' . (int)$limit)->fetchAll();
        } catch (Exception $e) { fail_ex($e, 'Query failed', 500); }
        $courier_by_uid = array();
        try {
            $crows = $pdo->query('SELECT user_id, courier_code, status, rating, total_deliveries FROM couriers')->fetchAll();
            foreach ($crows as $c) { $courier_by_uid[$c['user_id']] = $c; }
        } catch (Exception $e) {}
        $out = array();
        foreach ($rows as $r) {
            $courier = isset($courier_by_uid[$r['id']]) ? $courier_by_uid[$r['id']] : null;
            $out[] = array(
                'id'               => (int)$r['id'],
                'name'             => isset($r['name'])  ? $r['name']  : '',
                'phone'            => isset($r['phone']) ? $r['phone'] : '',
                'email'            => '',
                'role'             => isset($r['role'])  ? $r['role']  : '',
                'status'           => (isset($r['active']) && !$r['active']) ? 'suspended' : 'active',
                'courier_code'     => $courier ? $courier['courier_code']     : '',
                'courier_status'   => $courier ? $courier['status']           : '',
                'rating'           => $courier ? (float)$courier['rating']    : null,
                'total_deliveries' => $courier ? (int)$courier['total_deliveries'] : null,
                'created'          => isset($r['created_at']) ? $r['created_at'] : '',
            );
        }
        ok(array('members' => $out, 'total' => count($out)));
        break;
    }

    case 'etelid_member_detail': {
        $configured_key = etel_env('ETELID_SERVICE_KEY', 'CFG_ETELID_SERVICE_KEY', '');
        if (!$configured_key) fail('Service key not configured on Delivery.', 500);
        $provided = '';
        if (isset($_SERVER['HTTP_X_ETEL_SERVICE_KEY'])) {
            $provided = $_SERVER['HTTP_X_ETEL_SERVICE_KEY'];
        } elseif (function_exists('getallheaders')) {
            $hdrs = getallheaders();
            foreach ($hdrs as $hk => $hv) {
                if (strcasecmp($hk, 'X-Etel-Service-Key') === 0) { $provided = $hv; break; }
            }
        }
        if (!$provided && isset($_GET['key'])) { $provided = $_GET['key']; }
        $match = function_exists('hash_equals') ? hash_equals($configured_key, (string)trim($provided)) : (trim($provided) === $configured_key);
        if (!$match) fail('Invalid or missing service key.', 401);
        $uid = isset($_GET['id']) ? (int)$_GET['id'] : (isset($body['id']) ? (int)$body['id'] : 0);
        if (!$uid) fail('Missing id.', 400);
        $pdo = db();
        try {
            $uq = $pdo->prepare('SELECT id, name, phone, role, active, created_at FROM users WHERE id=?');
            $uq->execute(array($uid));
            $user = $uq->fetch();
            if (!$user) fail('User not found.', 404);
            $orders = $pdo->prepare(
                "SELECT id, order_code, from_zone, to_zone, package_type, fare_total, status, placed_at
                 FROM orders WHERE customer_id=? OR courier_id IN (SELECT id FROM couriers WHERE user_id=?) ORDER BY id DESC LIMIT 15"
            );
            $orders->execute(array($uid, $uid));
            $rides = $pdo->prepare(
                "SELECT id, pickup_address, dropoff_address, distance_km, fare_final, status, rating, created_at
                 FROM rides WHERE passenger_id=? OR driver_id=? ORDER BY id DESC LIMIT 15"
            );
            $rides->execute(array($uid, $uid));
            $courier = null;
            try {
                $c = $pdo->prepare('SELECT courier_code, status, average_rating, total_deliveries, completed_deliveries, total_earnings FROM service_givers WHERE user_id=?');
                $c->execute(array($uid)); $courier = $c->fetch();
            } catch (Exception $e) {}
            if (!$courier) {
                try {
                    $c2 = $pdo->prepare('SELECT courier_code, status, rating, total_deliveries FROM couriers WHERE user_id=?');
                    $c2->execute(array($uid)); $courier = $c2->fetch();
                } catch (Exception $e) {}
            }
            $driver = null;
            try {
                $d = $pdo->prepare('SELECT rating_sum, rating_count, online FROM ride_drivers WHERE user_id=?');
                $d->execute(array($uid)); $driver = $d->fetch();
                if ($driver) {
                    $driver['rating'] = $driver['rating_count'] > 0 ? round($driver['rating_sum'] / $driver['rating_count'], 1) : 0;
                }
            } catch (Exception $e) {}
        } catch (Exception $e) { fail_ex($e, 'Query failed', 500); }
        ok(array(
            'user'    => $user,
            'orders'  => $orders->fetchAll(),
            'rides'   => $rides->fetchAll(),
            'courier' => $courier ?: null,
            'driver'  => $driver  ?: null,
        ));
        break;
    }

    case 'sse_admin_delivery_system_test': {
        $pdo = db();
        require_admin($pdo, 'orders.manage');
        require_once __DIR__ . '/lib/delivery_order_core.php';
        while (ob_get_level()) ob_end_clean();
        header('Content-Type: text/event-stream; charset=utf-8');
        header('Cache-Control: no-cache');
        header('X-Accel-Buffering: no');
        header('Connection: keep-alive');

        $emit = function ($label, $ok, $detail = null) {
            echo 'data: ' . json_encode(array('step' => $label, 'ok' => $ok, 'detail' => $detail)) . "\n\n";
            @ob_flush(); flush();
            usleep(400000);
        };

        // 1. Demo accounts - customer reused from the ride test (same
        // account, one identity), plus a dedicated demo service giver
        // and demo courier.
        $custId = null; $sgUserId = null; $sgId = null; $courierUserId = null; $courierId = null;
        try {
            $s = $pdo->prepare('SELECT id FROM users WHERE phone=?');
            $s->execute(array('0900000001'));
            $row = $s->fetch();
            if ($row) { $custId = $row['id']; }
            else {
                $pdo->prepare("INSERT INTO users (name, phone, role, password_hash, created_at) VALUES ('Demo Customer (System Test)', '0900000001', 'customer', ?, NOW())")
                    ->execute(array(password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT)));
                $custId = $pdo->lastInsertId();
            }
            $s->execute(array('0900000003'));
            $row = $s->fetch();
            if ($row) { $sgUserId = $row['id']; }
            else {
                $pdo->prepare("INSERT INTO users (name, phone, role, password_hash, created_at) VALUES ('Demo Shop Owner (System Test)', '0900000003', 'service_giver', ?, NOW())")
                    ->execute(array(password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT)));
                $sgUserId = $pdo->lastInsertId();
            }
            $s->execute(array('0900000004'));
            $row = $s->fetch();
            if ($row) { $courierUserId = $row['id']; }
            else {
                $pdo->prepare("INSERT INTO users (name, phone, role, password_hash, created_at) VALUES ('Demo Courier (System Test)', '0900000004', 'courier', ?, NOW())")
                    ->execute(array(password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT)));
                $courierUserId = $pdo->lastInsertId();
            }
            $courier = get_or_create_courier_profile($pdo, $courierUserId);
            if (!$courier) throw new Exception('Courier profile could not be created');
            $courierId = $courier['id'];
            $emit('Demo accounts ready', true, "Customer #$custId - Shop owner #$sgUserId - Courier #$courierUserId");
        } catch (Exception $e) {
            $emit('Demo accounts ready', false, $e->getMessage());
            echo "event: close\ndata: {}\n\n"; @ob_flush(); flush(); exit;
        }

        // 2. Demo shop + item - self-healing, reused on every run.
        $itemId = null;
        try {
            $s = $pdo->prepare('SELECT id FROM service_givers WHERE user_id=?');
            $s->execute(array($sgUserId));
            $row = $s->fetch();
            if ($row) { $sgId = $row['id']; }
            else {
                $code = 'SG-TEST' . substr(md5($sgUserId), 0, 4);
                $pdo->prepare("INSERT INTO service_givers (user_id, service_giver_code, business_name, service_type, zone, status, created_at)
                               VALUES (?, ?, 'Demo Shop (System Test)', 'restaurant', 'Mehal Ketema', 'active', NOW())")
                    ->execute(array($sgUserId, $code));
                $sgId = $pdo->lastInsertId();
            }
            $s = $pdo->prepare('SELECT id FROM items WHERE service_giver_id=? AND item_code=?');
            $s->execute(array($sgId, 'DEMO-ITEM-001'));
            $row = $s->fetch();
            if ($row) { $itemId = $row['id']; }
            else {
                $pdo->prepare("INSERT INTO items (service_giver_id, item_code, name, category, price, stock_quantity, is_available)
                               VALUES (?, 'DEMO-ITEM-001', 'Demo Test Item', 'food', 85.00, 999, 1)")
                    ->execute(array($sgId));
                $itemId = $pdo->lastInsertId();
            }
            $emit('Demo shop + item ready', true, "Shop #$sgId (Mehal Ketema) - Item #$itemId, ETB 85.00");
        } catch (Exception $e) {
            $emit('Demo shop + item ready', false, $e->getMessage());
            echo "event: close\ndata: {}\n\n"; @ob_flush(); flush(); exit;
        }

        // 3. Create the order through the REAL shared function - same
        // code path a genuine customer order goes through, not a hand-
        // rolled INSERT that could silently drift from the real schema.
        $orderId = null; $orderResult = null;
        try {
            $custRow = array('id' => $custId, 'role' => 'customer', 'name' => 'Demo Customer (System Test)');
            $orderResult = delivery_execute_order_creation($pdo, $custRow, array(
                'items' => array(array('item_id' => $itemId, 'quantity' => 2)),
                'to_zone' => 'Tabor',
                'recipient_name' => 'Demo Recipient',
                'recipient_phone' => '0911223344',
                'notes' => '[SYSTEM TEST] auto-generated order',
                'payment_method' => 'cash',
                'delivery_tier' => 'moto',
            ));
            $orderId = $orderResult['order_id'];
            $emit('Order created', true, 'Order #' . $orderId . ' - 2x Demo Test Item - Total ETB ' . $orderResult['total']);
        } catch (Exception $e) {
            $emit('Order created', false, $e->getMessage());
            echo "event: close\ndata: {}\n\n"; @ob_flush(); flush(); exit;
        }

        try {
            $pdo->prepare('UPDATE orders SET courier_id=?, status="assigned" WHERE id=?')->execute(array($courierId, $orderId));
            $pdo->prepare('UPDATE order_assignments SET status="assigned" WHERE order_id=?')->execute(array($orderId));
            $emit('Courier accepted', true, "Demo Courier #$courierId assigned to order #$orderId");
        } catch (Exception $e) { $emit('Courier accepted', false, $e->getMessage()); }

        try {
            $pdo->prepare('UPDATE orders SET status="picked_up" WHERE id=?')->execute(array($orderId));
            $pdo->prepare('UPDATE order_assignments SET status="picked_up" WHERE order_id=?')->execute(array($orderId));
            $emit('Picked up from shop', true, 'Demo Shop confirmed handoff to courier');
        } catch (Exception $e) { $emit('Picked up from shop', false, $e->getMessage()); }

        try {
            $pdo->prepare('UPDATE orders SET status="in_transit" WHERE id=?')->execute(array($orderId));
            $emit('In transit', true, 'Courier en route to ' . 'Tabor');
        } catch (Exception $e) { $emit('In transit', false, $e->getMessage()); }

        try {
            $pdo->prepare('UPDATE orders SET status="delivered", delivered_at=NOW() WHERE id=?')->execute(array($orderId));
            $pdo->prepare('UPDATE order_assignments SET status="delivered" WHERE order_id=?')->execute(array($orderId));
            $emit('Delivered', true, 'Order #' . $orderId . ' marked delivered, ETB ' . $orderResult['total'] . ' (' . $orderResult['payment_method'] . ')');
        } catch (Exception $e) { $emit('Delivered', false, $e->getMessage()); }

        try {
            $pdo->prepare('DELETE FROM order_items WHERE order_id=?')->execute(array($orderId));
            $pdo->prepare('DELETE FROM order_assignments WHERE order_id=?')->execute(array($orderId));
            $pdo->prepare('DELETE FROM orders WHERE id=?')->execute(array($orderId));
            $emit('Test data cleaned up', true, "Order #$orderId and its line items removed - won't appear in real stats or revenue");
        } catch (Exception $e) { $emit('Test data cleaned up', false, $e->getMessage()); }

        echo 'data: ' . json_encode(array('final' => true)) . "\n\n";
        echo "event: close\ndata: {}\n\n";
        @ob_flush(); flush(); exit;
    }

    case 'sse_admin_system_test': {
        $pdo = db();
        require_admin($pdo, 'rides.manage');
        require_once __DIR__ . '/lib/ride_fare.php';
        rides_ensure_wait_columns($pdo);
        rides_ensure_goal_tiers_table($pdo);
        while (ob_get_level()) ob_end_clean();
        header('Content-Type: text/event-stream; charset=utf-8');
        header('Cache-Control: no-cache');
        header('X-Accel-Buffering: no');
        header('Connection: keep-alive');

        $emit = function ($label, $ok, $detail = null) {
            echo 'data: ' . json_encode(array('step' => $label, 'ok' => $ok, 'detail' => $detail)) . "\n\n";
            @ob_flush(); flush();
            usleep(400000); // small pacing so each step is actually visible landing, not a single instant flash
        };

        $custId = null; $drvId = null;
        try {
            $s = $pdo->prepare('SELECT id FROM users WHERE phone=?');
            $s->execute(array('0900000001'));
            $row = $s->fetch();
            if ($row) { $custId = $row['id']; }
            else {
                $pdo->prepare("INSERT INTO users (name, phone, role, password_hash, created_at) VALUES ('Demo Customer (System Test)', '0900000001', 'customer', ?, NOW())")
                    ->execute(array(password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT)));
                $custId = $pdo->lastInsertId();
            }
            $s->execute(array('0900000002'));
            $row = $s->fetch();
            if ($row) { $drvId = $row['id']; }
            else {
                $pdo->prepare("INSERT INTO users (name, phone, role, password_hash, created_at) VALUES ('Demo Driver (System Test)', '0900000002', 'driver', ?, NOW())")
                    ->execute(array(password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT)));
                $drvId = $pdo->lastInsertId();
            }
            $pdo->prepare("INSERT INTO ride_drivers (user_id, online, vehicle_type, vehicle_plate, vehicle_make, vehicle_color, last_seen)
                           VALUES (?, 1, 'bajaj', 'DEMO-001', 'Demo Bajaj', 'Gold', NOW())
                           ON DUPLICATE KEY UPDATE online=1, last_seen=NOW()")
                ->execute(array($drvId));
            $emit('Demo accounts ready', true, "Customer #$custId - Driver #$drvId");
        } catch (Exception $e) {
            $emit('Demo accounts ready', false, $e->getMessage());
            echo "event: close\ndata: {}\n\n"; @ob_flush(); flush(); exit;
        }

        $rideId = null;
        $plat = 7.0500; $plng = 38.4700; $dlat = 7.0650; $dlng = 38.4850;
        try {
            $pdo->prepare("INSERT INTO rides
                    (passenger_id, pickup_lat, pickup_lng, dropoff_lat, dropoff_lng,
                     pickup_address, dropoff_address, distance_km, fare_estimate, fare_final,
                     payment_method, status, open_trip, vehicle_type, expires_at, created_at)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?, 'searching', 1, 'bajaj', DATE_ADD(NOW(), INTERVAL 10 MINUTE), NOW())")
                ->execute(array($custId, $plat, $plng, $dlat, $dlng,
                    '[SYSTEM TEST] Pickup', '[SYSTEM TEST] Dropoff', 3.0, 150, 150, 'cash'));
            $rideId = $pdo->lastInsertId();
            $emit('Booking created', true, "Ride #$rideId - open trip - Bajaj");
        } catch (Exception $e) {
            $emit('Booking created', false, $e->getMessage());
            echo "event: close\ndata: {}\n\n"; @ob_flush(); flush(); exit;
        }

        try {
            $pdo->prepare("UPDATE rides SET status='accepted', driver_id=?, assigned_at=NOW() WHERE id=?")->execute(array($drvId, $rideId));
            $emit('Driver accepted', true, "Demo Driver #$drvId assigned to ride #$rideId");
        } catch (Exception $e) { $emit('Driver accepted', false, $e->getMessage()); }

        try {
            $pdo->prepare("UPDATE rides SET status='in_progress', started_at=NOW(), traveled_km=0, last_lat=?, last_lng=? WHERE id=?")
                ->execute(array($plat, $plng, $rideId));
            $emit('Trip started', true, 'GPS meter reset to 0.00 km');
        } catch (Exception $e) { $emit('Trip started', false, $e->getMessage()); }

        try {
            $pdo->prepare("UPDATE rides SET traveled_km=3.2, last_lat=?, last_lng=? WHERE id=?")->execute(array($dlat, $dlng, $rideId));
            $emit('GPS movement simulated', true, '3.20 km traveled (simulated, not real driving)');
        } catch (Exception $e) { $emit('GPS movement simulated', false, $e->getMessage()); }

        try {
            $pdo->prepare("UPDATE rides SET wait_active=1, wait_started_at=DATE_SUB(NOW(), INTERVAL 5 MINUTE) WHERE id=?")->execute(array($rideId));
            $pdo->prepare("UPDATE rides SET wait_active=0, wait_started_at=NULL, wait_seconds_total=300 WHERE id=?")->execute(array($rideId));
            $emit('Waiting fee simulated', true, '5 minutes (300s) recorded, same as a real Start/Stop Waiting cycle');
        } catch (Exception $e) { $emit('Waiting fee simulated', false, $e->getMessage()); }

        $breakdown = null;
        try {
            $fareCalc = rides_calc_fare($pdo, 3.2, 'bajaj', true, 5.0);
            $breakdown = rides_fare_breakdown_for_ui($fareCalc);
            $pdo->prepare("UPDATE rides SET status='arrived', arrived_at=NOW(), fare_final=? WHERE id=?")
                ->execute(array($fareCalc['fare'], $rideId));
            $emit('Arrival + fare calculated', true,
                'Base ETB ' . $breakdown['fare_base'] . ' + Distance ETB ' . $breakdown['fare_distance'] .
                ' + Wait ETB ' . $breakdown['fare_wait'] .
                ($breakdown['fare_surge_etb'] > 0 ? ' + Surge ETB ' . $breakdown['fare_surge_etb'] : '') .
                ' = ETB ' . $breakdown['fare_total']);
        } catch (Exception $e) { $emit('Arrival + fare calculated', false, $e->getMessage()); }

        try {
            $pdo->prepare("UPDATE rides SET status='completed', completed_at=NOW(), fare_paid=fare_final WHERE id=?")->execute(array($rideId));
            $emit('Payment confirmed', true, 'Ride marked completed, same as the customer tapping confirm');
        } catch (Exception $e) { $emit('Payment confirmed', false, $e->getMessage()); }

        try {
            $pdo->prepare("DELETE FROM rides WHERE id=?")->execute(array($rideId));
            $emit('Test data cleaned up', true, "Ride #$rideId removed - won't appear in real stats or revenue");
        } catch (Exception $e) { $emit('Test data cleaned up', false, $e->getMessage()); }

        echo 'data: ' . json_encode(array('final' => true, 'fare_breakdown' => $breakdown)) . "\n\n";
        echo "event: close\ndata: {}\n\n";
        @ob_flush(); flush(); exit;
    }

    case 'sse_ride_status': {
        $u   = require_auth(db());
        $rid = isset($_GET['id']) ? intval($_GET['id']) : 0;
        if (!$rid) fail('id required');
        $pdo = db();
        require_once __DIR__ . '/lib/ride_fare.php'; // not loaded on this code path otherwise - needed for rides_calc_fare()
        rides_ensure_wait_columns($pdo);
        $chk = $pdo->prepare('SELECT id FROM rides WHERE id=? AND passenger_id=? LIMIT 1');
        $chk->execute(array($rid, $u['id']));
        if (!$chk->fetch()) fail('Ride not found', 404);
        while (ob_get_level()) ob_end_clean();
        header('Content-Type: text/event-stream; charset=utf-8');
        header('Cache-Control: no-cache');
        header('X-Accel-Buffering: no');
        header('Connection: keep-alive');
        $once  = !empty($_GET['once']);
        $ticks = 0;
        while ($ticks < 150) {
            if (connection_aborted()) break;
            try {
                $s = $pdo->prepare('SELECT r.status, r.fare_estimate, r.fare_final, r.traveled_km, r.open_trip,
                    r.pickup_address, r.dropoff_address, r.wait_active, r.wait_started_at, r.wait_seconds_total,
                    rd.lat AS dlat, rd.lng AS dlng, u.name AS dname, u.phone AS dphone,
                    rd.vehicle_type, rd.vehicle_make, rd.vehicle_color, rd.vehicle_plate,
                    rd.selfie_url, IF(rd.lat IS NULL, NULL, TIMESTAMPDIFF(SECOND, rd.last_seen, NOW())) AS driver_position_age,
                    CASE WHEN rd.rating_count > 0 THEN ROUND(rd.rating_sum/rd.rating_count,1) ELSE 0 END AS drating
                    FROM rides r
                    LEFT JOIN ride_drivers rd ON rd.user_id=r.driver_id
                    LEFT JOIN users u ON u.id=r.driver_id
                    WHERE r.id=?');
                $s->execute(array($rid));
                $row = $s->fetch();
            } catch (Exception $e) { break; }
            if ($row && $row['status'] === 'searching') {
                require_once __DIR__ . '/lib/ride_offer.php';
                rides_offer_escalate($pdo, $rid);   // wakes the wider wave of drivers once the ride has waited a wave length
            }
            if ($row) {
                /* Same live-meter fix as the other ride-status endpoints -
                   prefer an actual GPS-distance-based fare over the static
                   pre-trip estimate whenever the trip is genuinely metered
                   and in progress, so the customer's live-tracking screen
                   doesn't show 30+ ETB "for free" before the driver moves.
                   wait_etb/wait_active/wait_minutes are broadcast the same
                   way for every in-progress ride (not just open-trip ones)
                   so a waiting-fee charge the driver starts is visible on
                   the customer's screen within seconds, not just at the
                   final bill - the "both interfaces, for evidence" part. */
                $liveFare = null;
                $breakdown = array('fare_base'=>0,'fare_distance'=>0,'fare_wait'=>0,'fare_subtotal'=>0,'fare_surge_mult'=>1.0,'fare_surge_etb'=>0,'fare_total'=>0);
                $waitMinutes = $row['status'] === 'in_progress' ? rides_current_wait_minutes($row) : 0;
                $vtype = !empty($row['vehicle_type']) ? $row['vehicle_type'] : 'bajaj';
                if ($row['status'] === 'in_progress') {
                    try {
                        $isOpenTrip = intval($row['open_trip']) === 1;
                        $liveFare = rides_calc_fare($pdo, floatval($row['traveled_km']), $vtype, $isOpenTrip, $waitMinutes);
                        $breakdown = rides_fare_breakdown_for_ui($liveFare);
                    } catch (Exception $e) { /* fall through to the old fare fields below */ }
                }
                echo 'data: ' . json_encode(array_merge(array(
                    'status'        => $row['status'],
                    'driver_lat'    => $row['dlat'] ? floatval($row['dlat']) : null,
                    'driver_lng'    => $row['dlng'] ? floatval($row['dlng']) : null,
                    'driver_position_age' => $row['driver_position_age'] === null ? null : intval($row['driver_position_age']),
                    'driver_name'   => $row['dname'],
                    'driver_phone'  => $row['dphone'],
                    'driver_photo'  => $row['selfie_url'] ?: null,
                    'driver_rating' => floatval($row['drating']),
                    'vehicle_type'  => $row['vehicle_type'],
                    'vehicle_plate' => $row['vehicle_plate'],
                    'pickup_address'  => $row['pickup_address'],
                    'dropoff_address' => $row['dropoff_address'],
                    'traveled_km'   => round(floatval($row['traveled_km']), 2),
                    'wait_active'   => (bool) $row['wait_active'],
                    'wait_minutes'  => round($waitMinutes, 2),
                    'fare'          => $liveFare !== null ? $liveFare['fare'] : floatval($row['fare_final'] ?: $row['fare_estimate']),
                    'surge'         => $liveFare !== null ? $liveFare['surge'] : false,
                ), $breakdown)) . "\n\n";
                if (in_array($row['status'], array('completed','cancelled'), true)) break;
            }
            if ($once) {   // polling client (js/etel-sse-poll.js): one answer, then free the PHP worker and the DB connection
                if ($row && in_array($row['status'], array('completed','cancelled'), true)) echo "event: close\ndata: {}\n\n";
                @ob_flush(); flush(); exit;
            }
            @ob_flush(); flush(); sleep(2); $ticks++;
        }
        echo "event: close\ndata: {}\n\n";
        @ob_flush(); flush(); exit;
    }

    case 'sse_driver_stream': {
        $u      = require_auth(db());
        $pdo    = db();
        $radius = isset($_GET['radius_km']) ? floatval($_GET['radius_km']) : 8;
        if ($radius <= 0 || $radius > 50) $radius = 8;
        /* BUG FIX: this SSE stream is a second, separate implementation of
           "get nearby requests" (RideController.php's driver_get_nearby_requests
           is the other one, used only as a polling fallback if SSE fails) -
           and it never got the vehicle-type filter that endpoint has. Since
           SSE is the PRIMARY channel drivers actually use, every online
           driver was seeing every searching ride regardless of vehicle
           type - a Bajaj driver saw Car/Qute/Minibus requests too. Fetches
           the driver's own vehicle_type fresh every tick (see inside the
           loop below) and filters the query by it, same logic as the
           polling endpoint. */
        while (ob_get_level()) ob_end_clean();
        header('Content-Type: text/event-stream; charset=utf-8');
        header('Cache-Control: no-cache');
        header('X-Accel-Buffering: no');
        header('Connection: keep-alive');
        $once  = !empty($_GET['once']);
        $ticks = 0;
        while ($ticks < 300) {
            if (connection_aborted()) break;
            try {
                $pdo->exec("UPDATE rides SET status='cancelled', cancelled_at=NOW()
                            WHERE status='searching' AND expires_at IS NOT NULL AND expires_at < NOW()");
                /* STALE-VTYPE FIX: vehicle_type used to be fetched once before
                   the loop and held for the connection's full 15-minute
                   lifetime - so a driver's vehicle_type getting corrected
                   mid-connection (a DB fix, an admin-approved vehicle change)
                   had no effect until that SSE connection happened to die and
                   reopen. Needs to be re-read every tick to fix that - but
                   NOT as a separate query. This loop already runs on a shared-
                   hosting connection budget tight enough that one extra
                   query/tick previously caused a full reconnect-storm outage
                   (every tick erroring, EventSource retrying instantly,
                   compounding the same connection pressure that caused it).
                   Piggyback vehicle_type onto the $dp driver-lookup query
                   below instead, which already runs every tick anyway - zero
                   added round-trips, still always fresh. */
                /* Reverted from calling the full rides_get_active_for_driver()
                   here (which does a live fare recompute via rides_calc_fare)
                   back to a light, purpose-built query. This SSE loop holds
                   one DB connection open for up to 15 minutes per online
                   driver (300 ticks x 3s) - the heavier per-tick query was
                   almost certainly what pushed shared hosting's low MySQL
                   connection/query limits over the edge under just a couple
                   of concurrent drivers, causing multi-second-to-30s+ query
                   latency and cascading 500s across completely unrelated
                   requests (the admin panel, other drivers' polling) that
                   were simply waiting for a DB connection slot. Keeps the
                   passenger_name/passenger_phone field-name fix (the actual
                   bug this was chasing) and adds back coordinates that the
                   original narrow query dropped, but does NOT recompute the
                   live fare/breakdown on every tick - that's still correctly
                   handled by driver_get_profile's polling (RideController.php),
                   which runs far less often and doesn't hold a connection
                   open between calls.
                   NOTE: does NOT select r.ride_code - this column doesn't
                   exist on this table's actual live schema (confirmed via a
                   1054 Unknown column error that was silently swallowed by
                   the catch block below and surfaced as a bare {"error":"db"}
                   on every single tick, for as long as this line existed).
                   RideController.php treats ride/tracking-code columns as
                   optional/schema-variable elsewhere (checks ride_code,
                   request_code, code, tracking_code, order_code via SHOW
                   COLUMNS before ever relying on one) - this query should
                   follow the same rule rather than hardcoding one. */
                $ar = $pdo->prepare("SELECT r.id, r.status, r.pickup_address, r.dropoff_address,
                    r.pickup_lat, r.pickup_lng, r.dropoff_lat, r.dropoff_lng, r.open_trip,
                    r.distance_km, r.fare_final, r.payment_method, u.name AS passenger_name, u.phone AS passenger_phone
                    FROM rides r JOIN users u ON u.id=r.passenger_id
                    WHERE r.driver_id=? AND r.status IN ('accepted','in_progress','arrived') LIMIT 1");
                $ar->execute(array($u['id']));
                $active = $ar->fetch();
                if ($active && $active['status'] === 'in_progress') { require_once __DIR__ . '/lib/ride_still.php'; $active = array_merge($active, etel_ride_still_state($pdo, $active['id'])); }
                if ($active && $active['status'] === 'arrived') { require_once __DIR__ . '/lib/ride_trip_extra.php'; $active = array_merge($active, etel_trip_extra($pdo, $active['id'])); }   // cash_due: what "Cash received" settles
                $dp = $pdo->prepare('SELECT lat, lng, vehicle_type FROM ride_drivers WHERE user_id=?');
                $dp->execute(array($u['id']));
                $driver = $dp->fetch();
                $myVtype = ($driver && !empty($driver['vehicle_type'])) ? $driver['vehicle_type'] : 'bajaj';
                require_once __DIR__ . '/lib/ride_fare.php';
                rides_ensure_exclusions_table($pdo);
                require_once __DIR__ . '/lib/ride_offer.php';
                require_once __DIR__ . '/lib/ride_price_offer.php';
                rides_offer_price_ensure($pdo);   // adds rider_offer / agreed_fare / the counter table once (marker file)
                $nr = $pdo->prepare('SELECT r.id, r.pickup_lat, r.pickup_lng, r.pickup_address,
                    r.dropoff_address, r.distance_km, r.fare_final, r.rider_offer, r.fare_estimate, r.expires_at,
                    (SELECT c.price FROM ride_counter_offers c WHERE c.ride_id = r.id AND c.driver_id = ? AND c.status = \'pending\') AS my_counter,
                    TIMESTAMPDIFF(SECOND, r.created_at, NOW()) AS age_s,
                    u.name AS pname FROM rides r JOIN users u ON u.id=r.passenger_id
                    WHERE r.status=\'searching\' AND r.passenger_id!=?
                          AND (LOWER(r.vehicle_type) = LOWER(?) OR r.vehicle_type IS NULL)
                          AND NOT EXISTS (SELECT 1 FROM ride_driver_exclusions x WHERE x.ride_id = r.id AND x.driver_id = ?)
                    ORDER BY r.id DESC LIMIT 20');
                $nr->execute(array($u['id'], $u['id'], $myVtype, $u['id']));
                $requests = $nr->fetchAll();

                $nearby = array();
                foreach ($requests as $r) {
                    if ($driver && $driver['lat'] && isset($r['pickup_lat']) && $r['pickup_lat']) {
                        $dkm = 6371 * acos(min(1.0, cos(deg2rad(floatval($driver['lat'])))
                            * cos(deg2rad(floatval($r['pickup_lat'])))
                            * cos(deg2rad(floatval($r['pickup_lng'])) - deg2rad(floatval($driver['lng'])))
                            + sin(deg2rad(floatval($driver['lat']))) * sin(deg2rad(floatval($r['pickup_lat'])))));
                        if ($dkm > $radius) continue;
                        $r['distance_from_driver_km'] = round($dkm, 2);
                    }
                    if (floatval($r['rider_offer']) > 0) {   // the most a driver may ask for this trip (price offers)
                        $ob = rides_offer_bounds($pdo, floatval($r['fare_estimate']) > 0 ? $r['fare_estimate'] : $r['fare_final']);
                        $r['offer_max'] = $ob['max'];
                    }
                    $nearby[] = $r;
                }
                // Offer waves, same as driver_get_nearby_requests (lib/ride_offer.php).
                if ($driver) $nearby = rides_offer_filter($pdo, $u['id'], $driver['lat'], $driver['lng'], $myVtype, $nearby);
                // Nearest pickup first, same as driver_get_nearby_requests.
                usort($nearby, function ($a, $b) {
                    $da = isset($a['distance_from_driver_km']) ? $a['distance_from_driver_km'] : 0;
                    $db = isset($b['distance_from_driver_km']) ? $b['distance_from_driver_km'] : 0;
                    if ($da == $db) return intval($b['id']) - intval($a['id']);
                    return ($da < $db) ? -1 : 1;
                });
                echo 'data: ' . json_encode(array('requests'=>$nearby,'active_ride'=>$active?:null)) . "\n\n";
            } catch (Exception $e) {
                /* Previously just {"error":"db"} with no detail - made a real
                   exception (e.g. a connection-limit error under load) totally
                   indistinguishable from "no requests right now" on the wire,
                   and impossible to diagnose without server-side log access.
                   Message is safe to expose here: this is an authenticated
                   driver's own stream, not a public endpoint. */
                echo 'data: ' . json_encode(array('error'=>'db','detail'=>$e->getMessage())) . "\n\n";
            }
            if ($once) { @ob_flush(); flush(); exit; }   // polling client (js/etel-sse-poll.js): one answer, then free the worker
            @ob_flush(); flush(); sleep(3); $ticks++;
        }
        echo "event: close\ndata: {}\n\n";
        @ob_flush(); flush(); exit;
    }

    /*
       PASSWORD RESET  3-step OTP flow (restored from the orphaned
       backups/2026-06-27_185609_api_r3.php draft, which was never wired
       into boot.php and had a schema bug - it updated a `password` column
       that doesn't exist; the live schema uses `password_hash`).

       Step 1: reset_request (alias: send_reset_otp)  { phone, channel? }
       Step 2: reset_verify  (alias: verify_reset_otp) { phone, otp } -> reset_token
       Step 3: reset_password { phone, new_password, and EITHER reset_token
                                (from step 2) OR otp again }

       reset_password accepts either credential because the two frontend
       flows in this codebase built the same feature independently before
       this was noticed: login.html's actually-wired-up "Forgot password?"
       button re-submits the raw OTP at the final step and never reads
       reset_token, while js/login.js (unreachable dead code as of this
       session - see the removal note there) was written against a
       reset_token-only contract. Rather than pick one and silently break
       whichever UI isn't in front of you right now, this endpoint checks
       whichever credential was actually sent.

       OTP channel, first configured wins: Telegram (TG_BOT_TOKEN) ->
       WhatsApp via CallMeBot (WA_APIKEY/WA_PHONE) -> SMS via Africa's
       Talking (AT_API_KEY) -> dev fallback (OTP returned in the response,
       only when no channel is configured  never in addition to one).
    */
    case 'reset_request': case 'send_reset_otp': {
        $phone = isset($body['phone']) ? preg_replace('/\s+/', '', trim($body['phone'])) : '';
        if (!$phone) fail('Phone number required');
        $phoneCheck = etel_validate_phone($phone);
        if ($phoneCheck === false) fail('Enter a valid phone number', 400);

        $pdo = db();

        if (!etel_find_user_by_phone($pdo, $phone, 'id,phone')) {
            // Same response either way  don't let this endpoint be used to
            // enumerate which phone numbers have accounts.
            ok(array('sent' => true, 'message' => 'If this number is registered, an OTP has been sent.'));
        }

        $rl = $pdo->prepare(
            'SELECT COUNT(*) FROM password_resets WHERE phone=? AND created_at > NOW() - INTERVAL 15 MINUTE'
        );
        $rl->execute(array($phone));
        if ((int)$rl->fetchColumn() >= 3) {
            fail('Too many reset requests. Please wait 15 minutes and try again.', 429);
        }

        $otp      = str_pad((string)random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
        $otp_hash = hash('sha256', $otp);
        $expires  = date('Y-m-d H:i:s', time() + 600);

        $pdo->prepare('UPDATE password_resets SET used=1 WHERE phone=? AND used=0')
            ->execute(array($phone));
        $pdo->prepare('INSERT INTO password_resets (phone, otp_hash, expires_at) VALUES (?, ?, ?)')
            ->execute(array($phone, $otp_hash, $expires));

        $otp_msg  = "ETEL Delivery OTP: $otp\nPassword reset code - valid 10 minutes.\nDo not share this code.";
        $sent_via = '';

        // Channel 1: Telegram bot (free) - reuses the EtelID master table for
        // chat_id lookup when reachable, same convention as etel_pay_bridge.php.
        $tg_token = etel_env('TG_BOT_TOKEN', 'CFG_TG_BOT_TOKEN', '');
        if ($tg_token && !$sent_via) {
            $tg_chat_id = '';
            if (!function_exists('etelid_bridge_db')) {
                @require_once __DIR__ . '/etelid_bridge.php';
            }
            if (function_exists('etelid_bridge_db')) {
                try {
                    $eid_cfg = etelid_bridge_db();
                    if ($eid_cfg) {
                        $tq = $eid_cfg->prepare(
                            "SELECT tg_chat_id FROM Etelid_etelid_members
                             WHERE REPLACE(REPLACE(REPLACE(phone,'+',''),' ',''),'-','')
                                 = REPLACE(REPLACE(REPLACE(?,'+',''),' ',''),'-','') LIMIT 1"
                        );
                        $tq->execute(array($phone));
                        $trow = $tq->fetch(PDO::FETCH_ASSOC);
                        if ($trow && !empty($trow['tg_chat_id'])) $tg_chat_id = $trow['tg_chat_id'];
                    }
                } catch (Exception $e) { /* EtelID master not reachable  fall through */ }
            }
            if (!$tg_chat_id) {
                try {
                    $tq = $pdo->prepare('SELECT chat_id FROM tg_chat_ids WHERE phone=? LIMIT 1');
                    $tq->execute(array($phone));
                    $trow = $tq->fetch();
                    if ($trow && !empty($trow['chat_id'])) $tg_chat_id = $trow['chat_id'];
                } catch (Exception $e) { /* table may not exist yet */ }
            }
            if ($tg_chat_id) {
                $ch = curl_init('https://api.telegram.org/bot' . $tg_token . '/sendMessage');
                curl_setopt_array($ch, array(
                    CURLOPT_POST           => true,
                    CURLOPT_POSTFIELDS     => json_encode(array('chat_id' => $tg_chat_id, 'text' => $otp_msg)),
                    CURLOPT_RETURNTRANSFER => true,
                    CURLOPT_TIMEOUT        => 8,
                    CURLOPT_HTTPHEADER     => array('Content-Type: application/json'),
                ));
                $resp = curl_exec($ch); curl_close($ch);
                $tg_resp = $resp ? @json_decode($resp, true) : null;
                if ($tg_resp && !empty($tg_resp['ok'])) $sent_via = 'telegram';
            }
        }

        // Channel 2: WhatsApp via CallMeBot (free tier, sends to one linked number)
        $wa_key   = etel_env('WA_APIKEY', 'CFG_WA_APIKEY', '');
        $wa_phone = etel_env('WA_PHONE',  'CFG_WA_PHONE',  '');
        if ($wa_key && $wa_phone && !$sent_via) {
            $wa_text = urlencode('ETEL OTP for ' . $phone . ': ' . $otp . ' (10 min)');
            $ch = curl_init('https://api.callmebot.com/whatsapp.php?phone=' . urlencode($wa_phone)
                . '&text=' . $wa_text . '&apikey=' . urlencode($wa_key));
            curl_setopt_array($ch, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8));
            $resp = curl_exec($ch); curl_close($ch);
            if ($resp && stripos($resp, 'Message queued') !== false) $sent_via = 'whatsapp';
        }

        // Channel 2b: SMS via SMSEthiopia (SMSET_API_KEY in api/.env)
        if (!$sent_via) {
            require_once __DIR__ . '/lib/sms_send.php';
            if (etel_sms_send_smsethiopia($phone, $otp_msg) === 'sent') $sent_via = 'sms';
        }

        // Channel 3: SMS via Africa's Talking (paid)
        $at_key  = etel_env('AT_API_KEY',  'CFG_AT_API_KEY',  '');
        $at_user = etel_env('AT_USERNAME', 'CFG_AT_USERNAME', 'sandbox');
        if ($at_key && $at_key !== 'your_at_api_key' && !$sent_via) {
            $ch = curl_init('https://api.africastalking.com/version1/messaging');
            curl_setopt_array($ch, array(
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_POST           => true,
                CURLOPT_TIMEOUT        => 10,
                CURLOPT_HTTPHEADER     => array(
                    'apiKey: ' . $at_key, 'Accept: application/json',
                    'Content-Type: application/x-www-form-urlencoded',
                ),
                CURLOPT_POSTFIELDS => http_build_query(array(
                    'username' => $at_user, 'to' => $phone, 'message' => $otp_msg, 'from' => 'ETEL',
                )),
            ));
            $resp    = curl_exec($ch); curl_close($ch);
            $at_resp = $resp ? @json_decode($resp, true) : null;
            if ($at_resp && isset($at_resp['SMSMessageData']['Recipients'][0]['status'])
                && $at_resp['SMSMessageData']['Recipients'][0]['status'] === 'Success') {
                $sent_via = 'sms';
            }
        }

        // Dev fallback: only reveal the OTP in the response when NO real
        // channel could deliver it, and only log it server-side otherwise.
        if (!$sent_via) {
            error_log('[ETEL OTP] phone=' . $phone . ' otp=' . $otp . ' (no channel configured)');
        }

        ok(array(
            'sent'    => true,
            'channel' => $sent_via ?: 'none',
            'message' => $sent_via
                ? 'OTP sent via ' . $sent_via . '. Check your messages.'
                : 'Could not send OTP via SMS/Telegram/WhatsApp. Please contact support.',
            'dev_otp' => (!$sent_via && (etel_env('APP_ENV', 'CFG_APP_ENV', 'production') !== 'production')) ? $otp : null,
        ));
        break;
    }

    case 'reset_verify': case 'verify_reset_otp': {
        $phone = isset($body['phone']) ? preg_replace('/\s+/', '', trim($body['phone'])) : '';
        $otp   = isset($body['otp'])   ? preg_replace('/\D/', '', trim($body['otp']))    : '';
        if (!$phone || !$otp) fail('Phone and OTP required');
        if (strlen($otp) !== 6) fail('OTP must be 6 digits');

        $pdo = db();
        rate_limit_account_check($pdo, 'reset_otp:' . $phone, 30, 3600, 3600);
        // Spend one of the code's 5 guesses BEFORE comparing, in a single atomic UPDATE.
        // Counting after the comparison let parallel requests all test the code before any
        // of them was counted, so the 5-guess cap could be exceeded. A correct code gets its
        // guess refunded below, so the normal verify -> reset_password flow is unaffected.
        $spend = $pdo->prepare(
            'UPDATE password_resets SET attempts = attempts + 1
             WHERE phone=? AND used=0 AND expires_at > NOW() AND attempts < 5 ORDER BY id DESC LIMIT 1'
        );
        $spend->execute(array($phone));
        $s = $pdo->prepare(
            'SELECT id, otp_hash, attempts FROM password_resets
             WHERE phone=? AND used=0 AND expires_at > NOW() ORDER BY id DESC LIMIT 1'
        );
        $s->execute(array($phone));
        $row = $s->fetch();
        if (!$row) fail('OTP expired or not found. Please request a new one.');

        if ($spend->rowCount() < 1) {
            $pdo->prepare('UPDATE password_resets SET used=1 WHERE id=?')->execute(array($row['id']));
            fail('Too many wrong attempts. Please request a new OTP.');
        }

        if (!hash_equals($row['otp_hash'], hash('sha256', $otp))) {
            rate_limit_account_fail($pdo, 'reset_otp:' . $phone);
            $left = 5 - (int)$row['attempts'];
            fail('Incorrect OTP. ' . max(0, $left) . ' attempt(s) remaining.');
        }
        $pdo->prepare('UPDATE password_resets SET attempts = attempts - 1 WHERE id=? AND attempts > 0')->execute(array($row['id']));

        // This step is intentionally read-only (no `used` flag set, no
        // rotation of otp_hash): the two frontends in this codebase reach
        // the final reset_password step differently - one resends the raw
        // OTP, the other is written to carry a reset_token forward instead
        // - so the actual OTP has to still be independently verifiable at
        // that step. reset_password is the single place the OTP row is
        // actually consumed (used=1).
        $reset_token = hash('sha256', 'RESET:' . $row['id'] . ':' . $row['otp_hash']);
        ok(array('reset_token' => $reset_token, 'verified' => true,
                 'message' => 'OTP verified. You may now set a new password.'));
        break;
    }

    case 'reset_password': {
        $phone       = isset($body['phone'])        ? preg_replace('/\s+/', '', trim($body['phone'])) : '';
        $otp         = isset($body['otp'])          ? preg_replace('/\D/', '', trim($body['otp']))     : '';
        $reset_token = isset($body['reset_token'])  ? trim($body['reset_token']) : '';
        $new_pw      = isset($body['new_password']) ? $body['new_password'] : '';

        if (!$phone || (!$otp && !$reset_token) || !$new_pw) {
            fail('Phone, OTP (or reset token), and new password required');
        }
        // Matches the 8-character minimum enforced on registration this
        // session - a reset shouldn't be allowed to set a weaker password
        // than a fresh signup would.
        if (strlen($new_pw) < 8) fail('Password must be at least 8 characters');

        $pdo = db();

        // reset_verify caps wrong guesses at 5 per code, but this final step
        // used to check the OTP with no counter at all - so the cap could be
        // bypassed by guessing straight against reset_password (6 digits =
        // only 900,000 possibilities). Same cap + rate limits apply here now.
        rate_limit_check($pdo, 'reset_pw:' . $phone, 5, 900, 1800);
        rate_limit_check($pdo, 'reset_ip', 30, 600, 900);
        rate_limit_account_check($pdo, 'reset_otp:' . $phone, 30, 3600, 3600);
        // Spend a guess on every live code before comparing (atomic, see reset_verify), and
        // never let a code that already used its 5 guesses be tested again.
        $pdo->prepare('UPDATE password_resets SET used=1 WHERE phone=? AND used=0 AND attempts >= 5')->execute(array($phone));
        $pdo->prepare('UPDATE password_resets SET attempts = attempts + 1 WHERE phone=? AND used=0 AND expires_at > NOW() AND attempts < 5')
            ->execute(array($phone));

        // Accept either credential produced by reset_verify above: the raw
        // OTP (what login.html's live "Forgot password?" flow resends) or
        // the derived reset_token (what a future/alternate frontend can
        // carry forward instead). Whichever the caller sent is checked
        // against the still-unconsumed password_resets row.
        $rows = $pdo->prepare(
            'SELECT id, otp_hash, attempts FROM password_resets
             WHERE phone=? AND used=0 AND expires_at > NOW() ORDER BY id DESC LIMIT 5'
        );
        $rows->execute(array($phone));
        $match = null;
        foreach ($rows->fetchAll(PDO::FETCH_ASSOC) as $r) {
            if ((int)$r['attempts'] > 5) {
                $pdo->prepare('UPDATE password_resets SET used=1 WHERE id=?')->execute(array($r['id']));
                continue;
            }
            if ($otp && hash_equals($r['otp_hash'], hash('sha256', $otp))) { $match = $r; break; }
            if ($reset_token && hash_equals(
                hash('sha256', 'RESET:' . $r['id'] . ':' . $r['otp_hash']), $reset_token
            )) { $match = $r; break; }
        }
        if (!$match) {
            rate_limit_account_fail($pdo, 'reset_otp:' . $phone);
            rate_limit_fail($pdo, 'reset_pw:' . $phone);
            rate_limit_fail($pdo, 'reset_ip');
            fail('Reset session expired or invalid. Please start over.');
        }

        // Bug fix from the orphaned draft: it updated a `password` column
        // that doesn't exist anywhere in the live schema  every reset would
        // have silently failed (rowCount 0) while reporting success up to
        // the point of the fail() below. The live column is `password_hash`.
        $new_hash = password_hash($new_pw, PASSWORD_BCRYPT, array('cost' => 10));
        // Resolve the account by number in any written form (exact match wins; an
        // ambiguous number never resets the wrong one of two duplicate accounts).
        $resetUser = etel_find_user_by_phone($pdo, $phone, 'id,phone');
        if (!$resetUser) fail('User not found');
        $upd = $pdo->prepare('UPDATE users SET password_hash=? WHERE id=? LIMIT 1');
        $upd->execute(array($new_hash, $resetUser['id']));
        if ($upd->rowCount() === 0) fail('User not found');

        $pdo->prepare('UPDATE password_resets SET used=1 WHERE id=?')->execute(array($match['id']));

        // Also new vs. the orphaned draft: revoke every outstanding bearer
        // token for this account now that the password has changed, using
        // this session's token-revocation mechanism  otherwise a token
        // issued before the reset (e.g. from a device that triggered the
        // reset because it was stolen) would keep working for up to 7 days.
        try {
            etel_bump_token_version($pdo, $resetUser['id']);
        } catch (Exception $e) { /* non-fatal  password is already reset */ }

        try {
            $pdo->prepare('INSERT INTO login_attempts (identifier, attempted_at) VALUES (?, NOW())')
                ->execute(array('PWD_RESET:' . hash('sha256', $phone)));
        } catch (Exception $e) { /* log table may not exist  ignore */ }

        ok(array('message' => 'Password reset successfully. You can now sign in with your new password.'));
        break;
    }

    default:
        fail('Unknown action: ' . $action, 404);
}
