<?php
// ============================================================
// ETEL TRACK - the worker. Run it every minute (cPanel -> Cron Jobs):
//   * * * * * /usr/local/bin/php /home/ACCOUNT/track.etel.et/api/cron.php
// It (1) raises "stopped reporting" alerts even when nobody has the map open,
// (2) sends queued Telegram / email alerts, (3) sends the weekly PDF report on Monday morning.
// Command line only, unless TRK_CRON_KEY is set and given as ?key=...
// ============================================================

require_once __DIR__ . '/lib/core.php';
// Some servers run /usr/local/bin/php as CGI. With no web request behind it, it is the command line too.
if (php_sapi_name() !== 'cli' && (!empty($_SERVER['REQUEST_METHOD']) || !empty($_SERVER['REMOTE_ADDR']))) {
    $k = isset($_GET['key']) ? (string)$_GET['key'] : '';
    if (strlen(TRK_CRON_KEY) < 24 || $k === '' || !hash_equals(TRK_CRON_KEY, $k)) { http_response_code(403); echo "Forbidden\n"; exit; }
    header('Content-Type: text/plain; charset=utf-8');
}
require_once __DIR__ . '/lib/schema.php';
require_once __DIR__ . '/lib/ingest.php';
require_once __DIR__ . '/lib/notify.php';
require_once __DIR__ . '/lib/report.php';
require_once __DIR__ . '/lib/care.php';
require_once __DIR__ . '/lib/backup.php';

try {
    trk_ensure_profile();
    trk_check_offline();
    trk_breach_check();
    // Service and paper reminders (every 10 minutes) and yesterday's driving numbers (a few vehicles per run)
    if ((int)date('i') % 10 === 0 || getenv('TRK_CRON_FORCE')) { $nr = trk_reminders_run(); if ($nr > 0) { echo 'reminders raised: ' . $nr . "\n"; } }
    trk_daily_finalize(25);
    // Backup and old-data clean-up, about once a day at night
    foreach (trk_daily_maintenance((bool)getenv('TRK_CRON_FORCE')) as $line) { echo $line . "\n"; }
    $r = trk_outbox_run(60, 0);
    echo 'queue: sent ' . $r['sent'] . ', failed ' . $r['failed'] . "\n";
    trk_state_set('cron_last', time());   // "System check" on My security shows this

    // Weekly report: Monday between 06:00 and 11:59 (Addis Ababa time), once per person
    $today = strtotime(date('Y-m-d') . ' 00:00:00');
    if (date('N') === '1' && (int)date('G') >= 6 && (int)date('G') < 12) {
        $rows = q_all('SELECT n.user_id, n.last_report, u.email, u.agency_id FROM trk_notify n JOIN trk_users u ON u.id = n.user_id
            WHERE n.report_on = 1 AND u.active = 1 AND n.last_report < ?', array($today));
        foreach ($rows as $n) {
            if (!trk_real_email($n['email'])) { continue; }
            $u = array('agency_id' => (int)$n['agency_id']);
            $title = 'Weekly fleet report';
            if ($u['agency_id'] > 0) { $a = q_val('SELECT name FROM trk_agencies WHERE id = ?', array($u['agency_id'])); if ($a) { $title .= ' - ' . $a; } }
            $pdf = trk_report_pdf($u, $today - 7 * 86400, $today, $title);
            $res = trk_mail_send($n['email'], '[Etel Track] Weekly fleet report', "Your Etel Track weekly fleet report is attached (last 7 days).\n",
                array('etel-track-weekly-' . date('Y-m-d') . '.pdf', $pdf));
            if ($res[0]) { q('UPDATE trk_notify SET last_report = ? WHERE user_id = ?', array(time(), (int)$n['user_id'])); echo 'weekly report sent to user ' . $n['user_id'] . "\n"; }
            else { echo 'weekly report FAILED for user ' . $n['user_id'] . ': ' . $res[1] . "\n"; }
        }
    }
    if (mt_rand(1, 200) === 1) { q('DELETE FROM trk_outbox WHERE ts < ?', array(time() - 14 * 86400)); }
} catch (Exception $e) {
    error_log('[EtelTrack cron] ' . $e->getMessage());
    echo "error\n";
    exit(1);
}
