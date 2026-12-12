<?php
// ============================================================
// Admin Orders page (Admin > Delivery > Orders, Phase 2 picture 2). READ ONLY.
//   etel_op_list($pdo, $p)  the page of orders, the counts for the tabs and the paging
//   etel_op_extra($pdo, $id) payment proof and couriers online, for the side drawer
// Columns that older installs may lack are checked with etel_table_columns() before they are used.
// ============================================================

function etel_op_has($pdo, $table, $col) {
    return in_array($col, etel_table_columns($pdo, $table), true);
}

function etel_op_table($pdo, $table) {
    $c = etel_table_columns($pdo, $table);
    return !empty($c);
}

function etel_op_exprs($pdo) {
    $hasMethod = etel_op_has($pdo, 'orders', 'payment_method');
    $hasPayStatus = etel_op_has($pdo, 'orders', 'payment_status');
    // payment state of one order: none | paid | refunded | to_confirm | unpaid
    $proof = array();
    if (etel_op_table($pdo, 'bank_payments')) $proof[] = "EXISTS (SELECT 1 FROM bank_payments bp WHERE bp.order_id = o.id AND bp.status = 'pending')";
    if (etel_op_table($pdo, 'telebirr_payments')) $proof[] = "EXISTS (SELECT 1 FROM telebirr_payments tp WHERE tp.order_id = o.id AND tp.status IN ('pending','processing'))";
    $waiting = $proof ? '(' . implode(' OR ', $proof) . ')' : '0';
    $method = $hasMethod ? 'o.payment_method' : "'cash'";
    $pay = "(CASE WHEN o.status = 'cancelled' THEN 'none'"
        . ($hasPayStatus ? " WHEN o.payment_status = 'paid' THEN 'paid' WHEN o.payment_status = 'refunded' THEN 'refunded'" : '')
        . " WHEN $method <> 'cash' AND $waiting THEN 'to_confirm' ELSE 'unpaid' END)";
    // late: no courier after 10 minutes, or not delivered after 90 minutes (same rule as the dashboard and the old board)
    $late = "((o.status = 'pending' AND o.placed_at < DATE_SUB(NOW(), INTERVAL 10 MINUTE)) OR (o.status IN ('assigned','picked_up','in_transit') AND o.placed_at < DATE_SUB(NOW(), INTERVAL 90 MINUTE)))";
    return array('method' => $method, 'pay' => $pay, 'late' => $late);
}

function etel_op_clean($p) {
    $tabs = array('all', 'pending', 'assigned', 'on_way', 'late', 'delivered', 'cancelled');
    $o = array();
    $o['tab'] = (isset($p['tab']) && in_array((string) $p['tab'], $tabs, true)) ? (string) $p['tab'] : 'all';
    $o['q'] = isset($p['q']) ? trim((string) $p['q']) : '';
    if (strlen($o['q']) > 80) $o['q'] = substr($o['q'], 0, 80);
    $days = isset($p['days']) ? intval($p['days']) : 7;
    $o['days'] = in_array($days, array(0, 1, 7, 30), true) ? $days : 7;
    $pays = array('any', 'cash', 'online', 'paid', 'unpaid', 'to_confirm');
    $o['pay'] = (isset($p['pay']) && in_array((string) $p['pay'], $pays, true)) ? (string) $p['pay'] : 'any';
    $o['kind'] = (isset($p['kind']) && in_array((string) $p['kind'], array('order', 'package'), true)) ? (string) $p['kind'] : 'any';
    $o['courier'] = (isset($p['courier']) && (string) $p['courier'] === 'none') ? 'none' : 'any';
    $sorts = array('new', 'total_desc', 'total_asc');
    $o['sort'] = (isset($p['sort']) && in_array((string) $p['sort'], $sorts, true)) ? (string) $p['sort'] : 'new';
    $o['export'] = !empty($p['export']);
    $per = isset($p['per']) ? intval($p['per']) : 10;
    $o['per'] = $o['export'] ? 2000 : max(1, min(100, $per));
    $pg = isset($p['page']) ? intval($p['page']) : 1;
    $o['page'] = max(1, $pg);
    return $o;
}

function etel_op_list($pdo, $p) {
    $o = etel_op_clean($p);
    $has = function ($c) use ($pdo) { return etel_op_has($pdo, 'orders', $c); };
    $hasCourier = $has('courier_id');
    $hasKind = $has('order_kind');

    $ex = etel_op_exprs($pdo);
    $method = $ex['method']; $payExpr = $ex['pay']; $lateExpr = $ex['late'];
    $join = 'LEFT JOIN users cu ON cu.id = o.customer_id';
    if ($hasCourier) $join .= ' LEFT JOIN couriers c ON c.id = o.courier_id LEFT JOIN users ccu ON ccu.id = c.user_id';
    $shopSub = '(SELECT sg.business_name FROM order_assignments oa JOIN service_givers sg ON sg.id = oa.service_giver_id WHERE oa.order_id = o.id ORDER BY oa.id DESC LIMIT 1)';

    // filters shared by the counts and the list (everything except the tab)
    $where = array(); $args = array();
    if ($o['days'] === 1) $where[] = 'o.placed_at >= CURDATE()';
    elseif ($o['days'] === 7) $where[] = 'o.placed_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)';
    elseif ($o['days'] === 30) $where[] = 'o.placed_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)';
    if ($o['q'] !== '') {
        $like = '%' . str_replace(array('\\', '%', '_'), array('\\\\', '\\%', '\\_'), $o['q']) . '%';
        $parts = array('o.order_code LIKE ?', 'o.from_zone LIKE ?', 'o.to_zone LIKE ?', 'o.recipient_name LIKE ?', 'o.recipient_phone LIKE ?', 'cu.name LIKE ?', 'cu.phone LIKE ?',
            'EXISTS (SELECT 1 FROM order_assignments oa2 JOIN service_givers sg2 ON sg2.id = oa2.service_giver_id WHERE oa2.order_id = o.id AND sg2.business_name LIKE ?)');
        if ($hasCourier) { $parts[] = 'ccu.name LIKE ?'; }
        $where[] = '(' . implode(' OR ', $parts) . ')';
        for ($i = 0; $i < count($parts); $i++) $args[] = $like;
    }
    if ($o['pay'] === 'cash') $where[] = "$method = 'cash'";
    elseif ($o['pay'] === 'online') $where[] = "$method <> 'cash'";
    elseif ($o['pay'] !== 'any') $where[] = "$payExpr = '" . $o['pay'] . "'";
    if ($hasKind && $o['kind'] === 'package') $where[] = "o.order_kind = 'package'";
    elseif ($hasKind && $o['kind'] === 'order') $where[] = "(o.order_kind IS NULL OR o.order_kind <> 'package')";
    if ($o['courier'] === 'none') $where[] = $hasCourier ? '(o.courier_id IS NULL OR o.courier_id = 0)' : '1 = 1';
    $base = $where ? implode(' AND ', $where) : '1 = 1';

    // counts for the tabs
    $counts = array('all' => 0, 'pending' => 0, 'assigned' => 0, 'on_way' => 0, 'late' => 0, 'delivered' => 0, 'cancelled' => 0);
    $s = $pdo->prepare("SELECT COUNT(*) AS n_all, SUM(o.status = 'pending') AS n_pending, SUM(o.status = 'assigned') AS n_assigned,
            SUM(o.status IN ('picked_up','in_transit')) AS n_on_way, SUM($lateExpr) AS n_late, SUM(o.status = 'delivered') AS n_delivered, SUM(o.status = 'cancelled') AS n_cancelled
        FROM orders o $join WHERE $base");
    $s->execute($args);
    $a = $s->fetch(PDO::FETCH_ASSOC);
    if ($a) { foreach ($counts as $k => $v) { $counts[$k] = intval($a['n_' . $k]); } }

    // the tab narrows the list only
    $tw = '1 = 1';
    if ($o['tab'] === 'pending' || $o['tab'] === 'assigned' || $o['tab'] === 'delivered' || $o['tab'] === 'cancelled') $tw = "o.status = '" . $o['tab'] . "'";
    elseif ($o['tab'] === 'on_way') $tw = "o.status IN ('picked_up','in_transit')";
    elseif ($o['tab'] === 'late') $tw = $lateExpr;
    $total = $o['tab'] === 'all' ? $counts['all'] : $counts[$o['tab']];
    $pages = max(1, intval(ceil($total / $o['per'])));
    $page = min($o['page'], $pages);
    $off = ($page - 1) * $o['per'];
    $order = $o['sort'] === 'total_desc' ? 'o.fare_total DESC, o.id DESC' : ($o['sort'] === 'total_asc' ? 'o.fare_total ASC, o.id DESC' : 'o.placed_at DESC, o.id DESC');

    $cols = array('o.id', 'o.order_code', 'o.status', 'o.from_zone', 'o.to_zone', 'o.fare_total', 'o.placed_at', 'o.recipient_name', 'o.recipient_phone',
        'cu.name AS customer_name', 'cu.phone AS customer_phone', 'TIMESTAMPDIFF(MINUTE, o.placed_at, NOW()) AS age_min',
        $method . ' AS pay_method', $payExpr . ' AS pay_state', $lateExpr . ' AS is_late', $shopSub . ' AS shop_name');
    $cols[] = $hasKind ? 'o.order_kind' : "'' AS order_kind";
    $cols[] = $has('package_type') ? 'o.package_type' : "'' AS package_type";
    if ($hasCourier) { $cols[] = 'o.courier_id'; $cols[] = 'ccu.name AS courier_name'; $cols[] = 'c.courier_code'; }
    $s = $pdo->prepare('SELECT ' . implode(', ', $cols) . " FROM orders o $join WHERE $base AND $tw ORDER BY $order LIMIT " . intval($o['per']) . ' OFFSET ' . intval($off));
    $s->execute($args);
    $rows = array();
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $isPkg = ($r['order_kind'] === 'package');
        $sub = $isPkg ? ('Package' . ($r['package_type'] !== '' && $r['package_type'] !== null ? ' - ' . $r['package_type'] : '')) : (string) $r['shop_name'];
        $cid = $hasCourier ? intval($r['courier_id']) : 0;
        $rows[] = array(
            'id' => intval($r['id']), 'code' => $r['order_code'], 'kind' => $isPkg ? 'package' : 'order', 'sub' => $sub,
            'from_zone' => $r['from_zone'], 'to_zone' => $r['to_zone'], 'placed_at' => $r['placed_at'],
            'age_min' => $r['age_min'] === null ? null : intval($r['age_min']),
            'customer_name' => ($r['customer_name'] !== null && $r['customer_name'] !== '') ? $r['customer_name'] : (string) $r['recipient_name'],
            'customer_phone' => ($r['customer_phone'] !== null && $r['customer_phone'] !== '') ? $r['customer_phone'] : (string) $r['recipient_phone'],
            'courier_id' => $cid, 'courier_name' => $hasCourier ? (string) $r['courier_name'] : '', 'courier_code' => $hasCourier ? (string) $r['courier_code'] : '',
            'status' => $r['status'], 'late' => (bool) $r['is_late'], 'unassigned' => in_array($r['status'], array('pending', 'assigned'), true) && $cid === 0,
            'pay_method' => (string) $r['pay_method'], 'pay_state' => $r['pay_state'], 'total' => round(floatval($r['fare_total']), 2));
    }
    return array('rows' => $rows, 'counts' => $counts, 'total' => $total, 'page' => $page, 'pages' => $pages, 'per' => $o['per'],
        'days' => $o['days'], 'tab' => $o['tab'], 'pay' => $o['pay'], 'sort' => $o['sort'], 'generated_at' => date('Y-m-d H:i:s'));
}

function etel_op_extra($pdo, $id) {
    $ex = etel_op_exprs($pdo);
    $s = $pdo->prepare('SELECT o.id, o.status, o.fare_total, TIMESTAMPDIFF(MINUTE, o.placed_at, NOW()) AS age_min, ' . $ex['late'] . ' AS is_late, ' . $ex['pay'] . ' AS pay_state FROM orders o WHERE o.id = ? LIMIT 1');
    $s->execute(array($id));
    $o = $s->fetch(PDO::FETCH_ASSOC);
    if (!$o) return null;
    $total = round(floatval($o['fare_total']), 2);
    $pays = array();
    if (etel_op_table($pdo, 'bank_payments')) {
        $q = $pdo->prepare('SELECT bp.id, bp.bank, bp.amount, bp.reference_no, bp.status, bp.created_at,
                EXISTS (SELECT 1 FROM bank_payments b2 WHERE b2.reference_no = bp.reference_no AND b2.id <> bp.id) AS used_elsewhere
            FROM bank_payments bp WHERE bp.order_id = ? ORDER BY bp.id DESC LIMIT 5');
        $q->execute(array($id));
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $amt = round(floatval($r['amount']), 2);
            $pays[] = array('source' => 'bank', 'bank' => $r['bank'], 'amount' => $amt, 'reference' => $r['reference_no'], 'status' => $r['status'],
                'amount_match' => abs($amt - $total) < 0.01, 'ref_used_elsewhere' => (bool) $r['used_elsewhere'], 'at' => $r['created_at']);
        }
    }
    if (etel_op_table($pdo, 'telebirr_payments')) {
        $q = $pdo->prepare('SELECT amount, payment_reference, status, created_at FROM telebirr_payments WHERE order_id = ? ORDER BY id DESC LIMIT 3');
        $q->execute(array($id));
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) {
            $amt = round(floatval($r['amount']), 2);
            $st = $r['status'] === 'completed' ? 'verified' : (in_array($r['status'], array('pending', 'processing'), true) ? 'pending' : 'rejected');
            $pays[] = array('source' => 'telebirr', 'bank' => 'telebirr', 'amount' => $amt, 'reference' => (string) $r['payment_reference'], 'status' => $st,
                'amount_match' => abs($amt - $total) < 0.01, 'ref_used_elsewhere' => false, 'at' => $r['created_at']);
        }
    }
    $online = 0;
    try {
        if (etel_op_table($pdo, 'couriers')) {
            require_once __DIR__ . '/courier_approval.php';
            $online = intval($pdo->query("SELECT COUNT(*) FROM couriers c WHERE c.active = 1 AND c.status = 'online'" . etel_courier_approved_sql($pdo))->fetchColumn());
        }
    } catch (Exception $e) { $online = 0; }
    $veh = '';
    if (etel_op_has($pdo, 'orders', 'vehicle_class')) {
        $q = $pdo->prepare('SELECT vehicle_class FROM orders WHERE id = ?');
        $q->execute(array($id));
        $veh = (string) $q->fetchColumn();
    }
    return array('payments' => $pays, 'couriers_online' => $online, 'vehicle_class' => $veh, 'total' => $total,
        'age_min' => $o['age_min'] === null ? null : intval($o['age_min']), 'late' => (bool) $o['is_late'], 'pay_state' => $o['pay_state']);
}
