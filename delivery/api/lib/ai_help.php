<?php
// ETEL AI - "send this to a person". The text comes from the card the member read, could change, and pressed Send on.
// Same ticket rules as the Help page (lib/sup_core.php). ASCII only.
require_once __DIR__ . '/sup_core.php';
require_once __DIR__ . '/sup_notify.php';

function etel_ai_help_send($pdo, $u, $a) {
    $s = function ($k) use ($a) { return isset($a[$k]) && is_string($a[$k]) ? $a[$k] : ''; };
    try {
        $t = sup_create($pdo, $u, 'ai', $s('category'), $s('subject'), $s('body'), 'from ' . ($s('about') !== '' ? $s('about') : 'ETEL AI'), $s('lang'));
    } catch (PDOException $e) {
        error_log('[ETEL AI] help: ' . $e->getMessage());
        fail('The Help desk could not save it just now.', 500);
    } catch (Exception $e) {
        fail($e->getMessage(), 400);
    }
    return array('ref' => $t['ref']);
}
