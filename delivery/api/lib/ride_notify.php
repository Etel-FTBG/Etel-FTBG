<?php
/**
 * Ride: "Notify me when a driver is free" (the No driver near you screen).
 *
 * The rider taps the button; the server keeps ONE small request for that rider (pickup place, language, 2-hour expiry).
 * When a driver goes online near that place the rider gets ONE push "A driver is free now" and the request is closed.
 * - One open request per rider (a new one replaces the old). Nothing is sent to a rider who already has a trip.
 * - The push goes out AFTER the driver's answer, so going online never waits. This code never throws.
 * - A rider with no push permission/subscription gets nothing: the app says so before it saves the request.
 * ASCII only (Amharic text is written as \u{...} escapes).
 */
if (!defined('ETEL_RIDE_NOTIFY_HOURS')) define('ETEL_RIDE_NOTIFY_HOURS', 2);

if (!function_exists('etel_ride_notify_near')) {

/* Is a driver at ($dLat,$dLng) within $km of the rider's pickup? A rider with no place hears about any driver. Pure. */
function etel_ride_notify_near($rLat, $rLng, $dLat, $dLng, $km) {
    if ($rLat === null || $rLng === null || $rLat === '' || $rLng === '') return true;
    if ($dLat === null || $dLng === null || $dLat === '' || $dLng === '') return false;
    $rad = M_PI / 180.0;
    $a = sin(($dLat - $rLat) * $rad / 2); $b = sin(($dLng - $rLng) * $rad / 2);
    $h = $a * $a + cos($rLat * $rad) * cos($dLat * $rad) * $b * $b;
    return (6371.0 * 2 * asin(min(1.0, sqrt($h)))) <= $km;
}

function etel_ride_notify_radius($v) {
    $v = floatval($v);
    return ($v >= 1 && $v <= 50) ? $v : 8.0;
}

/* array(title, body) for the push. Unknown language = English. Pure. */
function etel_ride_notify_text($lang) {
    if ($lang === 'am') return array("\u{123E}\u{134C}\u{122D} \u{1270}\u{1308}\u{129D}\u{1277}\u{120D}", "\u{1309}\u{12DE}\u{12CE}\u{1295} \u{1208}\u{121B}\u{12D8}\u{12DD} ETEL Ride \u{12ED}\u{12AD}\u{1348}\u{1271}\u{1362}");
    return array('A driver is free now', 'Open ETEL Ride to book your trip.');
}

function etel_ride_notify_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $done = true;
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS ride_notify_me (id INT AUTO_INCREMENT PRIMARY KEY, user_id INT NOT NULL, pickup_lat DOUBLE NULL, pickup_lng DOUBLE NULL, lang VARCHAR(2) NOT NULL DEFAULT 'en', status VARCHAR(10) NOT NULL DEFAULT 'open', created_at DATETIME NOT NULL, expires_at DATETIME NOT NULL, sent_at DATETIME NULL, push_ok TINYINT NULL, KEY k_open (status, expires_at), KEY k_user (user_id, status)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    } catch (Exception $e) { error_log('[ETEL][notify_me] ensure: ' . $e->getMessage()); }
}

function etel_ride_notify_radius_setting($pdo) {
    try {
        $s = $pdo->prepare("SELECT rule_value FROM pricing_rules WHERE rule_key='ride_notify_radius_km' LIMIT 1");
        $s->execute();
        return etel_ride_notify_radius($s->fetchColumn());
    } catch (Exception $e) { return 8.0; }
}

/* Save the rider's request (replaces an older open one). Returns array(ok, expires_at, error). */
function etel_ride_notify_create($pdo, $userId, $lat, $lng, $lang) {
    etel_ride_notify_ensure($pdo);
    $lang = ($lang === 'am') ? 'am' : 'en';
    $lat = ($lat === null || $lat === '' || !is_numeric($lat) || abs($lat) > 90) ? null : floatval($lat);
    $lng = ($lng === null || $lng === '' || !is_numeric($lng) || abs($lng) > 180) ? null : floatval($lng);
    if ($lat === null || $lng === null) { $lat = null; $lng = null; }
    $a = $pdo->prepare("SELECT 1 FROM rides WHERE passenger_id=? AND status IN ('searching','accepted','in_progress','arrived') LIMIT 1");
    $a->execute(array(intval($userId)));
    if ($a->fetchColumn()) return array('ok' => false, 'error' => 'You already have a trip.');
    $pdo->prepare("UPDATE ride_notify_me SET status='cancelled' WHERE user_id=? AND status='open'")->execute(array(intval($userId)));
    $pdo->prepare("INSERT INTO ride_notify_me (user_id, pickup_lat, pickup_lng, lang, status, created_at, expires_at) VALUES (?, ?, ?, ?, 'open', NOW(), DATE_ADD(NOW(), INTERVAL " . ETEL_RIDE_NOTIFY_HOURS . " HOUR))")
        ->execute(array(intval($userId), $lat, $lng, $lang));
    $e = $pdo->prepare("SELECT expires_at FROM ride_notify_me WHERE id=?");
    $e->execute(array($pdo->lastInsertId()));
    return array('ok' => true, 'expires_at' => (string) $e->fetchColumn());
}

function etel_ride_notify_cancel($pdo, $userId) {
    etel_ride_notify_ensure($pdo);
    $pdo->prepare("UPDATE ride_notify_me SET status='cancelled' WHERE user_id=? AND status='open'")->execute(array(intval($userId)));
}

/* The rider's open, unexpired request (or null). */
function etel_ride_notify_open($pdo, $userId) {
    etel_ride_notify_ensure($pdo);
    $s = $pdo->prepare("SELECT id, expires_at FROM ride_notify_me WHERE user_id=? AND status='open' AND expires_at > NOW() ORDER BY id DESC LIMIT 1");
    $s->execute(array(intval($userId)));
    $r = $s->fetch();
    return $r ? array('id' => intval($r['id']), 'expires_at' => (string) $r['expires_at']) : null;
}

/* A driver is online at ($dLat,$dLng): tell every matching rider ONCE. Returns how many were claimed. Never throws. */
function etel_ride_notify_fire($pdo, $dLat, $dLng) {
    $n = 0;
    try {
        etel_ride_notify_ensure($pdo);
        require_once __DIR__ . '/../push.php';
        $km = etel_ride_notify_radius_setting($pdo);
        $s = $pdo->prepare("SELECT id, user_id, pickup_lat, pickup_lng, lang FROM ride_notify_me WHERE status='open' AND expires_at > NOW() ORDER BY id ASC LIMIT 100");
        $s->execute();
        foreach ($s->fetchAll() as $r) {
            if (!etel_ride_notify_near($r['pickup_lat'], $r['pickup_lng'], $dLat, $dLng, $km)) continue;
            $claim = $pdo->prepare("UPDATE ride_notify_me SET status='sent', sent_at=NOW() WHERE id=? AND status='open'");
            $claim->execute(array(intval($r['id'])));
            if (!$claim->rowCount()) continue;
            $busy = $pdo->prepare("SELECT 1 FROM rides WHERE passenger_id=? AND status IN ('searching','accepted','in_progress','arrived') LIMIT 1");
            $busy->execute(array(intval($r['user_id'])));
            if ($busy->fetchColumn()) { $pdo->prepare("UPDATE ride_notify_me SET status='skipped' WHERE id=?")->execute(array(intval($r['id']))); continue; }
            $n++;
            $t = etel_ride_notify_text($r['lang']);
            $ok = 0;
            try { $ok = etel_push_send($pdo, intval($r['user_id']), $t[0], $t[1], array('url' => '/delivery/ride/', 'action' => 'ride_driver_free')) ? 1 : 0; } catch (Exception $e) { $ok = 0; }
            $pdo->prepare("UPDATE ride_notify_me SET push_ok=? WHERE id=?")->execute(array($ok, intval($r['id'])));
        }
    } catch (Exception $e) { error_log('[ETEL][notify_me] fire: ' . $e->getMessage()); }
    return $n;
}

/* Run the above after the driver's answer has gone out. Never throws. */
function etel_ride_notify_later($pdo, $dLat, $dLng) {
    try {
        register_shutdown_function(function () use ($pdo, $dLat, $dLng) {
            if (function_exists('fastcgi_finish_request')) @fastcgi_finish_request();
            elseif (function_exists('litespeed_finish_request')) @litespeed_finish_request();
            etel_ride_notify_fire($pdo, $dLat, $dLng);
        });
    } catch (Exception $e) { /* nothing to do */ }
}

}
