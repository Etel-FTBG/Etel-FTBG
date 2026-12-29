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

    // Profiles (Phase 1): drivers, documents. Photos are small data-URLs (resized in the browser).
    $blob = $sqlite ? 'TEXT' : 'MEDIUMTEXT';
    $t[] = "CREATE TABLE IF NOT EXISTS trk_drivers (
        id $id, agency_id INT NOT NULL DEFAULT 0, name VARCHAR(120) NOT NULL, phone VARCHAR(30) NOT NULL DEFAULT '',
        etel_id VARCHAR(40) NOT NULL DEFAULT '', national_id VARCHAR(40) NOT NULL DEFAULT '',
        license_no VARCHAR(40) NOT NULL DEFAULT '', license_class VARCHAR(20) NOT NULL DEFAULT '', license_expiry INT NOT NULL DEFAULT 0,
        emergency_name VARCHAR(120) NOT NULL DEFAULT '', emergency_phone VARCHAR(30) NOT NULL DEFAULT '',
        address VARCHAR(160) NOT NULL DEFAULT '', notes VARCHAR(400) NOT NULL DEFAULT '', photo $blob NULL,
        active TINYINT NOT NULL DEFAULT 1, is_demo TINYINT NOT NULL DEFAULT 0, created INT NOT NULL DEFAULT 0)$eng";
    $t[] = "CREATE TABLE IF NOT EXISTS trk_documents (
        id $id, owner_type VARCHAR(10) NOT NULL, owner_id INT NOT NULL, doc_type VARCHAR(30) NOT NULL,
        number VARCHAR(60) NOT NULL DEFAULT '', issued INT NOT NULL DEFAULT 0, expiry INT NOT NULL DEFAULT 0,
        note VARCHAR(200) NOT NULL DEFAULT '', created INT NOT NULL DEFAULT 0)$eng";

    // Notifications (Phase 3): what each person wants to receive, and the queue of messages to send.
    $t[] = "CREATE TABLE IF NOT EXISTS trk_notify (
        user_id INT NOT NULL PRIMARY KEY, mail_on TINYINT NOT NULL DEFAULT 0, tg_on TINYINT NOT NULL DEFAULT 0,
        min_sev VARCHAR(10) NOT NULL DEFAULT 'warning', report_on TINYINT NOT NULL DEFAULT 0,
        tg_chat VARCHAR(40) NOT NULL DEFAULT '', tg_code VARCHAR(20) NOT NULL DEFAULT '', tg_code_ts INT NOT NULL DEFAULT 0,
        last_report INT NOT NULL DEFAULT 0)$eng";
    $t[] = "CREATE TABLE IF NOT EXISTS trk_outbox (
        id $id, user_id INT NOT NULL, channel VARCHAR(10) NOT NULL, dest VARCHAR(190) NOT NULL,
        subject VARCHAR(190) NOT NULL DEFAULT '', body TEXT NOT NULL, ts INT NOT NULL,
        tries INT NOT NULL DEFAULT 0, sent_ts INT NOT NULL DEFAULT 0, err VARCHAR(160) NOT NULL DEFAULT '')$eng";
    // Small facts the system keeps about itself (when the worker and the backup last ran)
    $t[] = "CREATE TABLE IF NOT EXISTS trk_state (k VARCHAR(40) NOT NULL PRIMARY KEY, v INT NOT NULL DEFAULT 0)$eng";

    // Fleet care (Phase 4): service reminders and the daily numbers behind trips and driver score.
    $t[] = "CREATE TABLE IF NOT EXISTS trk_maint (
        id $id, vehicle_id INT NOT NULL, title VARCHAR(80) NOT NULL, every_km INT NOT NULL DEFAULT 0, every_days INT NOT NULL DEFAULT 0,
        last_odo DOUBLE NOT NULL DEFAULT 0, last_ts INT NOT NULL DEFAULT 0, note VARCHAR(200) NOT NULL DEFAULT '',
        alerted TINYINT NOT NULL DEFAULT 0, created INT NOT NULL DEFAULT 0)$eng";
    $t[] = "CREATE TABLE IF NOT EXISTS trk_daily (
        vehicle_id INT NOT NULL, day INT NOT NULL, driver_id INT NOT NULL DEFAULT 0, km DOUBLE NOT NULL DEFAULT 0,
        moving_sec INT NOT NULL DEFAULT 0, max_speed DOUBLE NOT NULL DEFAULT 0, over_sec INT NOT NULL DEFAULT 0, over20_sec INT NOT NULL DEFAULT 0,
        brakes INT NOT NULL DEFAULT 0, accels INT NOT NULL DEFAULT 0, trips INT NOT NULL DEFAULT 0,
        final TINYINT NOT NULL DEFAULT 0, computed INT NOT NULL DEFAULT 0, PRIMARY KEY (vehicle_id, day))$eng";

    // Sensors (Phase 5): history of fuel, temperature, external power and door readings
    $t[] = "CREATE TABLE IF NOT EXISTS trk_sens (
        vehicle_id INT NOT NULL, ts INT NOT NULL, k VARCHAR(12) NOT NULL, v DOUBLE NOT NULL DEFAULT 0)$eng";

    // Connect (Phase 6): share-location links, API keys, webhooks
    $t[] = "CREATE TABLE IF NOT EXISTS trk_shares (
        id $id, token_hash VARCHAR(64) NOT NULL, vehicle_id INT NOT NULL, label VARCHAR(80) NOT NULL DEFAULT '',
        created_by INT NOT NULL DEFAULT 0, created INT NOT NULL, expires INT NOT NULL, revoked TINYINT NOT NULL DEFAULT 0,
        views INT NOT NULL DEFAULT 0, last_view INT NOT NULL DEFAULT 0, UNIQUE (token_hash))$eng";
    $t[] = "CREATE TABLE IF NOT EXISTS trk_apikeys (
        id $id, name VARCHAR(80) NOT NULL, key_hash VARCHAR(64) NOT NULL, hint VARCHAR(12) NOT NULL DEFAULT '',
        agency_id INT NOT NULL DEFAULT 0, created_by INT NOT NULL DEFAULT 0, created INT NOT NULL, last_ts INT NOT NULL DEFAULT 0,
        UNIQUE (key_hash))$eng";
    $t[] = "CREATE TABLE IF NOT EXISTS trk_hooks (
        id $id, name VARCHAR(80) NOT NULL, url VARCHAR(250) NOT NULL, secret VARCHAR(80) NOT NULL, agency_id INT NOT NULL DEFAULT 0,
        types VARCHAR(160) NOT NULL DEFAULT '', min_sev VARCHAR(10) NOT NULL DEFAULT 'all', active TINYINT NOT NULL DEFAULT 1,
        created INT NOT NULL, last_ts INT NOT NULL DEFAULT 0, last_code INT NOT NULL DEFAULT 0, fails INT NOT NULL DEFAULT 0)$eng";

    // Hardening (Phase 7): two-step login tickets (a person who passed the password but not yet the code)
    $t[] = "CREATE TABLE IF NOT EXISTS trk_login2 (
        id $id, user_id INT NOT NULL, ticket_hash VARCHAR(64) NOT NULL, expires INT NOT NULL, tries INT NOT NULL DEFAULT 0,
        UNIQUE (ticket_hash))$eng";

    foreach ($t as $sql) { $pdo->exec($sql); }

    // New columns on vehicles (MySQL has no IF NOT EXISTS for columns, so ignore "already there").
    $cols = array(
        'driver_id INT NOT NULL DEFAULT 0', "make VARCHAR(40) NOT NULL DEFAULT ''", "model VARCHAR(40) NOT NULL DEFAULT ''",
        'year INT NOT NULL DEFAULT 0', "color VARCHAR(30) NOT NULL DEFAULT ''", "vin VARCHAR(30) NOT NULL DEFAULT ''",
        "fuel VARCHAR(12) NOT NULL DEFAULT ''", 'seats INT NOT NULL DEFAULT 0', "photo $blob NULL"
    );
    foreach ($cols as $c) {
        try { $pdo->exec('ALTER TABLE trk_vehicles ADD COLUMN ' . $c); } catch (Exception $e) { }
    }
    // Phase 4: odometer (km driven since tracking began, kept by the intake) and "already reminded" marks on papers
    try { $pdo->exec('ALTER TABLE trk_vehicles ADD COLUMN odo_km DOUBLE NOT NULL DEFAULT 0'); } catch (Exception $e) { }
    try { $pdo->exec('ALTER TABLE trk_documents ADD COLUMN alerted TINYINT NOT NULL DEFAULT 0'); } catch (Exception $e) { }
    // Phase 5: tracker ID (IMEI) for other brands through Traccar, temperature limit, latest sensor values
    try { $pdo->exec("ALTER TABLE trk_vehicles ADD COLUMN imei VARCHAR(40) NOT NULL DEFAULT ''"); } catch (Exception $e) { }
    try { $pdo->exec('ALTER TABLE trk_vehicles ADD COLUMN temp_max INT NOT NULL DEFAULT 0'); } catch (Exception $e) { }
    try { $pdo->exec('ALTER TABLE trk_vehicles ADD COLUMN sens_json TEXT NULL'); } catch (Exception $e) { }
    // Phase 7: two-step login (authenticator app) and what each session was made by
    try { $pdo->exec("ALTER TABLE trk_users ADD COLUMN totp_secret VARCHAR(64) NOT NULL DEFAULT ''"); } catch (Exception $e) { }
    try { $pdo->exec('ALTER TABLE trk_users ADD COLUMN totp_on TINYINT NOT NULL DEFAULT 0'); } catch (Exception $e) { }
    try { $pdo->exec('ALTER TABLE trk_users ADD COLUMN totp_last INT NOT NULL DEFAULT 0'); } catch (Exception $e) { }
    try { $pdo->exec('ALTER TABLE trk_users ADD COLUMN totp_rec TEXT NULL'); } catch (Exception $e) { }
    try { $pdo->exec("ALTER TABLE trk_sessions ADD COLUMN via VARCHAR(8) NOT NULL DEFAULT 'pw'"); } catch (Exception $e) { }
    try { $pdo->exec("ALTER TABLE trk_sessions ADD COLUMN ip VARCHAR(45) NOT NULL DEFAULT ''"); } catch (Exception $e) { }
    try { $pdo->exec("ALTER TABLE trk_sessions ADD COLUMN ua VARCHAR(120) NOT NULL DEFAULT ''"); } catch (Exception $e) { }
    // Phase 2: the EtelID a person signs in with
    try { $pdo->exec("ALTER TABLE trk_users ADD COLUMN etel_id VARCHAR(40) NOT NULL DEFAULT ''"); } catch (Exception $e) { }

    // Alert queue: how urgent a message is (3 = emergency) and which worker holds it
    try { $pdo->exec('ALTER TABLE trk_outbox ADD COLUMN sev INT NOT NULL DEFAULT 1'); } catch (Exception $e) { }
    try { $pdo->exec('ALTER TABLE trk_outbox ADD COLUMN claim_ts INT NOT NULL DEFAULT 0'); } catch (Exception $e) { }

    // Zones for chosen vehicle types ('' = every vehicle)
    try { $pdo->exec("ALTER TABLE trk_geofences ADD COLUMN vtypes VARCHAR(100) NOT NULL DEFAULT ''"); } catch (Exception $e) { }

    // Since when the vehicle has been moving / standing / parked (0 = not known)
    try { $pdo->exec('ALTER TABLE trk_vehicles ADD COLUMN state_ts INT NOT NULL DEFAULT 0'); } catch (Exception $e) { }

    // Alarms: warn again when a vehicle stays out of a zone; engine start / stop per vehicle. All off until switched on.
    foreach (array('trk_geofences ADD COLUMN escalate_min INT NOT NULL DEFAULT 0', 'trk_gf_state ADD COLUMN out_since INT NOT NULL DEFAULT 0',
        'trk_gf_state ADD COLUMN out_level INT NOT NULL DEFAULT 0', 'trk_gf_state ADD COLUMN alert_id INT NOT NULL DEFAULT 0',
        'trk_vehicles ADD COLUMN engine_alarm INT NOT NULL DEFAULT 0', 'trk_vehicles ADD COLUMN engine_from INT NOT NULL DEFAULT 20',
        'trk_vehicles ADD COLUMN engine_to INT NOT NULL DEFAULT 6') as $c) {
        try { $pdo->exec('ALTER TABLE ' . $c); } catch (Exception $e) { }
    }

    // Indexes: MySQL has no IF NOT EXISTS, so ignore "already there".
    $idx = array(
        array('trk_positions', 'ix_pos_vt', 'vehicle_id, ts'),
        array('trk_alerts', 'ix_alert_ts', 'ts'),
        array('trk_documents', 'ix_doc_o', 'owner_type, owner_id'),
        array('trk_drivers', 'ix_drv_ag', 'agency_id'),
        array('trk_alerts', 'ix_alert_v', 'vehicle_id, ts'),
        array('trk_audit', 'ix_audit_ts', 'ts'),
        array('trk_attempts', 'ix_att_k', 'k, ts'),
        array('trk_vehicles', 'ix_veh_ag', 'agency_id'),
        array('trk_sessions', 'ix_sess_u', 'user_id'),
        array('trk_outbox', 'ix_out_q', 'sent_ts, tries'),
        array('trk_outbox', 'ix_out_u', 'user_id, ts'),
        array('trk_maint', 'ix_maint_v', 'vehicle_id'),
        array('trk_daily', 'ix_daily_d', 'driver_id, day'),
        array('trk_sens', 'ix_sens_v', 'vehicle_id, ts'),
        array('trk_shares', 'ix_share_v', 'vehicle_id')
    );
    foreach ($idx as $i) {
        try { $pdo->exec('CREATE INDEX ' . $i[1] . ' ON ' . $i[0] . ' (' . $i[2] . ')'); } catch (Exception $e) { }
    }
    return true;
}

// Times the system keeps about itself. 0 = never.
function trk_state_get($k) { trk_ensure_profile(); return (int)q_val('SELECT v FROM trk_state WHERE k = ?', array($k)); }
function trk_state_set($k, $v) {
    trk_ensure_profile();
    if (q_val('SELECT COUNT(*) FROM trk_state WHERE k = ?', array($k))) { q('UPDATE trk_state SET v = ? WHERE k = ?', array((int)$v, $k)); return; }
    try { q('INSERT INTO trk_state (k, v) VALUES (?,?)', array($k, (int)$v)); } catch (Exception $e) { q('UPDATE trk_state SET v = ? WHERE k = ?', array((int)$v, $k)); }
}

// Called before any profile action. Old installs (made before Phase 1) get the new tables and columns once.
function trk_ensure_profile() {
    static $done = false;
    if ($done) { return; }
    $done = true;
    try {
        q_val('SELECT COUNT(*) FROM trk_drivers');
        q_val('SELECT driver_id FROM trk_vehicles LIMIT 1');
        q_val('SELECT etel_id FROM trk_users LIMIT 1');
        q_val('SELECT COUNT(*) FROM trk_outbox');
        q_val('SELECT COUNT(*) FROM trk_notify');
        q_val('SELECT COUNT(*) FROM trk_maint');
        q_val('SELECT COUNT(*) FROM trk_daily');
        q_val('SELECT odo_km FROM trk_vehicles LIMIT 1');
        q_val('SELECT alerted FROM trk_documents LIMIT 1');
        q_val('SELECT COUNT(*) FROM trk_sens');
        q_val('SELECT COUNT(*) FROM trk_shares');
        q_val('SELECT COUNT(*) FROM trk_login2');
        q_val('SELECT totp_secret, totp_on, totp_last, totp_rec FROM trk_users LIMIT 1');
        q_val('SELECT via, ip, ua FROM trk_sessions LIMIT 1');
        q_val('SELECT COUNT(*) FROM trk_apikeys');
        q_val('SELECT COUNT(*) FROM trk_hooks');
        q_val('SELECT imei, temp_max, sens_json FROM trk_vehicles LIMIT 1');
        q_val('SELECT sev, claim_ts FROM trk_outbox LIMIT 1');
        q_val('SELECT COUNT(*) FROM trk_state');
        q_val('SELECT vtypes FROM trk_geofences LIMIT 1');
        q_val('SELECT state_ts FROM trk_vehicles LIMIT 1');
        q_val('SELECT escalate_min FROM trk_geofences LIMIT 1');
        q_val('SELECT out_since, out_level, alert_id FROM trk_gf_state LIMIT 1');
        q_val('SELECT engine_alarm, engine_from, engine_to FROM trk_vehicles LIMIT 1');
    } catch (Exception $e) {
        trk_migrate();
    }
}
