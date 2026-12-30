<?php
// ============================================================
// ETEL Delivery - Etel-ID roles: push the Delivery roles (courier, service giver, agent, equb) to Etel-ID so its Home shows the app tile.
// See api/lib/etelid_role_sync.php and, on the Etel-ID side, the service route sync_app_role.
//   admin_get_role_sync   {}  -> { granted, revoked, nomember, apps:{app:label} }
//   admin_run_role_sync   {}  -> { people, sent, failed, nomember, why, stopped, granted, revoked }   (sends only what changed)
// Admin only (settings.manage). Sign-in code is not touched.
// ============================================================
require_once __DIR__ . '/../lib/etelid_role_sync.php';

switch ($action) {

case 'admin_get_role_sync': {
    $pdo = db();
    require_admin($pdo, 'settings.manage');
    $s = etel_role_sync_stats($pdo);
    ok(array('granted' => $s['granted'], 'revoked' => $s['revoked'], 'nomember' => $s['nomember'], 'apps' => etel_role_sync_apps()));
    break;
}

case 'admin_run_role_sync': {
    $pdo = db();
    $admin = require_admin($pdo, 'settings.manage');
    $r = etel_role_sync_all($pdo, 300);
    $s = etel_role_sync_stats($pdo);
    error_log('[ETEL][role-sync] run by admin ' . intval(isset($admin['id']) ? $admin['id'] : 0) . ': people ' . $r['people'] . ', sent ' . $r['sent'] . ', failed ' . $r['failed']);
    ok(array('people' => $r['people'], 'sent' => $r['sent'], 'failed' => $r['failed'], 'nomember' => $r['nomember'], 'why' => $r['why'], 'stopped' => $r['stopped'],
        'granted' => $s['granted'], 'revoked' => $s['revoked']));
    break;
}

}
