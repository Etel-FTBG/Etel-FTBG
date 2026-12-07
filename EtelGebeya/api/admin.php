<?php
// ============================================================
//  ETEL GEBEYA -- Admin API  v1.0
//  https://ethelmarket.com/EtelGebeya/api/admin.php
// ============================================================
declare(strict_types=1);
require __DIR__ . '/config.php';
require __DIR__ . '/etelpay_bridge.php';

$action = $_GET['action'] ?? $_POST['action'] ?? '';
$page   = max(1, (int)($_GET['page'] ?? 1));
$limit  = 25;
$offset = ($page - 1) * $limit;

// Returns array of column names for a table (empty if table doesn't exist)
function cols(string $tbl): array {
    $db = db();
    if (!$db) return [];
    try { return $db->query("SHOW COLUMNS FROM `$tbl`")->fetchAll(PDO::FETCH_COLUMN); }
    catch(PDOException $e) { return []; }
}
function hasCol(string $tbl, string $col): bool { return in_array($col, cols($tbl)); }

// Phone alerts (push): push_latest is called by the phone's worker with its alert key; the rest need a personal sign-in
if (strncmp($action, 'push_', 5) === 0) { require_once __DIR__ . '/push.php'; eg_push_api($action); }

// Notification centre (the bell): any signed-in admin; items follow their capabilities
if ($action === 'notifications' || $action === 'notifications_mark') { require_once __DIR__ . '/notifications.php'; eg_notif_api($action); }

// Staff roles + demo team (owner only): every action that starts with staff_
if (strncmp($action, 'staff_', 6) === 0) { require_once __DIR__ . '/staff_demo.php'; eg_staff_api($action); }

switch ($action) {

// AUTH
case 'login':
    // Retired: the shared master password and the separate phone+password sign-in
    // both skip EtelID two-step. Use admin_etelid_login (Sign in with EtelID).
    err('Password sign-in is retired. Use Sign in with EtelID.', 410);

// Sign in with EtelID - recognizes an existing gebeya_admins account
// (matched by etel_id or phone), or auto-provisions one if Etel Group's
// central Employees panel has assigned this phone any role at
// 'etel-market' (this product's canonical EtelID slug). That
// assignment IS the deliberate-creation act - same trust boundary as
// admin_register, just performed from EtelGroup admin instead.
case 'admin_etelid_login': {
    require_once __DIR__ . '/etelid_service_bridge.php';
    $identifier = trim((string)($_POST['identifier'] ?? ''));
    $password   = (string)($_POST['password'] ?? '');
    if (!$identifier || !$password) err('identifier and password are required.', 400);

    // Demo team: a reserved demo phone is checked here (they have no EtelID), only while the Test period is ON.
    require_once __DIR__ . '/staff_demo.php';
    if (eg_staff_is_demo_phone($identifier)) {
        $dpdo = db();
        if (!$dpdo) err('Database unavailable', 500);
        eg_ensure_admin_schema($dpdo); eg_staff_ensure($dpdo);
        usleep(random_int(150000, 350000));   // the same wait for a right and a wrong answer
        $dl = eg_staff_demo_login($dpdo, $identifier, $password);
        if (!$dl) err('Incorrect EtelID or password.', 401);
        eg_staff_audit($dpdo, (int) $dl['admin']['id'], 'demo_login', $dl['admin']['role']);
        ok(['token' => $dl['token'], 'admin' => ['full_name' => $dl['admin']['full_name'], 'role' => $dl['admin']['role']]], 'Welcome, ' . $dl['admin']['full_name']);
    }

    $member = eg_etelid_authenticate($identifier, $password, trim((string)($_POST['totp_code'] ?? '')));
    if (isset($member['__2fa'])) {
        ob_end_clean();
        http_response_code(401);
        echo json_encode(['ok'=>false,'requires_2fa'=>true,'error'=>$member['__2fa']]);
        exit;
    }
    if (isset($member['__error'])) err($member['__error'], 502);
    if (!$member) err('Incorrect EtelID or password.', 401);

    $pdo = db();
    if (!$pdo) err('Database unavailable', 500);
    eg_ensure_admin_schema($pdo);
    $s = $pdo->prepare('SELECT * FROM gebeya_admins WHERE etel_id = ? OR phone = ? LIMIT 1');
    $s->execute(array($member['etel_id'], $member['phone']));
    $admin = $s->fetch();
    eg_staff_ensure($pdo);
    if ($admin && eg_staff_is_demo($pdo, $admin)) err('No admin account found for this EtelID. Ask a super admin to add you first.', 403);   // a demo account is never reached through EtelID

    // Always check Etel Group's CURRENT role assignment - keeps the
    // role name in sync (a rename or removal in EtelGroup's Employees
    // panel takes effect on the very next login here) rather than only
    // mattering the one time an account gets auto-created.
    $egRole = eg_etelid_check_role($member['phone']);
    if (isset($egRole['__error'])) err($egRole['__error'], 502);

    if (!$admin) {
        if (!$egRole) err('No admin account found for this EtelID. Ask a super admin to add you first.', 403);
        $pdo->prepare(
            'INSERT INTO gebeya_admins (full_name, phone, password_hash, role, is_etelgroup_managed, etel_id, created_at)
             VALUES (?, ?, NULL, ?, 1, ?, NOW())'
        )->execute(array($member['full_name'], $member['phone'], $egRole['role_at'], $member['etel_id']));
        $s->execute(array($member['etel_id'], $member['phone']));
        $admin = $s->fetch();
    } else {
        // Already an existing admin account. If it's already confirmed
        // bridge-managed, EtelGroup must currently grant a role here -
        // that's how "revoke instantly" is enforced. If not yet
        // confirmed managed, this could be a true independently-created
        // admin (should stay untouched forever) - but if EtelGroup DOES
        // grant a role for this phone right now, that's the owner's
        // deliberate signal to adopt this account into managed status.
        $wasManaged = !empty($admin['is_etelgroup_managed']);
        if ($wasManaged && !$egRole) {
            err('Your Etel Group role at Etel Market has been removed. Ask a super admin to reassign it.', 403);
        }
        if ($egRole) {
            $sets = array();
            $params = array();
            if ($egRole['role_at'] !== $admin['role']) { $sets[] = 'role=?'; $params[] = $egRole['role_at']; }
            if (!$wasManaged) { $sets[] = 'is_etelgroup_managed=1'; }
            if (empty($admin['etel_id'])) { $sets[] = 'etel_id=?'; $params[] = $member['etel_id']; }
            if ($sets) {
                $params[] = $admin['id'];
                $pdo->prepare('UPDATE gebeya_admins SET ' . implode(', ', $sets) . ' WHERE id=?')->execute($params);
                $s->execute(array($member['etel_id'], $member['phone']));
                $admin = $s->fetch();
            }
        } elseif (empty($admin['etel_id'])) {
            $pdo->prepare('UPDATE gebeya_admins SET etel_id = ? WHERE id = ?')->execute(array($member['etel_id'], $admin['id']));
        }
        // No egRole and never managed: true independently-created admin - untouched.
    }
    if (!$admin) err('No admin account found for this EtelID. Ask a super admin to add you first.', 403);

    $token = bin2hex(random_bytes(32));
    $pdo->prepare('INSERT INTO gebeya_admin_sessions (admin_id, token, expires_at, created_at)
                   VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 DAY), NOW())')
        ->execute(array($admin['id'], $token));
    ok(['token' => $token, 'admin' => ['full_name' => $admin['full_name'], 'role' => $admin['role']]], 'Welcome, ' . $admin['full_name']);
    break;
}

// EtelID SSO bridge: verify a short-lived HMAC nonce issued by the PHP template
// Nonce format (base64): "<timestamp>:<uid>:<sha256_hmac>"
// Valid for 90 seconds. No session sharing needed.
case 'nonce_login': {
    // Retired: it handed the master secret to the browser as a session token.
    err('This admin shortcut is retired. Open the admin page and use Sign in with EtelID.', 410);
}

// Grant admin role to a user by phone (one-time setup, requires admin password)
case 'grant_admin': {
    auth('owner.only');
    $phone = trim($_POST['phone'] ?? '');
    if (!$phone) err('phone required');
    $db = db();
    if (!$db) err('DB unavailable', 503);
    $stmt = $db->prepare('SELECT id FROM ' . t('users') . ' WHERE phone = ? LIMIT 1');
    $stmt->execute([$phone]);
    $user = $stmt->fetch();
    if (!$user) err('No EtelGebeya account found for phone: ' . $phone, 404);
    $uid = (int)$user['id'];
    // Ensure all three roles exist
    foreach (['customer', 'vendor', 'admin'] as $role) {
        $exists = $db->prepare('SELECT 1 FROM ' . t('user_roles') . ' WHERE user_id=? AND role=? LIMIT 1');
        $exists->execute([$uid, $role]);
        if (!$exists->fetchColumn()) {
            $db->prepare('INSERT INTO ' . t('user_roles') . ' (user_id, role) VALUES (?,?)')->execute([$uid, $role]);
        }
    }
    ok(['uid' => $uid, 'phone' => $phone], 'Admin role granted. Next EtelID login will detect it.');
}

// Log the admin into the storefront's Vendor Panel using the ADMIN'S OWN
// existing account (whoever holds the 'admin' role in user_roles) -- not
// a separate synthetic identity. Grants that same account a 'vendor'
// role + seller store if it doesn't already have one, so all of the
// admin's existing orders/addresses/history stay attached to the one
// account, then plants a session cookie for the SAME session the main
// app (App\Core\Auth) reads, so /vendor-panel just sees an already-
// logged-in vendor. GET so it can be a plain link (auth token travels
// as ?auth=... the same way admin-panel.js already sends it for other
// GET-based calls).
case 'become_vendor': {
    auth('owner.only');
    $db = db();
    if (!$db) err('Database unavailable', 503);

    $a = $db->query('SELECT user_id FROM ' . t('user_roles') . " WHERE role='admin' ORDER BY granted_at ASC LIMIT 1");
    $userId = (int)($a->fetchColumn() ?: 0);
    if (!$userId) {
        err('No account holds the admin role yet -- use grant_admin (or the EtelID admin login) to link your own account first, then try again.', 422);
    }

    $u = $db->prepare('SELECT full_name FROM ' . t('users') . ' WHERE id=? LIMIT 1');
    $u->execute([$userId]);
    $fullName = (string)($u->fetchColumn() ?: 'Admin');

    if (!in_array('vendor', $db->query('SELECT role FROM ' . t('user_roles') . ' WHERE user_id=' . (int)$userId)->fetchAll(PDO::FETCH_COLUMN), true)) {
        $db->prepare('INSERT INTO ' . t('user_roles') . " (user_id, role) VALUES (?,'vendor')")->execute([$userId]);
    }

    $s = $db->prepare('SELECT id FROM ' . t('sellers') . ' WHERE user_id = ? LIMIT 1');
    $s->execute([$userId]);
    if (!$s->fetchColumn()) {
        $slugBase = strtolower(preg_replace('/[^a-z0-9]+/', '-', $fullName)) ?: 'admin';
        $db->prepare(
            'INSERT INTO ' . t('sellers') . ' (user_id, store_name, store_slug, status, verified_at, created_at, updated_at)
             VALUES (?,?,?,?,NOW(),NOW(),NOW())'
        )->execute([$userId, $fullName . ' (Admin-Vendor)', $slugBase . '-admin-vendor', 'active']);
    }

    // Plant the session the MVC app's App\Core\Auth expects -- same
    // session name/cookie path as bootstrap.php so /vendor-panel picks
    // it up immediately on the next request.
    session_name('EG_SESS');
    session_set_cookie_params(['path' => '/', 'httponly' => true, 'samesite' => 'Strict']);
    if (session_status() !== PHP_SESSION_ACTIVE) session_start();
    session_regenerate_id(true);
    $_SESSION['user_id'] = $userId;

    ok(['redirect' => SITE_URL . '/vendor-panel'], 'Logged in as ' . $fullName);
}

// Display size preferences for the static admin page, synced per admin
// account across devices (see public/assets/js/etel-display-settings.js).
// Owner is derived from the admin session token, never from the request:
// 'a<admin id>' for a personal admin login, 'master' for the shared key.
case 'display_prefs_get':
case 'display_prefs_save': {
    auth();
    $db = db();
    if (!$db) err('DB unavailable', 503);
    $adm   = current_gebeya_admin();
    $owner = $adm ? 'a' . (int)$adm['id'] : 'master';
    try {
        $db->exec(
            "CREATE TABLE IF NOT EXISTS " . t('user_display_prefs') . " (
                owner_key  VARCHAR(64)  NOT NULL,
                prefs_json VARCHAR(255) NOT NULL,
                version    INT UNSIGNED NOT NULL DEFAULT 1,
                updated_at DATETIME     NOT NULL,
                PRIMARY KEY (owner_key)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
        );
    } catch (PDOException $e) { /* table may already exist */ }
    $clean = function ($p) {
        if (!is_array($p)) return null;
        $o = [];
        foreach (['ts', 'is', 'bs', 'ls'] as $k) { $o[$k] = max(70, min(200, (int)($p[$k] ?? 100))); }
        $o['fw'] = max(0, min(2, (int)($p['fw'] ?? 0)));
        return $o;
    };
    try {
        if ($action === 'display_prefs_get') {
            $s = $db->prepare('SELECT prefs_json, version FROM ' . t('user_display_prefs') . ' WHERE owner_key = ? LIMIT 1');
            $s->execute([$owner]);
            $row = $s->fetch();
            if (!$row) ok(['prefs' => null, 'v' => 0]);
            ok(['prefs' => $clean(json_decode((string)$row['prefs_json'], true)), 'v' => (int)$row['version']]);
        }
        $prefs = $clean(json_decode((string)($_POST['prefs'] ?? ''), true));
        if ($prefs === null) err('Invalid display settings', 400);
        $json = json_encode($prefs);
        $now  = date('Y-m-d H:i:s');
        $up = $db->prepare('UPDATE ' . t('user_display_prefs') . ' SET prefs_json = ?, version = version + 1, updated_at = ? WHERE owner_key = ?');
        $up->execute([$json, $now, $owner]);
        if ($up->rowCount() === 0) {
            try {
                $db->prepare('INSERT INTO ' . t('user_display_prefs') . ' (owner_key, prefs_json, version, updated_at) VALUES (?, ?, 1, ?)')
                   ->execute([$owner, $json, $now]);
            } catch (PDOException $e2) {
                $up->execute([$json, $now, $owner]);
            }
        }
        $s = $db->prepare('SELECT version FROM ' . t('user_display_prefs') . ' WHERE owner_key = ? LIMIT 1');
        $s->execute([$owner]);
        ok(['prefs' => $prefs, 'v' => (int)$s->fetchColumn()]);
    } catch (PDOException $e) {
        err('Could not process display settings', 500);
    }
}

// ?? DASHBOARD KPIs ?????????????????????????????????????????
case 'stats':
    auth('analytics.view');
    $db = db();
    if (!$db) { error_log('[EG-Admin] DB error: ' . ($GLOBALS['__db_error'] ?? 'unknown')); err('Database connection failed. Please contact the administrator.', 503); }
    // Helper: safe query that returns 0 if table missing
    $safe = function(string $sql, mixed $default=0) use ($db) {
        try { $r=$db->query($sql); return $r ? $r->fetchColumn() : $default; }
        catch(PDOException $e) { return $default; }
    };
    $safeRow = function(string $sql) use ($db): array {
        try { $r=$db->query($sql); return $r ? ($r->fetch()?:[]) : []; }
        catch(PDOException $e) { return []; }
    };
    $safeAll = function(string $sql) use ($db): array {
        try { $r=$db->query($sql); return $r ? $r->fetchAll() : []; }
        catch(PDOException $e) { return []; }
    };

    // Check if schema is installed
    $tables = $db->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN);
    $hasOrders   = in_array(t('orders'),   $tables);
    $hasProducts = in_array(t('products'), $tables);
    if (!$hasOrders && !$hasProducts) {
        err('Database tables not found. Please run database/schema.sql in phpMyAdmin to create the tables. Found tables: '.implode(', ', array_slice($tables,0,10)), 503);
    }

    // Real orders.status ENUM starts at 'new' (no 'pending' value), and
    // 'delivered'/'cancelled' are valid as-is.
    $r = $safeRow("SELECT COUNT(*) c, COALESCE(SUM(status='new'),0) pending,
        COALESCE(SUM(status='delivered'),0) delivered, COALESCE(SUM(status='cancelled'),0) cancelled
        FROM `".t('orders')."`");
    $stats['orders']    = (int)($r['c']??0);
    $stats['pending']   = (int)($r['pending']??0);
    $stats['delivered'] = (int)($r['delivered']??0);
    $stats['cancelled'] = (int)($r['cancelled']??0);
    // Real transactions.status ENUM is pending/completed/failed/reversed
    // (no 'paid' value) -- 'completed' is what a settled payment is.
    $stats['revenue']       = (float)$safe("SELECT COALESCE(SUM(amount),0) FROM `".t('transactions')."` WHERE status='completed'");
    $stats['revenue_today'] = (float)$safe("SELECT COALESCE(SUM(amount),0) FROM `".t('transactions')."` WHERE status='completed' AND DATE(created_at)=CURDATE()");

    // Real products.status ENUM is active/pending/flagged/removed/draft
    // (no 'published' value).
    $r = $safeRow("SELECT COUNT(*) total, COALESCE(SUM(status='pending'),0) pending,
        COALESCE(SUM(status='active'),0) published FROM `".t('products')."`");
    $stats['products']         = (int)($r['total']??0);
    $stats['products_pending'] = (int)($r['pending']??0);
    $stats['products_live']    = (int)($r['published']??0);

    // Real sellers.status ENUM is pending/active/under_review/suspended/banned
    // (no 'approved' value).
    $r = $safeRow("SELECT COUNT(*) total, COALESCE(SUM(status='pending'),0) pending,
        COALESCE(SUM(status='active'),0) approved FROM `".t('sellers')."`");
    $stats['sellers']         = (int)($r['total']??0);
    $stats['sellers_pending'] = (int)($r['pending']??0);
    $stats['sellers_active']  = (int)($r['approved']??0);

    $stats['users']           = (int)$safe("SELECT COUNT(*) FROM `".t('users')."`");
    $stats['couriers']        = (int)$safe("SELECT COUNT(*) FROM `".t('couriers')."`");
    $stats['reviews_pending'] = (int)$safe("SELECT COUNT(*) FROM `".t('reviews')."` WHERE status='pending'");
    $stats['payouts_pending'] = (int)$safe("SELECT COUNT(*) FROM `".t('seller_payouts')."` WHERE status='pending'");
    $stats['recent_orders']   = $safeAll("SELECT o.*, o.order_ref code, o.total_amount total, u.full_name customer
        FROM `".t('orders')."` o
        LEFT JOIN `".t('users')."` u ON u.id=o.user_id ORDER BY o.created_at DESC LIMIT 8");

    ok($stats);

// ?? REVENUE CHART (30 days) ?????????????????????????????????
case 'chart_revenue':
    auth('analytics.view');
    try {
        $rows = db()->query("SELECT DATE(created_at) d, SUM(amount) rev, COUNT(*) cnt
            FROM `".t('transactions')."` WHERE status='completed' AND created_at >= DATE_SUB(CURDATE(),INTERVAL 30 DAY)
            GROUP BY DATE(created_at) ORDER BY d ASC")->fetchAll();
    } catch(PDOException $e) { $rows = []; }
    ok($rows);

// ?? ORDER STATUS CHART ?????????????????????????????????????
case 'chart_orders':
    auth('analytics.view');
    try { $rows = db()->query("SELECT status, COUNT(*) cnt FROM `".t('orders')."` GROUP BY status")->fetchAll(); }
    catch(PDOException $e) { $rows = []; }
    ok($rows);

// ?? TOP CATEGORIES CHART ????????????????????????????????????
case 'chart_categories':
    auth('analytics.view');
    try {
        $rows = db()->query("SELECT c.name_en cat, COUNT(p.id) cnt
            FROM `".t('categories')."` c LEFT JOIN `".t('products')."` p ON p.category_id=c.id
            GROUP BY c.id ORDER BY cnt DESC LIMIT 8")->fetchAll();
    } catch(PDOException $e) { $rows = []; }
    ok($rows);

// ?? TOP PRODUCTS (by units sold) ????????????????????????????
case 'top_products':
    auth('analytics.view');
    try {
        $rows = db()->query("SELECT p.id, p.name_en name, p.price, p.sold_count sold,
                (p.price * p.sold_count) revenue,
                (SELECT path FROM `".t('product_images')."` WHERE product_id=p.id ORDER BY sort_order LIMIT 1) thumb
            FROM `".t('products')."` p
            ORDER BY p.sold_count DESC LIMIT 5")->fetchAll();
    } catch(PDOException $e) { $rows = []; }
    ok($rows);

// ?? INVENTORY SNAPSHOT ??????????????????????????????????????
case 'inventory_snapshot':
    auth('analytics.view');
    try {
        $r = db()->query("SELECT COUNT(*) total,
                COALESCE(SUM(stock_qty<=0),0) out_of_stock,
                COALESCE(SUM(stock_qty>0 AND stock_qty<=COALESCE(low_stock_alert,5)),0) low_stock,
                COALESCE(SUM(stock_qty>COALESCE(low_stock_alert,5)),0) in_stock
            FROM `".t('products')."`")->fetch();
    } catch(PDOException $e) { $r = []; }
    ok($r ?: ['total'=>0,'out_of_stock'=>0,'low_stock'=>0,'in_stock'=>0]);

// ?? PRODUCTS ????????????????????????????????????????????????
case 'products':
    auth('products.view');
    $search = '%' . ($_GET['search'] ?? '') . '%';
    $status = $_GET['status'] ?? '';
    // Same 'published'/'rejected'/'archived' -> real enum mapping as
    // product_action -- the status filter dropdown sends the same
    // human-readable values, which never matched any real row before.
    $statusFilterMap = ['published' => 'active', 'rejected' => 'flagged', 'draft' => 'draft', 'archived' => 'removed', 'pending' => 'pending'];
    if ($status && isset($statusFilterMap[$status])) $status = $statusFilterMap[$status];
    $where  = "WHERE (p.name_en LIKE ? OR p.sku LIKE ?)";
    $params = [$search, $search];
    if ($status) { $where .= " AND p.status=?"; $params[] = $status; }

    $total = db()->prepare("SELECT COUNT(*) FROM ".t('products')." p $where");
    $total->execute($params);

    $sql = "SELECT p.*, c.name_en cat_name, s.store_name vendor
            FROM ".t('products')." p
            LEFT JOIN ".t('categories')." c ON c.id=p.category_id
            LEFT JOIN ".t('sellers')." s ON s.id=p.seller_id
            $where ORDER BY p.created_at DESC LIMIT $limit OFFSET $offset";
    $stmt = db()->prepare($sql); $stmt->execute($params);
    ok(['total'=>(int)$total->fetchColumn(),'page'=>$page,'rows'=>$stmt->fetchAll()]);

case 'product_action':
    auth('products.manage');
    $id     = (int)($_POST['id'] ?? 0);
    $status = $_POST['status'] ?? '';
    $reason = $_POST['reason'] ?? '';
    if (!$id) err('Missing id');
    // Frontend sends human-readable intents; products.status is actually
    // enum('active','pending','flagged','removed','draft') -- 'published',
    // 'rejected' and 'archived' were never valid values, so every approve/
    // reject click threw a DB error. Map to the real enum here instead of
    // touching every call site.
    $statusMap = ['published' => 'active', 'rejected' => 'flagged', 'draft' => 'draft', 'archived' => 'removed'];
    if (!isset($statusMap[$status])) err('Invalid status');
    $dbStatus = $statusMap[$status];

    $db = db();
    if (!$db) err('Database unavailable', 503);
    if (!hasCol(t('products'), 'rejection_reason')) {
        try { $db->exec("ALTER TABLE " . t('products') . " ADD COLUMN rejection_reason VARCHAR(255) DEFAULT NULL"); } catch (PDOException $e) {}
    }
    $db->prepare("UPDATE ".t('products')." SET status=?, rejection_reason=?, updated_at=NOW() WHERE id=?")
        ->execute([$dbStatus, $reason ?: null, $id]);
    ok(['id'=>$id,'status'=>$dbStatus]);

case 'delete_product':
    auth('products.manage');
    $id = (int)($_POST['id'] ?? 0);
    if (!$id) err('Missing id');
    db()->prepare("DELETE FROM ".t('products')." WHERE id=?")->execute([$id]);
    ok(['deleted'=>$id]);

case 'product_featured':
    auth('products.manage');
    $id  = (int)($_POST['id'] ?? 0);
    $val = (int)($_POST['featured'] ?? 0);
    db()->prepare("UPDATE ".t('products')." SET is_featured=? WHERE id=?")->execute([$val,$id]);
    ok(['id'=>$id,'featured'=>$val]);

// ?? VENDORS / SELLERS ???????????????????????????????????????
case 'vendors':
    auth('vendors.view');
    $search = '%' . ($_GET['search'] ?? '') . '%';
    $status = $_GET['status'] ?? '';
    // Same 'approved'/'rejected' -> real enum mapping as vendor_action.
    $vendorStatusMap = ['approved' => 'active', 'rejected' => 'banned', 'suspended' => 'suspended', 'pending' => 'pending'];
    if ($status && isset($vendorStatusMap[$status])) $status = $vendorStatusMap[$status];
    $where  = "WHERE (s.store_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)";
    $params = [$search, $search, $search];
    if ($status) { $where .= " AND s.status=?"; $params[] = $status; }

    $total = db()->prepare("SELECT COUNT(*) FROM ".t('sellers')." s LEFT JOIN ".t('users')." u ON u.id=s.user_id $where");
    $total->execute($params);

    $sql = "SELECT s.*, u.full_name, u.email, u.phone, u.created_at joined
            FROM ".t('sellers')." s LEFT JOIN ".t('users')." u ON u.id=s.user_id
            $where ORDER BY s.created_at DESC LIMIT $limit OFFSET $offset";
    $stmt = db()->prepare($sql); $stmt->execute($params);
    ok(['total'=>(int)$total->fetchColumn(),'page'=>$page,'rows'=>$stmt->fetchAll()]);

case 'vendor_action':
    auth('vendors.manage');
    $id     = (int)($_POST['id'] ?? 0);
    $status = $_POST['status'] ?? '';
    if (!$id || !$status) err('Missing data');
    // Frontend sends 'approved'/'rejected'; sellers.status is actually
    // enum('pending','active','under_review','suspended','banned') --
    // 'approved' isn't a real value (approving always failed at the DB),
    // and the old query also wrote to 'approved_at', a column that
    // doesn't exist at all (the real column is 'verified_at').
    $statusMap = ['approved' => 'active', 'suspended' => 'suspended', 'rejected' => 'banned', 'pending' => 'pending'];
    if (!isset($statusMap[$status])) err('Invalid status');
    $dbStatus = $statusMap[$status];
    $verifiedAt = $dbStatus === 'active' ? date('Y-m-d H:i:s') : null;
    db()->prepare("UPDATE ".t('sellers')." SET status=?, verified_at=?, updated_at=NOW() WHERE id=?")
        ->execute([$dbStatus, $verifiedAt, $id]);
    ok(['id'=>$id,'status'=>$dbStatus]);

case 'vendor_commission':
    auth('vendors.manage');
    $id  = (int)($_POST['id'] ?? 0);
    $pct = (float)($_POST['pct'] ?? 10);
    db()->prepare("UPDATE ".t('sellers')." SET commission_pct=? WHERE id=?")->execute([$pct,$id]);
    ok(['id'=>$id,'commission_pct'=>$pct]);

// ?? ORDERS ??????????????????????????????????????????????????
case 'orders':
    auth('orders.view');
    $db = db();
    if (!$db) err('Database unavailable', 503);
    try {
        $oTbl   = t('orders');
        $uTbl   = t('users');
        // Detect actual FK column name (customer_id or user_id)
        $fkCol  = hasCol($oTbl, 'customer_id') ? 'customer_id' : 'user_id';
        // Real column is order_ref (not 'code') -- confirmed against schema.
        $searchExpr = "(o.order_ref LIKE ? OR u.full_name LIKE ? OR u.phone LIKE ?)";
        $search  = '%' . ($_GET['search'] ?? '') . '%';
        $status  = $_GET['status'] ?? '';
        $params  = [$search, $search, $search];
        $where   = "WHERE $searchExpr";
        if ($status) { $where .= " AND o.status=?"; $params[] = $status; }

        $joinOn = "u.id=o.$fkCol";
        $tc = $db->prepare("SELECT COUNT(*) FROM `$oTbl` o LEFT JOIN `$uTbl` u ON $joinOn $where");
        $tc->execute($params);
        $totalCount = (int)$tc->fetchColumn();

        $hasPlacedAt = hasCol($oTbl, 'placed_at');
        $dateCol = $hasPlacedAt ? 'o.placed_at' : 'o.created_at';
        $sql = "SELECT o.*, o.order_ref code, o.total_amount total, u.full_name customer, u.phone customer_phone
                FROM `$oTbl` o LEFT JOIN `$uTbl` u ON $joinOn
                $where ORDER BY $dateCol DESC LIMIT $limit OFFSET $offset";
        $stmt = $db->prepare($sql); $stmt->execute($params);
        $rows = $stmt->fetchAll();

        // Item count
        $hasItemsTbl = (bool)$db->query("SHOW TABLES LIKE '$oTbl'")->fetchColumn()
                    && (bool)$db->query("SHOW TABLES LIKE '".t('order_items')."'")->fetchColumn();
        foreach ($rows as &$row) {
            $row['item_count'] = 0;
            if ($hasItemsTbl) {
                $ic = $db->prepare("SELECT COUNT(*) FROM `".t('order_items')."` WHERE order_id=?");
                $ic->execute([(int)$row['id']]);
                $row['item_count'] = (int)$ic->fetchColumn();
            }
        }
        ok(['total'=>$totalCount,'page'=>$page,'rows'=>$rows]);
    } catch(PDOException $e) { err('Orders query failed: '.$e->getMessage(), 500); }

case 'order_items':
    auth('orders.view');
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) err('Missing id');
    $items = db()->prepare("SELECT oi.*, oi.product_name name, oi.quantity qty, oi.unit_price price,
            oi.total_price line_total, s.store_name vendor
        FROM ".t('order_items')." oi
        LEFT JOIN ".t('sellers')." s ON s.id=oi.seller_id WHERE oi.order_id=?");
    $items->execute([$id]);
    $order = db()->prepare("SELECT o.*, o.order_ref code, o.total_amount total, u.full_name, u.email, u.phone
        FROM ".t('orders')." o
        LEFT JOIN ".t('users')." u ON u.id=o.user_id WHERE o.id=?");
    $order->execute([$id]);
    ok(['order'=>$order->fetch(),'items'=>$items->fetchAll()]);

case 'order_status':
    auth('orders.manage');
    $id     = (int)($_POST['id'] ?? 0);
    $status = $_POST['status'] ?? '';
    $allowedOrderStatus = ['new','confirmed','processing','packed','shipped','out_for_delivery','delivered','cancelled','returned','disputed'];
    if (!$id || !in_array($status, $allowedOrderStatus, true)) err('Missing or invalid status');
    db()->prepare("UPDATE ".t('orders')." SET status=?, updated_at=NOW() WHERE id=?")->execute([$status,$id]);
    // Escrow release reads order_items.status/delivered_at, not this
    // whole-order status -- setting the order to "delivered" here without
    // also cascading down would leave the customer's "Confirm Received"
    // button (and the seller's payout) stuck forever. Mirror it onto
    // every still-active item so an admin override actually unlocks escrow.
    if ($status === 'delivered') {
        if (!hasCol(t('order_items'), 'delivered_at')) {
            try { db()->exec("ALTER TABLE ".t('order_items')." ADD COLUMN delivered_at DATETIME DEFAULT NULL"); } catch (PDOException $e) {}
        }
        db()->prepare(
            "UPDATE ".t('order_items')." SET status='delivered', delivered_at=NOW()
             WHERE order_id=? AND status NOT IN ('delivered','cancelled','returned')"
        )->execute([$id]);
    }
    ok(['id'=>$id,'status'=>$status]);

// ?? USERS ???????????????????????????????????????????????????
case 'users':
    auth('users.view');
    $db = db();
    if (!$db) err('Database unavailable: '.($GLOBALS['__db_error']??'check config.php'), 503);
    $search = '%' . ($_GET['search'] ?? '') . '%';
    $where  = "WHERE (full_name LIKE ? OR email LIKE ? OR phone LIKE ?)";
    $params = [$search, $search, $search];
    try {
        $total = $db->prepare("SELECT COUNT(*) FROM `".t('users')."` $where");
        $total->execute($params);
        $sql = "SELECT id, full_name, email, phone, status, locale, created_at
                FROM `".t('users')."` $where ORDER BY created_at DESC LIMIT $limit OFFSET $offset";
        $stmt = $db->prepare($sql); $stmt->execute($params);
        ok(['total'=>(int)$total->fetchColumn(),'page'=>$page,'rows'=>$stmt->fetchAll()]);
    } catch(PDOException $e) { err('Users query failed: '.$e->getMessage(), 503); }

case 'user_status':
    auth('users.manage');
    $id     = (int)($_POST['id'] ?? 0);
    $status = $_POST['status'] ?? '';
    if (!$id || !in_array($status, ['active','banned','pending'])) err('Invalid');
    try { db()->prepare("UPDATE `".t('users')."` SET status=? WHERE id=?")->execute([$status,$id]); }
    catch(PDOException $e) { err('Update failed: '.$e->getMessage(), 503); }
    ok(['id'=>$id,'status'=>$status]);

// ?? CATEGORIES ??????????????????????????????????????????????
case 'categories':
    auth('marketing.view');
    $rows = db()->query("SELECT c.*, p.name_en parent_name,
        (SELECT COUNT(*) FROM ".t('products')." WHERE category_id=c.id) product_count
        FROM ".t('categories')." c LEFT JOIN ".t('categories')." p ON p.id=c.parent_id
        ORDER BY c.sort_order, c.id")->fetchAll();
    ok($rows);

case 'save_category':
    auth('marketing.manage');
    $id      = (int)($_POST['id'] ?? 0);
    $name_en = trim($_POST['name_en'] ?? '');
    $name_am = trim($_POST['name_am'] ?? '');
    $slug    = trim($_POST['slug'] ?? strtolower(preg_replace('/[^a-z0-9]+/','-',$name_en)));
    $icon    = trim($_POST['icon'] ?? '');
    $parent  = $_POST['parent_id'] ? (int)$_POST['parent_id'] : null;
    $sort    = (int)($_POST['sort_order'] ?? 0);
    $active  = (int)($_POST['is_active'] ?? 1);
    if (!$name_en) err('Name required');
    if ($id) {
        db()->prepare("UPDATE ".t('categories')." SET name_en=?,name_am=?,slug=?,icon=?,parent_id=?,sort_order=?,is_active=? WHERE id=?")
            ->execute([$name_en,$name_am,$slug,$icon,$parent,$sort,$active,$id]);
        ok(['id'=>$id,'action'=>'updated']);
    } else {
        db()->prepare("INSERT INTO ".t('categories')."(name_en,name_am,slug,icon,parent_id,sort_order,is_active) VALUES(?,?,?,?,?,?,?)")
            ->execute([$name_en,$name_am,$slug,$icon,$parent,$sort,$active]);
        ok(['id'=>db()->lastInsertId(),'action'=>'created']);
    }

case 'delete_category':
    auth('marketing.manage');
    $id = (int)($_POST['id'] ?? 0);
    if (!$id) err('Missing id');
    db()->prepare("DELETE FROM ".t('categories')." WHERE id=?")->execute([$id]);
    ok(['deleted'=>$id]);

// ?? TRANSACTIONS ????????????????????????????????????????????
case 'transactions':
    auth('finance.view');
    $db = db();
    if (!$db) err('Database unavailable', 503);
    try {
        $txTbl = $db->query("SHOW TABLES LIKE '".t('transactions')."'")->fetchColumn() ? t('transactions')
               : ($db->query("SHOW TABLES LIKE '".t('payments')."'")->fetchColumn()    ? t('payments') : null);
        if (!$txTbl) ok(['total'=>0,'page'=>$page,'rows'=>[],'note'=>'No transactions/payments table found']);
        $oTbl    = t('orders');
        $uTbl    = t('users');
        $fkCol   = hasCol($oTbl, 'customer_id') ? 'customer_id' : 'user_id';
        $codeExpr = 'o.order_ref order_code';
        // Detect if transactions table has order_id column
        $hasTxOrderId = hasCol($txTbl, 'order_id');
        $status  = $_GET['status'] ?? '';
        $where   = $status ? "WHERE t.status=?" : "";
        $params  = $status ? [$status] : [];
        $tc = $db->prepare("SELECT COUNT(*) FROM `$txTbl` t $where");
        $tc->execute($params);
        $txDateCol = hasCol($txTbl, 'created_at') ? 't.created_at'
                   : (hasCol($txTbl, 'paid_at')    ? 't.paid_at'
                   : (hasCol($txTbl, 'date')        ? 't.date' : 't.id'));
        if ($hasTxOrderId) {
            $sql = "SELECT t.*, $codeExpr, u.full_name customer
                    FROM `$txTbl` t
                    LEFT JOIN `$oTbl` o ON o.id=t.order_id
                    LEFT JOIN `$uTbl` u ON u.id=o.$fkCol
                    $where ORDER BY $txDateCol DESC LIMIT $limit OFFSET $offset";
        } else {
            $sql = "SELECT t.* FROM `$txTbl` t $where ORDER BY $txDateCol DESC LIMIT $limit OFFSET $offset";
        }
        $stmt = $db->prepare($sql); $stmt->execute($params);
        ok(['total'=>(int)$tc->fetchColumn(),'page'=>$page,'rows'=>$stmt->fetchAll()]);
    } catch(PDOException $e) { err('Transactions query failed: '.$e->getMessage(), 500); }

// ?? SELLER PAYOUTS ??????????????????????????????????????????
case 'payouts':
    auth('finance.view');
    $db = db();
    if (!$db) err('Database unavailable', 503);
    try {
        // Detect payout table name
        $payTbl = $db->query("SHOW TABLES LIKE '".t('seller_payouts')."'")->fetchColumn() ? t('seller_payouts')
                : ($db->query("SHOW TABLES LIKE '".t('vendor_payouts')."'")->fetchColumn()  ? t('vendor_payouts') : null);
        if (!$payTbl) ok(['total'=>0,'page'=>$page,'rows'=>[],'note'=>'No payouts table found']);
        // Detect vendor table name
        $venTbl = $db->query("SHOW TABLES LIKE '".t('sellers')."'")->fetchColumn() ? t('sellers')
                : ($db->query("SHOW TABLES LIKE '".t('vendors')."'")->fetchColumn()  ? t('vendors') : null);
        $status = $_GET['status'] ?? '';
        $where  = $status ? "WHERE sp.status=?" : "";
        $params = $status ? [$status] : [];
        $tc = $db->prepare("SELECT COUNT(*) FROM $payTbl sp $where");
        $tc->execute($params);
        // Detect actual name column in vendor/seller table
        $venNameCol = 'store_name';
        if ($venTbl) {
            $vCols = cols($venTbl);
            $venNameCol = in_array('shop_name', $vCols) ? 'shop_name'
                        : (in_array('store_name', $vCols) ? 'store_name'
                        : (in_array('name', $vCols) ? 'name' : null));
        }
        // Detect FK column in payouts table
        $payFk  = hasCol($payTbl, 'vendor_id') ? 'vendor_id' : 'seller_id';
        $venJoin = $venTbl ? "LEFT JOIN `$venTbl` s ON s.id=sp.$payFk" : '';
        $venCol  = ($venTbl && $venNameCol) ? "s.$venNameCol store_name," : "'--' store_name,";
        $venUser = ($venTbl && $venNameCol) ? "LEFT JOIN `".t('users')."` u ON u.id=s.user_id" : "";
        // Detect date column in payouts table
        $payDateCol = hasCol($payTbl, 'requested_at') ? 'sp.requested_at'
                    : (hasCol($payTbl, 'created_at')  ? 'sp.created_at' : 'sp.id');
        $userCols   = ($venTbl && $venNameCol) ? "u.full_name, u.phone, u.email," : "'--' full_name,'--' phone,'--' email,";
        $sql = "SELECT sp.*, $venCol $userCols '' dummy
                FROM `$payTbl` sp $venJoin $venUser
                $where ORDER BY $payDateCol DESC LIMIT $limit OFFSET $offset";
        $stmt = $db->prepare($sql); $stmt->execute($params);
        ok(['total'=>(int)$tc->fetchColumn(),'page'=>$page,'rows'=>$stmt->fetchAll()]);
    } catch(PDOException $e) { err('Payouts query failed: '.$e->getMessage(), 500); }

case 'payout_action': {
    auth('finance.manage');
    $id     = (int)($_POST['id'] ?? 0);
    $status = $_POST['status'] ?? '';
    if (!$id || !in_array($status, ['approved', 'paid', 'rejected'])) err('Invalid');

    $db = db();
    if (!$db) err('Database unavailable', 503);

    // 'paid' isn't a real seller_payouts.status ENUM value (only pending/
    // approved/processing/completed/rejected) -- this is where the button
    // used to silently fail. It's also the exact moment we should
    // actually pay the seller for real via Etel Pay, not just flip a flag.
    if ($status === 'paid') {
        $payout = $db->prepare(
            "SELECT sp.*, s.phone AS seller_phone FROM " . t('seller_payouts') . " sp
             JOIN " . t('sellers') . " s ON s.id = sp.seller_id
             WHERE sp.id = ? LIMIT 1"
        );
        $payout->execute([$id]);
        $row = $payout->fetch();
        if (!$row) err('Payout not found', 404);
        if ($row['status'] === 'completed') err('Already paid', 409);
        if (!$row['seller_phone']) err('This seller has no phone on file to pay out to', 422);

        $result = etelpay_bridge_partner_credit(
            $row['seller_phone'],
            (float)$row['amount'],
            'eg_payout_' . $id,
            'EtelGebeya payout #' . $id
        );
        if (!$result['ok']) err('Etel Pay payout failed: ' . $result['message'], 502);

        $db->prepare("UPDATE " . t('seller_payouts') . " SET status='completed', txn_ref=?, processed_at=NOW() WHERE id=?")
            ->execute([$result['tx_ref'], $id]);
        ok(['id' => $id, 'status' => 'completed', 'tx_ref' => $result['tx_ref']]);
    }

    $db->prepare("UPDATE " . t('seller_payouts') . " SET status=?, processed_at=IF(?='approved',NOW(),NULL) WHERE id=?")
        ->execute([$status, $status, $id]);
    ok(['id' => $id, 'status' => $status]);
}

// ?? COUPONS ?????????????????????????????????????????????????
case 'coupons':
    auth('marketing.view');
    $rows = db()->query("SELECT c.*,
        (SELECT COUNT(*) FROM ".t('orders')." WHERE coupon_code=c.code) used_real
        FROM ".t('coupons')." c ORDER BY c.created_at DESC")->fetchAll();
    ok($rows);

case 'save_coupon':
    auth('marketing.manage');
    $id      = (int)($_POST['id'] ?? 0);
    $code    = strtoupper(trim($_POST['code'] ?? ''));
    $type    = $_POST['type'] ?? 'percent';
    $value   = (float)($_POST['value'] ?? 0);
    $min_ord = (float)($_POST['min_order'] ?? 0);
    $max_use = (int)($_POST['max_uses'] ?? 100);
    $expires = $_POST['expires_at'] ?? null;
    $active  = (int)($_POST['is_active'] ?? 1);
    if (!$code || !$value) err('Code and value required');
    if ($id) {
        db()->prepare("UPDATE ".t('coupons')." SET code=?,type=?,value=?,min_order=?,max_uses=?,expires_at=?,is_active=? WHERE id=?")
            ->execute([$code,$type,$value,$min_ord,$max_use,$expires,$active,$id]);
        ok(['id'=>$id,'action'=>'updated']);
    } else {
        db()->prepare("INSERT INTO ".t('coupons')."(code,type,value,min_order,max_uses,expires_at,is_active) VALUES(?,?,?,?,?,?,?)")
            ->execute([$code,$type,$value,$min_ord,$max_use,$expires,$active]);
        ok(['id'=>db()->lastInsertId(),'action'=>'created']);
    }

case 'delete_coupon':
    auth('marketing.manage');
    $id = (int)($_POST['id'] ?? 0);
    db()->prepare("DELETE FROM ".t('coupons')." WHERE id=?")->execute([$id]);
    ok(['deleted'=>$id]);

// ?? REVIEWS ?????????????????????????????????????????????????
case 'reviews':
    auth('support.view');
    $db = db();
    if (!$db) err('Database unavailable', 503);
    try {
        $rTbl   = t('reviews');
        $rFkCol = hasCol($rTbl, 'customer_id') ? 'customer_id' : 'user_id';
        $status = $_GET['status'] ?? '';
        $where  = $status ? "WHERE r.status=?" : "";
        $params = $status ? [$status] : [];
        $tc = $db->prepare("SELECT COUNT(*) FROM `$rTbl` r $where");
        $tc->execute($params);
        $sql = "SELECT r.*, u.full_name reviewer, p.name_en product_name
                FROM `$rTbl` r
                LEFT JOIN `".t('users')."` u ON u.id=r.$rFkCol
                LEFT JOIN `".t('products')."` p ON p.id=r.product_id
                $where ORDER BY r.created_at DESC LIMIT $limit OFFSET $offset";
        $stmt = $db->prepare($sql); $stmt->execute($params);
        ok(['total'=>(int)$tc->fetchColumn(),'page'=>$page,'rows'=>$stmt->fetchAll()]);
    } catch(PDOException $e) { err('Reviews query failed: '.$e->getMessage(), 500); }

case 'review_action':
    auth('support.manage');
    $id     = (int)($_POST['id'] ?? 0);
    $status = $_POST['status'] ?? '';
    if (!$id || !in_array($status,['approved','rejected','pending'])) err('Invalid');
    db()->prepare("UPDATE ".t('reviews')." SET status=? WHERE id=?")->execute([$status,$id]);
    ok(['id'=>$id,'status'=>$status]);

// ?? DISPUTES ????????????????????????????????????????????????
case 'disputes':
    auth('support.view');
    $db = db();
    if (!$db) err('Database unavailable', 503);
    try {
        $dTbl = t('disputes');
        if (!$db->query("SHOW TABLES LIKE '$dTbl'")->fetchColumn())
            ok(['total'=>0,'page'=>$page,'rows'=>[],'note'=>'Disputes table not yet created']);
        $oTbl     = t('orders');
        $uTbl     = t('users');
        $fkCol    = hasCol($oTbl, 'customer_id') ? 'customer_id' : 'user_id';
        $codeExpr = 'o.order_ref order_code';
        // Detect customer FK in disputes table
        $dUserCol = hasCol($dTbl, 'user_id') ? 'user_id' : (hasCol($dTbl, 'customer_id') ? 'customer_id' : null);
        $status   = $_GET['status'] ?? '';
        $where    = $status ? "WHERE d.status=?" : "";
        $params   = $status ? [$status] : [];
        $tc = $db->prepare("SELECT COUNT(*) FROM `$dTbl` d $where");
        $tc->execute($params);
        $userJoin   = $dUserCol ? "LEFT JOIN `$uTbl` u ON u.id=d.$dUserCol" : "";
        $userSel    = $dUserCol ? "u.full_name customer," : "'--' customer,";
        // Detect date column in disputes table
        $dCols      = cols($dTbl);
        $dDateCol   = in_array('opened_at',    $dCols) ? 'd.opened_at'
                    : (in_array('created_at',   $dCols) ? 'd.created_at'
                    : (in_array('submitted_at', $dCols) ? 'd.submitted_at'
                    : (in_array('date',         $dCols) ? 'd.date' : 'd.id')));
        // Detect order FK column in disputes
        $dOrderCol  = hasCol($dTbl, 'order_id') ? 'order_id' : null;
        $orderJoin  = $dOrderCol ? "LEFT JOIN `$oTbl` o ON o.id=d.$dOrderCol" : "";
        $orderSel   = $dOrderCol ? "$codeExpr," : "'' order_code,";
        $sql = "SELECT d.*, $orderSel $userSel '' dummy
                FROM `$dTbl` d
                $orderJoin
                $userJoin
                $where ORDER BY $dDateCol DESC LIMIT $limit OFFSET $offset";
        $stmt = $db->prepare($sql); $stmt->execute($params);
        ok(['total'=>(int)$tc->fetchColumn(),'page'=>$page,'rows'=>$stmt->fetchAll()]);
    } catch(PDOException $e) { err('Disputes query failed: '.$e->getMessage(), 500); }

// Resolve a customer-filed dispute. Escrow stays held on any order with
// an open dispute (see EscrowService::hasOpenDispute) -- this is the only
// way those funds move once a dispute exists; the 5-day auto-release
// cron and the customer's own "Confirm Received" button both back off.
case 'dispute_resolve':
    auth('support.manage');
    $db = db();
    if (!$db) err('Database unavailable', 503);
    $id            = (int)($_POST['id'] ?? 0);
    $resolution    = $_POST['resolution'] ?? '';
    $resolutionNote = trim($_POST['resolution_note'] ?? '');
    if (!$id || !in_array($resolution, ['refund_buyer','no_refund'], true)) {
        err('id and a valid resolution (refund_buyer or no_refund) are required');
    }
    try {
        $dispute = $db->prepare("SELECT * FROM ".t('disputes')." WHERE id=? LIMIT 1");
        $dispute->execute([$id]);
        $d = $dispute->fetch();
        if (!$d) err('Dispute not found', 404);
        if ($d['status'] === 'resolved' || $d['status'] === 'closed') err('Dispute already resolved');

        $order = $db->prepare("SELECT o.* FROM ".t('orders')." o WHERE o.id=?");
        $order->execute([(int)$d['order_id']]);
        $ord = $order->fetch();
        if (!$ord) err('Order not found for this dispute', 404);

        $holds = $db->prepare("SELECT * FROM ".t('order_seller_escrow')." WHERE order_id=? AND status='held'");
        $holds->execute([$ord['id']]);
        $holdRows = $holds->fetchAll();
        if (!$holdRows) err('No held escrow funds on this order to resolve', 422);

        $etelPayAction = ($resolution === 'refund_buyer') ? 'ep_escrow_reverse' : 'ep_escrow_release';
        $txRef = null;
        $anyOk = false;
        foreach ($holdRows as $hold) {
            $r = etelpay_bridge_escrow_resolve($etelPayAction, $hold['tx_ref']);
            if ($r['ok']) {
                $newStatus = ($resolution === 'refund_buyer') ? 'refunded' : 'released';
                $db->prepare("UPDATE ".t('order_seller_escrow')." SET status=?, released_at=NOW() WHERE id=?")->execute([$newStatus, $hold['id']]);
                $db->prepare("UPDATE ".t('order_items')." SET escrow_status=? WHERE order_id=? AND seller_id=?")->execute([$newStatus, $ord['id'], $hold['seller_id']]);
                $txRef = $hold['tx_ref'];
                $anyOk = true;
            }
        }
        if (!$anyOk) err('Etel Pay resolve failed for all held funds on this order', 500);

        if ($resolution === 'refund_buyer') {
            $db->prepare("UPDATE ".t('orders')." SET payment_status='refunded' WHERE id=?")->execute([$ord['id']]);
            $db->prepare("UPDATE ".t('transactions')." SET status='reversed' WHERE order_id=? AND type='payment'")->execute([$ord['id']]);
        } else {
            $db->prepare("UPDATE ".t('transactions')." SET status='completed' WHERE order_id=? AND type='payment'")->execute([$ord['id']]);
        }

        $db->prepare("UPDATE ".t('disputes')." SET status='resolved', resolution=?, resolution_note=?, resolved_at=NOW() WHERE id=?")
           ->execute([$resolution, $resolutionNote, $id]);
        ok(['id'=>$id, 'resolution'=>$resolution, 'tx_ref'=>$txRef]);
    } catch (PDOException $e) { err('Dispute resolution failed: '.$e->getMessage(), 500); }

// ?? NOTIFICATIONS ???????????????????????????????????????????
case 'notifications':
    auth('marketing.manage');
    $rows = db()->query("SELECT * FROM ".t('notifications')." ORDER BY created_at DESC LIMIT 50")->fetchAll();
    ok($rows);

// ?? AUDIT LOG ??????????????????????????????????????????????
case 'audit_log':
    auth('owner.only');
    $rows = db()->query("SELECT al.*, a.email admin_email FROM ".t('audit_log')." al
        LEFT JOIN ".t('admins')." a ON a.id=al.admin_id
        ORDER BY al.created_at DESC LIMIT 100")->fetchAll();
    ok($rows);

// ?? SETTINGS ????????????????????????????????????????????????
case 'settings':
    auth('settings.view');
    $rows = db()->query("SELECT key_name, value FROM ".t('settings'))->fetchAll(PDO::FETCH_KEY_PAIR);
    ok($rows);

case 'save_settings':
    auth('settings.manage');
    $data = $_POST;
    unset($data['action'], $data['auth']);
    $db = db();
    foreach ($data as $k => $v) {
        $db->prepare("INSERT INTO ".t('settings')."(key_name,value) VALUES(?,?) ON DUPLICATE KEY UPDATE value=?,updated_at=NOW()")
            ->execute([$k,$v,$v]);
    }
    ok(['saved' => count($data)]);

// ?? CODE AUDIT ?????????????????????????????????????????????
case 'run_audit':
    auth('owner.only');
    require_once dirname(__DIR__) . '/audit_agent.php';
    $provider = $_POST['provider'] ?? $_GET['provider'] ?? 'gemini';
    $report = etel_run_self_audit(dirname(__DIR__), 'EtelGebeya', $provider, db());
    if (isset($report['error'])) err($report['error'], 502);
    ok($report);

case 'run_audit_settings':
    auth('owner.only');
    require_once dirname(__DIR__) . '/audit_agent.php';
    ok(etel_audit_get_config(db()));

case 'save_audit_settings':
    auth('owner.only');
    require_once dirname(__DIR__) . '/audit_agent.php';
    $geminiKey       = trim($_POST['gemini_key'] ?? '');
    $openrouterKey   = trim($_POST['openrouter_key'] ?? '');
    $openrouterModel = trim($_POST['openrouter_model'] ?? '');
    $provider        = trim($_POST['default_provider'] ?? 'gemini');
    if (!in_array($provider, ['gemini', 'openrouter'], true)) $provider = 'gemini';
    if ($provider === 'gemini' && !$geminiKey) err('Gemini API key is required when Gemini is the default provider', 400);
    if ($provider === 'openrouter' && !$openrouterKey) err('OpenRouter API key is required when OpenRouter is the default provider', 400);
    if (!$openrouterModel) $openrouterModel = 'anthropic/claude-3.5-sonnet';
    $pdo = db();
    etel_audit_ensure_settings_table($pdo);
    try {
        $pdo->prepare("INSERT INTO audit_settings (id, gemini_key, openrouter_key, openrouter_model, default_provider) VALUES (1, ?, ?, ?, ?)
                       ON DUPLICATE KEY UPDATE gemini_key=VALUES(gemini_key), openrouter_key=VALUES(openrouter_key), openrouter_model=VALUES(openrouter_model), default_provider=VALUES(default_provider)")
            ->execute([$geminiKey, $openrouterKey, $openrouterModel, $provider]);
        ok(['message' => 'Audit settings saved']);
    } catch (Exception $e) {
        err('Could not save audit settings', 500);
    }

// ?? PROMOTIONS ?????????????????????????????????????????????
case 'promotions':
    auth('marketing.view');
    $rows = db()->query("SELECT * FROM ".t('promotions')." ORDER BY created_at DESC")->fetchAll();
    ok($rows);

// ?? COURIERS ???????????????????????????????????????????????
case 'couriers':
    auth('vendors.manage');
    $db = db();
    if (!$db) err('Database unavailable', 503);
    try {
        $cTbl = t('couriers');
        if (!$db->query("SHOW TABLES LIKE '$cTbl'")->fetchColumn())
            ok(['rows'=>[],'note'=>'Couriers table not yet created']);
        // Detect what columns the couriers table actually has
        $cCols      = cols($cTbl);
        $hasUserId  = in_array('user_id',  $cCols);
        $hasCreated = in_array('created_at', $cCols);
        $orderBy    = $hasCreated ? "c.created_at DESC" : "c.id DESC";
        if ($hasUserId) {
            $sql  = "SELECT c.*, u.full_name, u.phone, u.email
                     FROM `$cTbl` c LEFT JOIN `".t('users')."` u ON u.id=c.user_id
                     ORDER BY $orderBy LIMIT 100";
        } else {
            $sql  = "SELECT c.* FROM `$cTbl` c ORDER BY $orderBy LIMIT 100";
        }
        $rows = $db->query($sql)->fetchAll();
        ok(['rows'=>$rows]);
    } catch(PDOException $e) { err('Couriers query failed: '.$e->getMessage(), 500); }

// ?? QUICK COUNTS (badge refresh) ????????????????????????????
case 'badges':
    auth('marketing.manage');
    $db = db();
    if (!$db) ok(['products_pending'=>0,'vendors_pending'=>0,'payouts_pending'=>0,'reviews_pending'=>0,'disputes_open'=>0,'db_error'=>$GLOBALS['__db_error']??'no db']);
    // Safe count -- returns 0 if table doesn't exist
    $safeQ = function(string $tbl, string $where) use ($db): int {
        try {
            $r = $db->query("SELECT COUNT(*) FROM `$tbl` WHERE $where");
            return $r ? (int)$r->fetchColumn() : 0;
        } catch(PDOException $e) { return 0; }
    };
    // Detect actual table names on this server
    $venTbl  = $db->query("SHOW TABLES LIKE '".t('sellers')."'")->fetchColumn()      ? t('sellers')       : t('vendors');
    $payTbl  = $db->query("SHOW TABLES LIKE '".t('seller_payouts')."'")->fetchColumn() ? t('seller_payouts') : t('vendor_payouts');
    ok([
        'products_pending' => $safeQ(t('products'), "status='pending'"),
        'vendors_pending'  => $safeQ($venTbl,        "status='pending'"),
        'payouts_pending'  => $safeQ($payTbl,         "status='pending'"),
        'reviews_pending'  => $safeQ(t('reviews'),   "status='pending'"),
        'disputes_open'    => $safeQ(t('disputes'),  "status='open'"),
    ]);

case 'admin_list_role_permissions':
    auth('owner.only');
    $db = db();
    $rows = $db->query('SELECT id, role_name, capabilities, updated_at FROM gebeya_role_permissions ORDER BY role_name ASC')->fetchAll(PDO::FETCH_ASSOC);
    foreach ($rows as &$r) $r['capabilities'] = json_decode($r['capabilities'], true) ?: [];
    ok(['roles' => $rows, 'all_capabilities' => [
        'orders.view', 'orders.manage', 'products.view', 'products.manage',
        'vendors.view', 'vendors.manage', 'users.view', 'users.manage',
        'finance.view', 'finance.manage', 'support.view', 'support.manage',
        'marketing.view', 'marketing.manage', 'settings.view', 'settings.manage',
        'analytics.view', 'owner.only',
    ]]);

case 'admin_update_role_permissions':
    auth('owner.only');
    $db = db();
    $role_name = trim((string)($_POST['role_name'] ?? ''));
    $caps = $_POST['capabilities'] ?? [];
    if (!$role_name) err('role_name is required', 400);
    if (!is_array($caps)) $caps = json_decode((string)$caps, true) ?: [];
    $caps = array_values(array_unique(array_map('strval', $caps)));
    $db->prepare('INSERT INTO gebeya_role_permissions (role_name, capabilities) VALUES (?, ?)
                  ON DUPLICATE KEY UPDATE capabilities = VALUES(capabilities)')
       ->execute([$role_name, json_encode($caps)]);
    ok(['message' => "Permissions saved for \"$role_name\""]);

case 'admin_delete_role_permissions':
    auth('owner.only');
    $db = db();
    $id = (int)($_POST['id'] ?? 0);
    if (!$id) err('id is required', 400);
    $db->prepare('DELETE FROM gebeya_role_permissions WHERE id = ?')->execute([$id]);
    ok(['message' => 'Role deleted']);

case 'admin_get_my_capabilities':
    auth();
    $db = db();
    $admin = current_gebeya_admin();
    require_once __DIR__ . '/staff_demo.php';
    $isDemo = $admin ? eg_staff_is_demo($db, $admin) : false;
    $caps = $admin ? gebeya_admin_capabilities($db, $admin) : ['*'];
    ok(['capabilities' => $caps, 'role' => $admin['role'] ?? null, 'name' => $admin['full_name'] ?? null, 'demo' => $isDemo,
        'phone_hint' => ($admin && !empty($admin['phone'])) ? ('...' . substr(preg_replace('/[^0-9]/', '', (string) $admin['phone']), -4)) : null,
        'etel_id' => ($admin && !$isDemo && !empty($admin['etel_id'])) ? (string) $admin['etel_id'] : null,
        'test_period' => (in_array('*', $caps, true) || $isDemo) ? eg_staff_test_on($db) : null]);

default:
    err("Unknown action: $action", 404);
}
