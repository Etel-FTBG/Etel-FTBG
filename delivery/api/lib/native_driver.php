<?php
/**
 * The switch "native Driver" (Admin > ETEL app): off, chosen drivers, or all. Kept in app_hub_settings:
 *   native_driver_mode       off | chosen | all        (no row = off)
 *   native_driver_ids        user ids of the chosen drivers, with commas
 *   native_driver_min_code   the smallest APK number (Android versionCode) that may open it; 0 = not set, no phone opens it
 *   app_gps_mode             off | chosen | all        "App GPS for the web Driver": the app sends the position while the web Driver is open in it.
 *                            Same chosen drivers and same smallest APK number.
 * The phone app asks get_hub_apps and opens the native Driver only when "on" is true AND its APK is new enough. ASCII only.
 */
if (!function_exists('etel_native_driver_settings')) {

function etel_native_driver_settings($pdo) {
    $out = array('mode' => 'off', 'app_gps' => 'off', 'ids' => array(), 'min_code' => 0);
    try {
        $q = $pdo->query("SELECT setting_key, setting_value FROM app_hub_settings WHERE setting_key IN ('native_driver_mode','app_gps_mode','native_driver_ids','native_driver_min_code')");
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
            if ($r['setting_key'] === 'native_driver_mode' && in_array($r['setting_value'], array('chosen', 'all'), true)) $out['mode'] = $r['setting_value'];
            if ($r['setting_key'] === 'app_gps_mode' && in_array($r['setting_value'], array('chosen', 'all'), true)) $out['app_gps'] = $r['setting_value'];
            if ($r['setting_key'] === 'native_driver_ids') $out['ids'] = array_values(array_filter(array_map('intval', explode(',', $r['setting_value']))));
            if ($r['setting_key'] === 'native_driver_min_code') $out['min_code'] = max(0, intval($r['setting_value']));
        }
    } catch (Exception $e) { /* not migrated: off */ }
    return $out;
}

/* A driver account = it has a driver row and is not a customer. */
function etel_native_driver_is_driver($pdo, $uid) {
    try {
        $s = $pdo->prepare("SELECT 1 FROM ride_drivers rd JOIN users u ON u.id = rd.user_id WHERE rd.user_id = ? AND u.role <> 'customer'");
        $s->execute(array(intval($uid)));
        return (bool) $s->fetchColumn();
    } catch (Exception $e) { return false; }
}

/* For get_hub_apps: the answers for the signed-in account, array('native_driver' => .., 'app_gps' => ..). */
function etel_native_driver_answers($pdo, $user) {
    $s = etel_native_driver_settings($pdo);
    $uid = intval($user['id']);
    $driver = ($s['mode'] !== 'off' || $s['app_gps'] !== 'off') && etel_native_driver_is_driver($pdo, $uid);
    $out = array();
    foreach (array('native_driver' => $s['mode'], 'app_gps' => $s['app_gps']) as $name => $mode) {
        $on = $driver && ($mode === 'all' || ($mode === 'chosen' && in_array($uid, $s['ids'], true)));
        $out[$name] = array('on' => $on, 'min_version_code' => $s['min_code']);
    }
    return $out;
}

/* What the owner sees. */
function etel_native_driver_view($pdo) {
    $s = etel_native_driver_settings($pdo);
    $drivers = array();
    if ($s['ids']) {
        $q = $pdo->prepare("SELECT id, name, phone FROM users WHERE id IN (" . implode(',', array_fill(0, count($s['ids']), '?')) . ") ORDER BY name");
        $q->execute($s['ids']);
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) $drivers[] = array('user_id' => intval($r['id']), 'name' => (string) $r['name'], 'phone' => (string) $r['phone']);
    }
    require_once __DIR__ . '/driver_app_state.php';
    return array('mode' => $s['mode'], 'app_gps_mode' => $s['app_gps'], 'min_version_code' => $s['min_code'], 'drivers' => $drivers,
                 'phones' => etel_app_state_list($pdo, $s['ids']));
}

function etel_native_driver_put($pdo, $adminId, $key, $value) {
    $pdo->prepare('INSERT INTO app_hub_settings (setting_key, setting_value, updated_by, updated_at) VALUES (?,?,?,NOW()) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by), updated_at = NOW()')
        ->execute(array($key, $value, intval($adminId)));
}

/* The driver account with this phone number (the last 9 digits, so 09.. and +2519.. both work). Array(id) or an error text. */
function etel_native_driver_find($pdo, $phone) {
    $digits = preg_replace('/\D/', '', (string) $phone);
    if (strlen($digits) < 9) return 'Type the full phone number of the driver.';
    $s = $pdo->prepare("SELECT u.id FROM users u JOIN ride_drivers rd ON rd.user_id = u.id WHERE u.role <> 'customer' AND u.phone LIKE ? LIMIT 2");
    $s->execute(array('%' . substr($digits, -9)));
    $ids = $s->fetchAll(PDO::FETCH_COLUMN);
    if (!$ids) return 'No driver has this phone number.';
    if (count($ids) > 1) return 'More than one driver has this number. Fix the accounts first.';
    return array(intval($ids[0]));
}

/* Returns '' or an error text. Every change is written to the staff log. Nothing is saved when one part is wrong. */
function etel_native_driver_save($pdo, $adm, $body) {
    $s = etel_native_driver_settings($pdo);
    $changes = array(); $log = array();
    if (isset($body['mode'])) {
        if (!in_array($body['mode'], array('off', 'chosen', 'all'), true)) return 'Choose Off, Chosen drivers or All drivers.';
        $changes['native_driver_mode'] = $body['mode'];
        $log[] = 'mode ' . $s['mode'] . ' -> ' . $body['mode'];
    }
    if (isset($body['app_gps_mode'])) {
        if (!in_array($body['app_gps_mode'], array('off', 'chosen', 'all'), true)) return 'Choose Off, Chosen drivers or All drivers.';
        $changes['app_gps_mode'] = $body['app_gps_mode'];
        $log[] = 'app GPS ' . $s['app_gps'] . ' -> ' . $body['app_gps_mode'];
    }
    if (isset($body['min_version_code'])) {
        $code = (string) $body['min_version_code'];
        if (!preg_match('/^[0-9]{1,7}$/', $code)) return 'The smallest APK number must be a whole number.';
        $changes['native_driver_min_code'] = (string) intval($code);
        $log[] = 'smallest APK ' . intval($code);
    }
    $ids = $s['ids'];
    if (isset($body['add_phone']) && trim((string) $body['add_phone']) !== '') {
        $found = etel_native_driver_find($pdo, $body['add_phone']);
        if (!is_array($found)) return $found;
        if (!in_array($found[0], $ids, true)) { $ids[] = $found[0]; $log[] = 'add driver ' . $found[0]; }
    }
    if (isset($body['remove_id'])) {
        $ids = array_values(array_diff($ids, array(intval($body['remove_id']))));
        $log[] = 'remove driver ' . intval($body['remove_id']);
    }
    if (count($ids) > 500) return 'Too many chosen drivers. Use All drivers.';
    if ($ids !== $s['ids']) $changes['native_driver_ids'] = implode(',', $ids);
    foreach ($changes as $k => $v) etel_native_driver_put($pdo, $adm['id'], $k, $v);
    if ($log) {
        require_once __DIR__ . '/staff_demo.php';
        etel_staff_log($pdo, $adm, 'native_driver_switch', 0, implode('; ', $log));
    }
    return '';
}

}
