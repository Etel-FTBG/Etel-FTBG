<?php
// ============================================================
// ETEL TRACK - backups and data retention (Phase 7)
// A backup is one file: gzip of JSON lines (one line per table row), optionally encrypted (AES-256-GCM)
// when TRK_BACKUP_KEY is set. It works the same on MySQL and SQLite. Restore: php api/restore.php FILE --yes
// ============================================================

function trk_backup_tables() {
    return array('trk_agencies', 'trk_users', 'trk_vehicles', 'trk_drivers', 'trk_documents', 'trk_geofences', 'trk_gf_state', 'trk_alerts',
        'trk_audit', 'trk_notify', 'trk_maint', 'trk_daily', 'trk_shares', 'trk_apikeys', 'trk_hooks', 'trk_positions', 'trk_sens');
}

function trk_backup_dir() {
    $d = (TRK_DRIVER === 'sqlite') ? dirname(TRK_SQLITE) . '/backups' : dirname(__DIR__) . '/data/backups';
    if (!is_dir($d)) { @mkdir($d, 0750, true); }
    if (is_dir($d) && !file_exists($d . '/.htaccess')) { @file_put_contents($d . '/.htaccess', "Require all denied\n"); @file_put_contents($d . '/index.html', ''); }
    return $d;
}

function trk_backup_key() { return (defined('TRK_BACKUP_KEY') && strlen(TRK_BACKUP_KEY) >= 16) ? TRK_BACKUP_KEY : ''; }

function trk_backup_clean_value($v) {
    if (is_string($v) && !preg_match('//u', $v)) { return array('$b64' => base64_encode($v)); }   // binary: keep it safe in JSON
    return $v;
}

// Writes the gzip of JSON lines. Returns array(rows per table).
function trk_backup_write_gz($path) {
    $gz = gzopen($path, 'wb6');
    if (!$gz) { throw new Exception('cannot write the backup file'); }
    $pdo = db();
    $now = time();
    $counts = array();
    gzwrite($gz, json_encode(array('etel_track_backup' => 1, 'created' => $now, 'driver' => TRK_DRIVER, 'app' => TRK_VER)) . "\n");
    $unbuf = (TRK_DRIVER === 'mysql' && defined('PDO::MYSQL_ATTR_USE_BUFFERED_QUERY'));
    if ($unbuf) { $pdo->setAttribute(PDO::MYSQL_ATTR_USE_BUFFERED_QUERY, false); }
    foreach (trk_backup_tables() as $t) {
        $where = '';
        $args = array();
        if ($t === 'trk_positions' || $t === 'trk_sens') { $where = ' WHERE ts >= ?'; $args[] = $now - max(1, (int)TRK_BACKUP_POSITIONS_DAYS) * 86400; }
        try { $st = $pdo->prepare('SELECT * FROM ' . $t . $where); $st->execute($args); } catch (Exception $e) { continue; }   // table not made yet
        $n = 0;
        while ($row = $st->fetch(PDO::FETCH_ASSOC)) {
            foreach ($row as $k => $v) { $row[$k] = trk_backup_clean_value($v); }
            gzwrite($gz, json_encode(array('t' => $t, 'r' => $row)) . "\n");
            $n++;
        }
        $st->closeCursor();
        $counts[$t] = $n;
    }
    if ($unbuf) { $pdo->setAttribute(PDO::MYSQL_ATTR_USE_BUFFERED_QUERY, true); }
    gzwrite($gz, json_encode(array('end' => true, 'counts' => $counts)) . "\n");
    gzclose($gz);
    return $counts;
}

// AES-256-GCM in 1 MB pieces (so a big backup does not need big memory). Each piece: length, iv, tag, ciphertext.
function trk_backup_encrypt($src, $dst, $pass) {
    $salt = random_bytes(16);
    $key = hash_pbkdf2('sha256', $pass, $salt, 100000, 32, true);
    $in = fopen($src, 'rb'); $out = fopen($dst, 'wb');
    fwrite($out, "ETKENC1\n" . $salt);
    $i = 0;
    while (!feof($in)) {
        $chunk = fread($in, 1048576);
        if ($chunk === '' || $chunk === false) { break; }
        trk_backup_enc_piece($out, $key, $chunk, $i++);
    }
    trk_backup_enc_piece($out, $key, 'ETK-END', $i);
    fclose($in); fclose($out);
}
function trk_backup_enc_piece($out, $key, $plain, $i) {
    $iv = random_bytes(12); $tag = '';
    $ct = openssl_encrypt($plain, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag, pack('N', $i), 16);
    fwrite($out, pack('N', strlen($ct)) . $iv . $tag . $ct);
}
// Returns true when the whole file decrypted and ended properly.
function trk_backup_decrypt($src, $dst, $pass) {
    $in = fopen($src, 'rb'); $out = fopen($dst, 'wb');
    if (fread($in, 8) !== "ETKENC1\n") { return false; }
    $salt = fread($in, 16);
    $key = hash_pbkdf2('sha256', $pass, $salt, 100000, 32, true);
    $i = 0; $ended = false;
    while (true) {
        $h = fread($in, 4);
        if ($h === false || strlen($h) < 4) { break; }
        $len = (int)unpack('N', $h)[1];
        $iv = fread($in, 12); $tag = fread($in, 16); $ct = $len > 0 ? fread($in, $len) : '';
        if (strlen($iv) !== 12 || strlen($tag) !== 16 || strlen($ct) !== $len) { return false; }
        $pt = openssl_decrypt($ct, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag, pack('N', $i++));
        if ($pt === false) { return false; }   // wrong key or damaged file
        if ($pt === 'ETK-END') { $ended = true; break; }
        fwrite($out, $pt);
    }
    fclose($in); fclose($out);
    return $ended;
}

// Makes one backup file now. Returns array(file, size, rows).
function trk_backup_run() {
    $dir = trk_backup_dir();
    if (!is_dir($dir) || !is_writable($dir)) { throw new Exception('the backup folder cannot be written'); }
    if (function_exists('disk_free_space')) { $f = @disk_free_space($dir); if ($f !== false && $f < 20 * 1048576) { throw new Exception('not enough free disk space'); } }
    @set_time_limit(300);
    $base = 'etel-track-' . date('Ymd-His') . '-' . bin2hex(random_bytes(3)) . '.etkbak';
    $tmp = $dir . '/' . $base . '.tmp';
    $counts = trk_backup_write_gz($tmp);
    $final = $dir . '/' . $base;
    if (trk_backup_key() !== '') { trk_backup_encrypt($tmp, $final . '.enc', trk_backup_key()); @unlink($tmp); $final .= '.enc'; }
    else { rename($tmp, $final); }
    @chmod($final, 0640);
    trk_backup_prune((int)TRK_BACKUP_KEEP);
    require_once __DIR__ . '/schema.php';
    trk_state_set('backup_last', time());
    return array('file' => basename($final), 'size' => filesize($final), 'rows' => array_sum($counts), 'tables' => $counts);
}

function trk_backup_list() {
    $o = array();
    foreach ((array)@glob(trk_backup_dir() . '/etel-track-*.etkbak*') as $f) {
        $n = basename($f);
        if (!preg_match('/^etel-track-\d{8}-\d{6}-[a-f0-9]{6}\.etkbak(\.enc)?$/', $n)) { continue; }
        $o[] = array('name' => $n, 'size' => (int)filesize($f), 'ts' => (int)filemtime($f), 'encrypted' => substr($n, -4) === '.enc');
    }
    usort($o, function ($a, $b) { return $b['ts'] - $a['ts'] ?: strcmp($b['name'], $a['name']); });
    return $o;
}

function trk_backup_prune($keep) {
    $l = trk_backup_list();
    for ($i = max(1, $keep); $i < count($l); $i++) { @unlink(trk_backup_dir() . '/' . $l[$i]['name']); }
}

// Gives the path of a plain gzip to read (decrypts to a temp file when needed). Returns array(path, isTemp, error).
function trk_backup_plain_path($file, $pass) {
    $h = fopen($file, 'rb'); $m = fread($h, 8); fclose($h);
    if ($m === "ETKENC1\n") {
        if ($pass === '') { return array('', false, 'This backup is encrypted: set TRK_BACKUP_KEY in api/config.php to the key it was made with'); }
        $tmp = tempnam(sys_get_temp_dir(), 'etkdec');
        if (!trk_backup_decrypt($file, $tmp, $pass)) { @unlink($tmp); return array('', false, 'Cannot decrypt: wrong key, or the file is damaged'); }
        return array($tmp, true, '');
    }
    return array($file, false, '');
}

// Reads the gzip and checks it is whole. Returns array(ok, message, counts).
function trk_backup_check($gzPath) {
    $gz = @gzopen($gzPath, 'rb');
    if (!$gz) { return array(false, 'Not a backup file', array()); }
    $first = gzgets($gz);
    $h = $first ? json_decode($first, true) : null;
    if (!is_array($h) || empty($h['etel_track_backup'])) { gzclose($gz); return array(false, 'Not an Etel Track backup file', array()); }
    $seen = array(); $end = null;
    while (($line = gzgets($gz)) !== false) {
        $j = json_decode($line, true);
        if (!is_array($j)) { gzclose($gz); return array(false, 'The backup file is damaged', array()); }
        if (isset($j['t'])) { $seen[$j['t']] = isset($seen[$j['t']]) ? $seen[$j['t']] + 1 : 1; }
        elseif (!empty($j['end'])) { $end = $j['counts']; }
    }
    gzclose($gz);
    if ($end === null) { return array(false, 'The backup file is cut short (no end mark)', array()); }
    foreach ($end as $t => $n) { if ((int)$n !== (isset($seen[$t]) ? $seen[$t] : 0)) { return array(false, 'The backup file is damaged (row count of ' . $t . ' is wrong)', array()); } }
    return array(true, '', $end);
}

function trk_table_columns($t) {
    $cols = array();
    if (TRK_DRIVER === 'sqlite') { foreach (q_all('PRAGMA table_info(' . $t . ')') as $c) { $cols[] = $c['name']; } }
    else { foreach (q_all('SHOW COLUMNS FROM ' . $t) as $c) { $cols[] = $c['Field']; } }
    return $cols;
}

// Puts a backup back. It REPLACES the data of every table in the backup. Sessions are kept. Returns array(ok, message, counts).
function trk_backup_restore($file, $pass) {
    $p = trk_backup_plain_path($file, $pass);
    if ($p[2] !== '') { return array(false, $p[2], array()); }
    $c = trk_backup_check($p[0]);
    if (!$c[0]) { if ($p[1]) { @unlink($p[0]); } return $c; }
    require_once __DIR__ . '/schema.php';
    trk_migrate();
    $pdo = db();
    $gz = gzopen($p[0], 'rb'); gzgets($gz);
    $cur = ''; $cols = array(); $st = null; $batch = 0; $done = array();
    $begin = function () use ($pdo) { try { $pdo->beginTransaction(); } catch (Exception $e) { } };
    $commit = function () use ($pdo) { try { if ($pdo->inTransaction()) { $pdo->commit(); } } catch (Exception $e) { } };
    $begin();
    while (($line = gzgets($gz)) !== false) {
        $j = json_decode($line, true);
        if (isset($j['t'])) {
            if ($j['t'] !== $cur) {
                $commit(); $begin();
                $cur = $j['t'];
                if (!in_array($cur, trk_backup_tables(), true)) { $cur = ''; continue; }   // only our own tables
                $pdo->exec('DELETE FROM ' . $cur);
                $cols = trk_table_columns($cur); $st = null; $done[$cur] = 0;
            }
            if ($cur === '') { continue; }
            $row = array();
            foreach ($j['r'] as $k => $v) {
                if (!in_array($k, $cols, true)) { continue; }   // a column this version does not have
                $row[$k] = (is_array($v) && isset($v['$b64'])) ? base64_decode($v['$b64']) : $v;
            }
            if (!$row) { continue; }
            $sql = 'INSERT INTO ' . $cur . ' (' . implode(',', array_keys($row)) . ') VALUES (' . implode(',', array_fill(0, count($row), '?')) . ')';
            q($sql, array_values($row));
            $done[$cur]++;
        }
    }
    $commit();
    gzclose($gz);
    if ($p[1]) { @unlink($p[0]); }
    return array(true, '', $done);
}

// ---------------- retention: old data is deleted by a clear rule ----------------

function trk_retention_run() {
    $now = time(); $o = array();
    $rules = array(
        array('trk_positions', 'ts', defined('TRK_KEEP_DAYS') ? (int)TRK_KEEP_DAYS : 90, 7),
        array('trk_sens', 'ts', defined('TRK_KEEP_DAYS') ? (int)TRK_KEEP_DAYS : 90, 7),
        array('trk_alerts', 'ts', (int)TRK_KEEP_ALERTS_DAYS, 30),
        array('trk_audit', 'ts', (int)TRK_KEEP_AUDIT_DAYS, 180),
        array('trk_daily', 'computed', (int)TRK_KEEP_DAILY_DAYS, 30)
    );
    foreach ($rules as $r) {
        if ($r[2] < $r[3]) { continue; }   // a too small number in the config is ignored (protects the data)
        try { $n = q('DELETE FROM ' . $r[0] . ' WHERE ' . $r[1] . ' < ?', array($now - $r[2] * 86400))->rowCount(); if ($n > 0) { $o[$r[0]] = $n; } } catch (Exception $e) { }
    }
    try { q('DELETE FROM trk_sessions WHERE expires < ?', array($now)); q('DELETE FROM trk_login2 WHERE expires < ?', array($now));
        q('DELETE FROM trk_attempts WHERE ts < ?', array($now - 86400)); q('DELETE FROM trk_shares WHERE expires < ?', array($now - 30 * 86400));
        q('DELETE FROM trk_outbox WHERE ts < ?', array($now - 14 * 86400)); } catch (Exception $e) { }
    if ($o) { trk_audit(null, 'retention', json_encode($o)); }
    return $o;
}

// Run by the cron job every minute; does something only about once a day (night time). $force = tests.
function trk_daily_maintenance($force) {
    $out = array();
    $dir = trk_backup_dir();
    $h = (int)date('G');
    $l = trk_backup_list();
    $last = $l ? $l[0]['ts'] : 0;
    $fail = $dir . '/.last_fail';
    $failAge = file_exists($fail) ? time() - (int)@filemtime($fail) : 999999;
    if ($force || ($h >= 2 && $h < 6 && time() - $last > 20 * 3600 && $failAge > 3600)) {
        try { $r = trk_backup_run(); $out[] = 'backup made: ' . $r['file'] . ' (' . $r['rows'] . ' rows)'; @unlink($fail); }
        catch (Exception $e) { @touch($fail); error_log('[EtelTrack backup] ' . $e->getMessage()); $out[] = 'backup FAILED'; }
    }
    $stamp = $dir . '/.retention';
    $age = file_exists($stamp) ? time() - (int)@filemtime($stamp) : 999999;
    if ($force || ($h >= 3 && $h < 7 && $age > 20 * 3600)) {
        $r = trk_retention_run(); @touch($stamp);
        $out[] = 'retention: ' . ($r ? json_encode($r) : 'nothing to delete');
    }
    return $out;
}
