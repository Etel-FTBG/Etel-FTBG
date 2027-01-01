<?php
// ============================================================
// ETEL app (hub) - which apps show on the phones.
//   get_hub_apps          {}                        any signed-in user  -> { apps: { key: { mode, url } } } only the apps the owner changed
//   admin_hub_apps_get    {}                        owner admin         -> every app with its default and current setting
//   admin_hub_apps_save   { key, mode, url? }       owner admin         -> mode on | admins | off; url only for apps with no built-in address
//   admin_hub_content_get {}                        owner admin         -> every app's names, descriptions, label, order, icon + the home texts and banner
//   admin_hub_content_save { key, title_en?, title_am?, desc_en?, desc_am?, badge?, sort_order?, icon_url? }   owner admin
//   app_status            { version }               public (no sign-in)  -> { maintenance: { on, text_en, text_am }, update: { required, min, text_en, text_am, url } }
//   admin_native_driver_get {}                      owner admin         -> { mode, app_gps_mode, min_version_code, drivers } the switches for the native ETEL Driver and for App GPS
//   admin_native_driver_save { mode?, app_gps_mode?, min_version_code?, add_phone?, remove_id? }   owner admin, logged
//   admin_native_courier_get {}                     owner admin         -> { mode, min_version_code, couriers } the native Courier switch
//   admin_native_courier_save { mode?, min_version_code?, add_phone?, remove_id? }   owner admin, logged
//   driver_app_state { screen?, apk, code_date?, alerts?, waiting?, pos_age_s? }   signed-in driver -> { saved }  lib/driver_app_state.php
//   admin_driver_week_report {}                     owner admin         -> { weeks: [ { week, drivers: [..] } ], counting_since } the test week report, no phone numbers
//   admin_hub_settings_save { settings: { welcome_title_en, tagline_en, support_phone, banner_enabled, ... } }  owner admin
// Owner-only ('owner.only', like the release channels): it decides what every user's phone shows.
// ============================================================
require_once __DIR__ . '/../lib/hub_apps.php';
require_once __DIR__ . '/../lib/hub_content.php';
require_once __DIR__ . '/../lib/native_driver.php';
require_once __DIR__ . '/../lib/native_courier.php';

switch ($action) {
case 'app_status': {
    // The phone asks this before showing anything (also when signed out). It never fails: with no setting it answers "all clear".
    $pdo = db();
    ok(hub_status_public($pdo, isset($body['version']) ? $body['version'] : ''));
    break;
}
case 'get_hub_apps': {
    $pdo = db(); $ru = require_auth($pdo);
    $pub = hub_content_public($pdo, isset($ru['role']) ? $ru['role'] : '');
    ok(array_merge(array('apps' => hub_apps_public($pdo), 'content' => $pub['content'], 'texts' => $pub['texts'], 'banner' => $pub['banner'],
             'generated_at' => date('Y-m-d H:i:s')), etel_native_driver_answers($pdo, $ru), etel_native_courier_answers($pdo, $ru)));
    break;
}
case 'driver_app_state': {
    $pdo = db(); $ru = require_auth($pdo);
    require_once __DIR__ . '/../lib/driver_app_state.php';
    $saved = false;
    try { $saved = etel_app_state_save($pdo, $ru['id'], $body); }
    catch (Exception $e) { error_log('[ETEL][app_state] ' . $e->getMessage()); }   // only a note for the office: never an error on the phone
    ok(array('saved' => $saved));
    break;
}
case 'admin_native_driver_get': {
    $pdo = db(); require_admin($pdo, 'owner.only');
    ok(etel_native_driver_view($pdo));
    break;
}
case 'admin_native_driver_save': {
    $pdo = db(); $adm = require_admin($pdo, 'owner.only');
    try { $err = etel_native_driver_save($pdo, $adm, $body); }
    catch (Exception $e) { error_log('[ETEL][native_driver] ' . $e->getMessage()); fail('Could not save. If this keeps happening, run the database update (migration 112).', 500); }
    if ($err !== '') fail($err, 422);
    ok(etel_native_driver_view($pdo));
    break;
}
case 'admin_native_courier_get': {
    $pdo = db(); require_admin($pdo, 'owner.only');
    ok(etel_native_courier_view($pdo));
    break;
}
case 'admin_native_courier_save': {
    $pdo = db(); $adm = require_admin($pdo, 'owner.only');
    try { $err = etel_native_courier_save($pdo, $adm, $body); }
    catch (Exception $e) { error_log('[ETEL][native_courier] ' . $e->getMessage()); fail('Could not save. If this keeps happening, run the database update (migration 112).', 500); }
    if ($err !== '') fail($err, 422);
    ok(etel_native_courier_view($pdo));
    break;
}
case 'admin_driver_week_report': {
    $pdo = db(); require_admin($pdo, 'owner.only');
    require_once __DIR__ . '/../lib/driver_test_week.php';
    $sw = etel_native_driver_settings($pdo);
    ok(etel_week_report($pdo, $sw['ids']));
    break;
}
case 'admin_hub_apps_get': {
    $pdo = db(); require_admin($pdo, 'owner.only');
    ok(array('apps' => hub_apps_admin_view($pdo), 'host' => isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : ''));
    break;
}
case 'admin_hub_apps_save': {
    $pdo = db(); $adm = require_admin($pdo, 'owner.only');
    $key = isset($body['key']) ? (string) $body['key'] : '';
    $mode = isset($body['mode']) ? (string) $body['mode'] : '';
    $url = isset($body['url']) ? (string) $body['url'] : '';
    $host = isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : '';
    try { $err = hub_apps_save($pdo, $adm['id'], $key, $mode, $url, $host); }
    catch (Exception $e) { error_log('[ETEL][hub_apps] ' . $e->getMessage()); fail('Could not save. If this keeps happening, run the database update (migration 111).', 500); }
    if ($err !== '') fail($err, 422);
    ok(array('saved' => true));
    break;
}
case 'admin_hub_content_get': {
    $pdo = db(); require_admin($pdo, 'owner.only');
    ok(array('content' => hub_content_all($pdo), 'settings' => hub_settings_all($pdo), 'host' => isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : ''));
    break;
}
case 'admin_hub_content_save': {
    $pdo = db(); $adm = require_admin($pdo, 'owner.only');
    $key = isset($body['key']) ? (string) $body['key'] : '';
    $host = isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : '';
    $fields = array();
    foreach (array('title_en', 'title_am', 'desc_en', 'desc_am', 'badge', 'sort_order', 'icon_url') as $f) { if (array_key_exists($f, $body)) $fields[$f] = $body[$f]; }
    try { $err = hub_content_save($pdo, $adm['id'], $key, $fields, $host); }
    catch (Exception $e) { error_log('[ETEL][hub_content] ' . $e->getMessage()); fail('Could not save. If this keeps happening, run the database update (migration 112).', 500); }
    if ($err !== '') fail($err, 422);
    ok(array('saved' => true));
    break;
}
case 'admin_hub_settings_save': {
    $pdo = db(); $adm = require_admin($pdo, 'owner.only');
    $host = isset($_SERVER['HTTP_HOST']) ? $_SERVER['HTTP_HOST'] : '';
    $map = (isset($body['settings']) && is_array($body['settings'])) ? $body['settings'] : array();
    try { $err = hub_settings_save($pdo, $adm['id'], $map, $host); }
    catch (Exception $e) { error_log('[ETEL][hub_settings] ' . $e->getMessage()); fail('Could not save. If this keeps happening, run the database update (migration 112).', 500); }
    if ($err !== '') fail($err, 422);
    ok(array('saved' => true));
    break;
}
}
