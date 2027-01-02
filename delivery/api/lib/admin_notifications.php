<?php
// ============================================================
// Admin notification centre - what each staff member may see and what they have read (ASCII only, PHP5 style).
//
//  Items are NOT stored: they are read live from the places where the problem lives (SOS alerts, ride and order issues,
//  support tickets, client errors, System health, new people waiting for approval). Only the READ marks are stored,
//  one row per staff member and item (admin_notif_reads), so one person reading something never hides it from another.
//  Each source is only read when the staff member holds the capability that opens its own page (SOS needs sos.view, and so on).
//  Nothing here ever returns a password, a hash or a token.
// ============================================================
if (!function_exists('etel_notif_collect')) {

function etel_notif_tables($pdo) {
    static $done = false;
    if ($done) return;
    $done = true;
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS `admin_notif_reads` (
          `user_id` INT(11) NOT NULL,
          `item_key` VARCHAR(80) NOT NULL,
          `read_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`user_id`, `item_key`),
          KEY `idx_notif_read_at` (`read_at`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
        $pdo->exec("CREATE TABLE IF NOT EXISTS `admin_notif_cache` (
          `k` VARCHAR(30) NOT NULL,
          `v` MEDIUMTEXT NULL,
          `at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (`k`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    } catch (Exception $e) { /* not allowed to create tables: the lists below simply stay empty */ }
}

/* One query, all rows, or an empty list on any error (a missing table just means nothing happened yet). */
function etel_notif_rows($pdo, $sql, $params = array()) {
    try {
        $s = $pdo->prepare($sql);
        $s->execute($params);
        return $s->fetchAll(PDO::FETCH_ASSOC);
    } catch (Exception $e) { return array(); }
}

function etel_notif_cut($s, $n) {
    $s = trim(preg_replace('/\s+/', ' ', (string) $s));
    return strlen($s) > $n ? substr($s, 0, $n - 1) . '...' : $s;
}

function etel_notif_item($key, $tab, $sev, $title, $detail, $ts, $page) {
    return array('key' => $key, 'tab' => $tab, 'severity' => $sev, 'title' => $title, 'detail' => $detail, 'ts' => (string) $ts, 'page' => $page);
}

/* System health rows that are not OK, kept for 5 minutes so the bell can ask every minute without running every check each time. */
function etel_notif_health($pdo) {
    $row = etel_notif_rows($pdo, "SELECT v FROM admin_notif_cache WHERE k = 'health' AND at >= DATE_SUB(NOW(), INTERVAL 5 MINUTE) LIMIT 1");
    if ($row) { $d = json_decode($row[0]['v'], true); if (is_array($d)) return $d; }
    $out = array();
    try {
        require_once dirname(__FILE__) . '/ride_fare.php';   // the ride monitor reads its thresholds with rides_rule_value()
        require_once dirname(__FILE__) . '/ride_monitor.php';
        require_once dirname(__FILE__) . '/totp.php';
        require_once dirname(__FILE__) . '/system_health.php';
        $h = etel_system_health($pdo, 0);
        $list = isset($h['checks']) && is_array($h['checks']) ? $h['checks'] : array();
        foreach ($list as $c) {
            if (!isset($c['status']) || ($c['status'] !== 'warn' && $c['status'] !== 'bad')) continue;
            $out[] = array('name' => (string) $c['name'], 'status' => $c['status'], 'detail' => etel_notif_cut(isset($c['detail']) ? $c['detail'] : '', 200));
        }
    } catch (Exception $e) { return array(); } catch (Throwable $e) { return array(); }   // a broken health check must never hide the other alerts
    try {
        $pdo->prepare("INSERT INTO admin_notif_cache (k, v, at) VALUES ('health', ?, NOW()) ON DUPLICATE KEY UPDATE v = VALUES(v), at = NOW()")->execute(array(json_encode($out)));
    } catch (Exception $e) { /* no cache: it is just asked again next time */ }
    return $out;
}

/* Every item this staff member may see, critical first and then newest first. Each item has 'read' 0/1 for THIS staff member. */
function etel_notif_collect($pdo, $u, $quick = false) {
    etel_notif_tables($pdo);
    $items = array();
    $has = function ($cap) use ($pdo, $u) { return user_has_capability($pdo, $u, $cap); };
    $rideOnly = function_exists('etel_is_ride_only') ? etel_is_ride_only($pdo, $u) : false;

    if ($has('sos.view')) {
        foreach (etel_notif_rows($pdo, "SELECT sa.id, sa.ride_id, sa.role, sa.message, sa.created_at, u.name AS reporter_name FROM sos_alerts sa LEFT JOIN users u ON u.id = sa.reporter_id WHERE sa.status = 'open' ORDER BY sa.created_at DESC LIMIT 50") as $r) {
            $who = $r['reporter_name'] !== null && $r['reporter_name'] !== '' ? $r['reporter_name'] : ('a ' . $r['role']);
            $d = 'From ' . $who . ($r['ride_id'] ? ' on ride #' . intval($r['ride_id']) : '') . ($r['message'] ? ': ' . etel_notif_cut($r['message'], 120) : '');
            $items[] = etel_notif_item('sos:' . intval($r['id']), 'safety', 'critical', 'SOS alert', $d, $r['created_at'], 'rides');
        }
    }
    if ($has('rides.view')) {
        foreach (etel_notif_rows($pdo, "SELECT id, ride_id, category, details, created_at FROM ride_issues WHERE status = 'open' ORDER BY created_at DESC LIMIT 50") as $r) {
            $items[] = etel_notif_item('rideissue:' . intval($r['id']), 'rides', 'warning', 'Ride issue: ' . etel_notif_cut($r['category'], 40),
                ($r['ride_id'] ? 'Ride #' . intval($r['ride_id']) . '. ' : '') . etel_notif_cut($r['details'], 140), $r['created_at'], 'rides');
        }
        if (!$quick) foreach (etel_notif_rows($pdo, "SELECT id, app, kind, message, hits, last_seen FROM client_errors WHERE last_seen >= DATE_SUB(NOW(), INTERVAL 24 HOUR) ORDER BY last_seen DESC LIMIT 30") as $r) {
            $items[] = etel_notif_item('clienterr:' . $r['id'], 'system', intval($r['hits']) >= 20 ? 'warning' : 'info', 'App error (' . etel_notif_cut($r['app'], 20) . ')',
                etel_notif_cut($r['message'], 140) . ' - seen ' . intval($r['hits']) . ' time(s)', $r['last_seen'], 'rides');
        }
        foreach ($quick ? array() : etel_notif_health($pdo) as $h) {   // $quick = phone alerts: no app errors, no health checks
            $items[] = etel_notif_item('health:' . substr(md5($h['name']), 0, 12) . ':' . $h['status'], 'system', $h['status'] === 'bad' ? 'critical' : 'warning',
                'System health: ' . $h['name'], $h['detail'], date('Y-m-d H:i:s'), 'rides');
        }
    }
    if ($has('orders.view') && !$rideOnly) {
        foreach (etel_notif_rows($pdo, "SELECT id, order_id, category, details, created_at FROM order_issues WHERE status = 'open' ORDER BY created_at DESC LIMIT 50") as $r) {
            $items[] = etel_notif_item('orderissue:' . intval($r['id']), 'deliveries', 'warning', 'Order issue: ' . etel_notif_cut($r['category'], 40),
                ($r['order_id'] ? 'Order #' . intval($r['order_id']) . '. ' : '') . etel_notif_cut($r['details'], 140), $r['created_at'], 'orders');
        }
    }
    if ($has('support.view')) {
        foreach (etel_notif_rows($pdo, "SELECT id, ref, subject, priority, updated_at FROM sup_tickets WHERE status IN ('open','pending') AND staff_unread = 1 ORDER BY updated_at DESC LIMIT 50") as $r) {
            $hot = $r['priority'] === 'urgent' || $r['priority'] === 'high';
            $items[] = etel_notif_item('ticket:' . intval($r['id']), 'support', $hot ? 'warning' : 'info', 'Support ticket ' . etel_notif_cut($r['ref'], 16),
                etel_notif_cut($r['subject'], 140), $r['updated_at'], 'supportdesk');
        }
    }
    if ($has('users.view') && !$rideOnly) {
        foreach (etel_notif_rows($pdo, "SELECT c.user_id, u.name, u.created_at FROM couriers c LEFT JOIN users u ON u.id = c.user_id WHERE c.approval_status = 'pending' ORDER BY u.created_at DESC LIMIT 30") as $r) {
            $items[] = etel_notif_item('courier:' . intval($r['user_id']), 'deliveries', 'info', 'Courier waiting for approval', etel_notif_cut($r['name'], 60), $r['created_at'], 'couriers');
        }
    }
    if ($has('service_givers.view') && !$rideOnly) {
        foreach (etel_notif_rows($pdo, "SELECT id, business_name AS name, created_at FROM service_givers WHERE status = 'pending' ORDER BY created_at DESC LIMIT 30") as $r) {
            $items[] = etel_notif_item('sg:' . intval($r['id']), 'deliveries', 'info', 'Business waiting for verification', etel_notif_cut($r['name'], 60), $r['created_at'], 'servicegivers');
        }
    }
    if ($has('users.manage')) {
        foreach (etel_notif_rows($pdo, "SELECT u.id, u.name, u.created_at FROM users u JOIN ride_drivers rd ON rd.user_id = u.id WHERE rd.identity_match = 'mismatch' ORDER BY u.created_at DESC LIMIT 30") as $r) {
            $items[] = etel_notif_item('driverid:' . intval($r['id']), 'rides', 'warning', 'Driver identity needs a check', etel_notif_cut($r['name'], 60), $r['created_at'], 'ridedrivers');
        }
        foreach (etel_notif_rows($pdo, "SELECT id, driver_user_id, created_at FROM driver_vehicle_change_requests WHERE status = 'pending' ORDER BY created_at DESC LIMIT 30") as $r) {
            $items[] = etel_notif_item('vehicle:' . intval($r['id']), 'rides', 'info', 'Driver vehicle change waiting', 'Driver #' . intval($r['driver_user_id']), $r['created_at'], 'ridedrivers');
        }
    }

    // New requests: each one also pops up and rings on the Admin page (js/admin-alerts.js).
    if ($has('orders.view') && !$rideOnly) {
        foreach (etel_notif_rows($pdo, "SELECT id, order_code, fare_total, placed_at FROM orders WHERE status = 'pending' AND placed_at >= DATE_SUB(NOW(), INTERVAL 1 DAY) ORDER BY id DESC LIMIT 30") as $r) {
            $items[] = etel_notif_item('order:' . intval($r['id']), 'deliveries', 'info', 'New order', etel_notif_cut($r['order_code'], 30) . ' - ' . round(floatval($r['fare_total']), 2) . ' ETB', $r['placed_at'], 'orders');
        }
    }
    if ($has('rides.view')) {
        foreach (etel_notif_rows($pdo, "SELECT id, pickup_address, dropoff_address, created_at FROM rides WHERE status = 'searching' AND (expires_at IS NULL OR expires_at > NOW()) AND created_at >= DATE_SUB(NOW(), INTERVAL 2 HOUR) ORDER BY id DESC LIMIT 30") as $r) {
            $items[] = etel_notif_item('ride:' . intval($r['id']), 'rides', 'info', 'New ride request', etel_notif_cut($r['pickup_address'], 60) . ' to ' . etel_notif_cut($r['dropoff_address'], 60), $r['created_at'], 'rides');
        }
    }
    if ($has('users.manage')) {
        foreach (etel_notif_rows($pdo, "SELECT u.id, u.name, rd.vehicle_type, u.created_at FROM ride_drivers rd JOIN users u ON u.id = rd.user_id WHERE rd.onboarded = 0 AND rd.license_photo_url <> '' ORDER BY u.id DESC LIMIT 30") as $r) {
            $items[] = etel_notif_item('driverapp:' . intval($r['id']), 'rides', 'info', 'New driver request', etel_notif_cut($r['name'], 60) . ' - ' . etel_notif_cut($r['vehicle_type'], 20), $r['created_at'], 'ridedrivers');
        }
    }
    if ($has('agents.view') && !$rideOnly) {
        foreach (etel_notif_rows($pdo, "SELECT id, full_name, venue_name, created_at FROM fa_agents WHERE status = 'pending' ORDER BY id DESC LIMIT 30") as $r) {
            $items[] = etel_notif_item('agentapp:' . intval($r['id']), 'system', 'info', 'New agent application', etel_notif_cut($r['full_name'], 60) . ($r['venue_name'] !== '' ? ' - ' . etel_notif_cut($r['venue_name'], 40) : ''), $r['created_at'], 'agents');
        }
    }
    if ($has('finance.view')) {
        foreach (etel_notif_rows($pdo, "SELECT p.id, p.amount, p.created_at, u.name FROM driver_payout_requests p LEFT JOIN users u ON u.id = p.user_id WHERE p.status = 'requested' ORDER BY p.id DESC LIMIT 30") as $r) {
            $items[] = etel_notif_item('payout:' . intval($r['id']), 'rides', 'info', 'Driver cash-out request', etel_notif_cut($r['name'], 60) . ' - ' . round(floatval($r['amount']), 2) . ' ETB', $r['created_at'], 'ridedrivers');
        }
    }

    // Read marks of THIS staff member only.
    $read = array();
    foreach (etel_notif_rows($pdo, 'SELECT item_key FROM admin_notif_reads WHERE user_id = ?', array(intval($u['id']))) as $r) $read[$r['item_key']] = 1;
    foreach ($items as $i => $it) $items[$i]['read'] = isset($read[$it['key']]) ? 1 : 0;

    // SOS and other critical items stay on top until the source says they are solved, then newest first.
    usort($items, function ($a, $b) {
        // SOS first, then the other critical items, then the rest; newest first inside each group.
        $ca = $a['severity'] === 'critical' ? ($a['tab'] === 'safety' ? 0 : 1) : 2;
        $cb = $b['severity'] === 'critical' ? ($b['tab'] === 'safety' ? 0 : 1) : 2;
        if ($ca !== $cb) return $ca - $cb;
        return strcmp($b['ts'], $a['ts']);
    });
    return array_slice($items, 0, 300);
}

/* Counts for the bell and the cards: unread, unread critical, total, and per tab (total + unread). */
function etel_notif_counts($items) {
    $tabs = array('system', 'rides', 'deliveries', 'safety', 'support');
    $c = array('total' => count($items), 'unread' => 0, 'unread_critical' => 0, 'tabs' => array());
    foreach ($tabs as $t) $c['tabs'][$t] = array('total' => 0, 'unread' => 0);
    foreach ($items as $it) {
        $t = $it['tab'];
        if (isset($c['tabs'][$t])) { $c['tabs'][$t]['total']++; if (!$it['read']) $c['tabs'][$t]['unread']++; }
        if (!$it['read']) { $c['unread']++; if ($it['severity'] === 'critical') $c['unread_critical']++; }
    }
    return $c;
}

/* Marks items read for ONE staff member. $keys = list of item keys. Returns how many were written. Never throws. */
function etel_notif_mark($pdo, $uid, $keys) {
    etel_notif_tables($pdo);
    $n = 0;
    try {
        $ins = $pdo->prepare('INSERT IGNORE INTO admin_notif_reads (user_id, item_key) VALUES (?, ?)');
        foreach ((array) $keys as $k) {
            $k = (string) $k;
            if ($k === '' || strlen($k) > 80 || !preg_match('/^[A-Za-z0-9:_\-]+$/', $k)) continue;
            $ins->execute(array(intval($uid), $k));
            $n += $ins->rowCount();
            if ($n >= 400) break;
        }
        $pdo->exec('DELETE FROM admin_notif_reads WHERE read_at < DATE_SUB(NOW(), INTERVAL 60 DAY)');
    } catch (Exception $e) { error_log('[ETEL][notif] mark: ' . $e->getMessage()); }
    return $n;
}

} // end function_exists guard
