<?php
// ============================================================
// ETEL TRACK - emergencies and the alert list (TR3).
// An emergency stays open until ONE person takes it. It is never grouped and never closed together with others.
// Every query is limited to the person's own agency.
// ============================================================

// Open emergencies (oldest first) and the ones somebody took in the last 10 minutes.
function trk_emergencies($u) {
    $sc = trk_scope_sql($u, 'v.agency_id');
    $sql = "SELECT a.id, a.type, a.vehicle_id, a.message, a.lat, a.lng, a.ts, a.ack_by, a.ack_ts, v.plate, v.label, v.vtype, v.driver_name, v.phone
        FROM trk_alerts a JOIN trk_vehicles v ON v.id = a.vehicle_id WHERE (a.type = 'sos' OR (a.type = 'breach' AND a.severity = 'critical')) AND " . $sc[0];
    $out = array('open' => q_all($sql . " AND a.ack_ts = 0 ORDER BY CASE WHEN a.type = 'sos' THEN 0 ELSE 1 END, a.ts, a.id LIMIT 20", $sc[1]),
        'handled' => q_all($sql . ' AND a.ack_ts > ? ORDER BY a.ack_ts DESC LIMIT 5', array_merge($sc[1], array(time() - 600))));
    foreach ($out as $k => $rows) {
        foreach ($rows as $i => $r) {
            foreach (array('id', 'vehicle_id', 'ts', 'ack_ts') as $f) { $out[$k][$i][$f] = (int)$r[$f]; }
            $out[$k][$i]['lat'] = (float)$r['lat']; $out[$k][$i]['lng'] = (float)$r['lng'];   // 0,0 = place not known
        }
    }
    return $out;
}

// The list for the Alerts page: the same small alert of one vehicle on one day is one line with a count.
// $where / $args already hold the agency limit and the filters.
function trk_alert_groups($where, $args) {
    $max = 3000;
    $rows = q_all('SELECT a.id, a.vehicle_id, a.type, a.severity, a.message, a.lat, a.lng, a.ts, a.ack_by, a.ack_ts, v.plate, v.label
        FROM trk_alerts a JOIN trk_vehicles v ON v.id = a.vehicle_id WHERE ' . implode(' AND ', $where) . "
        ORDER BY CASE WHEN a.type = 'sos' AND a.ack_ts = 0 THEN 0 ELSE 1 END, a.ts DESC, a.id DESC LIMIT " . $max, $args);
    $groups = array();
    foreach ($rows as $r) {
        $alone = ($r['type'] === 'sos' || $r['severity'] === 'critical');
        $key = $alone ? 'a' . $r['id'] : $r['vehicle_id'] . '|' . $r['type'] . '|' . date('Ymd', (int)$r['ts']) . '|' . ((int)$r['ack_ts'] ? 1 : 0);
        if (!isset($groups[$key])) {   // rows come newest first: the first one gives the line its words
            $g = $r;
            foreach (array('id', 'vehicle_id', 'ts', 'ack_ts') as $f) { $g[$f] = (int)$g[$f]; }
            $g['lat'] = (float)$g['lat']; $g['lng'] = (float)$g['lng']; $g['n'] = 0; $g['ids'] = array();
            $groups[$key] = $g;
        }
        $groups[$key]['n']++;
        $groups[$key]['ids'][] = (int)$r['id'];
    }
    return array('groups' => array_slice(array_values($groups), 0, 200), 'more' => count($rows) >= $max || count($groups) > 200);
}
