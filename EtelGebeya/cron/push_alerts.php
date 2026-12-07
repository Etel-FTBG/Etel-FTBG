<?php
/**
 * Phone alerts for the admin (every 5 minutes).
 *
 * Run via cPanel Cron Jobs, every 5 minutes:
 *   php /home/USER/public_html/EtelGebeya/cron/push_alerts.php
 *
 * For each person who turned on phone alerts: if a critical item (open dispute, order waiting
 * more than 1 day, Test period ON) or a new payout or seller request is waiting and not yet
 * pushed, send an empty push. The phone then asks the server what to show.
 * Safe to run more often or twice: an item is marked sent only after a phone was reached.
 */
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/api/config.php';
while (ob_get_level() > 0) ob_end_clean();
require dirname(__DIR__) . '/api/staff_demo.php';
require dirname(__DIR__) . '/api/notifications.php';
require dirname(__DIR__) . '/api/push.php';

$pdo = db();
if (!$pdo) { fwrite(STDERR, "[push_alerts] Database not connected -- aborting.\n"); exit(1); }
$subject = defined('SITE_URL') ? SITE_URL : 'https://etel.et';
$n = eg_push_tick($pdo, function ($ep) use ($pdo, $subject) { return eg_push_tickle($pdo, $ep, $subject); });
echo "[push_alerts] people buzzed: $n\n";
