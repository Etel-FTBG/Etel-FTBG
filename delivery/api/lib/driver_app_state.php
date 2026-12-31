<?php
/**
 * Admin > ETEL app > Native Driver > "Drivers and their phones": what the ETEL app last said about each driver's phone.
 *   driver_app_state  one row per driver: screen (native | web) and when it was last opened, apk (Android version number),
 *                     code_date (day of the app code on the phone), alerts (the phone allows them), waiting (GPS points still on the phone),
 *                     pos_at (last GPS point, counted back from the server clock), seen_at (last note)
 * No position, no name and no phone number is stored here. The table is made at first use. ASCII only.
 */
if (!function_exists('etel_app_state_ensure')) {

define('ETEL_APP_STATE_DAYS', 14);

function etel_app_state_ensure($pdo) {
    static $done = false;
    if ($done) return true;
    if ($pdo->inTransaction()) return false;
    $pdo->exec("CREATE TABLE IF NOT EXISTS driver_app_state (
        user_id INT UNSIGNED NOT NULL PRIMARY KEY,
        screen VARCHAR(8) DEFAULT NULL,
        screen_at DATETIME DEFAULT NULL,
        apk INT UNSIGNED DEFAULT NULL,
        code_date DATE DEFAULT NULL,
        alerts TINYINT(1) DEFAULT NULL,
        waiting INT UNSIGNED DEFAULT NULL,
        pos_at DATETIME DEFAULT NULL,
        seen_at DATETIME NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $done = true;
    return true;
}

/* A whole number from 0 to $max, or null when it is something else (then the old value stays). */
function etel_app_state_int($body, $key, $max) {
    if (!isset($body[$key]) || !is_numeric($body[$key]) || $body[$key] < 0) return null;
    return (int) min($max, floor($body[$key]));
}

/* One note from the app. True = kept. Only driver accounts. */
function etel_app_state_save($pdo, $uid, $body) {
    require_once __DIR__ . '/native_driver.php';
    if (!etel_native_driver_is_driver($pdo, $uid)) return false;
    if (!etel_app_state_ensure($pdo)) return false;
    $screen = (isset($body['screen']) && in_array($body['screen'], array('native', 'web'), true)) ? $body['screen'] : null;
    $day = (isset($body['code_date']) && is_string($body['code_date']) && preg_match('/^20[0-9]{2}-[01][0-9]-[0-3][0-9]$/', $body['code_date'])) ? $body['code_date'] : null;
    $alerts = (isset($body['alerts']) && is_bool($body['alerts'])) ? ($body['alerts'] ? 1 : 0) : null;
    $apk = etel_app_state_int($body, 'apk', 9999999);
    $waiting = etel_app_state_int($body, 'waiting', 100000);
    $age = etel_app_state_int($body, 'pos_age_s', 30 * 86400);
    $pos = $age === null ? 'NULL' : 'DATE_SUB(NOW(), INTERVAL ' . $age . ' SECOND)';
    $keep = function ($c) { return $c . ' = IFNULL(VALUES(' . $c . '), ' . $c . ')'; };
    $pdo->prepare("INSERT INTO driver_app_state (user_id, screen, screen_at, apk, code_date, alerts, waiting, pos_at, seen_at)
                   VALUES (?, ?, " . ($screen === null ? 'NULL' : 'NOW()') . ", ?, ?, ?, ?, " . $pos . ", NOW())
                   ON DUPLICATE KEY UPDATE " . $keep('screen') . ", " . $keep('screen_at') . ", " . $keep('apk') . ", " . $keep('code_date') . ", "
                   . $keep('alerts') . ", " . $keep('waiting') . ", " . $keep('pos_at') . ", seen_at = NOW()")
        ->execute(array(intval($uid), $screen, $apk, $day, $alerts, $waiting));
    return true;
}

/* The owner's list: the chosen drivers (also before their app said anything) and every driver heard from in the last 14 days.
   "ago" numbers are seconds, counted by the database, so no time zone can shift them. */
function etel_app_state_list($pdo, $chosenIds) {
    try {
        etel_app_state_ensure($pdo);
        $ids = array_values(array_unique(array_map('intval', $chosenIds)));
        $in = $ids ? implode(',', $ids) : '0';
        $rows = $pdo->query("SELECT u.id, u.name, s.screen, s.apk, s.code_date, s.alerts, s.waiting, s.seen_at,
                                    TIMESTAMPDIFF(SECOND, s.seen_at, NOW()) AS seen_ago, TIMESTAMPDIFF(SECOND, s.screen_at, NOW()) AS screen_ago,
                                    TIMESTAMPDIFF(SECOND, s.pos_at, NOW()) AS pos_ago
                             FROM users u LEFT JOIN driver_app_state s ON s.user_id = u.id
                             WHERE u.id IN (" . $in . ") OR s.seen_at >= DATE_SUB(NOW(), INTERVAL " . ETEL_APP_STATE_DAYS . " DAY)
                             ORDER BY s.seen_at IS NULL, s.seen_at DESC, u.name LIMIT 300")->fetchAll(PDO::FETCH_ASSOC);
        $address = array();
        if ($rows) {
            $all = implode(',', array_map(function ($r) { return intval($r['id']); }, $rows));
            try {
                foreach ($pdo->query("SELECT DISTINCT user_id FROM push_subscriptions WHERE type = 'expo' AND user_id IN (" . $all . ")")->fetchAll(PDO::FETCH_COLUMN) as $u) $address[intval($u)] = true;
            } catch (Exception $e) { /* no alert table yet: no address */ }
        }
        $int = function ($v) { return $v === null ? null : max(0, intval($v)); };
        $out = array();
        foreach ($rows as $r) {
            $u = intval($r['id']);
            $out[] = array('user_id' => $u, 'name' => (string) $r['name'], 'chosen' => in_array($u, $ids, true),
                'screen' => $r['screen'], 'screen_ago_s' => $int($r['screen_ago']), 'seen_at' => $r['seen_at'], 'seen_ago_s' => $int($r['seen_ago']),
                'apk' => $int($r['apk']), 'code_date' => $r['code_date'],
                'alerts' => $r['alerts'] === null ? null : (intval($r['alerts']) === 1 && isset($address[$u])),
                'waiting' => $int($r['waiting']), 'pos_ago_s' => $int($r['pos_ago']));
        }
        return $out;
    } catch (Exception $e) { error_log('[ETEL][app_state] ' . $e->getMessage()); return array(); }
}

}
