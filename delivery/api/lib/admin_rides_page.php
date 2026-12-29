<?php
// ============================================================
// Admin Rides page (Admin > Ride > Rides, Phase 2 picture 3). READ ONLY.
//   etel_rp_list($pdo, $p)   the page of rides, the counts for the tabs and the paging
//   etel_rp_extra($pdo, $id) one ride in full, for the side drawer (people, route, fare lines, timeline)
// "Over quote" = a finished trip whose final fare is above what the quote rule allows (ride_quote_cap_pct, 25 if the cap is off),
// not counting open (metered) trips and agreed-price trips. Columns that older installs may lack are checked first.
// ASCII only, PHP5 style.
// ============================================================

function etel_rp_has($pdo, $table, $col) {
    return in_array($col, etel_table_columns($pdo, $table), true);
}

function etel_rp_code($id) {
    return 'R-' . str_pad((string) intval($id), 4, '0', STR_PAD_LEFT);
}

// The percent above the quote that counts as "over": the cap rule, or 25 when the cap is off.
function etel_rp_over_pct($pdo) {
    $pct = 25.0;
    try {
        require_once dirname(__FILE__) . '/ride_fare.php';
        require_once dirname(__FILE__) . '/ride_quote_cap.php';
        $v = floatval(rides_quote_cap_pct($pdo));
        if ($v > 0) $pct = $v;
    } catch (Exception $e) { $pct = 25.0; }
    return $pct;
}

function etel_rp_over_expr($pct) {
    $k = number_format(1 + floatval($pct) / 100.0, 4, '.', '');
    return "(r.status = 'completed' AND r.open_trip = 0 AND (r.agreed_fare IS NULL OR r.agreed_fare <= 0) AND r.fare_estimate > 0 AND r.fare_final > r.fare_estimate * $k + 0.5)";
}

function etel_rp_clean($p) {
    $tabs = array('all', 'searching', 'on_trip', 'completed', 'cancelled', 'over_quote');
    $o = array();
    $o['tab'] = (isset($p['tab']) && in_array((string) $p['tab'], $tabs, true)) ? (string) $p['tab'] : 'all';
    $o['q'] = isset($p['q']) ? trim((string) $p['q']) : '';
    if (strlen($o['q']) > 80) $o['q'] = substr($o['q'], 0, 80);
    $days = isset($p['days']) ? intval($p['days']) : 7;
    $o['days'] = in_array($days, array(0, 1, 7, 30), true) ? $days : 7;
    $v = isset($p['vehicle']) ? strtolower(trim((string) $p['vehicle'])) : 'any';
    $o['vehicle'] = preg_match('/^[a-z0-9_-]{1,20}$/', $v) ? $v : 'any';
    $pays = array('any', 'cash', 'online');
    $o['pay'] = (isset($p['pay']) && in_array((string) $p['pay'], $pays, true)) ? (string) $p['pay'] : 'any';
    $o['driver'] = (isset($p['driver']) && (string) $p['driver'] === 'none') ? 'none' : 'any';
    $sorts = array('new', 'final_desc', 'final_asc');
    $o['sort'] = (isset($p['sort']) && in_array((string) $p['sort'], $sorts, true)) ? (string) $p['sort'] : 'new';
    $o['export'] = !empty($p['export']);
    $per = isset($p['per']) ? intval($p['per']) : 10;
    $o['per'] = $o['export'] ? 2000 : max(1, min(100, $per));
    $pg = isset($p['page']) ? intval($p['page']) : 1;
    $o['page'] = max(1, $pg);
    return $o;
}

function etel_rp_list($pdo, $p) {
    $o = etel_rp_clean($p);
    $over = etel_rp_over_expr(etel_rp_over_pct($pdo));
    $join = 'LEFT JOIN users pu ON pu.id = r.passenger_id LEFT JOIN users du ON du.id = r.driver_id LEFT JOIN ride_drivers rd ON rd.user_id = r.driver_id';

    // filters shared by the counts and the list (everything except the tab)
    $where = array(); $args = array();
    if ($o['days'] === 1) $where[] = 'r.created_at >= CURDATE()';
    elseif ($o['days'] === 7) $where[] = 'r.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)';
    elseif ($o['days'] === 30) $where[] = 'r.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)';
    if ($o['q'] !== '') {
        $like = '%' . str_replace(array('\\', '%', '_'), array('\\\\', '\\%', '\\_'), $o['q']) . '%';
        $parts = array('pu.name LIKE ?', 'pu.phone LIKE ?', 'du.name LIKE ?', 'du.phone LIKE ?', 'rd.vehicle_plate LIKE ?', 'r.pickup_address LIKE ?', 'r.dropoff_address LIKE ?');
        $n = count($parts);
        $num = preg_replace('/^[Rr]-?0*/', '', $o['q']);
        if ($num !== '' && ctype_digit($num) && strlen($num) <= 9) { $parts[] = 'r.id = ?'; }
        $where[] = '(' . implode(' OR ', $parts) . ')';
        for ($i = 0; $i < $n; $i++) $args[] = $like;
        if (count($parts) > $n) $args[] = intval($num);
    }
    if ($o['vehicle'] !== 'any') { $where[] = 'r.vehicle_type = ?'; $args[] = $o['vehicle']; }
    if ($o['pay'] === 'cash') $where[] = "(r.payment_method IS NULL OR r.payment_method = 'cash')";
    elseif ($o['pay'] === 'online') $where[] = "(r.payment_method IS NOT NULL AND r.payment_method <> 'cash')";
    if ($o['driver'] === 'none') $where[] = '(r.driver_id IS NULL OR r.driver_id = 0)';
    $base = $where ? implode(' AND ', $where) : '1 = 1';

    $counts = array('all' => 0, 'searching' => 0, 'on_trip' => 0, 'completed' => 0, 'cancelled' => 0, 'over_quote' => 0);
    $s = $pdo->prepare("SELECT COUNT(*) AS n_all, SUM(r.status = 'searching') AS n_searching, SUM(r.status IN ('accepted','arrived','in_progress')) AS n_on_trip,
            SUM(r.status = 'completed') AS n_completed, SUM(r.status = 'cancelled') AS n_cancelled, SUM($over) AS n_over_quote
        FROM rides r $join WHERE $base");
    $s->execute($args);
    $a = $s->fetch(PDO::FETCH_ASSOC);
    if ($a) { foreach ($counts as $k => $v) { $counts[$k] = intval($a['n_' . $k]); } }

    $tw = '1 = 1';
    if ($o['tab'] === 'searching' || $o['tab'] === 'completed' || $o['tab'] === 'cancelled') $tw = "r.status = '" . $o['tab'] . "'";
    elseif ($o['tab'] === 'on_trip') $tw = "r.status IN ('accepted','arrived','in_progress')";
    elseif ($o['tab'] === 'over_quote') $tw = $over;
    $total = $counts[$o['tab']];
    $pages = max(1, intval(ceil($total / $o['per'])));
    $page = min($o['page'], $pages);
    $off = ($page - 1) * $o['per'];
    $order = $o['sort'] === 'final_desc' ? 'r.fare_final DESC, r.id DESC' : ($o['sort'] === 'final_asc' ? 'r.fare_final ASC, r.id DESC' : 'r.id DESC');

    $sql = "SELECT r.id, r.status, r.created_at, r.pickup_address, r.dropoff_address, r.vehicle_type, r.fare_estimate, r.fare_final, r.payment_method, r.open_trip, r.agreed_fare,
            r.driver_id, pu.name AS rider_name, pu.phone AS rider_phone, du.name AS driver_name, du.phone AS driver_phone, COALESCE(rd.vehicle_plate, '') AS plate,
            TIMESTAMPDIFF(MINUTE, r.created_at, NOW()) AS age_min, $over AS is_over
        FROM rides r $join WHERE $base AND $tw ORDER BY $order LIMIT " . intval($o['per']) . ' OFFSET ' . intval($off);
    $s = $pdo->prepare($sql);
    $s->execute($args);
    $rows = array();
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $est = round(floatval($r['fare_estimate']), 2);
        $fin = ($r['status'] === 'completed') ? round(floatval($r['fare_final']), 2) : null;
        $pct = ($fin !== null && $est > 0 && !$r['open_trip'] && !(floatval($r['agreed_fare']) > 0)) ? round(($fin - $est) / $est * 100.0) : null;
        $rows[] = array(
            'id' => intval($r['id']), 'code' => etel_rp_code($r['id']), 'status' => $r['status'], 'over' => (bool) $r['is_over'],
            'vehicle' => (string) $r['vehicle_type'], 'created_at' => $r['created_at'], 'age_min' => $r['age_min'] === null ? null : intval($r['age_min']),
            'rider_name' => (string) $r['rider_name'], 'rider_phone' => (string) $r['rider_phone'],
            'driver_id' => intval($r['driver_id']), 'driver_name' => (string) $r['driver_name'], 'driver_phone' => (string) $r['driver_phone'], 'plate' => (string) $r['plate'],
            'from' => (string) $r['pickup_address'], 'to' => (string) $r['dropoff_address'], 'open_trip' => (bool) $r['open_trip'],
            'quote' => $est, 'final' => $fin, 'diff_pct' => $pct, 'pay_method' => (string) $r['payment_method']);
    }
    $veh = array();
    try {
        foreach ($pdo->query("SELECT DISTINCT vehicle_type FROM rides WHERE vehicle_type IS NOT NULL AND vehicle_type <> '' ORDER BY vehicle_type LIMIT 30")->fetchAll(PDO::FETCH_COLUMN) as $v) { $veh[] = (string) $v; }
    } catch (Exception $e) { $veh = array(); }
    return array('rows' => $rows, 'counts' => $counts, 'total' => $total, 'page' => $page, 'pages' => $pages, 'per' => $o['per'],
        'days' => $o['days'], 'tab' => $o['tab'], 'vehicle' => $o['vehicle'], 'pay' => $o['pay'], 'sort' => $o['sort'], 'vehicles' => $veh,
        'generated_at' => date('Y-m-d H:i:s'));
}

function etel_rp_extra($pdo, $id) {
    $s = $pdo->prepare("SELECT r.*, pu.name AS rider_name, pu.phone AS rider_phone, du.name AS driver_name, du.phone AS driver_phone,
            COALESCE(rd.vehicle_plate, '') AS plate, rd.vehicle_make, rd.vehicle_color, rd.vehicle_type AS driver_vehicle,
            CASE WHEN rd.rating_count > 0 THEN ROUND(rd.rating_sum / rd.rating_count, 1) ELSE 0 END AS driver_avg,
            TIMESTAMPDIFF(MINUTE, r.created_at, NOW()) AS age_min
        FROM rides r LEFT JOIN users pu ON pu.id = r.passenger_id LEFT JOIN users du ON du.id = r.driver_id LEFT JOIN ride_drivers rd ON rd.user_id = r.driver_id
        WHERE r.id = ? LIMIT 1");
    $s->execute(array($id));
    $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) return null;
    $est = round(floatval($r['fare_estimate']), 2);
    $done = ($r['status'] === 'completed');
    $fin = $done ? round(floatval($r['fare_final']), 2) : null;
    $agreed = (isset($r['agreed_fare']) && floatval($r['agreed_fare']) > 0) ? round(floatval($r['agreed_fare']), 2) : null;
    $capPct = etel_rp_over_pct($pdo);
    $limit = round($est * (1 + $capPct / 100.0) + 0.5, 2);
    $isOver = ($done && !$r['open_trip'] && $agreed === null && $est > 0 && $fin > $limit);
    $pct = ($done && $est > 0 && !$r['open_trip'] && $agreed === null) ? round(($fin - $est) / $est * 100.0) : null;

    $lines = array();
    $bd = !empty($r['fare_breakdown_json']) ? json_decode($r['fare_breakdown_json'], true) : null;
    if (is_array($bd)) {
        $lines = array('base' => isset($bd['fare_base']) ? round(floatval($bd['fare_base']), 2) : null,
            'distance' => isset($bd['fare_distance']) ? round(floatval($bd['fare_distance']), 2) : null,
            'wait' => isset($bd['fare_wait']) ? round(floatval($bd['fare_wait']), 2) : null,
            'wait_minutes' => isset($bd['wait_minutes']) ? round(floatval($bd['wait_minutes']), 1) : null,
            'surge_mult' => isset($bd['fare_surge_mult']) ? round(floatval($bd['fare_surge_mult']), 2) : null,
            'surge_etb' => isset($bd['fare_surge_etb']) ? round(floatval($bd['fare_surge_etb']), 2) : null,
            'floor_topup' => isset($bd['fare_floor_topup']) ? round(floatval($bd['fare_floor_topup']), 2) : null);
    }
    $timeline = array();
    $add = function ($label, $at) use (&$timeline) { if (!empty($at)) $timeline[] = array('label' => $label, 'at' => $at); };
    $add('Booked', $r['created_at']);
    $add('Driver accepted', isset($r['assigned_at']) ? $r['assigned_at'] : null);
    $add('Driver arrived', isset($r['arrived_at']) ? $r['arrived_at'] : null);
    $add('Trip started', $r['started_at']);
    $add('Completed', $r['completed_at']);
    $add('Cancelled', $r['cancelled_at']);

    return array(
        'id' => intval($r['id']), 'code' => etel_rp_code($r['id']), 'status' => $r['status'], 'age_min' => $r['age_min'] === null ? null : intval($r['age_min']),
        'vehicle' => (string) $r['vehicle_type'], 'open_trip' => (bool) $r['open_trip'], 'scheduled' => !empty($r['is_scheduled']),
        'rider' => array('name' => (string) $r['rider_name'], 'phone' => (string) $r['rider_phone']),
        'for_other' => array('name' => isset($r['for_name']) ? (string) $r['for_name'] : '', 'phone' => isset($r['for_phone']) ? (string) $r['for_phone'] : ''),
        'driver' => intval($r['driver_id']) > 0 ? array('id' => intval($r['driver_id']), 'name' => (string) $r['driver_name'], 'phone' => (string) $r['driver_phone'],
            'plate' => (string) $r['plate'], 'vehicle' => (string) $r['driver_vehicle'], 'make' => (string) $r['vehicle_make'], 'color' => (string) $r['vehicle_color'], 'rating' => floatval($r['driver_avg'])) : null,
        'from' => (string) $r['pickup_address'], 'to' => (string) $r['dropoff_address'],
        'distance_km' => round(floatval($r['distance_km']), 2), 'driven_km' => round(floatval($r['traveled_km']), 2),
        'gap_km' => isset($r['gap_km']) ? round(floatval($r['gap_km']), 2) : 0,
        'quote' => $est, 'final' => $fin, 'agreed' => $agreed, 'diff_pct' => $pct, 'over' => $isOver, 'cap_pct' => $capPct, 'limit' => $limit,
        'pay_method' => (string) $r['payment_method'], 'paid' => round(floatval($r['fare_paid']), 2),
        'promo_code' => isset($r['promo_code']) ? (string) $r['promo_code'] : '', 'promo_discount' => isset($r['promo_discount']) ? round(floatval($r['promo_discount']), 2) : 0,
        'lines' => $lines, 'timeline' => $timeline, 'cancel_reason' => isset($r['cancel_reason']) ? (string) $r['cancel_reason'] : '',
        'rating' => isset($r['rating']) && $r['rating'] !== null ? intval($r['rating']) : null,
        'rating_comment' => isset($r['rating_comment']) ? (string) $r['rating_comment'] : '');
}
