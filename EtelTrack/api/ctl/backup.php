<?php
// ============================================================
// ETEL TRACK - backups: list, make, download, delete (national admins only) (Phase 7)
// ============================================================

require_once __DIR__ . '/../lib/schema.php';
require_once __DIR__ . '/../lib/backup.php';

function trk_backup_admin() {
    $u = trk_user('admin');
    if ((int)$u['agency_id'] !== 0) { fail('Backups are for the national administrators', 403); }
    return $u;
}

function act_backup_list($u) {
    $u = trk_backup_admin();
    trk_ensure_profile();
    $l = trk_backup_list();
    $ret = q_one("SELECT ts, detail FROM trk_audit WHERE action = 'retention' ORDER BY id DESC LIMIT 1");
    // "System check": did the every-minute job run, and when was the last good backup
    $cron = trk_state_get('cron_last');
    $bk = trk_state_get('backup_last');
    if ($bk === 0 && $l) { $bk = $l[0]['ts']; }   // backups made before this was saved
    $sys = array('cron_last' => $cron, 'cron_late' => (!$cron || time() - $cron > 300), 'backup_last' => $bk, 'backup_late' => (!$bk || time() - $bk > 36 * 3600));
    ok(array('system' => $sys, 'backups' => $l, 'encrypted_on' => trk_backup_key() !== '', 'keep' => (int)TRK_BACKUP_KEEP, 'positions_days' => (int)TRK_BACKUP_POSITIONS_DAYS,
        'last_ts' => $l ? $l[0]['ts'] : 0, 'stale' => (!$l || time() - $l[0]['ts'] > 36 * 3600),
        'retention' => array('positions' => defined('TRK_KEEP_DAYS') ? (int)TRK_KEEP_DAYS : 90, 'alerts' => (int)TRK_KEEP_ALERTS_DAYS,
            'audit' => (int)TRK_KEEP_AUDIT_DAYS, 'daily' => (int)TRK_KEEP_DAILY_DAYS, 'last_run' => $ret ? (int)$ret['ts'] : 0)));
}

function act_backup_run($u) {
    $u = trk_backup_admin();
    trk_ensure_profile();
    try { $r = trk_backup_run(); }
    catch (Exception $e) { error_log('[EtelTrack backup] ' . $e->getMessage()); fail('The backup failed: ' . $e->getMessage(), 500); }
    trk_audit($u, 'backup_run', $r['file']);
    ok(array('file' => $r['file'], 'size' => $r['size'], 'rows' => $r['rows']));
}

function trk_backup_name() {
    $n = (string)arg('name', '');
    if (!preg_match('/^etel-track-\d{8}-\d{6}-[a-f0-9]{6}\.etkbak(\.enc)?$/', $n) || !is_file(trk_backup_dir() . '/' . $n)) { fail('Backup not found', 404); }
    return $n;
}

// The file itself (the page asks with the sign-in header and saves the answer).
function act_backup_download($u) {
    $u = trk_backup_admin();
    $n = trk_backup_name();
    trk_audit($u, 'backup_download', $n);
    header('Content-Type: application/octet-stream');
    header('Content-Disposition: attachment; filename="' . $n . '"');
    header('Content-Length: ' . filesize(trk_backup_dir() . '/' . $n));
    readfile(trk_backup_dir() . '/' . $n);
    exit;
}

function act_backup_delete($u) {
    $u = trk_backup_admin();
    $n = trk_backup_name();
    @unlink(trk_backup_dir() . '/' . $n);
    trk_audit($u, 'backup_delete', $n);
    ok(true);
}
