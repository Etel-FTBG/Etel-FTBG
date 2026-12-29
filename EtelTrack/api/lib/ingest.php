<?php
// ============================================================
// ETEL TRACK - take in one GPS point and run the alert rules
// Used by the device endpoint (device.php) and by the demo fleet.
// ============================================================

require_once __DIR__ . '/geo.php';
require_once __DIR__ . '/sensors.php';
require_once __DIR__ . '/breach.php';
define('TRK_BACK_BY', 'System: back in area');

define('TRK_MAX_LATE', 259200);   // a point may arrive up to 3 days late

function trk_alert($vid, $type, $sev, $msg, $lat, $lng, $ts) {
    q('INSERT INTO trk_alerts (vehicle_id, type, severity, message, lat, lng, ts) VALUES (?,?,?,?,?,?,?)',
        array((int)$vid, $type, $sev, clean_str($msg, 250), (float)$lat, (float)$lng, (int)$ts));
    $id = q_id();
    // Tell people by Telegram / email. Never lets a sending problem break the GPS intake.
    try { require_once __DIR__ . '/notify.php'; trk_notify_alert($vid, $type, $sev, $msg, $lat, $lng, $ts); } catch (Exception $e) { }
    // Signed events for other systems (webhooks, Phase 6)
    try { require_once __DIR__ . '/notify.php'; trk_hooks_alert($vid, $type, $sev, $msg, $lat, $lng, $ts); } catch (Exception $e) { }
    return $id;
}

// Does the point hold a real GPS position? (0,0 and missing values mean "no fix".)
function trk_has_fix($p) {
    if (!isset($p['lat'], $p['lng']) || !is_numeric($p['lat']) || !is_numeric($p['lng'])) { return false; }
    $lat = (float)$p['lat']; $lng = (float)$p['lng'];
    if ($lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) { return false; }
    return abs($lat) >= 0.0001 || abs($lng) >= 0.0001;
}

function trk_motion($ign, $spd) { return (int)$ign === 0 ? 'parked' : ((float)$spd >= 3 ? 'moving' : 'idle'); }

// The emergency button. One press is one alert: the same press sent again, or a button held down,
// is recognised by the time it was pressed (60 seconds around it).
function trk_sos($v, $p, $ts, $now) {
    // Older than any kept point: the tracker clock is wrong, so the server time is used. Sent again within 5 minutes = the same press.
    $told = $ts; $wrong = $ts < $now - TRK_MAX_LATE; $near = 60;
    if ($wrong) { $ts = $now; $near = 300; }
    if ((int)q_val("SELECT COUNT(*) FROM trk_alerts WHERE vehicle_id = ? AND type = 'sos' AND ts >= ? AND ts <= ?",
        array((int)$v['id'], $ts - $near, $ts + $near)) > 0) { return; }
    $when = function ($t) use ($now) { return date(date('Y-m-d', $t) === date('Y-m-d', $now) ? 'H:i' : 'Y-m-d H:i', $t); };
    $msg = $v['plate'] . ': EMERGENCY button pressed';
    if ($wrong) { $msg .= ' (tracker clock looks wrong: ' . date('Y-m-d H:i', $told) . ')'; }
    if ($now - $ts > 120) { $msg .= ' - pressed ' . $when($ts) . ', arrived late'; }
    $lat = 0.0; $lng = 0.0;
    if (trk_has_fix($p)) { $lat = (float)$p['lat']; $lng = (float)$p['lng']; }
    else {
        // No GPS now: the last place we know from before the press, with its time
        $last = q_one('SELECT lat, lng, ts FROM trk_positions WHERE vehicle_id = ? AND ts <= ? ORDER BY ts DESC LIMIT 1', array((int)$v['id'], $ts));
        if (!$last && (int)$v['last_ts'] > 0 && (int)$v['last_ts'] <= $ts) { $last = array('lat' => $v['last_lat'], 'lng' => $v['last_lng'], 'ts' => $v['last_ts']); }
        if ($last) { $lat = (float)$last['lat']; $lng = (float)$last['lng']; $msg .= ' (no GPS now; last GPS place, ' . $when((int)$last['ts']) . ')'; }
        else { $msg .= ' (no GPS; place not known)'; }
    }
    q('UPDATE trk_vehicles SET sos_alert_ts = ? WHERE id = ?', array($now, (int)$v['id']));
    trk_alert($v['id'], 'sos', 'critical', $msg, $lat, $lng, $ts);
}

// $p keys: ts, lat, lng, spd, hdg, ign, bat, sos. Returns 'ok', 'bad' or 'old'.
// A point with sos is always 'ok' once the emergency is recorded, so the tracker knows it arrived.
function trk_ingest($v, $p) {
    $now = time();
    $ts = isset($p['ts']) ? (int)$p['ts'] : $now;
    if ($ts <= 0 || $ts > $now + 120) { $ts = $now; }
    // Emergency button first
    $sos = !empty($p['sos']) ? 1 : 0;
    if ($sos) { trk_sos($v, $p, $ts, $now); }
    if (!trk_has_fix($p)) { return $sos ? 'ok' : 'bad'; }          // GPS had no fix: no position is saved
    if ($ts < $now - TRK_MAX_LATE) { return $sos ? 'ok' : 'old'; }       // buffered points are kept for at most 3 days
    $lat = (float)$p['lat']; $lng = (float)$p['lng'];
    $spd = max(0.0, min(300.0, (float)(isset($p['spd']) ? $p['spd'] : 0)));
    $hdg = ((int)(isset($p['hdg']) ? $p['hdg'] : 0)) % 360; if ($hdg < 0) { $hdg += 360; }
    if (isset($p['ign']) && $p['ign'] !== '') { $ign = (int)$p['ign'] ? 1 : 0; }
    elseif ($spd >= 3) { $ign = 1; }
    else {   // no engine signal and standing: after 5 minutes without movement it is parked
        $ign = (int)$v['last_ign'];
        if ($ign === 1 && !(int)q_val('SELECT COUNT(*) FROM trk_positions WHERE vehicle_id = ? AND ts > ? AND ts <= ? AND speed >= 3', array((int)$v['id'], $ts - 300, $ts))) { $ign = 0; }
    }
    $bat = isset($p['bat']) && $p['bat'] !== '' ? max(-1, min(100, (int)$p['bat'])) : -1;

    // Same second twice: ignore (a device that resends the same point)
    $dup = q_val('SELECT COUNT(*) FROM trk_positions WHERE vehicle_id = ? AND ts = ?', array((int)$v['id'], $ts));
    if ((int)$dup > 0) { return $sos ? 'ok' : 'old'; }

    q('INSERT INTO trk_positions (vehicle_id, ts, lat, lng, speed, heading, ign, bat) VALUES (?,?,?,?,?,?,?,?)',
        array((int)$v['id'], $ts, $lat, $lng, round($spd, 1), $hdg, $ign, $bat));

    if ($ts < (int)$v['last_ts']) { return 'ok'; }   // late, buffered point: kept for history only

    // Since when is it moving, standing with the engine on, or parked? After a silence the old time is not carried over.
    $same = (int)$v['last_ts'] > 0 && $ts - (int)$v['last_ts'] <= TRK_OFFLINE_SEC && trk_motion($v['last_ign'], $v['last_speed']) === trk_motion($ign, $spd);
    q('UPDATE trk_vehicles SET state_ts = ? WHERE id = ?', array($same ? (int)$v['state_ts'] : $ts, (int)$v['id']));

    q('UPDATE trk_vehicles SET last_lat=?, last_lng=?, last_speed=?, last_heading=?, last_ign=?, last_bat=?,
        last_ts=?, last_server_ts=? WHERE id=?',
        array($lat, $lng, round($spd, 1), $hdg, $ign, $bat, $ts, $now, (int)$v['id']));

    // Odometer: add the distance since the last point, unless the gap is long or the jump is not believable (GPS glitch)
    if ((int)$v['last_ts'] > 0 && isset($v['odo_km'])) {
        $dtp = $ts - (int)$v['last_ts'];
        $km = trk_hav((float)$v['last_lat'], (float)$v['last_lng'], $lat, $lng);
        if ($dtp > 0 && $dtp <= 900 && $km > 0.003 && $km / ($dtp / 3600.0) <= 250) {
            q('UPDATE trk_vehicles SET odo_km = odo_km + ? WHERE id = ?', array(round($km, 4), (int)$v['id']));
        }
    }

    trk_engine_alarm($v, $ign, isset($p['ign']) && $p['ign'] !== '', $lat, $lng, $ts);

    // Sensors (fuel, temperature, external power, door), when the tracker sends them
    try { $sens = trk_sens_clean($p); if ($sens) { trk_sens_ingest($v, $sens, $ts, $lat, $lng, $ign, $spd); } } catch (Exception $e) { }

    $name = $v['plate'];
    // Back online after an offline alert
    if ((int)$v['offline_alerted'] === 1) {
        q('UPDATE trk_vehicles SET offline_alerted = 0 WHERE id = ?', array((int)$v['id']));
        trk_alert($v['id'], 'online', 'info', $name . ' is back online', $lat, $lng, $ts);
    }
    // Speed
    $limit = (int)$v['speed_limit'];
    if ($limit > 0 && $spd > $limit && $now - (int)$v['speed_alert_ts'] > 300) {
        q('UPDATE trk_vehicles SET speed_alert_ts = ? WHERE id = ?', array($now, (int)$v['id']));
        trk_alert($v['id'], 'speed', 'warning', $name . ' at ' . round($spd) . ' km/h (limit ' . $limit . ')', $lat, $lng, $ts);
    }
    // Low battery of the tracker
    if ($bat >= 0 && $bat <= 15 && $now - (int)$v['bat_alert_ts'] > 3600) {
        q('UPDATE trk_vehicles SET bat_alert_ts = ? WHERE id = ?', array($now, (int)$v['id']));
        trk_alert($v['id'], 'battery', 'warning', $name . ': tracker battery ' . $bat . '%', $lat, $lng, $ts);
    }
    // Geofences: alert only when the vehicle crosses the border
    $gfs = q_all('SELECT * FROM trk_geofences WHERE active = 1 AND (agency_id = 0 OR agency_id = ?)', array((int)$v['agency_id']));
    foreach ($gfs as $g) {
        if (!trk_zone_for($g, $v['vtype'])) { continue; }
        $in = trk_inside($lat, $lng, $g) ? 1 : 0;
        $st = q_one('SELECT inside, out_level, alert_id FROM trk_gf_state WHERE vehicle_id = ? AND geofence_id = ?', array((int)$v['id'], (int)$g['id']));
        if (!$st) {
            q('INSERT INTO trk_gf_state (vehicle_id, geofence_id, inside) VALUES (?,?,?)', array((int)$v['id'], (int)$g['id'], $in));
            continue;
        }
        if ((int)$st['inside'] === $in) { continue; }
        q('UPDATE trk_gf_state SET inside = ? WHERE vehicle_id = ? AND geofence_id = ?', array($in, (int)$v['id'], (int)$g['id']));
        if ($in === 1 && ($g['rule'] === 'enter' || $g['rule'] === 'both')) {
            trk_alert($v['id'], 'geo_enter', 'warning', $name . ' entered zone: ' . $g['name'], $lat, $lng, $ts);
        }
        if ($in === 0 && ($g['rule'] === 'exit' || $g['rule'] === 'both')) {
            trk_alert($v['id'], 'geo_exit', 'warning', $name . ' left zone: ' . $g['name'], $lat, $lng, $ts);
            trk_breach_exit($v['id'], $g, $ts);
        }
        if ($in === 1) { trk_breach_back($v, $g, $st, $lat, $lng, $ts); }
    }
    return 'ok';
}

// Raise one "offline" alert for each vehicle that went quiet. Cheap; called on every live refresh.
function trk_check_offline() {
    $limit = time() - TRK_OFFLINE_SEC;
    $rows = q_all('SELECT * FROM trk_vehicles WHERE active = 1 AND last_ts > 0 AND last_ts < ? AND offline_alerted = 0', array($limit));
    foreach ($rows as $v) {
        q('UPDATE trk_vehicles SET offline_alerted = 1 WHERE id = ?', array((int)$v['id']));
        trk_alert($v['id'], 'offline', 'warning', $v['plate'] . ' stopped reporting (last seen ' . date('H:i', (int)$v['last_ts']) . ')',
            $v['last_lat'], $v['last_lng'], time());
    }
}
