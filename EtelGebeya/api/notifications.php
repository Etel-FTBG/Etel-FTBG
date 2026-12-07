<?php
// ============================================================
//  ETEL GEBEYA -- Notification centre (the bell). Plain ASCII.
//  Items are read live from the shop tables (nothing is stored except who has read what).
//  Each item needs the capability of its page. Critical first, then the rest.
//  Works on MySQL and SQLite so the tests run it for real.
// ============================================================

/** key, capability, tables to try, where, level, page, text ({n} = count) */
function eg_notif_sources(): array {
    return array(
        array('disputes_open',  'support.view',  array('disputes'),                         "status = 'open'",    'critical', 'disputes',     '{n} open dispute(s) need an answer'),
        array('orders_late',    'orders.view',   array('orders'),                           'LATE',               'critical', 'orders',       '{n} order(s) waiting for more than 1 day'),
        array('payouts_pending','finance.view',  array('seller_payouts', 'vendor_payouts'), "status = 'pending'", 'normal',   'payouts',      '{n} seller payout request(s)'),
        array('vendors_pending','vendors.view',  array('sellers', 'vendors'),               "status = 'pending'", 'normal',   'vendors',      '{n} seller(s) waiting for approval'),
        array('products_pending','products.view',array('products'),                         "status = 'pending'", 'normal',   'products',     '{n} product(s) waiting for approval'),
        array('reviews_pending','support.view',  array('reviews'),                          "status = 'pending'", 'normal',   'reviews',      '{n} review(s) to moderate'),
        array('low_stock',      'products.view', array('products'),                         'LOWSTOCK',           'normal',   'products',     '{n} product(s) running low on stock'),
    );
}
function eg_notif_pfx(string $name): string { return (defined('TBL') ? TBL : '') . $name; }
function eg_notif_one(PDO $pdo, string $table, string $where, string $cutoff): ?int {
    $sql = 'SELECT COUNT(*) FROM ' . eg_notif_pfx($table) . ' WHERE ';
    $args = array();
    if ($where === 'LATE') {
        foreach (array('created_at', 'placed_at') as $col) {
            try { $s = $pdo->prepare($sql . "status = 'pending' AND $col < ?"); $s->execute(array($cutoff)); return (int) $s->fetchColumn(); } catch (\Throwable $e) {}
        }
        return null;
    }
    if ($where === 'LOWSTOCK') $where = "status = 'active' AND stock_qty <= low_stock_alert";
    try { $s = $pdo->query($sql . $where); return (int) $s->fetchColumn(); } catch (\Throwable $e) { return null; }
}
/** Counts for the sources the person may see (a source with no table counts as 0). */
function eg_notif_counts(PDO $pdo, array $caps): array {
    $all = in_array('*', $caps, true);
    $cutoff = date('Y-m-d H:i:s', time() - 86400);
    $out = array();
    foreach (eg_notif_sources() as $s) {
        if (!$all && !in_array($s[1], $caps, true)) continue;
        $n = 0;
        foreach ($s[2] as $tbl) { $r = eg_notif_one($pdo, $tbl, $s[3], $cutoff); if ($r !== null) { $n = $r; break; } }
        $out[$s[0]] = $n;
    }
    return $out;
}
/** Pure: counts + who + reads -> the list for the bell. $reads = key => count already seen. */
function eg_notif_build(array $counts, bool $isOwner, bool $testOn, array $reads): array {
    $items = array();
    foreach (eg_notif_sources() as $s) {
        if (empty($counts[$s[0]])) continue;
        $n = (int) $counts[$s[0]];
        $items[] = array('key' => $s[0], 'level' => $s[4], 'count' => $n, 'page' => $s[5],
            'text' => str_replace('{n}', (string) $n, $s[6]), 'unread' => !isset($reads[$s[0]]) || $n > (int) $reads[$s[0]]);
    }
    if ($isOwner && $testOn) {
        $items[] = array('key' => 'test_period', 'level' => 'critical', 'count' => 1, 'page' => 'staff',
            'text' => 'Test period is ON. Turn it OFF before launch day.', 'unread' => !isset($reads['test_period']));
    }
    usort($items, function ($a, $b) {
        $la = $a['level'] === 'critical' ? 0 : 1; $lb = $b['level'] === 'critical' ? 0 : 1;
        return $la === $lb ? 0 : ($la < $lb ? -1 : 1);
    });
    return $items;
}
function eg_notif_ensure(PDO $pdo): void {
    static $done = array();
    $k = spl_object_id($pdo);
    if (isset($done[$k])) return;
    $done[$k] = true;
    $sqlite = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite';
    try {
        $pdo->exec('CREATE TABLE IF NOT EXISTS gebeya_notif_reads (admin_id INT NOT NULL, item_key VARCHAR(40) NOT NULL, seen_count INT NOT NULL DEFAULT 0, read_at DATETIME NOT NULL, PRIMARY KEY (admin_id, item_key))' . ($sqlite ? '' : ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4'));
    } catch (\Throwable $e) {}
}
function eg_notif_reads(PDO $pdo, int $adminId): array {
    eg_notif_ensure($pdo);
    $out = array();
    try {
        $s = $pdo->prepare('SELECT item_key, seen_count FROM gebeya_notif_reads WHERE admin_id = ?'); $s->execute(array($adminId));
        foreach ($s->fetchAll() as $r) $out[$r['item_key']] = (int) $r['seen_count'];
    } catch (\Throwable $e) {}
    return $out;
}
/** Mark one key (or every item in $items when $key is 'all') as read for this person. */
function eg_notif_mark(PDO $pdo, int $adminId, string $key, array $items): int {
    eg_notif_ensure($pdo);
    $n = 0;
    foreach ($items as $it) {
        if ($key !== 'all' && $it['key'] !== $key) continue;
        $pdo->prepare('DELETE FROM gebeya_notif_reads WHERE admin_id = ? AND item_key = ?')->execute(array($adminId, $it['key']));
        $pdo->prepare('INSERT INTO gebeya_notif_reads (admin_id, item_key, seen_count, read_at) VALUES (?,?,?,?)')->execute(array($adminId, $it['key'], (int) $it['count'], date('Y-m-d H:i:s')));
        $n++;
    }
    return $n;
}
function eg_notif_list(PDO $pdo, array $caps, int $adminId): array {
    require_once __DIR__ . '/staff_demo.php';
    $isOwner = in_array('*', $caps, true);
    $items = eg_notif_build(eg_notif_counts($pdo, $caps), $isOwner, $isOwner && eg_staff_test_on($pdo), eg_notif_reads($pdo, $adminId));
    if ($isOwner) {   // Super Admin only: add the other Etel systems
        require_once __DIR__ . '/etel_remote_bell.php';
        $reads = eg_notif_reads($pdo, $adminId);
        foreach (eg_remote_items() as $r) { $r['unread'] = !isset($reads[$r['key']]) || $r['count'] > (int) $reads[$r['key']]; $items[] = $r; }
        usort($items, function ($a, $b) { $la = $a['level'] === 'critical' ? 0 : 1; $lb = $b['level'] === 'critical' ? 0 : 1; return $la <=> $lb; });
    }
    $unread = 0; $crit = 0;
    foreach ($items as $it) { if ($it['unread']) { $unread++; if ($it['level'] === 'critical') $crit++; } }
    return array('items' => $items, 'unread' => $unread, 'critical_unread' => $crit);
}
function eg_notif_api(string $action): void {
    auth();
    $pdo = db();
    if (!$pdo) err('Database unavailable', 500);
    $me = function_exists('current_gebeya_admin') ? current_gebeya_admin() : null;
    $caps = $me ? gebeya_admin_capabilities($pdo, $me) : array('*');
    $id = $me ? (int) $me['id'] : 0;
    if ($action === 'notifications_mark') {
        $list = eg_notif_list($pdo, $caps, $id);
        $n = eg_notif_mark($pdo, $id, trim((string) ($_POST['key'] ?? 'all')), $list['items']);
        ok(eg_notif_list($pdo, $caps, $id) + array('marked' => $n));
    }
    ok(eg_notif_list($pdo, $caps, $id));
}
