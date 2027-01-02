<?php
// ETEL AI - how long chats are kept. Setting "keep_days" (90). Cleaned at most once a day, when someone uses
// ETEL AI (the server has no timer). Saved facts stay until the member deletes them. ASCII only.
require_once __DIR__ . '/settings.php';

function etelai_keep_days($pdo) { return max(7, etelai_setting_int($pdo, 'keep_days', 90)); }

function etelai_keep_cleanup($pdo) {
    try {
        $today = date('Y-m-d');
        if (etelai_setting_get($pdo, 'cleaned_on') === $today) { return; }
        etelai_setting_set($pdo, 'cleaned_on', $today);
        $old = 'DATE_SUB(NOW(), INTERVAL ' . (int) etelai_keep_days($pdo) . ' DAY)';
        foreach (array('messages' => 'created_at', 'conversations' => 'updated_at', 'cards' => 'created_at') as $t => $col) {
            try { $pdo->exec('DELETE FROM `' . DB_PREFIX . 'etelai_' . $t . "` WHERE $col < $old"); }
            catch (PDOException $e) { /* the table is not made yet */ }
        }
    } catch (Exception $e) { error_log('[ETEL AI] clean-up: ' . $e->getMessage()); }
}
