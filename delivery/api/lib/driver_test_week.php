<?php
/**
 * Test week report (Admin > ETEL app > Native Driver): small counters for each driver, and the report by week.
 *   ride_gps_days    user_id, day: points the ETEL app sent for a trip, and how many came ETEL_WEEK_LATE_SECS or more after they were taken
 *   ride_alert_log   one row for each trip and driver whose phone or browser took the "new ride" alert; app = it went to the ETEL app; opened_at = the tap
 * Both tables are made at first use. Counting never stops the meter or an alert. No phone numbers here. ASCII only.
 */
if (!function_exists('etel_week_ensure')) {

define('ETEL_WEEK_LATE_SECS', 60);

function etel_week_ensure($pdo) {
    static $done = false;
    if ($done) return true;
    if ($pdo->inTransaction()) return false;   // CREATE TABLE would end somebody's transaction
    $pdo->exec("CREATE TABLE IF NOT EXISTS ride_gps_days (
        user_id INT UNSIGNED NOT NULL,
        day DATE NOT NULL,
        points INT UNSIGNED NOT NULL DEFAULT 0,
        late_points INT UNSIGNED NOT NULL DEFAULT 0,
        PRIMARY KEY (user_id, day),
        KEY idx_gps_day (day)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS ride_alert_log (
        ride_id INT UNSIGNED NOT NULL,
        user_id INT UNSIGNED NOT NULL,
        app TINYINT(1) NOT NULL DEFAULT 0,
        sent_at DATETIME NOT NULL,
        opened_at DATETIME DEFAULT NULL,
        PRIMARY KEY (ride_id, user_id),
        KEY idx_alert_user (user_id, sent_at),
        KEY idx_alert_sent (sent_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $done = true;
    return true;
}

function etel_week_points($pdo, $uid, $points, $late) {
    if ($points <= 0) return;
    try {
        if (!etel_week_ensure($pdo)) return;
        $pdo->prepare("INSERT INTO ride_gps_days (user_id, day, points, late_points) VALUES (?, CURDATE(), ?, ?)
                       ON DUPLICATE KEY UPDATE points = points + VALUES(points), late_points = late_points + VALUES(late_points)")
            ->execute(array(intval($uid), intval($points), intval($late)));
    } catch (Exception $e) { error_log('[ETEL][week] points: ' . $e->getMessage()); }
}

/* After a push. $results = array of array(type, ok) for each phone or browser of this user. */
function etel_week_alert($pdo, $uid, $data, $results) {
    if (!is_array($data) || !isset($data['type']) || $data['type'] !== 'new_ride_request' || empty($data['ride_id'])) return;
    $any = false; $app = 0;
    foreach ($results as $r) {
        if (!$r[1]) continue;
        $any = true;
        if ($r[0] === 'expo') $app = 1;
    }
    if (!$any) return;
    try {
        if (!etel_week_ensure($pdo)) return;
        $pdo->prepare("INSERT INTO ride_alert_log (ride_id, user_id, app, sent_at) VALUES (?, ?, ?, NOW()) ON DUPLICATE KEY UPDATE app = GREATEST(app, VALUES(app))")
            ->execute(array(intval($data['ride_id']), intval($uid), $app));
    } catch (Exception $e) { error_log('[ETEL][week] alert: ' . $e->getMessage()); }
}

/* The driver tapped the alert in the ETEL app. */
function etel_week_opened($pdo, $uid, $rideId) {
    try {
        if ($rideId <= 0 || !etel_week_ensure($pdo)) return;
        $pdo->prepare("UPDATE ride_alert_log SET opened_at = NOW() WHERE ride_id = ? AND user_id = ? AND app = 1 AND opened_at IS NULL")->execute(array(intval($rideId), intval($uid)));
    } catch (Exception $e) { error_log('[ETEL][week] opened: ' . $e->getMessage()); }
}

/* The last $n weeks (Monday to Sunday), newest first. A number that was not counted yet in a week is null, not 0. */
function etel_week_report($pdo, $testIds, $n = 8) {
    require_once __DIR__ . '/ride_still.php';
    require_once __DIR__ . '/ride_fare.php';
    require_once __DIR__ . '/ride_price_offer.php';
    etel_ride_still_ensure($pdo);
    rides_ensure_exclusions_table($pdo);
    rides_offer_price_ensure($pdo);
    etel_week_ensure($pdo);

    $monday = strtotime('monday this week', strtotime(date('Y-m-d') . ' 12:00:00'));
    $weeks = array();
    for ($i = 0; $i < $n; $i++) $weeks[] = date('Y-m-d', strtotime('-' . (7 * $i) . ' days', $monday));
    $from = $weeks[$n - 1];
    $wk = function ($col) { return "DATE_FORMAT(DATE_SUB(DATE($col), INTERVAL WEEKDAY($col) DAY), '%Y-%m-%d')"; };

    $rows = array();
    $read = function ($sql) use ($pdo, $from, &$rows) {
        $q = $pdo->prepare($sql);
        $q->execute(array($from));
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $w = $r['wk']; $u = intval($r['uid']);
            unset($r['wk'], $r['uid']);
            $rows[$w][$u] = array_merge(isset($rows[$w][$u]) ? $rows[$w][$u] : array(), $r);
        }
    };
    /* gap_trips: trips with a last_fix_at, so their straight-line kilometres were counted. */
    $read("SELECT " . $wk('completed_at') . " AS wk, driver_id AS uid, COUNT(*) AS trips, SUM(traveled_km) AS km, SUM(gap_km) AS gap_km, SUM(last_fix_at IS NOT NULL) AS gap_trips
           FROM rides WHERE status = 'completed' AND driver_id IS NOT NULL AND completed_at >= ? GROUP BY wk, uid");
    $read("SELECT " . $wk('day') . " AS wk, user_id AS uid, SUM(points) AS points, SUM(late_points) AS late_points FROM ride_gps_days WHERE day >= ? GROUP BY wk, uid");
    /* no_answer: the request ended, no driver ever had it, and this driver did not decline and did not offer a price. */
    $read("SELECT " . $wk('a.sent_at') . " AS wk, a.user_id AS uid, COUNT(*) AS alerts, SUM(a.app) AS app_alerts, SUM(a.opened_at IS NOT NULL) AS opened,
                  SUM(r.status = 'cancelled' AND r.driver_id IS NULL AND x.ride_id IS NULL AND c.ride_id IS NULL) AS no_answer
           FROM ride_alert_log a JOIN rides r ON r.id = a.ride_id
           LEFT JOIN ride_driver_exclusions x ON x.ride_id = a.ride_id AND x.driver_id = a.user_id
           LEFT JOIN ride_counter_offers c ON c.ride_id = a.ride_id AND c.driver_id = a.user_id
           WHERE a.sent_at >= ? GROUP BY wk, uid");

    $ids = array();
    foreach ($rows as $w) foreach ($w as $u => $r) $ids[$u] = true;
    $names = array();
    if ($ids) {
        foreach ($pdo->query("SELECT id, name FROM users WHERE id IN (" . implode(',', array_keys($ids)) . ")")->fetchAll(PDO::FETCH_ASSOC) as $r) $names[intval($r['id'])] = (string) $r['name'];
    }
    $since = $pdo->query("SELECT DATE_FORMAT(LEAST(IFNULL((SELECT MIN(day) FROM ride_gps_days), CURDATE()), IFNULL((SELECT DATE(MIN(sent_at)) FROM ride_alert_log), CURDATE())), '%Y-%m-%d')")->fetchColumn();

    $out = array();
    foreach ($weeks as $w) {
        $counted = strtotime($w . ' +7 days') > strtotime($since);   // this week had at least one day with counting
        $list = array();
        foreach (isset($rows[$w]) ? $rows[$w] : array() as $u => $r) {
            $trips = isset($r['trips']) ? intval($r['trips']) : 0;
            $d = array('user_id' => $u, 'name' => isset($names[$u]) ? $names[$u] : 'Driver ' . $u, 'test' => in_array($u, $testIds, true), 'trips' => $trips,
                       'km' => round(isset($r['km']) ? floatval($r['km']) : 0, 2),
                       'gap_km' => ($trips > 0 && intval($r['gap_trips']) === 0) ? null : round(isset($r['gap_km']) ? floatval($r['gap_km']) : 0, 2));
            foreach (array('points', 'late_points', 'alerts', 'app_alerts', 'opened', 'no_answer') as $k) $d[$k] = $counted ? (isset($r[$k]) ? intval($r[$k]) : 0) : null;
            $list[] = $d;
        }
        usort($list, function ($a, $b) { return $a['test'] !== $b['test'] ? ($a['test'] ? -1 : 1) : ($b['trips'] - $a['trips'] ?: $a['user_id'] - $b['user_id']); });
        $out[] = array('week' => $w, 'drivers' => $list);
    }
    return array('weeks' => $out, 'counting_since' => $since, 'late_seconds' => ETEL_WEEK_LATE_SECS);
}

}
