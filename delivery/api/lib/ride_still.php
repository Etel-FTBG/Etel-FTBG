<?php
/**
 * Trip reliability: "Is the trip finished?" and the kilometres that were joined by a straight line.
 *
 * A trip in progress with no movement for ride_still_ask_minutes (pricing_rules, default 10, 0 = off) asks the driver app (field still_ask in
 * the active trip answer) and sends ONE push for that question. "No, I am waiting" keeps it quiet for 15 minutes. Nothing here ever ends a
 * trip or changes a fare.
 *
 * gap_km only records, for the admin, how much of traveled_km joined two reports that were 60 seconds or more apart.
 * All clocks are the database clock. ASCII only.
 */
if (!function_exists('etel_ride_still_ensure')) {

define('ETEL_RIDE_STILL_QUIET_MIN', 15);
define('ETEL_RIDE_GAP_SECONDS', 60);
define('ETEL_RIDE_HOLE_SECONDS', 15);   // three missed points: noted for the test week report

function etel_ride_still_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $done = true;
    try {
        if ($pdo->query("SHOW COLUMNS FROM `rides` LIKE 'gap_km'")->fetch()) return;
        $cols = array('still_asked_at' => 'still_asked_at DATETIME NULL', 'still_quiet_until' => 'still_quiet_until DATETIME NULL',
                      'last_fix_at' => 'last_fix_at DATETIME NULL', 'gap_km' => 'gap_km DECIMAL(10,3) NOT NULL DEFAULT 0');
        foreach ($cols as $name => $ddl) {
            if (!$pdo->query("SHOW COLUMNS FROM `rides` LIKE '" . $name . "'")->fetch()) $pdo->exec("ALTER TABLE `rides` ADD COLUMN " . $ddl);
        }
    } catch (Exception $e) { error_log('[ETEL][still] columns: ' . $e->getMessage()); }
}

function etel_ride_still_minutes($pdo) {
    try {
        $v = $pdo->query("SELECT rule_value FROM pricing_rules WHERE rule_key='ride_still_ask_minutes'")->fetchColumn();
        if ($v !== false && is_numeric($v)) return max(0, intval($v));
    } catch (Exception $e) { /* default */ }
    return 10;
}

/* When the trip last moved (ride_path_points gets a row only on movement). */
function etel_ride_last_move_sql() {
    return "COALESCE((SELECT MAX(sp.recorded_at) FROM ride_path_points sp WHERE sp.ride_id = rides.id), rides.started_at)";
}

/* array('still_ask' => bool, 'still_minutes' => int) for one trip. */
function etel_ride_still_state($pdo, $rideId) {
    $out = array('still_ask' => false, 'still_minutes' => 0);
    $limit = etel_ride_still_minutes($pdo);
    if ($limit <= 0) return $out;
    etel_ride_still_ensure($pdo);
    try {
        $s = $pdo->prepare("SELECT TIMESTAMPDIFF(MINUTE, " . etel_ride_last_move_sql() . ", NOW()) AS mins, wait_active,
                                   (still_quiet_until IS NOT NULL AND still_quiet_until > NOW()) AS quiet
                            FROM rides WHERE id = ? AND status = 'in_progress' AND started_at IS NOT NULL");
        $s->execute(array(intval($rideId)));
        $r = $s->fetch();
        if ($r) {
            $out['still_minutes'] = max(0, intval($r['mins']));
            $out['still_ask'] = $out['still_minutes'] >= $limit && !intval($r['wait_active']) && !intval($r['quiet']);
        }
    } catch (Exception $e) { error_log('[ETEL][still] state: ' . $e->getMessage()); }
    return $out;
}

/* Sends the push if this question has not had one yet. The UPDATE is the claim, so it goes out once. True = sent or queued. */
function etel_ride_still_push($pdo, $rideId) {
    $limit = etel_ride_still_minutes($pdo);
    if ($limit <= 0) return false;
    etel_ride_still_ensure($pdo);
    try {
        $move = etel_ride_last_move_sql();
        $u = $pdo->prepare("UPDATE rides SET still_asked_at = NOW()
            WHERE id = ? AND status = 'in_progress' AND started_at IS NOT NULL AND driver_id IS NOT NULL AND IFNULL(wait_active, 0) = 0
              AND " . $move . " <= DATE_SUB(NOW(), INTERVAL ? MINUTE)
              AND (still_quiet_until IS NULL OR still_quiet_until <= NOW())
              AND (still_asked_at IS NULL OR still_asked_at < " . $move . "
                   OR (still_quiet_until IS NOT NULL AND still_asked_at < still_quiet_until))");
        $u->execute(array(intval($rideId), $limit));
        if ($u->rowCount() < 1) return false;
        if (!function_exists('etel_push_send')) return false;
        $q = $pdo->prepare("SELECT r.driver_id, us.lang FROM rides r JOIN users us ON us.id = r.driver_id WHERE r.id = ?");
        try { $q->execute(array(intval($rideId))); $d = $q->fetch(); } catch (Exception $e) { $d = null; }
        if (!$d) {
            $q = $pdo->prepare("SELECT driver_id FROM rides WHERE id = ?");
            $q->execute(array(intval($rideId)));
            $d = array('driver_id' => $q->fetchColumn(), 'lang' => 'en');
        }
        $title = 'Is the trip finished?';
        $text  = 'The car has not moved for ' . $limit . ' minutes. Open ETEL Driver to answer.';
        if (isset($d['lang']) && $d['lang'] === 'am') {   // draft Amharic, to be checked by a native speaker
            $title = "\u{1309}\u{12DE}\u{12CD} \u{12A0}\u{120D}\u{124B}\u{120D}?";
            $text  = "\u{1218}\u{12AA}\u{1293}\u{12CD} \u{1208}" . $limit . " \u{12F0}\u{1242}\u{1243} \u{12A0}\u{120D}\u{1270}\u{1295}\u{1240}\u{1233}\u{1240}\u{1230}\u{121D}\u{1362} \u{1208}\u{1218}\u{1218}\u{1208}\u{1235} ETEL Driver \u{12ED}\u{12AD}\u{1348}\u{1271}\u{1362}";
        }
        $data = array('action' => 'ride_still', 'ride_id' => intval($rideId), 'url' => 'https://driver.etel.et/');
        try {
            if (function_exists('etel_push_send_async')) etel_push_send_async($pdo, intval($d['driver_id']), $title, $text, $data);
            else etel_push_send($pdo, intval($d['driver_id']), $title, $text, $data);
        } catch (Exception $e) { error_log('[ETEL][still] push: ' . $e->getMessage()); }
        return true;
    } catch (Exception $e) { error_log('[ETEL][still] push claim: ' . $e->getMessage()); }
    return false;
}

/* The cron pass, for a phone that is not reporting right now. Returns how many pushes went out. */
function etel_ride_still_sweep($pdo, $limit = 50) {
    $n = 0;
    etel_ride_still_ensure($pdo);
    foreach ($pdo->query("SELECT id FROM rides WHERE status = 'in_progress' ORDER BY id LIMIT " . intval($limit))->fetchAll() as $r) {
        if (etel_ride_still_push($pdo, $r['id'])) $n++;
    }
    return $n;
}

/* The driver answered "No, I am waiting". False = not this driver's trip in progress. */
function etel_ride_still_quiet($pdo, $rideId, $driverId) {
    etel_ride_still_ensure($pdo);
    $s = $pdo->prepare("SELECT id FROM rides WHERE id = ? AND driver_id = ? AND status = 'in_progress'");
    $s->execute(array(intval($rideId), intval($driverId)));
    if (!$s->fetch()) return false;
    $pdo->prepare("UPDATE rides SET still_quiet_until = DATE_ADD(NOW(), INTERVAL " . ETEL_RIDE_STILL_QUIET_MIN . " MINUTE) WHERE id = ?")
        ->execute(array(intval($rideId)));
    return true;
}

/* Called after a usable GPS report. $addKm = what the meter just added; $sinceReport = seconds since the phone's previous report (fallback
   for a trip that has no last_fix_at yet). $age = how many seconds ago the point was taken (saved points sent late). */
function etel_ride_gap_note($pdo, $rideId, $addKm, $sinceReport, $age = 0) {
    etel_ride_still_ensure($pdo);
    try {
        $at = "DATE_SUB(NOW(), INTERVAL " . max(0, intval($age)) . " SECOND)";   // when the point was taken, on the database clock
        $s = $pdo->prepare("SELECT TIMESTAMPDIFF(SECOND, last_fix_at, " . $at . ") FROM rides WHERE id = ?");
        $s->execute(array(intval($rideId)));
        $since = $s->fetchColumn();
        if ($since === null || $since === false) $since = $sinceReport;
        $gap = ($addKm > 0 && $since !== null && intval($since) >= ETEL_RIDE_GAP_SECONDS) ? $addKm : 0;
        if ($addKm > 0 && $since !== null && intval($since) >= ETEL_RIDE_HOLE_SECONDS) {
            require_once __DIR__ . '/driver_test_week.php';
            etel_week_hole($pdo, $rideId, $addKm);
        }
        $pdo->prepare("UPDATE rides SET gap_km = gap_km + ?, last_fix_at = " . $at . " WHERE id = ?")->execute(array($gap, intval($rideId)));
    } catch (Exception $e) { error_log('[ETEL][still] gap: ' . $e->getMessage()); }
}

} // end function_exists guard
