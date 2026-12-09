<?php
// ============================================================
// Group trips: admin limits, blocked users and the group SOS.
//   Limits (pricing_rules): ride_group_seats_max (0 = vehicle default, else 2..4) and ride_group_max_total (0 = no limit; most ETB a group's whole fare may be).
//   Table ride_group_blocks: a blocked user cannot start, join or post a group trip (a normal ride still works).
//   Table ride_group_sos: one row per SOS pressed inside a group trip; it also writes a normal sos_alerts row so the staff are told as for any SOS.
// ============================================================
if (!defined('APP_VER')) { http_response_code(403); exit; }

function ride_group_safety_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $pdo->exec("CREATE TABLE IF NOT EXISTS ride_group_blocks (
        user_id INT UNSIGNED NOT NULL PRIMARY KEY,
        reason VARCHAR(160) NOT NULL DEFAULT '',
        blocked_by INT UNSIGNED NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS ride_group_sos (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        group_id INT UNSIGNED NOT NULL,
        user_id INT UNSIGNED NOT NULL,
        sos_id INT UNSIGNED NOT NULL DEFAULT 0,
        lat DECIMAL(10,7) NULL,
        lng DECIMAL(10,7) NULL,
        created_at DATETIME NOT NULL,
        KEY idx_rgs_group (group_id),
        KEY idx_rgs_user (user_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS sos_alerts (
        id INT(11) NOT NULL AUTO_INCREMENT, ride_id INT(11) DEFAULT NULL, reporter_id INT(11) NOT NULL, role VARCHAR(20) NOT NULL DEFAULT 'rider',
        lat DECIMAL(10,7) DEFAULT NULL, lng DECIMAL(10,7) DEFAULT NULL, message VARCHAR(500) DEFAULT NULL, status VARCHAR(20) NOT NULL DEFAULT 'open',
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP, resolved_at DATETIME DEFAULT NULL, resolved_by INT(11) DEFAULT NULL,
        PRIMARY KEY (id), KEY idx_ride (ride_id), KEY idx_reporter (reporter_id), KEY idx_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $done = true;
}

/* The two limits, read straight from the database (no cache: the admin page saves and reads in one request). */
function ride_group_limits($pdo) {
    $out = array('seats_max' => 0, 'max_total' => 0);
    try {
        $q = $pdo->query("SELECT rule_key, rule_value FROM pricing_rules WHERE rule_key IN ('ride_group_seats_max','ride_group_max_total')");
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
            if ($r['rule_key'] === 'ride_group_seats_max') $out['seats_max'] = max(0, min(4, intval($r['rule_value'])));
            else $out['max_total'] = max(0, intval($r['rule_value']));
        }
    } catch (Exception $e) { /* no pricing_rules yet: no limits */ }
    return $out;
}

/* Used by ride_group_max_seats(): the admin cap on seats, or 0 for none. */
function ride_group_admin_seat_cap() {
    static $cap = null;
    if ($cap !== null) return $cap;
    $cap = 0;
    try { $l = ride_group_limits(db()); $cap = $l['seats_max'] >= 2 ? $l['seats_max'] : 0; } catch (Exception $e) { $cap = 0; }
    return $cap;
}

/* Refuses (fail) a group whose whole fare is above the admin limit. */
function ride_group_assert_total_ok($pdo, $total) {
    $l = ride_group_limits($pdo);
    if ($l['max_total'] > 0 && floatval($total) > $l['max_total']) {
        fail('Group trips are limited to ETB ' . $l['max_total'] . ' for the whole trip. Please choose a shorter trip.', 422, array('max_total' => $l['max_total']));
    }
}

function ride_group_is_blocked($pdo, $uid) {
    try {
        ride_group_safety_ensure($pdo);
        $q = $pdo->prepare("SELECT 1 FROM ride_group_blocks WHERE user_id=? LIMIT 1");
        $q->execute(array(intval($uid)));
        return (bool)$q->fetchColumn();
    } catch (Exception $e) { return false; }
}

function ride_group_assert_not_blocked($pdo, $uid) {
    if (ride_group_is_blocked($pdo, $uid)) fail('You cannot use group trips right now. Please book a normal ride, or contact ETEL support.', 403, array('blocked' => true));
}

/* How many SOS alerts of this group are still open. */
function ride_group_open_sos($pdo, $gid) {
    try {
        ride_group_safety_ensure($pdo);
        $q = $pdo->prepare("SELECT COUNT(*) FROM ride_group_sos s JOIN sos_alerts a ON a.id = s.sos_id WHERE s.group_id=? AND a.status='open'");
        $q->execute(array(intval($gid)));
        return intval($q->fetchColumn());
    } catch (Exception $e) { return 0; }
}
