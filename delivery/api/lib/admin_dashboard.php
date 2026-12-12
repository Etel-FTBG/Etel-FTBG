<?php
// ============================================================
// Admin Dashboard numbers (Admin > Overview > Dashboard). READ ONLY: only SELECTs.
//   etel_admin_dashboard($pdo, $days, $seeRides, $seeOrders) ->
//     { days, generated_at, scope:{rides,orders},
//       kpi:{ trips_completed, orders_delivered, bookings_value, etel_earnings, pickup_min: {now, prev},
//             cash_to_collect:{now}, drivers:{online,total}, couriers:{online,total} },
//       action:[ {key, label, detail, count, page, filter, tone} ]  (always the same six lines, in order: sos, payments, over_limit, documents, late_orders, shops),
//       live:{ active, items:[ {kind, id, title, sub, status} ] },
//       chart:[ {day, trips, orders} ]  (14 days, oldest first) }
// A number the caller may not see, or that cannot be read, is null. Nothing here writes.
// ============================================================

function etel_dash_one($pdo, $sql, $default = null) {
    try { $v = $pdo->query($sql)->fetchColumn(); return ($v === false || $v === null) ? $default : $v; }
    catch (Exception $e) { return $default; }
}

function etel_dash_rows($pdo, $sql) {
    try { return $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC); } catch (Exception $e) { return array(); }
}

function etel_dash_int($v) { return $v === null ? null : intval($v); }
function etel_dash_money($v) { return $v === null ? null : round(floatval($v), 2); }

function etel_dash_has_col($pdo, $table, $col) {
    if (function_exists('etel_table_columns')) return in_array($col, etel_table_columns($pdo, $table), true);
    try { return (bool) $pdo->query("SHOW COLUMNS FROM `" . $table . "` LIKE '" . $col . "'")->fetch(); }
    catch (Exception $e) { return false; }
}

/* The period: 1 = today vs yesterday, 7 = last 7 days vs the 7 before, 30 = the same for 30. */
function etel_dash_days($d) {
    $d = intval($d);
    return in_array($d, array(1, 7, 30), true) ? $d : 1;
}

/* Both windows as SQL conditions on a date column. */
function etel_dash_windows($col, $days) {
    $from = 'DATE_SUB(CURDATE(), INTERVAL ' . ($days - 1) . ' DAY)';
    $pfrom = 'DATE_SUB(CURDATE(), INTERVAL ' . (2 * $days - 1) . ' DAY)';
    return array('now' => "$col >= $from", 'prev' => "$col >= $pfrom AND $col < $from");
}

function etel_dash_pair($pdo, $sqlFor, $days, $col, $money = false) {
    $w = etel_dash_windows($col, $days);
    $a = etel_dash_one($pdo, $sqlFor($w['now']), 0);
    $b = etel_dash_one($pdo, $sqlFor($w['prev']), 0);
    return $money ? array('now' => etel_dash_money($a), 'prev' => etel_dash_money($b))
                  : array('now' => etel_dash_int($a), 'prev' => etel_dash_int($b));
}

function etel_dash_kpi($pdo, $days, $R, $O) {
    $k = array(
        'trips_completed' => null, 'orders_delivered' => null, 'bookings_value' => null, 'etel_earnings' => null,
        'cash_to_collect' => null, 'drivers' => null, 'couriers' => null, 'pickup_min' => null
    );
    $rideVal = $R ? etel_dash_pair($pdo, function ($c) { return "SELECT COALESCE(SUM(fare_final),0) FROM rides WHERE status = 'completed' AND $c"; }, $days, 'completed_at', true) : null;
    $ordVal = $O ? etel_dash_pair($pdo, function ($c) { return "SELECT COALESCE(SUM(fare_total),0) FROM orders WHERE status = 'delivered' AND $c"; }, $days, 'delivered_at', true) : null;
    $rideCut = ($R && etel_dash_has_col($pdo, 'rides', 'commission_amt'))
        ? etel_dash_pair($pdo, function ($c) { return "SELECT COALESCE(SUM(commission_amt),0) FROM rides WHERE status = 'completed' AND $c"; }, $days, 'completed_at', true) : null;
    $ordCut = $O ? etel_dash_pair($pdo, function ($c) { return "SELECT COALESCE(SUM(service_charge),0) FROM orders WHERE status = 'delivered' AND $c"; }, $days, 'delivered_at', true) : null;
    $sum = function ($a, $b) {
        if ($a === null && $b === null) return null;
        $out = array();
        foreach (array('now', 'prev') as $p) $out[$p] = round(($a ? floatval($a[$p]) : 0) + ($b ? floatval($b[$p]) : 0), 2);
        return $out;
    };
    $k['bookings_value'] = $sum($rideVal, $ordVal);
    $k['etel_earnings'] = $sum($rideCut, $ordCut);
    if ($R) {
        $k['trips_completed'] = etel_dash_pair($pdo, function ($c) { return "SELECT COUNT(*) FROM rides WHERE status = 'completed' AND $c"; }, $days, 'completed_at');
        $avg = function ($c) {
            return "SELECT ROUND(AVG(TIMESTAMPDIFF(SECOND, assigned_at, arrived_at)) / 60, 1) FROM rides
                    WHERE assigned_at IS NOT NULL AND arrived_at IS NOT NULL AND TIMESTAMPDIFF(SECOND, assigned_at, arrived_at) BETWEEN 0 AND 3600 AND $c";
        };
        $w = etel_dash_windows('arrived_at', $days);
        $a = etel_dash_one($pdo, $avg($w['now'])); $b = etel_dash_one($pdo, $avg($w['prev']));
        $k['pickup_min'] = array('now' => $a === null ? null : floatval($a), 'prev' => $b === null ? null : floatval($b));
        // driver debt = Etel money below zero (api/lib/ride_debt.php, the same number the driver app shows)
        $k['cash_to_collect'] = array('now' => etel_dash_money(etel_dash_one($pdo, "SELECT COALESCE(SUM(-etel_money_balance),0) FROM ride_drivers WHERE etel_money_balance < 0", 0)));
        $k['drivers'] = array(
            'online' => intval(etel_dash_one($pdo, "SELECT COUNT(*) FROM ride_drivers WHERE online = 1 AND last_seen >= DATE_SUB(NOW(), INTERVAL 10 MINUTE)", 0)),
            'total' => intval(etel_dash_one($pdo, "SELECT COUNT(*) FROM ride_drivers WHERE onboarded = 1", 0))
        );
    }
    if ($O) {
        $k['orders_delivered'] = etel_dash_pair($pdo, function ($c) { return "SELECT COUNT(*) FROM orders WHERE status = 'delivered' AND $c"; }, $days, 'delivered_at');
        $k['couriers'] = array(
            'online' => intval(etel_dash_one($pdo, "SELECT COUNT(*) FROM couriers WHERE status IN ('online','busy') AND last_seen >= DATE_SUB(NOW(), INTERVAL 30 MINUTE)", 0)),
            'total' => intval(etel_dash_one($pdo, "SELECT COUNT(*) FROM couriers WHERE active = 1", 0))
        );
    }
    return $k;
}

/* "Needs your action": the same six lines every time, so the page never jumps. count null = this admin may not see it. */
function etel_dash_actions($pdo, $R, $O, $S) {
    $line = function ($key, $label, $count, $detail, $page, $filter, $tone) {
        return array('key' => $key, 'label' => $label, 'count' => $count, 'detail' => $detail, 'page' => $page, 'filter' => $filter, 'tone' => $tone);
    };
    $out = array();
    // SOS
    $sos = null; $sosD = '';
    if ($R) {
        $sos = intval(etel_dash_one($pdo, "SELECT COUNT(*) FROM sos_alerts WHERE status = 'open'", 0));
        $m = etel_dash_one($pdo, "SELECT TIMESTAMPDIFF(MINUTE, MIN(created_at), NOW()) FROM sos_alerts WHERE status = 'open'");
        $sosD = $sos > 0 ? 'Oldest ' . intval($m) . ' min ago. Call the person now.' : 'No open alert.';
    }
    $out[] = $line('sos', 'SOS alerts', $sos, $sosD, 'liveops', '', 'red');
    // payments to confirm by hand (bank and Telebirr receipts)
    $pay = null; $payD = '';
    if ($O) {
        $pay = intval(etel_dash_one($pdo, "SELECT COUNT(*) FROM bank_payments WHERE status = 'pending'", 0));
        $h = etel_dash_one($pdo, "SELECT TIMESTAMPDIFF(HOUR, MIN(created_at), NOW()) FROM bank_payments WHERE status = 'pending'");
        $payD = $pay > 0 ? 'Bank and Telebirr receipts. Oldest ' . intval($h) . ' h.' : 'Nothing waiting.';
    }
    $out[] = $line('payments', 'Payments to confirm', $pay, $payD, 'telebirr', '', 'amber');
    // drivers over the debt limit: their cash trips are paused until they top up (api/lib/ride_debt.php)
    $over = null; $overD = '';
    if ($R) {
        require_once __DIR__ . '/ride_debt.php';
        $limit = etel_ride_debt_limit($pdo);
        if ($limit > 0) {
            $over = intval(etel_dash_one($pdo, "SELECT COUNT(*) FROM ride_drivers WHERE etel_money_balance < 0 AND -etel_money_balance > " . floatval($limit), 0));
            $overD = 'Over ETB ' . number_format($limit, 0) . '. Cash trips are paused until they pay.';
        } else {
            $over = 0; $overD = 'The debt limit is off.';
        }
    }
    $out[] = $line('over_limit', 'Drivers over the cash limit', $over, $overD, 'trust', '', 'amber');
    // documents: driver papers expired or ending within 3 days, couriers waiting for approval
    $docs = null; $docsD = '';
    if ($R || $O) {
        $nd = 0; $nc = 0;
        if ($R) {
            require_once __DIR__ . '/driver_docs.php';
            $nd = count(dd_list($pdo, 3));
        }
        if ($O && etel_dash_has_col($pdo, 'couriers', 'approval_status')) {
            $nc = intval(etel_dash_one($pdo, "SELECT COUNT(*) FROM couriers WHERE approval_status = 'pending'", 0));
        }
        $docs = $nd + $nc;
        $docsD = $nd . ' driver' . ($nd === 1 ? '' : 's') . ' (papers ending), ' . $nc . ' courier' . ($nc === 1 ? '' : 's') . ' (new).';
    }
    $out[] = $line('documents', 'Documents to check', $docs, $docsD, $R ? 'trust' : 'couriers', '', 'blue');
    // late orders (same rule as admin_attention)
    $late = null; $lateD = '';
    if ($O) {
        $late = intval(etel_dash_one($pdo, "SELECT COUNT(*) FROM orders WHERE (status = 'pending' AND placed_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE)) OR (status IN ('assigned','picked_up','in_transit') AND placed_at < DATE_SUB(NOW(), INTERVAL 90 MINUTE))", 0));
        $lateD = 'No courier after 10 min, or not delivered after 90 min.';
    }
    $out[] = $line('late_orders', 'Late orders', $late, $lateD, 'orders', 'late', 'amber');
    // shops waiting for approval
    $shops = null; $shopsD = '';
    if ($S) {
        $shops = intval(etel_dash_one($pdo, "SELECT COUNT(*) FROM service_givers WHERE status = 'pending'", 0));
        $nm = etel_dash_one($pdo, "SELECT business_name FROM service_givers WHERE status = 'pending' ORDER BY created_at DESC LIMIT 1");
        $shopsD = $shops > 0 ? 'Newest: ' . (string) $nm . '.' : 'No shop is waiting.';
    }
    $out[] = $line('shops', 'Shops waiting for approval', $shops, $shopsD, 'servicegivers', 'pending', 'blue');
    return $out;
}

/* Trips and orders moving right now, newest first. */
function etel_dash_live($pdo, $R, $O) {
    $items = array(); $active = 0;
    if ($R) {
        $active += intval(etel_dash_one($pdo, "SELECT COUNT(*) FROM rides WHERE status IN ('searching','accepted','arrived','in_progress')", 0));
        $vt = etel_dash_has_col($pdo, 'rides', 'vehicle_type') ? 'r.vehicle_type' : "''";
        foreach (etel_dash_rows($pdo, "SELECT r.id, r.status, r.pickup_address, r.dropoff_address, $vt AS vehicle, u.name AS driver, r.created_at AS t
                                       FROM rides r LEFT JOIN users u ON u.id = r.driver_id
                                       WHERE r.status IN ('searching','accepted','arrived','in_progress') ORDER BY r.created_at DESC LIMIT 6") as $r) {
            $items[] = array('kind' => 'ride', 'id' => intval($r['id']), 't' => (string) $r['t'], 'status' => (string) $r['status'],
                'title' => trim((string) $r['pickup_address']) . ' -> ' . trim((string) $r['dropoff_address']),
                'vehicle' => (string) $r['vehicle'], 'sub' => (string) ($r['driver'] ? $r['driver'] : ''));
        }
    }
    if ($O) {
        $active += intval(etel_dash_one($pdo, "SELECT COUNT(*) FROM orders WHERE status IN ('pending','assigned','picked_up','in_transit')", 0));
        foreach (etel_dash_rows($pdo, "SELECT o.id, o.order_code, o.status, o.to_zone, cu.name AS courier, o.placed_at AS t
                                       FROM orders o LEFT JOIN couriers c ON c.id = o.courier_id LEFT JOIN users cu ON cu.id = c.user_id
                                       WHERE o.status IN ('pending','assigned','picked_up','in_transit') ORDER BY o.placed_at DESC LIMIT 6") as $r) {
            $items[] = array('kind' => 'order', 'id' => intval($r['id']), 't' => (string) $r['t'], 'status' => (string) $r['status'],
                'title' => (string) $r['order_code'] . ($r['to_zone'] ? ' -> ' . (string) $r['to_zone'] : ''),
                'vehicle' => '', 'sub' => (string) ($r['courier'] ? $r['courier'] : ''));
        }
    }
    usort($items, function ($a, $b) { return strcmp($b['t'], $a['t']); });
    $items = array_slice($items, 0, 6);
    foreach ($items as &$i) unset($i['t']);
    return array('active' => $active, 'items' => $items);
}

/* Finished trips and delivered orders per day, the last 14 days (by the database's own clock). */
function etel_dash_chart($pdo, $R, $O) {
    $today = (string) etel_dash_one($pdo, "SELECT CURDATE()", date('Y-m-d'));
    $trips = array(); $orders = array();
    if ($R) foreach (etel_dash_rows($pdo, "SELECT DATE(completed_at) AS d, COUNT(*) AS n FROM rides WHERE status = 'completed' AND completed_at >= DATE_SUB(CURDATE(), INTERVAL 13 DAY) GROUP BY DATE(completed_at)") as $r) $trips[(string) $r['d']] = intval($r['n']);
    if ($O) foreach (etel_dash_rows($pdo, "SELECT DATE(delivered_at) AS d, COUNT(*) AS n FROM orders WHERE status = 'delivered' AND delivered_at >= DATE_SUB(CURDATE(), INTERVAL 13 DAY) GROUP BY DATE(delivered_at)") as $r) $orders[(string) $r['d']] = intval($r['n']);
    $out = array();
    $t0 = strtotime($today . ' 12:00:00');
    for ($i = 13; $i >= 0; $i--) {
        $d = date('Y-m-d', $t0 - $i * 86400);
        $out[] = array('day' => $d, 'trips' => isset($trips[$d]) ? $trips[$d] : 0, 'orders' => isset($orders[$d]) ? $orders[$d] : 0);
    }
    return $out;
}

function etel_admin_dashboard($pdo, $days, $R, $O, $S) {
    $days = etel_dash_days($days);
    return array(
        'days' => $days,
        'generated_at' => date('Y-m-d H:i:s'),
        'scope' => array('rides' => (bool) $R, 'orders' => (bool) $O),
        'kpi' => etel_dash_kpi($pdo, $days, $R, $O),
        'action' => etel_dash_actions($pdo, $R, $O, $S),
        'live' => etel_dash_live($pdo, $R, $O),
        'chart' => etel_dash_chart($pdo, $R, $O)
    );
}
