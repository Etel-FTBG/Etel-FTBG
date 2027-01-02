<?php
// ============================================================
// ETEL Delivery - Admin notification centre
//   admin_notifications {}                 -> { items: [ {key,tab,severity,title,detail,ts,page,read} ], counts: {total,unread,unread_critical,tabs:{...}} }
//   admin_push_alerts {on?}                -> phone alerts for the caller (lib/admin_push.php)
//   admin_notifications_mark { keys:[..] } -> mark those items read for THE CALLER only
//   admin_notifications_mark { all:1, tab?:'rides' } -> mark every item the caller can see (optionally one tab) read for the caller only
// Any signed-in admin may ask. Each source is only read when the caller holds the capability that opens it (lib/admin_notifications.php),
// so a Finance Officer gets no SOS details unless the role holds sos.view. Read marks are per staff member.
// ============================================================
require_once __DIR__ . '/../lib/admin_notifications.php';

switch ($action) {

case 'admin_notifications': {
    $pdo = db();
    $u = require_admin($pdo);
    $items = etel_notif_collect($pdo, $u);
    ok(array('items' => $items, 'counts' => etel_notif_counts($items)));
    break;
}

case 'admin_push_alerts': {
    $pdo = db();
    $u = require_admin($pdo);
    require_once __DIR__ . '/../lib/admin_push.php';
    if (isset($body['on'])) {
        etel_admin_push_set($pdo, $u, !empty($body['on']));
        if (!empty($body['on'])) {
            require_once __DIR__ . '/../push.php';
            etel_push_send_async($pdo, intval($u['id']), 'ETEL Admin alerts are on', 'New requests will show on this device.', array('type' => 'admin_alert', 'url' => '/delivery/admin.html'));
        }
    }
    ok(etel_admin_push_state($pdo, $u));
    break;
}

case 'admin_notifications_mark': {
    $pdo = db();
    $u = require_admin($pdo);
    $keys = array();
    if (!empty($body['all'])) {
        $tab = isset($body['tab']) ? (string) $body['tab'] : '';
        foreach (etel_notif_collect($pdo, $u) as $it) {
            if (!$it['read'] && ($tab === '' || $tab === 'all' || $it['tab'] === $tab)) $keys[] = $it['key'];
        }
    } elseif (isset($body['keys']) && is_array($body['keys'])) {
        $keys = array_slice($body['keys'], 0, 400);
    } else {
        fail('keys or all required', 400);
    }
    $n = etel_notif_mark($pdo, intval($u['id']), $keys);
    $items = etel_notif_collect($pdo, $u);
    ok(array('marked' => $n, 'counts' => etel_notif_counts($items)));
    break;
}

}
