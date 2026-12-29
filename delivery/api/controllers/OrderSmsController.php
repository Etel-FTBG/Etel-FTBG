<?php
// ============================================================
// ETEL Delivery - Order messages by SMS: the admin switch (Admin > Settings). See api/lib/order_sms.php.
//   admin_get_order_sms   {}                          -> { on, events:[...], cap, all_events:{event:label}, provider, sent_7d, failed_7d }
//   admin_save_order_sms  { on, events:[...], cap }   -> the same
//   admin_get_ride_sms / admin_save_ride_sms          the same for the RIDER's texts (lib/ride_sms.php)
// Admin only (settings.manage): turning it on spends SMS credit.
// ============================================================
require_once __DIR__ . '/../lib/order_sms.php';
require_once __DIR__ . '/../lib/ride_sms.php';

function etel_order_sms_payload($pdo) {
    $s = etel_order_sms_settings($pdo);
    $st = etel_order_sms_stats($pdo);
    return array('on' => $s['on'], 'events' => $s['events'], 'cap' => $s['cap'], 'all_events' => etel_order_sms_events(),
        'provider' => etel_sms_provider(), 'sent_7d' => $st['sent_7d'], 'failed_7d' => $st['failed_7d']);
}

function etel_ride_sms_payload($pdo) {
    $s = etel_ride_sms_settings($pdo);
    $st = etel_ride_sms_stats($pdo);
    return array('on' => $s['on'], 'events' => $s['events'], 'cap' => $s['cap'], 'all_events' => etel_ride_sms_events(),
        'provider' => etel_sms_provider(), 'sent_7d' => $st['sent_7d'], 'failed_7d' => $st['failed_7d']);
}

switch ($action) {

case 'admin_get_order_sms': {
    $pdo = db();
    require_admin($pdo, 'settings.manage');
    ok(etel_order_sms_payload($pdo));
    break;
}

case 'admin_save_order_sms': {
    $pdo = db();
    $admin = require_admin($pdo, 'settings.manage');
    $on = !empty($body['on']) && (string) $body['on'] !== '0' && $body['on'] !== 'false';
    $events = isset($body['events']) ? $body['events'] : array();
    $cap = isset($body['cap']) ? $body['cap'] : 10;
    try {
        $after = etel_order_sms_settings_save($pdo, $on, $events, $cap);
        error_log('[ETEL][order-sms] ' . ($after['on'] ? 'turned on' : 'turned off') . ' by admin ' . intval(isset($admin['id']) ? $admin['id'] : 0) . ': ' . implode(',', $after['events']) . ' cap ' . $after['cap']);
        ok(etel_order_sms_payload($pdo));
    } catch (Exception $e) { fail_ex($e, 'Could not save the setting', 500); }
    break;
}

case 'admin_get_ride_sms': {
    $pdo = db();
    require_admin($pdo, 'settings.manage');
    ok(etel_ride_sms_payload($pdo));
    break;
}

case 'admin_save_ride_sms': {
    $pdo = db();
    $admin = require_admin($pdo, 'settings.manage');
    $on = !empty($body['on']) && (string) $body['on'] !== '0' && $body['on'] !== 'false';
    $events = isset($body['events']) ? $body['events'] : array();
    $cap = isset($body['cap']) ? $body['cap'] : 10;
    try {
        $after = etel_ride_sms_settings_save($pdo, $on, $events, $cap);
        error_log('[ETEL][ride-sms] ' . ($after['on'] ? 'turned on' : 'turned off') . ' by admin ' . intval(isset($admin['id']) ? $admin['id'] : 0) . ': ' . implode(',', $after['events']) . ' cap ' . $after['cap']);
        ok(etel_ride_sms_payload($pdo));
    } catch (Exception $e) { fail_ex($e, 'Could not save the setting', 500); }
    break;
}

}
