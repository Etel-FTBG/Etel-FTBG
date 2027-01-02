<?php
// ============================================================
// Phone alerts for admins who are not looking at the Admin page (ASCII only, PHP5 style).
// An admin turns it on (admin_push_alerts). After that, at most every 15 seconds, one API request checks for new requests
// AFTER its own answer has gone out, and pushes each new one once. What each admin may see is decided by the same rules as the
// notification list (lib/admin_notifications.php). SOS has its own push (lib/sos_alert.php).
// Table admin_push_sent: the row '_on' means "this admin wants them"; the other rows are what was already pushed to them.
// ============================================================
if (!function_exists('etel_admin_push_sweep')) {

require_once __DIR__ . '/admin_notifications.php';

function etel_admin_push_kinds() { return array('order', 'ride', 'driverapp', 'courier', 'sg', 'agentapp', 'payout'); }

function etel_admin_push_table($pdo) {
    $pdo->exec("CREATE TABLE IF NOT EXISTS `admin_push_sent` (
      `user_id` INT(11) NOT NULL,
      `item_key` VARCHAR(80) NOT NULL,
      `sent_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (`user_id`, `item_key`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}

/* The waiting requests this admin may see. */
function etel_admin_push_items($pdo, $u) {
    $out = array();
    foreach (etel_notif_collect($pdo, $u, true) as $it) {
        $kind = substr($it['key'], 0, strpos($it['key'], ':'));
        if (in_array($kind, etel_admin_push_kinds(), true)) $out[] = $it;
    }
    return $out;
}

/* Marks a key for one admin. True only the first time. */
function etel_admin_push_claim($pdo, $uid, $key) {
    $s = $pdo->prepare('INSERT IGNORE INTO admin_push_sent (user_id, item_key) VALUES (?, ?)');
    $s->execute(array(intval($uid), $key));
    return $s->rowCount() === 1;
}

/* on = 1: remember the choice and take what already waits as told. on = 0: forget. */
function etel_admin_push_set($pdo, $u, $on) {
    etel_admin_push_table($pdo);
    $pdo->prepare('DELETE FROM admin_push_sent WHERE user_id = ?')->execute(array(intval($u['id'])));
    if (!$on) return;
    foreach (etel_admin_push_items($pdo, $u) as $it) etel_admin_push_claim($pdo, $u['id'], $it['key']);
    etel_admin_push_claim($pdo, $u['id'], '_on');
}

function etel_admin_push_state($pdo, $u) {
    etel_admin_push_table($pdo);
    $s = $pdo->prepare("SELECT COUNT(*) FROM admin_push_sent WHERE user_id = ? AND item_key = '_on'");
    $s->execute(array(intval($u['id'])));
    $on = intval($s->fetchColumn()) > 0 ? 1 : 0;
    $devices = 0;
    try {
        $d = $pdo->prepare('SELECT COUNT(*) FROM push_subscriptions WHERE user_id = ?');
        $d->execute(array(intval($u['id'])));
        $devices = intval($d->fetchColumn());
    } catch (Exception $e) { /* no device has asked for push yet */ }
    return array('on' => $on, 'devices' => $devices);
}

/* Pushes what is new to every admin who turned it on. At most 5 each time, the rest is counted in the last one. */
function etel_admin_push_sweep($pdo) {
    $admins = $pdo->query("SELECT u.* FROM admin_push_sent p JOIN users u ON u.id = p.user_id
        WHERE p.item_key = '_on' AND u.role = 'admin' AND (u.active IS NULL OR u.active = 1)")->fetchAll(PDO::FETCH_ASSOC);
    if (!$admins) return;
    require_once __DIR__ . '/../push.php';
    foreach ($admins as $u) {
        $new = array();
        foreach (etel_admin_push_items($pdo, $u) as $it) {
            if (etel_admin_push_claim($pdo, $u['id'], $it['key'])) $new[] = $it;
        }
        $more = count($new) - 5;
        foreach (array_slice($new, 0, 5) as $i => $it) {
            $text = $it['detail'] . ($i === 4 && $more > 0 ? ' (+' . $more . ' more)' : '');
            etel_push_send($pdo, intval($u['id']), $it['title'], $text, array('type' => 'admin_alert', 'tag' => $it['key'], 'url' => '/delivery/admin.html'));
        }
    }
    $pdo->exec('DELETE FROM admin_push_sent WHERE item_key <> \'_on\' AND sent_at < DATE_SUB(NOW(), INTERVAL 60 DAY)');
}

/* Called once for every API request. Costs one file time check; the database work happens at most every 15 seconds, after the answer. */
function etel_admin_push_after_request() {
    $stamp = rtrim(sys_get_temp_dir(), '/') . '/etel_admin_push_' . md5(__DIR__);
    clearstatcache();
    if (@filemtime($stamp) > time() - 15) return;
    if (!@touch($stamp)) return;
    register_shutdown_function(function () {
        try {
            while (ob_get_level() > 0) { @ob_end_flush(); }
            if (function_exists('litespeed_finish_request')) { @litespeed_finish_request(); }
            elseif (function_exists('fastcgi_finish_request')) { @fastcgi_finish_request(); }
            ignore_user_abort(true);
            $pdo = db();
            $has = $pdo->query("SHOW TABLES LIKE 'admin_push_sent'")->fetchColumn();   // nobody ever turned it on: nothing to do
            if ($has) etel_admin_push_sweep($pdo);
        } catch (Exception $e) { error_log('[ETEL][admin-push] ' . $e->getMessage()); }
        catch (Throwable $e) { error_log('[ETEL][admin-push] ' . $e->getMessage()); }
    });
}

} // end function_exists guard
