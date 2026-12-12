<?php
// ============================================================
// Admin Drivers page (Phase 2, picture 4). Read only, except the pay reminder in the controller.
//   etel_dp_list($pdo, $p)   one page of drivers with tab counts, filters and sort (admin_drivers_page)
//   etel_dp_extra($pdo, $id) one driver in full for the side drawer (admin_driver_extra)
// Rules in one place:
//   state: suspended, then pending (not approved yet, or the ID does not match), then on_trip, online, offline.
//   over the cash limit: the limit is the owner's setting (etel_ride_debt_limit, 0 = off) and the driver owes more than it.
//   documents: a paper (insurance, technical inspection, road fund) that is expired or ends within 14 days (same rule as Driver trust).
// No percentage of any fee is returned. ASCII only.
// ============================================================
require_once dirname(__FILE__) . '/ride_debt.php';
require_once dirname(__FILE__) . '/driver_docs.php';

function etel_dp_has($pdo, $table, $col) {
    return in_array($col, etel_table_columns($pdo, $table), true);
}

function etel_dp_clean($p) {
    $tabs = array('all', 'online', 'pending', 'documents', 'over_limit', 'suspended');
    $o = array();
    $o['tab'] = (isset($p['tab']) && in_array((string) $p['tab'], $tabs, true)) ? (string) $p['tab'] : 'all';
    $o['q'] = isset($p['q']) ? trim((string) $p['q']) : '';
    if (strlen($o['q']) > 80) $o['q'] = substr($o['q'], 0, 80);
    $days = isset($p['days']) ? intval($p['days']) : 7;
    $o['days'] = in_array($days, array(0, 1, 7, 30), true) ? $days : 7;
    $v = isset($p['vehicle']) ? strtolower(trim((string) $p['vehicle'])) : 'any';
    $o['vehicle'] = preg_match('/^[a-z0-9_-]{1,20}$/', $v) ? $v : 'any';
    $sorts = array('new', 'owed_desc', 'trips_desc');
    $o['sort'] = (isset($p['sort']) && in_array((string) $p['sort'], $sorts, true)) ? (string) $p['sort'] : 'new';
    $o['export'] = !empty($p['export']);
    $per = isset($p['per']) ? intval($p['per']) : 10;
    $o['per'] = $o['export'] ? 2000 : max(1, min(100, $per));
    $o['page'] = max(1, isset($p['page']) ? intval($p['page']) : 1);
    return $o;
}

function etel_dp_state($r) {
    if (!empty($r['suspended_at'])) return 'suspended';
    if (intval($r['onboarded']) !== 1 || $r['identity_match'] === 'mismatch') return 'pending';
    if (intval($r['on_trip']) > 0) return 'on_trip';
    return intval($r['online']) === 1 ? 'online' : 'offline';
}

// SQL pieces that depend on the columns this server has
function etel_dp_parts($pdo, $days) {
    $susp = etel_dp_has($pdo, 'ride_drivers', 'suspended_at') ? 'rd.suspended_at IS NOT NULL' : '0 = 1';
    $notSusp = etel_dp_has($pdo, 'ride_drivers', 'suspended_at') ? 'rd.suspended_at IS NULL' : '1 = 1';
    $limit = etel_ride_debt_limit($pdo);
    $bal = etel_dp_has($pdo, 'ride_drivers', 'etel_money_balance');
    $over = ($limit > 0 && $bal) ? '(rd.etel_money_balance < 0 AND -rd.etel_money_balance > ' . floatval($limit) . ')' : '0 = 1';
    $docs = '0 = 1';
    if (dd_columns_ready($pdo)) {
        $c = array();
        foreach (array_keys(dd_types()) as $t) $c[] = '(rd.' . $t . '_expiry_date IS NOT NULL AND rd.' . $t . '_expiry_date <= DATE_ADD(CURDATE(), INTERVAL 14 DAY))';
        $docs = '(rd.onboarded = 1 AND (' . implode(' OR ', $c) . '))';
    }
    $per = '1 = 1';
    if ($days === 1) $per = 'created_at >= CURDATE()';
    elseif ($days === 7) $per = 'created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)';
    elseif ($days === 30) $per = 'created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)';
    return array('susp' => $susp, 'notSusp' => $notSusp, 'over' => $over, 'docs' => $docs, 'per' => $per, 'limit' => $limit, 'bal' => $bal);
}

function etel_dp_list($pdo, $p) {
    $o = etel_dp_clean($p);
    $x = etel_dp_parts($pdo, $o['days']);
    $join = "FROM ride_drivers rd JOIN users u ON u.id = rd.user_id
        LEFT JOIN (SELECT driver_id, COUNT(*) AS n FROM rides WHERE status = 'completed' AND " . $x['per'] . " GROUP BY driver_id) t ON t.driver_id = rd.user_id
        LEFT JOIN (SELECT DISTINCT driver_id AS d FROM rides WHERE status IN ('accepted','arrived','in_progress')) ot ON ot.d = rd.user_id";
    $where = array(); $args = array();
    if ($o['q'] !== '') {
        $like = '%' . str_replace(array('\\', '%', '_'), array('\\\\', '\\%', '\\_'), $o['q']) . '%';
        $digits = preg_replace('/[^0-9]/', '', $o['q']);
        $parts = array('u.name LIKE ?', 'rd.vehicle_plate LIKE ?', 'u.phone LIKE ?');
        $args[] = $like; $args[] = $like; $args[] = $like;
        if (strlen($digits) > 2 && preg_match('/^[0-9+ -]+$/', $o['q'])) { $parts[] = "REPLACE(REPLACE(REPLACE(u.phone, '+', ''), ' ', ''), '-', '') LIKE ?"; $args[] = '%' . ltrim($digits, '0') . '%'; }
        $where[] = '(' . implode(' OR ', $parts) . ')';
    }
    if ($o['vehicle'] !== 'any') { $where[] = 'rd.vehicle_type = ?'; $args[] = $o['vehicle']; }
    $base = $where ? implode(' AND ', $where) : '1 = 1';

    $s = $pdo->prepare("SELECT COUNT(*) AS n_all,
            SUM(rd.online = 1 AND " . $x['notSusp'] . ") AS n_online,
            SUM(" . $x['notSusp'] . " AND (rd.onboarded <> 1 OR rd.identity_match = 'mismatch')) AS n_pending,
            SUM(" . $x['docs'] . ") AS n_documents,
            SUM(" . $x['over'] . ") AS n_over_limit,
            SUM(" . $x['susp'] . ") AS n_suspended
        $join WHERE $base");
    $s->execute($args);
    $a = $s->fetch(PDO::FETCH_ASSOC);
    $counts = array('all' => 0, 'online' => 0, 'pending' => 0, 'documents' => 0, 'over_limit' => 0, 'suspended' => 0);
    if ($a) { foreach ($counts as $k => $v) { $counts[$k] = intval($a['n_' . $k]); } }

    $tw = '1 = 1';
    if ($o['tab'] === 'online') $tw = 'rd.online = 1 AND ' . $x['notSusp'];
    elseif ($o['tab'] === 'pending') $tw = $x['notSusp'] . " AND (rd.onboarded <> 1 OR rd.identity_match = 'mismatch')";
    elseif ($o['tab'] === 'documents') $tw = $x['docs'];
    elseif ($o['tab'] === 'over_limit') $tw = $x['over'];
    elseif ($o['tab'] === 'suspended') $tw = $x['susp'];
    $total = $counts[$o['tab']];
    $pages = max(1, intval(ceil($total / $o['per'])));
    $page = min($o['page'], $pages);
    $off = ($page - 1) * $o['per'];
    $owedExpr = $x['bal'] ? 'GREATEST(0, -rd.etel_money_balance)' : '0';
    $order = $o['sort'] === 'owed_desc' ? "$owedExpr DESC, u.id DESC" : ($o['sort'] === 'trips_desc' ? 'COALESCE(t.n, 0) DESC, u.id DESC' : 'rd.online DESC, rd.last_seen DESC, u.id DESC');
    $suspCol = etel_dp_has($pdo, 'ride_drivers', 'suspended_at') ? 'rd.suspended_at' : 'NULL';
    $sql = "SELECT u.id, u.name, u.phone, u.created_at, rd.vehicle_type, rd.vehicle_plate, rd.online, rd.onboarded, rd.identity_match, rd.last_seen,
            $suspCol AS suspended_at, $owedExpr AS owed, COALESCE(t.n, 0) AS trips, IF(ot.d IS NULL, 0, 1) AS on_trip,
            CASE WHEN rd.rating_count > 0 THEN ROUND(rd.rating_sum / rd.rating_count, 1) ELSE 0 END AS rating, " . $x['docs'] . " AS docs_due
        $join WHERE $base AND $tw ORDER BY $order LIMIT " . intval($o['per']) . ' OFFSET ' . intval($off);
    $s = $pdo->prepare($sql);
    $s->execute($args);
    $rows = array();
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $owed = round(floatval($r['owed']), 2);
        $rows[] = array('id' => intval($r['id']), 'name' => (string) $r['name'], 'phone' => (string) $r['phone'], 'since' => (string) $r['created_at'],
            'vehicle' => (string) $r['vehicle_type'], 'plate' => (string) $r['vehicle_plate'], 'state' => etel_dp_state($r), 'trips' => intval($r['trips']),
            'owed' => $owed, 'limit' => $x['limit'], 'over' => ($x['limit'] > 0 && $owed > $x['limit']), 'rating' => floatval($r['rating']),
            'last_seen' => $r['last_seen'], 'docs_due' => (bool) $r['docs_due'], 'id_mismatch' => ($r['identity_match'] === 'mismatch'));
    }
    $veh = array();
    try {
        foreach ($pdo->query("SELECT DISTINCT vehicle_type FROM ride_drivers WHERE vehicle_type IS NOT NULL AND vehicle_type <> '' ORDER BY vehicle_type LIMIT 30")->fetchAll(PDO::FETCH_COLUMN) as $v) { $veh[] = (string) $v; }
    } catch (Exception $e) { $veh = array(); }
    return array('rows' => $rows, 'counts' => $counts, 'total' => $total, 'page' => $page, 'pages' => $pages, 'per' => $o['per'], 'days' => $o['days'], 'tab' => $o['tab'],
        'vehicle' => $o['vehicle'], 'sort' => $o['sort'], 'vehicles' => $veh, 'limit' => $x['limit'], 'generated_at' => date('Y-m-d H:i:s'));
}

// one paper: ok / warn / bad and a short line
function etel_dp_paper($label, $date) {
    if ($date === null || $date === '' || $date === '0000-00-00') return array('label' => $label, 'tone' => 'warn', 'text' => 'not added');
    $d = intval(floor((strtotime($date) - strtotime(date('Y-m-d'))) / 86400));
    if ($d < 0) return array('label' => $label, 'tone' => 'bad', 'text' => 'expired ' . (-$d) . ' days ago', 'days' => $d);
    if ($d <= 30) return array('label' => $label, 'tone' => 'warn', 'text' => $d === 0 ? 'ends today' : 'ends in ' . $d . ' days', 'days' => $d);
    return array('label' => $label, 'tone' => 'ok', 'text' => 'ends ' . date('M Y', strtotime($date)), 'days' => $d);
}

function etel_dp_extra($pdo, $id) {
    $s = $pdo->prepare("SELECT u.id, u.name, u.phone, u.created_at, rd.*,
            CASE WHEN rd.rating_count > 0 THEN ROUND(rd.rating_sum / rd.rating_count, 1) ELSE 0 END AS rating_avg
        FROM ride_drivers rd JOIN users u ON u.id = rd.user_id WHERE rd.user_id = ? LIMIT 1");
    $s->execute(array(intval($id)));
    $r = $s->fetch(PDO::FETCH_ASSOC);
    if (!$r) return null;
    $r['on_trip'] = intval($pdo->query("SELECT COUNT(*) FROM rides WHERE driver_id = " . intval($id) . " AND status IN ('accepted','arrived','in_progress')")->fetchColumn());
    $r['suspended_at'] = isset($r['suspended_at']) ? $r['suspended_at'] : null;
    $owed = (isset($r['etel_money_balance']) && floatval($r['etel_money_balance']) < 0) ? round(-floatval($r['etel_money_balance']), 2) : 0.0;
    $limit = etel_ride_debt_limit($pdo);
    // this week: finished trips and what the driver kept from them (no percentage shown)
    $w = $pdo->prepare("SELECT COUNT(*) AS n, COALESCE(SUM(fare_final - COALESCE(commission_amt, 0)), 0) AS earned FROM rides
        WHERE driver_id = ? AND status = 'completed' AND completed_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)");
    $w->execute(array(intval($id)));
    $wk = $w->fetch(PDO::FETCH_ASSOC);

    $ready = array();
    $im = (string) $r['identity_match'];
    $ready[] = array('label' => 'ID checked', 'tone' => $im === 'matched' ? 'ok' : ($im === 'mismatch' ? 'bad' : 'warn'),
        'text' => $im === 'matched' ? 'matches the licence' : ($im === 'mismatch' ? 'does not match the licence' : 'not checked yet'));
    $hasLic = (trim((string) $r['license_number']) !== '' && trim((string) $r['license_photo_url']) !== '');
    $ready[] = array('label' => 'Driving licence', 'tone' => $hasLic ? 'ok' : 'warn', 'text' => $hasLic ? 'on file' : 'missing');
    $vp = (trim((string) $r['vehicle_plate']) !== '' && trim((string) $r['vehicle_photo_front']) !== '' && trim((string) $r['vehicle_photo_side']) !== '' && trim((string) $r['vehicle_photo_back']) !== '');
    $ready[] = array('label' => 'Vehicle photos and plate', 'tone' => $vp ? 'ok' : 'warn', 'text' => $vp ? 'on file' : 'missing');
    foreach (dd_types() as $t => $lab) {
        $ready[] = etel_dp_paper(ucfirst($lab), isset($r[$t . '_expiry_date']) ? $r[$t . '_expiry_date'] : null);
    }

    $hist = array();
    if (!empty($r['suspended_at'])) $hist[] = array('at' => (string) $r['suspended_at'], 'text' => 'Suspended' . (trim((string) $r['suspended_reason']) !== '' ? ': ' . $r['suspended_reason'] : ''));
    try {
        $t = $pdo->prepare("SELECT amount, source, COALESCE(approved_at, created_at) AS at FROM driver_etel_money_topups WHERE user_id = ? AND status IN ('approved','completed','paid') ORDER BY id DESC LIMIT 5");
        $t->execute(array(intval($id)));
        foreach ($t->fetchAll(PDO::FETCH_ASSOC) as $x) $hist[] = array('at' => (string) $x['at'], 'text' => 'Paid ETB ' . number_format(floatval($x['amount']), 2) . ' by ' . ($x['source'] !== '' ? $x['source'] : 'top-up'));
    } catch (Exception $e) { /* no top-up table on this server */ }
    try {
        $t = $pdo->prepare("SELECT action, detail, actor_name, created_at FROM staff_audit_log WHERE target_id = ? AND action = 'driver_pay_reminder' ORDER BY id DESC LIMIT 5");
        $t->execute(array(intval($id)));
        foreach ($t->fetchAll(PDO::FETCH_ASSOC) as $x) $hist[] = array('at' => (string) $x['created_at'], 'text' => 'Pay reminder sent' . ($x['actor_name'] !== '' ? ' by ' . $x['actor_name'] : ''));
    } catch (Exception $e) { /* no audit table yet */ }
    usort($hist, 'etel_dp_cmp');
    $hist = array_slice($hist, 0, 8);

    return array('id' => intval($r['id']), 'name' => (string) $r['name'], 'phone' => (string) $r['phone'], 'since' => (string) $r['created_at'],
        'state' => etel_dp_state($r), 'vehicle' => (string) $r['vehicle_type'], 'make' => (string) $r['vehicle_make'], 'color' => (string) $r['vehicle_color'], 'plate' => (string) $r['vehicle_plate'],
        'rating' => floatval($r['rating_avg']), 'rating_count' => intval($r['rating_count']), 'suspended' => !empty($r['suspended_at']), 'suspended_reason' => (string) $r['suspended_reason'],
        'owed' => $owed, 'limit' => $limit, 'over' => ($limit > 0 && $owed > $limit), 'week' => array('trips' => intval($wk['n']), 'earned' => round(floatval($wk['earned']), 2)),
        'ready' => $ready, 'history' => $hist);
}

function etel_dp_cmp($a, $b) { return strcmp($b['at'], $a['at']); }
