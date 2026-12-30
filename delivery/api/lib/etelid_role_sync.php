<?php
// ============================================================
// ETEL Delivery -> Etel-ID: tell Etel-ID which Delivery roles a person holds, so Etel-ID Home shows the matching app tile.
//
// Roles pushed (only these four): courier, servicegiver, agent, equb. Etel-ID decides what each one means (service route sync_app_role,
// EtelId/includes/class-etelid-service-api.php): this side names only the APP, never a company or a role text, so it cannot grant a staff
// or admin role anywhere. Nothing about the person except their Etel-ID (or phone, to find them) is sent, and only over the existing service key.
//
// Rules:
//   * Holds the role in Delivery = courier: approved and active; servicegiver: verified (or active/approved); agent: approved; equb: an active member.
//   * Only a CHANGE is sent (table etelid_role_sync remembers granted / revoked per person and app), so it is cheap to call often.
//   * Never throws, never blocks the caller. Failures are counted and shown to the admin as a plain sentence; nothing logs a phone or a key.
//   * Called after an admin approves / rejects a courier or an agent, from the admin button (Settings > Owner tools > Etel-ID roles),
//     and when the person signs in with their Etel-ID.
// The service key needs the scope "sync_app_role" (or be the master key) on the Etel-ID side.
// ASCII only. PHP 5.6.
// ============================================================
if (!function_exists('etel_role_sync_apps')) {

function etel_role_sync_apps() {
    return array('courier' => 'Courier', 'servicegiver' => 'Service Giver', 'agent' => 'Agent', 'equb' => 'Equb');
}

function etel_role_sync_ensure_table($pdo) {
    static $done = array();
    $id = spl_object_hash($pdo);
    if (!empty($done[$id])) return true;
    try {
        $pdo->exec('CREATE TABLE IF NOT EXISTS etelid_role_sync (
            user_id INT NOT NULL,
            app VARCHAR(20) NOT NULL,
            state VARCHAR(10) NOT NULL DEFAULT \'granted\',
            synced_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (user_id, app)
        )');
        $done[$id] = true;
    } catch (Exception $e) { error_log('[ETEL] etelid_role_sync table: ' . $e->getMessage()); return false; }
    return true;
}

/* One yes/no question to the Delivery database. A missing table or column just means "no". */
function etel_role_sync_has($pdo, $sql, $uid) {
    try { $q = $pdo->prepare($sql); $q->execute(array((int) $uid)); return (bool) $q->fetchColumn(); }
    catch (Exception $e) { return false; }
}

/* app => true/false: does this Delivery user hold the role now? */
function etel_role_sync_holds($pdo, $uid) {
    $courier = etel_role_sync_has($pdo, "SELECT 1 FROM couriers WHERE user_id = ? AND active = 1 AND approval_status = 'approved' LIMIT 1", $uid)
        || etel_role_sync_has($pdo, "SELECT 1 FROM couriers WHERE user_id = ? AND active = 1 LIMIT 1", $uid) && !etel_role_sync_has($pdo, "SELECT 1 FROM couriers WHERE user_id = ? AND approval_status IS NOT NULL LIMIT 1", $uid);
    return array(
        'courier'      => $courier,
        'servicegiver' => etel_role_sync_has($pdo, "SELECT 1 FROM service_givers WHERE user_id = ? AND active = 1 AND status IN ('verified','active','approved') LIMIT 1", $uid),
        'agent'        => etel_role_sync_has($pdo, "SELECT 1 FROM fa_agents WHERE user_id = ? AND status = 'approved' LIMIT 1", $uid),
        'equb'         => etel_role_sync_has($pdo, "SELECT 1 FROM equb_members WHERE user_id = ? AND status = 'active' LIMIT 1", $uid),
    );
}

/* Ask Etel-ID. Returns array('ok' => bool, 'code' => string). */
function etel_role_sync_send($identifier, $app, $grant) {
    if (isset($GLOBALS['ETEL_ROLE_SYNC_SENDER'])) return call_user_func($GLOBALS['ETEL_ROLE_SYNC_SENDER'], $identifier, $app, $grant);
    if (!function_exists('etelid_bridge_service_call')) {
        $f = __DIR__ . '/../etelid_bridge.php';
        if (is_file($f)) { try { require_once $f; } catch (Exception $e) { /* handled below */ } }
    }
    if (!function_exists('etelid_bridge_service_call')) return array('ok' => false, 'code' => 'no_bridge');
    $d = etelid_bridge_service_call('sync_app_role', array('identifier' => $identifier, 'app' => $app, 'grant' => $grant ? '1' : '0'), 6);
    if (!is_array($d)) return array('ok' => false, 'code' => 'no_answer');
    if (!empty($d['ok'])) return array('ok' => true, 'code' => 'ok');
    return array('ok' => false, 'code' => isset($d['code']) ? (string) $d['code'] : 'refused');
}

/* A plain sentence for the admin. */
function etel_role_sync_why($code) {
    $m = array(
        'no_answer'   => 'Etel-ID did not answer. The service key is not set on this server, or Etel-ID could not be reached.',
        'no_bridge'   => 'The Etel-ID link file is missing on this server.',
        'forbidden'   => 'Etel-ID refused the key. Give the Delivery key the scope sync_app_role (or use the master key) in Etel-ID wp-config.php.',
        'rest_forbidden' => 'Etel-ID refused the key. Give the Delivery key the scope sync_app_role (or use the master key) in Etel-ID wp-config.php.',
        'no_key'      => 'The Etel-ID service key is not configured on the Etel-ID side.',
        'rate_limited' => 'Etel-ID is rate limiting this server. Try again in 15 minutes.',
        'rest_no_route' => 'Etel-ID does not have the role sync yet. Upload the Etel-ID plugin update first.',
    );
    return isset($m[$code]) ? $m[$code] : 'Etel-ID said: ' . preg_replace('/[^a-z_]/', '', (string) $code);
}

/* Sync one Delivery user. Returns array(sent, failed, nomember, why). Never throws. */
function etel_role_sync_user($pdo, $uid, $force = false) {
    $out = array('sent' => 0, 'failed' => 0, 'nomember' => 0, 'why' => '');
    try {
        $uid = (int) $uid;
        if ($uid <= 0 || !etel_role_sync_ensure_table($pdo)) return $out;
        $u = $pdo->prepare('SELECT etel_id, phone FROM users WHERE id = ?'); $u->execute(array($uid));
        $ur = $u->fetch(PDO::FETCH_ASSOC);
        if (!$ur) return $out;
        $ident = trim((string) $ur['etel_id']); if ($ident === '') $ident = trim((string) $ur['phone']);
        if ($ident === '') return $out;
        $last = array();
        $q = $pdo->prepare('SELECT app, state FROM etelid_role_sync WHERE user_id = ?'); $q->execute(array($uid));
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) $last[$r['app']] = $r['state'];
        $holds = etel_role_sync_holds($pdo, $uid);
        foreach (etel_role_sync_apps() as $app => $label) {
            $want = !empty($holds[$app]);
            $prev = isset($last[$app]) ? $last[$app] : null;
            if (!$force && $prev === ($want ? 'granted' : 'revoked')) continue;
            if (!$force && $prev === null && !$want) continue;          /* never granted, nothing to take away */
            if (!$force && $prev === 'nomember' && !$want) continue;
            $r = etel_role_sync_send($ident, $app, $want);
            if ($r['ok']) { $state = $want ? 'granted' : 'revoked'; $out['sent']++; }
            elseif ($r['code'] === 'not_found') { $state = 'nomember'; $out['nomember']++; }
            else { $out['failed']++; if ($out['why'] === '') $out['why'] = etel_role_sync_why($r['code']); continue; }
            $pdo->prepare('REPLACE INTO etelid_role_sync (user_id, app, state) VALUES (?, ?, ?)')->execute(array($uid, $app, $state));
        }
    } catch (Exception $e) { error_log('[ETEL] role sync failed (non-fatal): ' . $e->getMessage()); $out['failed']++; if ($out['why'] === '') $out['why'] = 'A database error stopped the sync.'; }
    return $out;
}

/* Every Delivery user who holds or held one of the roles. Stops early when Etel-ID keeps refusing (5 failures in a row). */
function etel_role_sync_all($pdo, $limit = 300) {
    $tot = array('people' => 0, 'sent' => 0, 'failed' => 0, 'nomember' => 0, 'why' => '', 'stopped' => false);
    try {
        $ids = array();
        foreach (array('SELECT DISTINCT user_id FROM couriers', 'SELECT DISTINCT user_id FROM service_givers', 'SELECT DISTINCT user_id FROM fa_agents', 'SELECT DISTINCT user_id FROM equb_members') as $sql) {
            try { foreach ($pdo->query($sql)->fetchAll(PDO::FETCH_COLUMN) as $i) { if ((int) $i > 0) $ids[(int) $i] = 1; } } catch (Exception $e) { /* that table is not there */ }
        }
        $fails = 0;
        foreach (array_slice(array_keys($ids), 0, max(1, (int) $limit)) as $uid) {
            $r = etel_role_sync_user($pdo, $uid);
            $tot['people']++; $tot['sent'] += $r['sent']; $tot['failed'] += $r['failed']; $tot['nomember'] += $r['nomember'];
            if ($r['why'] !== '' && $tot['why'] === '') $tot['why'] = $r['why'];
            if ($r['failed'] > 0 && $r['sent'] === 0) { $fails++; if ($fails >= 5) { $tot['stopped'] = true; break; } } else { $fails = 0; }
        }
    } catch (Exception $e) { $tot['why'] = 'A database error stopped the sync.'; }
    return $tot;
}

/* For the admin screen: how many people are in each state. */
function etel_role_sync_stats($pdo) {
    $out = array('granted' => 0, 'revoked' => 0, 'nomember' => 0);
    try {
        if (!etel_role_sync_ensure_table($pdo)) return $out;
        foreach ($pdo->query('SELECT state, COUNT(*) c FROM etelid_role_sync GROUP BY state')->fetchAll(PDO::FETCH_ASSOC) as $r) { if (isset($out[$r['state']])) $out[$r['state']] = (int) $r['c']; }
    } catch (Exception $e) { /* none */ }
    return $out;
}

}
