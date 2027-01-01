<?php
/* Native Courier rollout switch. The app_hub_settings table comes from migration 112. ASCII only. */
if (!function_exists('etel_native_courier_settings')) {

function etel_native_courier_settings($pdo) {
    $out = array('mode' => 'off', 'ids' => array(), 'min_code' => 0);
    try {
        $q = $pdo->query("SELECT setting_key, setting_value FROM app_hub_settings WHERE setting_key IN ('native_courier_mode','native_courier_ids','native_courier_min_code')");
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
            if ($r['setting_key'] === 'native_courier_mode' && in_array($r['setting_value'], array('chosen', 'all'), true)) $out['mode'] = $r['setting_value'];
            if ($r['setting_key'] === 'native_courier_ids') $out['ids'] = array_values(array_unique(array_filter(array_map('intval', explode(',', $r['setting_value'])))));
            if ($r['setting_key'] === 'native_courier_min_code') $out['min_code'] = max(0, intval($r['setting_value']));
        }
    } catch (Exception $e) { /* not migrated: off */ }
    return $out;
}

function etel_native_courier_is_courier($pdo, $uid) {
    try {
        $q = $pdo->prepare("SELECT 1 FROM users u JOIN couriers c ON c.user_id = u.id WHERE u.id = ? AND u.role = 'courier'");
        $q->execute(array(intval($uid)));
        return (bool) $q->fetchColumn();
    } catch (Exception $e) { return false; }
}

function etel_native_courier_switch_on($uid, $mode, $ids, $isCourier) {
    return $isCourier && ($mode === 'all' || ($mode === 'chosen' && in_array(intval($uid), $ids, true)));
}

/* For get_hub_apps: role and courier row are checked on the server, not trusted from the phone. */
function etel_native_courier_answers($pdo, $user) {
    $s = etel_native_courier_settings($pdo);
    $uid = intval($user['id']);
    $on = etel_native_courier_switch_on($uid, $s['mode'], $s['ids'], etel_native_courier_is_courier($pdo, $uid));
    return array('native_courier' => array('on' => $on, 'min_version_code' => $s['min_code']));
}

function etel_native_courier_view($pdo) {
    $s = etel_native_courier_settings($pdo);
    $couriers = array();
    foreach ($s['ids'] as $id) {
        $q = $pdo->prepare("SELECT u.id, u.name, u.phone FROM users u JOIN couriers c ON c.user_id = u.id WHERE u.id = ? AND u.role = 'courier' LIMIT 1");
        $q->execute(array($id));
        $r = $q->fetch(PDO::FETCH_ASSOC);
        $couriers[] = $r
            ? array('user_id' => intval($r['id']), 'name' => (string) $r['name'], 'phone' => (string) $r['phone'])
            : array('user_id' => $id, 'name' => 'Courier account unavailable', 'phone' => '');
    }
    return array('mode' => $s['mode'], 'min_version_code' => $s['min_code'], 'couriers' => $couriers);
}

function etel_native_courier_put($pdo, $adminId, $key, $value) {
    $pdo->prepare('INSERT INTO app_hub_settings (setting_key, setting_value, updated_by, updated_at) VALUES (?,?,?,NOW()) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by), updated_at = NOW()')
        ->execute(array($key, $value, intval($adminId)));
}

/* The courier account with this phone number (last 9 digits, so 09.. and +2519.. both work). */
function etel_native_courier_find($pdo, $phone) {
    $digits = preg_replace('/\D/', '', (string) $phone);
    if (strlen($digits) < 9) return 'Type the full phone number of the courier.';
    $q = $pdo->prepare("SELECT u.id FROM users u JOIN couriers c ON c.user_id = u.id WHERE u.role = 'courier' AND u.phone LIKE ? LIMIT 2");
    $q->execute(array('%' . substr($digits, -9)));
    $ids = $q->fetchAll(PDO::FETCH_COLUMN);
    if (!$ids) return 'No courier has this phone number.';
    if (count($ids) > 1) return 'More than one courier has this number. Fix the accounts first.';
    return array(intval($ids[0]));
}

/* Returns '' or an error. Every change is written to the staff log. */
function etel_native_courier_save($pdo, $adm, $body) {
    $s = etel_native_courier_settings($pdo);
    $changes = array(); $log = array();
    if (isset($body['mode'])) {
        if (!in_array($body['mode'], array('off', 'chosen', 'all'), true)) return 'Choose Off, Chosen couriers or All couriers.';
        $changes['native_courier_mode'] = $body['mode'];
        $log[] = 'mode ' . $s['mode'] . ' -> ' . $body['mode'];
    }
    if (isset($body['min_version_code'])) {
        $code = (string) $body['min_version_code'];
        if (!preg_match('/^[0-9]{1,7}$/', $code) || (intval($code) > 0 && intval($code) < 22)) return 'The smallest APK number must be 0 or at least 22.';
        $changes['native_courier_min_code'] = (string) intval($code);
        $log[] = 'smallest APK ' . intval($code);
    }
    $ids = $s['ids'];
    if (isset($body['add_phone']) && trim((string) $body['add_phone']) !== '') {
        $found = etel_native_courier_find($pdo, $body['add_phone']);
        if (!is_array($found)) return $found;
        if (!in_array($found[0], $ids, true)) { $ids[] = $found[0]; $log[] = 'add courier ' . $found[0]; }
    }
    if (isset($body['remove_id'])) {
        $ids = array_values(array_diff($ids, array(intval($body['remove_id']))));
        $log[] = 'remove courier ' . intval($body['remove_id']);
    }
    if (count($ids) > 500) return 'Too many chosen couriers. Use All couriers.';
    if ($ids !== $s['ids']) $changes['native_courier_ids'] = implode(',', $ids);
    foreach ($changes as $k => $v) etel_native_courier_put($pdo, $adm['id'], $k, $v);
    if ($log) {
        require_once __DIR__ . '/staff_demo.php';
        etel_staff_log($pdo, $adm, 'native_courier_switch', 0, implode('; ', $log));
    }
    return '';
}

}
