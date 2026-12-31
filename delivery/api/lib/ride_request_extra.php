<?php
/**
 * Extra facts on the requests a driver sees (driver_get_nearby_requests), for the native ETEL Driver:
 *   left_s          seconds until the request ends, counted by the database, so a wrong phone clock does not matter
 *   payment_method  cash or wallet
 *   rider_rating    the average stars drivers gave this rider (only when there are any)
 *   rider_trips     finished trips of this rider
 * A trip booked for someone else has no rating and no trips: those belong to the account that booked, not to the person who rides.
 * Never throws: without these fields the list is the same as before.
 */
if (!defined('APP_VER')) { http_response_code(403); exit; }

if (!function_exists('etel_request_extra')) {

function etel_request_extra($pdo, $rides) {
    if (!$rides) return $rides;
    try {
        $ids = array();
        foreach ($rides as $r) $ids[] = intval($r['id']);
        $in = implode(',', array_fill(0, count($ids), '?'));
        $q = $pdo->prepare(
            "SELECT r.id, r.passenger_id, r.payment_method, r.for_name,
                    IF(r.expires_at IS NULL, NULL, GREATEST(0, TIMESTAMPDIFF(SECOND, NOW(), r.expires_at))) AS left_s
             FROM rides r WHERE r.id IN ($in)");
        $q->execute($ids);
        $by = array();
        foreach ($q->fetchAll() as $x) $by[intval($x['id'])] = $x;
        $people = array();
        foreach ($by as $x) if (empty($x['for_name'])) $people[intval($x['passenger_id'])] = true;
        $facts = etel_request_rider_facts($pdo, array_keys($people));
        foreach ($rides as $i => $r) {
            $id = intval($r['id']);
            if (!isset($by[$id])) continue;
            $x = $by[$id];
            if ($x['left_s'] !== null) $rides[$i]['left_s'] = intval($x['left_s']);
            $rides[$i]['payment_method'] = (string) $x['payment_method'];
            $p = intval($x['passenger_id']);
            if (empty($x['for_name']) && isset($facts[$p])) $rides[$i] = array_merge($rides[$i], $facts[$p]);
        }
    } catch (Exception $e) { error_log('[ETEL] request_extra: ' . $e->getMessage()); }
    return $rides;
}

function etel_request_rider_facts($pdo, $people) {
    $out = array();
    if (!$people) return $out;
    $in = implode(',', array_fill(0, count($people), '?'));
    try {
        $q = $pdo->prepare("SELECT passenger_id, COUNT(*) AS n FROM rides WHERE passenger_id IN ($in) AND status='completed' GROUP BY passenger_id");
        $q->execute($people);
        foreach ($q->fetchAll() as $x) $out[intval($x['passenger_id'])] = array('rider_trips' => intval($x['n']));
    } catch (Exception $e) { /* shown without */ }
    try {
        $q = $pdo->prepare("SELECT id, rider_rating_sum, rider_rating_count FROM users WHERE id IN ($in) AND rider_rating_count > 0");
        $q->execute($people);
        foreach ($q->fetchAll() as $x) {
            $p = intval($x['id']);
            if (!isset($out[$p])) $out[$p] = array();
            $out[$p]['rider_rating'] = round($x['rider_rating_sum'] / $x['rider_rating_count'], 1);
        }
    } catch (Exception $e) { /* the columns come with the first rating */ }
    return $out;
}

}
