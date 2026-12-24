<?php
/* ETEL Pay: the daily send limit. Plain ASCII.
   Two places can set it: Admin > Settings > "Daily send limit" (saved as etel_pay_daily_limit),
   and EP_DAILY_LIMIT in config.php. The smaller limit that is set wins; 0 or empty means "not set". */
function ep_daily_limit_pick($admin, $config) {
    $a = is_numeric($admin) ? (float)$admin : 0;
    $c = is_numeric($config) ? (float)$config : 0;
    if ($a <= 0) return $c > 0 ? $c : 0;
    if ($c <= 0) return $a;
    return min($a, $c);
}

/* The limit that applies now. If the setting cannot be read, the send is refused. */
function ep_daily_limit($pdo) {
    try {
        $q = $pdo->prepare('SELECT option_value FROM ' . EP_TBL_PREFIX . 'options WHERE option_name = ? LIMIT 1');
        $q->execute(array('etel_pay_daily_limit'));
        $admin = $q->fetchColumn();
    } catch (Exception $e) {
        ep_err('Could not check the daily limit. Nothing was sent. Try again.', 503);
    }
    return ep_daily_limit_pick($admin, EP_DAILY_LIMIT);
}
