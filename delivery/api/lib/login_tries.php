<?php
/* G2: how many sign-in tries are left for one account on one connection.
   Read-only. It does NOT change any limit: the numbers match rate_limit_check() in boot.php
   (5 wrong tries in 10 minutes for one "identifier|IP", then a 15 minute wait).
   The sign-in page shows "2 tries left, then wait 15 minutes" from these two numbers. */
function etel_login_tries_info($pdo, $identifier, $max_attempts = 5, $window_seconds = 600, $lockout_seconds = 900) {
    try {
        $ip  = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '0.0.0.0';
        $key = substr($identifier . '|' . $ip, 0, 120);
        $s = $pdo->prepare('SELECT COUNT(*) FROM login_attempts WHERE identifier = ? AND attempted_at > ?');
        if (!$s) return array();
        $s->execute(array($key, date('Y-m-d H:i:s', time() - $window_seconds)));
        $cnt = (int) $s->fetchColumn();
        return array('tries_left' => max(0, $max_attempts - $cnt), 'wait_minutes' => (int) ceil($lockout_seconds / 60));
    } catch (Exception $e) {
        return array();
    }
}
