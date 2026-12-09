<?php
// ============================================================
// ETEL Ride - group trips: tell nearby riders when a driver posts a trip.
//   A rider who switches "Tell me about group trips near me" on is saved here with his last position (only while the switch is on;
//   switching off deletes the row). When a driver posts a group trip, riders who are within the group radius of its start get one push.
//   Rules: position must be fresh (12 hours), at most 25 riders per post, one alert per rider per 10 minutes, never the driver himself,
//   never a rider who is already in a group trip or on a ride.
// ============================================================

if (!function_exists('ride_group_watch_ensure')) {

function ride_group_watch_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $pdo->exec("CREATE TABLE IF NOT EXISTS ride_group_watch (
        user_id INT NOT NULL PRIMARY KEY,
        lat DECIMAL(10,7) NOT NULL,
        lng DECIMAL(10,7) NOT NULL,
        updated_at DATETIME NOT NULL,
        last_alert_at DATETIME DEFAULT NULL,
        KEY idx_rgw_pos (lat, lng)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $done = true;
}

function ride_group_watch_get($pdo, $uid) {
    $s = $pdo->prepare("SELECT user_id FROM ride_group_watch WHERE user_id=? LIMIT 1");
    $s->execute(array(intval($uid)));
    return (bool)$s->fetch(PDO::FETCH_ASSOC);
}

function ride_group_watch_set($pdo, $uid, $on, $lat, $lng) {
    if (!$on) { $pdo->prepare("DELETE FROM ride_group_watch WHERE user_id=?")->execute(array(intval($uid))); return; }
    $pdo->prepare("INSERT INTO ride_group_watch (user_id, lat, lng, updated_at) VALUES (?,?,?,NOW())
                   ON DUPLICATE KEY UPDATE lat=VALUES(lat), lng=VALUES(lng), updated_at=NOW()")->execute(array(intval($uid), $lat, $lng));
}

/* Keep the saved position fresh while he looks for a trip. Does nothing when his switch is off. */
function ride_group_watch_touch($pdo, $uid, $lat, $lng) {
    try {
        $pdo->prepare("UPDATE ride_group_watch SET lat=?, lng=?, updated_at=NOW() WHERE user_id=?")->execute(array($lat, $lng, intval($uid)));
    } catch (Exception $e) { /* the alert is optional */ }
}

/* Riders to alert for a group: array of array(user_id, km). */
function ride_group_alert_targets($pdo, $g) {
    $lat = floatval($g['pickup_lat']); $lng = floatval($g['pickup_lng']);
    $radius = ride_group_radius_km($pdo);
    $dl = $radius / 111.0; $dn = $radius / (111.0 * max(0.2, cos(deg2rad($lat))));
    $q = $pdo->prepare("SELECT user_id, lat, lng FROM ride_group_watch WHERE updated_at >= DATE_SUB(NOW(), INTERVAL 12 HOUR)
                        AND (last_alert_at IS NULL OR last_alert_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE)) AND user_id <> ?
                        AND lat BETWEEN ? AND ? AND lng BETWEEN ? AND ? LIMIT 200");
    $q->execute(array(intval($g['creator_id']), $lat - $dl, $lat + $dl, $lng - $dn, $lng + $dn));
    $out = array();
    foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $km = rides_haversine_km($lat, $lng, floatval($r['lat']), floatval($r['lng']));
        if ($km > $radius) continue;
        $uid = intval($r['user_id']);
        if (ride_group_user_live_group($pdo, $uid) || ride_group_user_has_active_ride($pdo, $uid)) continue;
        $out[] = array('user_id' => $uid, 'km' => $km);
    }
    usort($out, function ($a, $b) { return ($a['km'] < $b['km']) ? -1 : (($a['km'] > $b['km']) ? 1 : 0); });
    return array_slice($out, 0, 25);
}

function ride_group_alert_riders($pdo, $g) {
    try {
        $list = ride_group_alert_targets($pdo, $g);
        $seats = max(1, intval($g['seats_total']) - 1);
        $share = ride_group_share(round(floatval($g['total_fare'])), intval($g['seats_total']));
        $to = trim((string)$g['dropoff_address']);
        foreach ($list as $t) {
            $pdo->prepare("UPDATE ride_group_watch SET last_alert_at=NOW() WHERE user_id=?")->execute(array($t['user_id']));
            etel_push_send_async($pdo, $t['user_id'], 'Group trip near you',
                ($to !== '' ? 'Going to ' . mb_substr($to, 0, 60) . '. ' : '') . 'Your share about ETB ' . number_format($share, 0) . ' - ' . round($t['km'], 1) . ' km away. ' . $seats . ' seats.',
                array('type' => 'ride_group_open', 'group_id' => intval($g['id']), 'url' => 'https://ride.etel.et/'));
        }
        return count($list);
    } catch (Exception $e) { error_log('[ETEL][group] rider alert failed: ' . $e->getMessage()); return 0; }
}

}
