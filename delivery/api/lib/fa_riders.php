<?php
/* Agents: progress of each referred rider toward the repeat bonus (read-only; nothing is written, no money moves).
   Same rule and same queries as "progress" in fa_agent_me, but for EVERY rider still inside the window (up to 20), not only the closest one.
   Used by fa_agent_referrals so the Riders tab can show "2 of 3 trips" and "5 days left" for each rider. ASCII only. */

if (!function_exists('fa_riders_progress')) {
    /* Returns array(referral_id => array('trips' => n, 'need' => n, 'days_left' => n)) for the agent's qualified riders that are still inside the
       repeat window and have no repeat bonus yet. $S is the settings array from fa_settings(). */
    function fa_riders_progress($pdo, $agentId, $S) {
        $out = array();
        $need = max(1, intval($S['repeat_trips_required']));
        $win = intval($S['repeat_window_days']);
        $pr = $pdo->prepare("SELECT r.* FROM fa_referrals r WHERE r.agent_id = ? AND r.status = 'qualified'
                             AND r.first_ride_at > DATE_SUB(NOW(), INTERVAL ? DAY)
                             AND NOT EXISTS (SELECT 1 FROM fa_earnings e WHERE e.referral_id = r.id AND e.kind = 'repeat3') ORDER BY r.first_ride_at DESC LIMIT 20");
        $pr->execute(array(intval($agentId), $win));
        foreach ($pr->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $rq = $pdo->prepare("SELECT * FROM rides WHERE passenger_id = ? AND status = 'completed' AND completed_at >= ? AND completed_at <= DATE_ADD(?, INTERVAL ? DAY) LIMIT 60");
            $rq->execute(array(intval($r['rider_user_id']), $r['first_ride_at'], $r['first_ride_at'], $win));
            $n = 0;
            foreach ($rq->fetchAll(PDO::FETCH_ASSOC) as $ride) { if (fa_ride_qualifies($pdo, $ride) === '') $n++; }
            $left = max(0, intval(ceil((strtotime($r['first_ride_at']) + 86400 * $win - time()) / 86400)));
            $out[intval($r['id'])] = array('trips' => min($n, $need), 'need' => $need, 'days_left' => $left);
        }
        return $out;
    }
}
