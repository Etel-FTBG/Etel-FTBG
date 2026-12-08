<?php
// ============================================================
// Group trip: rider tools (tables and small helpers).
//   ride_group_chat     the little chat of one group (riders + driver)
//   ride_group_ratings  one star rating of the driver per rider per group
// ============================================================
if (!defined('APP_VER')) { http_response_code(403); exit; }

function ride_group_rider_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $pdo->exec("CREATE TABLE IF NOT EXISTS ride_group_chat (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        group_id INT UNSIGNED NOT NULL,
        user_id INT UNSIGNED NOT NULL,
        body VARCHAR(300) NOT NULL,
        created_at DATETIME NOT NULL,
        KEY idx_rgc_group (group_id, id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $pdo->exec("CREATE TABLE IF NOT EXISTS ride_group_ratings (
        group_id INT UNSIGNED NOT NULL,
        user_id INT UNSIGNED NOT NULL,
        stars TINYINT NOT NULL,
        created_at DATETIME NOT NULL,
        PRIMARY KEY (group_id, user_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $done = true;
}

/* The driver of a group (the posted driver, or the one who took the ride), 0 if none yet. */
function ride_group_driver_id($pdo, $g) {
    if (!empty($g['driver_id'])) return intval($g['driver_id']);
    $ride = ride_group_ride($pdo, $g);
    return ($ride && !empty($ride['driver_id'])) ? intval($ride['driver_id']) : 0;
}

/* Is this user a joined rider of the group, or its driver? Returns 'rider', 'driver' or ''. */
function ride_group_role($pdo, $g, $uid) {
    $s = $pdo->prepare("SELECT 1 FROM ride_group_members WHERE group_id=? AND user_id=? AND status='joined' LIMIT 1");
    $s->execute(array(intval($g['id']), intval($uid)));
    if ($s->fetchColumn()) return 'rider';
    if (ride_group_driver_id($pdo, $g) === intval($uid)) return 'driver';
    return '';
}

/* Driver star rating for the rider view: average, count and trips, or null. */
function ride_group_driver_stats($pdo, $driverId) {
    $s = $pdo->prepare("SELECT rating_sum, rating_count, total_rides FROM ride_drivers WHERE user_id=? LIMIT 1");
    $s->execute(array(intval($driverId)));
    $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) return null;
    $c = intval($r['rating_count']);
    return array('rating' => $c > 0 ? round($r['rating_sum'] / $c, 1) : 0, 'rating_count' => $c, 'trips' => intval($r['total_rides']));
}

/* What the rider sees about rating this group: did he rate, and may he now. */
function ride_group_rating_info($pdo, $g, $uid, $state) {
    ride_group_rider_ensure($pdo);
    $s = $pdo->prepare("SELECT stars FROM ride_group_ratings WHERE group_id=? AND user_id=? LIMIT 1");
    $s->execute(array(intval($g['id']), intval($uid)));
    $st = $s->fetchColumn();
    return array('my_rating' => $st ? intval($st) : 0, 'can_rate' => ($state === 'done' && !$st));
}
