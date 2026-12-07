<?php
// ============================================================
//  ETEL GEBEYA -- Staff roles + demo team (rules and storage)
//  Pure rules first, then storage (works on MySQL and on SQLite so the tests run it for real).
//  Plain ASCII on purpose. Needs no other file: config.php and api/admin.php call into it.
//
//  Demo team: one test account per ready-made role. Each has its own random password (shown ONCE to the
//  Super Admin, only the hash is stored, never logged). Demo accounts sign in only while the Test period is
//  ON, never hold the locked capabilities below, and are removed by "End test".
// ============================================================

const EG_DEMO_PHONE_PREFIX = '09003000';      // + two digits: 0900300001 ... 0900300010
const EG_DEMO_SESSION_HOURS = 12;
const EG_TEST_PERIOD_KEY = 'demo_test_period';

/** Ready-made roles: key => [role name, capabilities]. Demo accounts get exactly these (minus the locked ones). */
function eg_staff_roles(): array {
    return array(
        'general_manager'      => array('General Manager',      array('orders.view','orders.manage','vendors.view','vendors.manage','products.view','products.manage','users.view','finance.view','support.view','support.manage','marketing.view','marketing.manage','analytics.view','settings.view')),
        'operations_manager'   => array('Operations Manager',   array('orders.view','orders.manage','vendors.view','vendors.manage','products.view','support.view','analytics.view')),
        'orders_dispatcher'    => array('Orders Dispatcher',    array('orders.view','orders.manage','vendors.view')),
        'vendor_manager'       => array('Vendor Manager',       array('vendors.view','vendors.manage','products.view')),
        'product_manager'      => array('Product Manager',      array('products.view','products.manage','marketing.view')),
        'support_agent'        => array('Support Agent',        array('orders.view','support.view','support.manage','users.view')),
        'finance_officer'      => array('Finance Officer',      array('finance.view','analytics.view','orders.view')),
        'marketing_manager'    => array('Marketing Manager',    array('marketing.view','marketing.manage','products.view','analytics.view')),
        'marketplace_moderator'=> array('Marketplace Moderator',array('products.view','products.manage','support.view','support.manage','vendors.view')),
        'reporting_user'       => array('Reporting User',       array('analytics.view','orders.view','products.view','finance.view')),
    );
}

/** A demo account can NEVER hold these, whatever its role says (lock 1: the capability list; lock 2: auth()). */
function eg_staff_locked_caps(): array {
    return array('*', 'owner.only', 'finance.manage', 'settings.manage', 'users.manage');
}

/** The capability list of a demo account: the role's list without the locked ones. */
function eg_staff_demo_caps(array $caps): array {
    $locked = eg_staff_locked_caps();
    $out = array();
    foreach ($caps as $c) { if (!in_array($c, $locked, true) && !in_array($c, $out, true)) $out[] = $c; }
    return $out;
}

function eg_staff_demo_phone(int $n): string { return EG_DEMO_PHONE_PREFIX . str_pad((string) $n, 2, '0', STR_PAD_LEFT); }

/** 16 random characters, no look-alikes (0 O 1 l I). */
function eg_staff_gen_password(int $len = 16): string {
    $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    $out = '';
    for ($i = 0; $i < $len; $i++) $out .= $alphabet[random_int(0, strlen($alphabet) - 1)];
    return $out;
}

/** Why a demo account may not do this now ('' = allowed). $capability null = a plain signed-in call. */
function eg_staff_demo_refusal(bool $testOn, ?string $capability): string {
    if (!$testOn) return 'Demo accounts are switched off (the Test period is OFF).';
    if ($capability !== null && in_array($capability, eg_staff_locked_caps(), true)) {
        return "Demo accounts cannot do this (requires: $capability)";
    }
    return '';
}

// ---------------- storage ----------------

function eg_staff_driver(PDO $pdo): string { return (string) $pdo->getAttribute(PDO::ATTR_DRIVER_NAME); }
function eg_staff_tbl(string $name): string { return (defined('TBL') ? TBL : '') . $name; }

function eg_staff_ensure(PDO $pdo): void {
    static $done = array();
    $k = spl_object_id($pdo);
    if (isset($done[$k])) return;
    $done[$k] = true;
    $sqlite = eg_staff_driver($pdo) === 'sqlite';
    $pk  = $sqlite ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY';
    $tail = $sqlite ? '' : ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4';
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS gebeya_staff_demo (id $pk, admin_id INT NOT NULL, demo_key VARCHAR(40) NOT NULL, role_name VARCHAR(100) NOT NULL, created_at DATETIME NOT NULL)" . $tail);
        $pdo->exec("CREATE TABLE IF NOT EXISTS gebeya_staff_audit (id $pk, admin_id INT NULL, action VARCHAR(60) NOT NULL, detail VARCHAR(255) NOT NULL DEFAULT '', created_at DATETIME NOT NULL)" . $tail);
    } catch (\Throwable $e) { /* the callers fail closed when a table is missing */ }
}

function eg_staff_audit(PDO $pdo, ?int $adminId, string $action, string $detail = ''): void {
    eg_staff_ensure($pdo);
    try { $pdo->prepare('INSERT INTO gebeya_staff_audit (admin_id, action, detail, created_at) VALUES (?,?,?,?)')->execute(array($adminId, $action, substr($detail, 0, 250), date('Y-m-d H:i:s'))); } catch (\Throwable $e) {}
}

function eg_staff_test_on(PDO $pdo): bool {
    try {
        $s = $pdo->prepare('SELECT value FROM ' . eg_staff_tbl('settings') . ' WHERE key_name = ?');
        $s->execute(array(EG_TEST_PERIOD_KEY));
        return (string) $s->fetchColumn() === '1';
    } catch (\Throwable $e) { return false; }   // no settings table = OFF (the safe answer)
}

/** One row for System Diagnostics: RED (fail) while the Test period is ON, because it must be OFF before launch day. */
function eg_staff_health_row(PDO $pdo): array {
    if (eg_staff_test_on($pdo)) return array('name' => 'Test period (demo accounts)', 'status' => 'fail', 'msg' => 'ON: demo accounts can sign in. Switch it OFF (Staff & demo team) before launch day.');
    return array('name' => 'Test period (demo accounts)', 'status' => 'pass', 'msg' => 'OFF: demo accounts cannot sign in.');
}

function eg_staff_set_test(PDO $pdo, bool $on): void {
    $t = eg_staff_tbl('settings'); $v = $on ? '1' : '0';
    $s = $pdo->prepare("SELECT 1 FROM $t WHERE key_name = ?"); $s->execute(array(EG_TEST_PERIOD_KEY));
    if ($s->fetchColumn()) $pdo->prepare("UPDATE $t SET value = ? WHERE key_name = ?")->execute(array($v, EG_TEST_PERIOD_KEY));
    else $pdo->prepare("INSERT INTO $t (key_name, value) VALUES (?, ?)")->execute(array(EG_TEST_PERIOD_KEY, $v));
    if (!$on) eg_staff_cut_demo_sessions($pdo);   // switching OFF ends every open demo session at once
}

function eg_staff_demo_row(PDO $pdo, int $adminId): ?array {
    eg_staff_ensure($pdo);
    try { $s = $pdo->prepare('SELECT * FROM gebeya_staff_demo WHERE admin_id = ?'); $s->execute(array($adminId)); $r = $s->fetch(); return $r ?: null; }
    catch (\Throwable $e) { return null; }
}
function eg_staff_is_demo(PDO $pdo, array $admin): bool { return !empty($admin['id']) && eg_staff_demo_row($pdo, (int) $admin['id']) !== null; }

function eg_staff_cut_demo_sessions(PDO $pdo): void {
    eg_staff_ensure($pdo);
    try { $pdo->exec('DELETE FROM gebeya_admin_sessions WHERE admin_id IN (SELECT admin_id FROM gebeya_staff_demo)'); } catch (\Throwable $e) {}
}

/** Make the ready-made roles exist (never overwrites a role the owner already changed). */
function eg_staff_seed_roles(PDO $pdo): void {
    $sqlite = eg_staff_driver($pdo) === 'sqlite';
    foreach (eg_staff_roles() as $def) {
        try {
            $s = $pdo->prepare('SELECT 1 FROM gebeya_role_permissions WHERE LOWER(role_name) = LOWER(?)'); $s->execute(array($def[0]));
            if ($s->fetchColumn()) continue;
            $pdo->prepare('INSERT INTO gebeya_role_permissions (role_name, capabilities' . ($sqlite ? ', created_at, updated_at' : '') . ') VALUES (?, ?' . ($sqlite ? ', ?, ?' : '') . ')')
                ->execute($sqlite ? array($def[0], json_encode($def[1]), date('Y-m-d H:i:s'), date('Y-m-d H:i:s')) : array($def[0], json_encode($def[1])));
        } catch (\Throwable $e) {}
    }
}

/** Create the missing demo accounts. Returns the list [ [role, phone, password], ... ] of the NEW ones (passwords shown once). */
function eg_staff_create_demo(PDO $pdo, ?int $byAdmin): array {
    eg_staff_ensure($pdo); eg_staff_seed_roles($pdo);
    $made = array(); $n = 0;
    foreach (eg_staff_roles() as $key => $def) {
        $n++;
        $s = $pdo->prepare('SELECT 1 FROM gebeya_staff_demo WHERE demo_key = ?'); $s->execute(array($key));
        if ($s->fetchColumn()) continue;
        $phone = eg_staff_demo_phone($n); $pw = eg_staff_gen_password();
        $pdo->prepare('INSERT INTO gebeya_admins (full_name, phone, password_hash, role, is_etelgroup_managed, etel_id, created_at) VALUES (?,?,?,?,1,NULL,?)')
            ->execute(array('Demo - ' . $def[0], $phone, password_hash($pw, PASSWORD_DEFAULT), $def[0], date('Y-m-d H:i:s')));
        $id = (int) $pdo->lastInsertId();
        $pdo->prepare('INSERT INTO gebeya_staff_demo (admin_id, demo_key, role_name, created_at) VALUES (?,?,?,?)')->execute(array($id, $key, $def[0], date('Y-m-d H:i:s')));
        $made[] = array('role' => $def[0], 'phone' => $phone, 'password' => $pw);
    }
    eg_staff_audit($pdo, $byAdmin, 'demo_create', count($made) . ' demo accounts');
    return $made;
}

/** New password for one demo account (shown once). Null if it is not a demo account. */
function eg_staff_demo_new_password(PDO $pdo, int $adminId, ?int $byAdmin): ?array {
    $row = eg_staff_demo_row($pdo, $adminId);
    if (!$row) return null;
    $pw = eg_staff_gen_password();
    $pdo->prepare('UPDATE gebeya_admins SET password_hash = ? WHERE id = ?')->execute(array(password_hash($pw, PASSWORD_DEFAULT), $adminId));
    $pdo->prepare('DELETE FROM gebeya_admin_sessions WHERE admin_id = ?')->execute(array($adminId));
    $p = $pdo->prepare('SELECT phone FROM gebeya_admins WHERE id = ?'); $p->execute(array($adminId));
    eg_staff_audit($pdo, $byAdmin, 'demo_password', $row['role_name']);
    return array('role' => $row['role_name'], 'phone' => (string) $p->fetchColumn(), 'password' => $pw);
}

/** End of test: remove every demo account, its sessions and the Test period switch goes OFF. Returns how many were removed. */
function eg_staff_end_test(PDO $pdo, ?int $byAdmin): int {
    eg_staff_ensure($pdo);
    $ids = $pdo->query('SELECT admin_id FROM gebeya_staff_demo')->fetchAll(PDO::FETCH_COLUMN);
    foreach ($ids as $id) {
        $pdo->prepare('DELETE FROM gebeya_admin_sessions WHERE admin_id = ?')->execute(array((int) $id));
        $pdo->prepare('DELETE FROM gebeya_admins WHERE id = ?')->execute(array((int) $id));
    }
    $pdo->exec('DELETE FROM gebeya_staff_demo');
    eg_staff_set_test($pdo, false);
    eg_staff_audit($pdo, $byAdmin, 'end_test', count($ids) . ' demo accounts removed');
    return count($ids);
}

/** Demo sign-in (phone + password). Returns array('token'=>..,'admin'=>row) or null. Never says WHY it failed. */
function eg_staff_demo_login(PDO $pdo, string $phone, string $password): ?array {
    $phone = preg_replace('/[^0-9]/', '', $phone);
    if (strlen($phone) < 9) return null;
    $s = $pdo->prepare('SELECT a.* FROM gebeya_admins a JOIN gebeya_staff_demo d ON d.admin_id = a.id WHERE a.phone = ? LIMIT 1');
    $s->execute(array($phone));
    $admin = $s->fetch();
    if (!$admin || empty($admin['password_hash']) || !password_verify($password, $admin['password_hash'])) return null;
    if (!eg_staff_test_on($pdo)) return null;
    $token = bin2hex(random_bytes(32));
    $exp = date('Y-m-d H:i:s', time() + EG_DEMO_SESSION_HOURS * 3600);
    $pdo->prepare('INSERT INTO gebeya_admin_sessions (admin_id, token, expires_at, created_at) VALUES (?,?,?,?)')->execute(array((int) $admin['id'], $token, $exp, date('Y-m-d H:i:s')));
    return array('token' => $token, 'admin' => $admin);
}

/** True when this phone is a reserved demo phone (so the EtelID path leaves it alone). */
function eg_staff_is_demo_phone(string $phone): bool {
    $d = preg_replace('/[^0-9]/', '', $phone);
    return strpos($d, EG_DEMO_PHONE_PREFIX) === 0 && strlen($d) === 10;
}

/** What the Staff page shows (no passwords, never). */
function eg_staff_overview(PDO $pdo): array {
    eg_staff_ensure($pdo); eg_staff_seed_roles($pdo);
    $demo = array();
    $q = $pdo->query('SELECT d.admin_id, d.demo_key, d.role_name, a.phone FROM gebeya_staff_demo d JOIN gebeya_admins a ON a.id = d.admin_id ORDER BY d.id');
    foreach ($q->fetchAll() as $r) $demo[] = array('id' => (int) $r['admin_id'], 'key' => $r['demo_key'], 'role' => $r['role_name'], 'phone' => $r['phone']);
    $roles = array();
    foreach (eg_staff_roles() as $key => $def) $roles[] = array('key' => $key, 'role' => $def[0], 'caps' => eg_staff_demo_caps($def[1]));
    $audit = $pdo->query('SELECT action, detail, created_at FROM gebeya_staff_audit ORDER BY id DESC LIMIT 30')->fetchAll();
    return array('test_period' => eg_staff_test_on($pdo), 'demo' => $demo, 'roles' => $roles, 'locked' => eg_staff_locked_caps(), 'audit' => $audit);
}

/** The /api/admin.php actions that start with staff_ (owner only; a demo account can never reach them). */
function eg_staff_api(string $action): void {
    auth('owner.only');
    $pdo = db();
    if (!$pdo) err('Database unavailable', 500);
    eg_staff_ensure($pdo);
    $me = function_exists('current_gebeya_admin') ? current_gebeya_admin() : null;
    if ($me && eg_staff_is_demo($pdo, $me)) err('Demo accounts cannot do this.', 403);   // lock 2, in front of the action
    $by = $me ? (int) $me['id'] : null;
    switch ($action) {
        case 'staff_overview':
            ok(eg_staff_overview($pdo));
        case 'staff_demo_create':
            ok(array('made' => eg_staff_create_demo($pdo, $by)), 'Demo team ready');
        case 'staff_demo_password':
            $r = eg_staff_demo_new_password($pdo, (int) ($_POST['id'] ?? 0), $by);
            if (!$r) err('That is not a demo account.', 404);
            ok($r, 'New password (shown once)');
        case 'staff_test_period':
            $on = (string) ($_POST['on'] ?? '') === '1';
            eg_staff_set_test($pdo, $on);
            eg_staff_audit($pdo, $by, $on ? 'test_on' : 'test_off', '');
            ok(array('test_period' => $on), $on ? 'Test period ON' : 'Test period OFF');
        case 'staff_end_test':
            if (trim((string) ($_POST['confirm'] ?? '')) !== 'END TEST') err('Type END TEST to confirm.', 400);
            ok(array('removed' => eg_staff_end_test($pdo, $by)), 'Test ended');
        default:
            err("Unknown action: $action", 404);
    }
}
