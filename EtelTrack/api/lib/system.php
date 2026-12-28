<?php
// ============================================================
// ETEL TRACK - "System check": real times only. 0 = never happened.
// ============================================================

require_once __DIR__ . '/schema.php';
require_once __DIR__ . '/backup.php';

function trk_system_check($backups = null) {
    $cron = trk_state_get('cron_last');
    $bk = trk_state_get('backup_last');
    if ($bk === 0) {   // backups made before the time was saved
        if ($backups === null) { $backups = trk_backup_list(); }
        if ($backups) { $bk = (int)$backups[0]['ts']; }
    }
    $fail = (int)q_val("SELECT COUNT(*) FROM trk_outbox WHERE sent_ts = 0 AND err <> '' AND ts > ?", array(time() - 3600));
    return array('cron_last' => $cron, 'cron_late' => (!$cron || time() - $cron > 300), 'msg_failing' => $fail,
        'backup_last' => $bk, 'backup_late' => (!$bk || time() - $bk > 36 * 3600));
}
