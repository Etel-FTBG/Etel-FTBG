<?php
// ============================================================
// ETEL TRACK - database tables. Safe to run again at any time.
// Every time is a UNIX number (seconds), so no clock mix-ups.
// ============================================================

function trk_migrate() {
    $pdo = db();
    $sqlite = (TRK_DRIVER === 'sqlite');
    $id = $sqlite ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY';
    $eng = $sqlite ? '' : ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4';

    $t = array();
    $t[] = "CREATE TABLE IF NOT EXISTS trk_agencies (
        id $id, name VARCHAR(120) NOT NULL, created INT NOT NULL DEFAULT 0)$eng";
    $t[] = "CREATE TABLE IF NOT EXISTS trk_users (
        id $id, name VARCHAR(120) NOT NULL, email VARCHAR(190) NOT NULL, pass_hash VARCHAR(255) NOT NULL,
        role VARCHAR(12) NOT NULL DEFAULT 'viewer', agency_id INT NOT NULL DEFAULT 0,
        active TINYINT NOT NULL DEFAULT 1, created INT NOT NULL DEFAULT 0, last_login INT NOT NULL DEFAULT 0,
        UNIQUE (email))$eng";
    $t[] = "CREATE TABLE IF NOT EXISTS trk_sessions (
        token_hash VARCHAR(64) NOT NULL PRIMARY KEY, user_id INT NOT NULL,
        expires INT NOT NULL, created INT NOT NULL DEFAULT 0)$eng";
    $t[] = "CREATE TABLE IF NOT EXISTS trk_vehicles (
        id $id, agency_id INT NOT NULL DEFAULT 0, plate VARCHAR(30) NOT NULL, label VARCHAR(80) NOT NULL DEFAULT '',
        vtype VARCHAR(20) NOT NULL DEFAULT 'car', driver_name VARCHAR(120) NOT NULL DEFAULT '',
        phone VARCHAR(30) NOT NULL DEFAULT '', device_code VARCHAR(40) NOT NULL, key_hash VARCHAR(64) NOT NULL,
        speed_limit INT NOT NULL DEFAULT 80, active TINYINT NOT NULL DEFAULT 1, is_demo TINYINT NOT NULL DEFAULT 0,
        created INT NOT NULL DEFAULT 0,
        last_lat DOUBLE NOT NULL DEFAULT 0, last_lng DOUBLE NOT NULL DEFAULT 0, last_speed DOUBLE NOT NULL DEFAULT 0,
        last_heading INT NOT NULL DEFAULT 0, last_ign TINYINT NOT NULL DEFAULT 0, last_bat INT NOT NULL DEFAULT -1,
        last_ts INT NOT NULL DEFAULT 0, last_server_ts INT NOT NULL DEFAULT 0,
        offline_alerted TINYINT NOT NULL DEFAULT 0, speed_alert_ts INT NOT NULL DEFAULT 0,
        bat_alert_ts INT NOT NULL DEFAULT 0, sos_alert_ts INT NOT NULL DEFAULT 0,
        UNIQUE (device_code))$eng";
    $t[] = "CREATE TABLE IF NOT EXISTS trk_positions (
        id $id, vehicle_id INT NOT NULL, ts INT NOT NULL, lat DOUBLE NOT NULL, lng DOUBLE NOT NULL,
        speed DOUBLE NOT NULL DEFAULT 0, heading INT NOT NULL DEFAULT 0, ign TINYINT NOT NULL DEFAULT 0,
        bat INT NOT NULL DEFAULT -1)$eng";
    $t[] = "CREATE TABLE IF NOT EXISTS trk_geofences (
        id $id, agency_id INT NOT NULL DEFAULT 0, name VARCHAR(120) NOT NULL, shape VARCHAR(10) NOT NULL DEFAULT 'circle',
        data TEXT NOT NULL, rule VARCHAR(10) NOT NULL DEFAULT 'both', active TINYINT NOT NULL DEFAULT 1,
        is_demo TINYINT NOT NULL DEFAULT 0, created INT NOT NULL DEFAULT 0)$eng";
    $t[] = "CREATE TABLE IF NOT EXISTS trk_gf_state (
        vehicle_id INT NOT NULL, geofence_id INT NOT NULL, inside TINYINT NOT NULL DEFAULT 0,
        PRIMARY KEY (vehicle_id, geofence_id))$eng";
    $t[] = "CREATE TABLE IF NOT EXISTS trk_alerts (
        id $id, vehicle_id INT NOT NULL, type VARCHAR(20) NOT NULL, severity VARCHAR(10) NOT NULL DEFAULT 'info',
        message VARCHAR(255) NOT NULL DEFAULT '', lat DOUBLE NOT NULL DEFAULT 0, lng DOUBLE NOT NULL DEFAULT 0,
        ts INT NOT NULL, ack_by VARCHAR(120) NOT NULL DEFAULT '', ack_ts INT NOT NULL DEFAULT 0)$eng";
    $t[] = "CREATE TABLE IF NOT EXISTS trk_audit (
        id $id, user_id INT NOT NULL DEFAULT 0, user_name VARCHAR(120) NOT NULL DEFAULT '',
        action VARCHAR(40) NOT NULL, detail VARCHAR(400) NOT NULL DEFAULT '', ip VARCHAR(45) NOT NULL DEFAULT '',
        ts INT NOT NULL)$eng";
    $t[] = "CREATE TABLE IF NOT EXISTS trk_attempts (
        id $id, k VARCHAR(120) NOT NULL, ts INT NOT NULL)$eng";

    foreach ($t as $sql) { $pdo->exec($sql); }

    // Indexes: MySQL has no IF NOT EXISTS, so ignore "already there".
    $idx = array(
        array('trk_positions', 'ix_pos_vt', 'vehicle_id, ts'),
        array('trk_alerts', 'ix_alert_ts', 'ts'),
        array('trk_alerts', 'ix_alert_v', 'vehicle_id, ts'),
        array('trk_audit', 'ix_audit_ts', 'ts'),
        array('trk_attempts', 'ix_att_k', 'k, ts'),
        array('trk_vehicles', 'ix_veh_ag', 'agency_id'),
        array('trk_sessions', 'ix_sess_u', 'user_id')
    );
    foreach ($idx as $i) {
        try { $pdo->exec('CREATE INDEX ' . $i[1] . ' ON ' . $i[0] . ' (' . $i[2] . ')'); } catch (Exception $e) { }
    }
    return true;
}
