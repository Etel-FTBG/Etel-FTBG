<?php
// ============================================================
// Staff and demo team - core rules (ASCII only, PHP5 style).
// Used by boot.php AND by the stand-alone files (api/lib/standalone_auth.php), so it needs nothing from boot.php.
//
//  - staff_members: one row per staff account that was made on the Staff & demo team page.
//      kind 'real' (an EtelID member given a role) or 'demo' (a test account).
//  - Test period (pricing_rules.demo_test_period, 0 = off, the default): demo accounts can sign in only while it is ON.
//  - A demo account NEVER holds the capabilities in etel_demo_denied_caps(), and never reaches the actions in
//    etel_demo_denied_action(), even if its role is edited later.
//  - staff_audit_log: who changed what (the actor carries a DEMO flag).
// Nothing here ever stores or logs a password. Only the hash goes in users.password_hash.
// ============================================================
if (!function_exists('etel_demo_denied_caps')) {

/* Capabilities a demo account can never use. Roles/Staff = owner.only, Danger zone = system.reset, Updater and the 2FA rule = system.backup,
   payouts and money changes = finance.manage / agents.pay / equity.manage, keys = integrations.manage. */
function etel_demo_denied_caps() {
    return array('owner.only', 'system.reset', 'system.backup', 'finance.manage', 'agents.pay', 'equity.manage', 'platform_economics.manage', 'integrations.manage');
}

/* Every capability name the admin pages use (a demo account whose role was edited to '*' gets this list MINUS the denied ones). */
function etel_staff_all_caps() {
    return array('orders.view', 'orders.manage', 'rides.view', 'rides.manage', 'rides.book', 'users.view', 'users.manage', 'service_givers.view', 'service_givers.manage',
        'items.view', 'items.manage', 'settings.view', 'settings.manage', 'pricing.manage', 'finance.view', 'sos.view', 'sos.manage', 'analytics.view',
        'agents.view', 'agents.manage', 'support.view', 'support.manage', 'equity.view', 'platform_economics.view', 'planning.view', 'planning.manage',
        'equb.view', 'equb.manage', 'documents.view', 'documents.manage');
}

/* Actions a demo account can never call, whatever its role says (a second lock behind the capability list). */
function etel_demo_denied_action($action) {
    $action = (string) $action;
    $exact = array(
        'admin_list_role_permissions', 'admin_update_role_permissions', 'admin_delete_role_permissions',
        'admin_set_2fa_required', 'admin_get_2fa_rule', 'admin_reset_user_2fa', 'admin_backup_download',
        'admin_approve_etel_topup', 'admin_reject_etel_topup', 'admin_topup_etel_money',
        'admin_list_payout_requests', 'admin_review_payout_request', 'admin_create_user'
    );
    if (in_array($action, $exact, true)) return true;
    $prefixes = array('admin_staff_', 'system_reset', 'admin_system_reset', 'admin_fa_payout_', 'admin_updater', 'updater_', 'admin_run_migration');
    foreach ($prefixes as $p) { if (strpos($action, $p) === 0) return true; }
    return false;
}

/* The tables (made once per request at most; also in migration 122). Never throws. */
function etel_staff_tables($pdo) {
    static $done = false;
    if ($done) return;
    $done = true;
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS `staff_members` (
          `id` INT(11) NOT NULL AUTO_INCREMENT,
          `user_id` INT(11) NOT NULL,
          `kind` VARCHAR(10) NOT NULL DEFAULT 'real',
          `role_name` VARCHAR(100) NOT NULL,
          `demo_key` VARCHAR(60) NULL,
          `status` VARCHAR(12) NOT NULL DEFAULT 'active',
          `created_by` INT(11) NULL,
          `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          UNIQUE KEY `uq_staff_user` (`user_id`),
          KEY `idx_staff_kind` (`kind`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $pdo->exec("CREATE TABLE IF NOT EXISTS `staff_audit_log` (
          `id` INT(11) NOT NULL AUTO_INCREMENT,
          `actor_id` INT(11) NOT NULL DEFAULT 0,
          `actor_name` VARCHAR(120) NOT NULL DEFAULT '',
          `actor_demo` TINYINT(1) NOT NULL DEFAULT 0,
          `action` VARCHAR(60) NOT NULL,
          `target_id` INT(11) NOT NULL DEFAULT 0,
          `detail` VARCHAR(255) NOT NULL DEFAULT '',
          `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`id`),
          KEY `idx_audit_created` (`created_at`),
          KEY `idx_audit_actor` (`actor_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    } catch (Exception $e) { /* not allowed to create tables: the checks below fail open */ }
}

/* The staff_members row of one account, or null (no row, no table, any error). Cached for the request; $fresh = 1 skips the cache. */
function etel_staff_row($pdo, $uid, $fresh = 0) {
    static $cache = array();
    $uid = intval($uid);
    if ($uid <= 0) return null;
    if (!$fresh && array_key_exists($uid, $cache)) return $cache[$uid];
    $row = null;
    try {
        $s = $pdo->prepare('SELECT user_id, kind, role_name, demo_key, status FROM staff_members WHERE user_id = ? LIMIT 1');
        $s->execute(array($uid));
        $r = $s->fetch(PDO::FETCH_ASSOC);
        if ($r) $row = $r;
    } catch (Exception $e) { $row = null; }
    $cache[$uid] = $row;
    return $row;
}

function etel_is_demo($pdo, $uid) {
    $r = etel_staff_row($pdo, $uid);
    return $r && $r['kind'] === 'demo';
}

/* The Test period switch. OFF unless somebody switched it on. */
function etel_test_period_on($pdo) {
    try {
        $s = $pdo->prepare("SELECT rule_value FROM pricing_rules WHERE rule_key = 'demo_test_period' LIMIT 1");
        $s->execute();
        $v = $s->fetchColumn();
        return $v !== false && floatval($v) >= 1;
    } catch (Exception $e) { return false; }
}

/* The words to show at sign-in when a staff or demo account may not sign in now, or '' when it may. Call it AFTER the password was
   checked, so the answer never tells a stranger which numbers have an account. */
function etel_staff_login_refusal($pdo, $uid) {
    $r = etel_staff_row($pdo, $uid, 1);
    if (!$r) return '';
    if ($r['status'] === 'suspended') return 'This staff account is switched off. Ask the Super Admin.';
    if ($r['kind'] === 'demo' && !etel_test_period_on($pdo)) return 'Demo sign-in is switched off (the Test period is OFF).';
    return '';
}

/* True when this account must not be signed in right now: a suspended staff member, or a demo account while the Test period is OFF. */
function etel_staff_session_blocked($pdo, $uid) {
    $r = etel_staff_row($pdo, $uid);
    if (!$r) return false;
    if ($r['status'] === 'suspended') return true;
    if ($r['kind'] === 'demo' && !etel_test_period_on($pdo)) return true;
    return false;
}

/* True when $cap is one a demo account can never hold. $u is the user row (needs id). */
function etel_demo_cap_denied($pdo, $u, $cap) {
    if (!is_array($u) || empty($u['id'])) return false;
    if (!in_array($cap, etel_demo_denied_caps(), true)) return false;
    return etel_is_demo($pdo, $u['id']);
}

/* A new random password: 16 characters, no look-alike letters. Shown once to the Super Admin, never saved in clear. */
function etel_staff_password() {
    $alpha = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    $n = strlen($alpha);
    $out = '';
    for ($i = 0; $i < 16; $i++) {
        if (function_exists('random_int')) $k = random_int(0, $n - 1);
        else $k = hexdec(bin2hex(openssl_random_pseudo_bytes(2))) % $n;
        $out .= $alpha[$k];
    }
    return $out;
}

/* One line in the staff audit log. Never put a password or a hash in $detail. Never throws. */
function etel_staff_log($pdo, $actor, $action, $target_id, $detail) {
    try {
        etel_staff_tables($pdo);
        $aid = is_array($actor) && !empty($actor['id']) ? intval($actor['id']) : 0;
        $name = is_array($actor) && isset($actor['name']) ? (string) $actor['name'] : '';
        $demo = $aid ? (etel_is_demo($pdo, $aid) ? 1 : 0) : 0;
        $pdo->prepare('INSERT INTO staff_audit_log (actor_id, actor_name, actor_demo, action, target_id, detail) VALUES (?, ?, ?, ?, ?, ?)')
            ->execute(array($aid, substr($name, 0, 120), $demo, substr((string) $action, 0, 60), intval($target_id), substr((string) $detail, 0, 255)));
    } catch (Exception $e) { /* the audit line must never break the request */ }
}

/* Ends every open sign-in of these accounts at once: the token version moves on (old tokens fail) and the device list is cleared. */
function etel_staff_end_sessions($pdo, $user_ids) {
    $ids = array();
    foreach ((array) $user_ids as $i) { $i = intval($i); if ($i > 0) $ids[] = $i; }
    if (!$ids) return;
    $in = implode(',', $ids);
    try { $pdo->exec('UPDATE users SET token_version = token_version + 1 WHERE id IN (' . $in . ')'); } catch (Exception $e) { /* older install without token_version */ }
    try { $pdo->exec('DELETE FROM auth_sessions WHERE user_id IN (' . $in . ')'); } catch (Exception $e) { /* no device list yet */ }
}

} // end function_exists guard
