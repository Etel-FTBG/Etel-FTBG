<?php
// ============================================================
// ETEL TRACK - RESTORE a backup (command line only).
//   php api/restore.php /path/to/etel-track-20261220-020000-abc123.etkbak --yes
// This REPLACES the data of all Etel Track tables with the backup. People who are signed in stay signed in.
// An encrypted backup (.enc) needs the same TRK_BACKUP_KEY in api/config.php as when it was made.
// ============================================================

if (php_sapi_name() !== 'cli') { http_response_code(403); echo "Command line only\n"; exit; }
require_once __DIR__ . '/lib/core.php';
require_once __DIR__ . '/lib/schema.php';
require_once __DIR__ . '/lib/backup.php';

$file = isset($argv[1]) ? $argv[1] : '';
if ($file === '' || !is_file($file)) { echo "Usage: php api/restore.php BACKUPFILE --yes\n"; exit(1); }
if (!in_array('--yes', $argv, true)) { echo "This REPLACES the current data with the backup. Add --yes to go on.\n"; exit(1); }
try {
    $r = trk_backup_restore($file, trk_backup_key());
} catch (Exception $e) {
    echo "Restore FAILED: " . $e->getMessage() . "\n"; exit(2);
}
if (!$r[0]) { echo "Restore refused: " . $r[1] . "\n"; exit(2); }
echo "Restored. Rows per table:\n";
foreach ($r[2] as $t => $n) { echo '  ' . $t . ': ' . $n . "\n"; }
