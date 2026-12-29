<?php
// ============================================================
// ETEL TRACK - alarms: a vehicle that does not come back to its area, and engine start / stop.
// Both are OFF until switched on (per zone, per vehicle). Nothing is ever sent to the vehicle.
//   level 1: the normal "left zone" warning. level 2: a second warning after N minutes.
//   level 3: after 2 x N minutes, the loud alarm (critical), until somebody takes it or the vehicle is back.
// ============================================================

// The vehicle left a zone that alerts on leaving: start counting.
function trk_breach_exit($vid, $g, $ts) {
    if ((int)(isset($g['escalate_min']) ? $g['escalate_min'] : 0) <= 0) { return; }
    q('UPDATE trk_gf_state SET out_since = ?, out_level = 1, alert_id = 0 WHERE vehicle_id = ? AND geofence_id = ?', array((int)$ts, (int)$vid, (int)$g['id']));
}

// It is inside again: stop counting, close the loud alarm and note that it is back.
function trk_breach_back($v, $g, $st, $lat, $lng, $ts) {
    $level = isset($st['out_level']) ? (int)$st['out_level'] : 0;
    if ($level <= 0) { return; }
    q('UPDATE trk_gf_state SET out_since = 0, out_level = 0, alert_id = 0 WHERE vehicle_id = ? AND geofence_id = ?', array((int)$v['id'], (int)$g['id']));
    if ($level < 2) { return; }
    if ((int)$st['alert_id'] > 0) { q('UPDATE trk_alerts SET ack_ts = ?, ack_by = ? WHERE id = ? AND ack_ts = 0', array(time(), TRK_BACK_BY, (int)$st['alert_id'])); }
    trk_alert($v['id'], 'breach_back', 'info', $v['plate'] . ' is back in its area: ' . $g['name'], $lat, $lng, $ts);
}

// Called by the every-minute job and while the live map is open: who has been out for too long?
function trk_breach_check() {
    $now = time();
    $rows = q_all('SELECT s.vehicle_id, s.geofence_id, s.out_since, s.out_level, g.name, g.escalate_min, g.vtypes, v.plate, v.vtype, v.last_lat, v.last_lng, v.last_ts
        FROM trk_gf_state s JOIN trk_geofences g ON g.id = s.geofence_id JOIN trk_vehicles v ON v.id = s.vehicle_id
        WHERE s.out_level IN (1, 2) AND g.active = 1 AND g.escalate_min > 0 AND v.active = 1');
    foreach ($rows as $r) {
        $level = (int)$r['out_level']; $wait = (int)$r['escalate_min'] * 60;
        if ($now - (int)$r['out_since'] < $level * $wait || !trk_zone_for($r, $r['vtype'])) { continue; }
        // only one of two runs at the same time may raise it
        if (q('UPDATE trk_gf_state SET out_level = ? WHERE vehicle_id = ? AND geofence_id = ? AND out_level = ?',
            array($level + 1, (int)$r['vehicle_id'], (int)$r['geofence_id'], $level))->rowCount() !== 1) { continue; }
        $min = (int)floor(($now - (int)$r['out_since']) / 60);
        $msg = $r['plate'] . ($level === 1 ? ' is still outside zone: ' . $r['name'] . ' (second warning, ' . $min . ' min)' : ' has been outside zone: ' . $r['name'] . ' for ' . $min . ' min');
        if ($now - (int)$r['last_ts'] > TRK_OFFLINE_SEC) { $msg .= ' - no newer position since ' . date('H:i', (int)$r['last_ts']); }
        $id = trk_alert($r['vehicle_id'], 'breach', $level === 1 ? 'warning' : 'critical', $msg, $r['last_lat'], $r['last_lng'], $now);
        q('UPDATE trk_gf_state SET alert_id = ? WHERE vehicle_id = ? AND geofence_id = ?', array((int)$id, (int)$r['vehicle_id'], (int)$r['geofence_id']));
    }
}

// Engine start / stop. Only when the tracker really says so (ignition wire): never guessed from speed.
function trk_engine_alarm($v, $ign, $given, $lat, $lng, $ts) {
    $mode = isset($v['engine_alarm']) ? (int)$v['engine_alarm'] : 0;
    if ($mode === 0 || !$given || (int)$v['last_ts'] === 0 || (int)$v['last_ign'] === (int)$ign) { return; }
    if ($mode === 2) {
        $h = (int)date('G', (int)$ts); $a = (int)$v['engine_from']; $b = (int)$v['engine_to'];
        if (!($a <= $b ? ($h >= $a && $h < $b) : ($h >= $a || $h < $b))) { return; }   // from 22 to 5 goes over midnight
    }
    $type = $ign ? 'engine_on' : 'engine_off';
    if ((int)q_val('SELECT COUNT(*) FROM trk_alerts WHERE vehicle_id = ? AND type = ? AND ts > ?', array((int)$v['id'], $type, (int)$ts - 60)) > 0) { return; }
    trk_alert($v['id'], $type, 'warning', $v['plate'] . ($ign ? ': engine started' : ': engine stopped'), $lat, $lng, $ts);
}
