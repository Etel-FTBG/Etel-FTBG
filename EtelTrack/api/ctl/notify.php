<?php
// ============================================================
// ETEL TRACK - my notifications (Telegram, email), test message, PDF report
// Every person manages only their own settings.
// ============================================================

require_once __DIR__ . '/../lib/schema.php';
require_once __DIR__ . '/../lib/notify.php';
require_once __DIR__ . '/../lib/report.php';

function trk_notify_limit($u, $what, $max) {
    $k = $what . ':' . (int)$u['id'];
    if (rate_hits($k, 600) >= $max) { fail('Too many tries. Wait a few minutes.', 429); }
    rate_add($k);
}

function act_notify_get($u) {
    trk_ensure_profile();
    $n = trk_notify_row($u['id']);
    $recent = q_all('SELECT channel, subject, body, ts, sent_ts, tries, err FROM trk_outbox WHERE user_id = ? ORDER BY id DESC LIMIT 8', array((int)$u['id']));
    foreach ($recent as $k => $r) { $recent[$k]['body'] = clean_str($r['body'], 120); }
    ok(array('email' => trk_real_email($u['email']) ? $u['email'] : '', 'telegram_server' => trk_tg_enabled(), 'mail_from' => trk_mail_from_addr(), 'mail_smtp' => trk_smtp_on(),
        'tg_linked' => $n['tg_chat'] !== '', 'mail_on' => (int)$n['mail_on'], 'tg_on' => (int)$n['tg_on'], 'min_sev' => $n['min_sev'],
        'report_on' => (int)$n['report_on'], 'recent' => $recent));
}

function act_notify_save($u) {
    trk_ensure_profile();
    $n = trk_notify_row($u['id']);
    $mail = arg('mail_on', 0) ? 1 : 0; $tg = arg('tg_on', 0) ? 1 : 0; $rep = arg('report_on', 0) ? 1 : 0;
    $sev = arg('min_sev', 'warning');
    if (!in_array($sev, array('all', 'warning', 'critical'), true)) { fail('Choose which alerts to send'); }
    $hasMail = trk_real_email($u['email']);
    if (($mail || $rep) && !$hasMail) { fail('Your account has no email address. Ask an administrator to add one in Team.'); }
    if ($tg && $n['tg_chat'] === '') { fail('Connect Telegram first'); }
    q('UPDATE trk_notify SET mail_on = ?, tg_on = ?, min_sev = ?, report_on = ? WHERE user_id = ?', array($mail, $tg, $sev, $rep, (int)$u['id']));
    ok(true);
}

function act_notify_tg_link($u) {
    trk_ensure_profile();
    if (!trk_tg_enabled()) { fail('Telegram is not set up on this server yet. Ask an administrator.'); }
    trk_notify_limit($u, 'tglink', 10);
    $me = trk_tg_call('getMe', array(), 10);
    if (!$me || empty($me['json']['ok'])) { fail('Could not reach Telegram. Try again in a minute.'); }
    $code = strtoupper(bin2hex(random_bytes(4)));
    trk_notify_row($u['id']);
    q('UPDATE trk_notify SET tg_code = ?, tg_code_ts = ? WHERE user_id = ?', array($code, time(), (int)$u['id']));
    ok(array('code' => $code, 'bot' => isset($me['json']['result']['username']) ? $me['json']['result']['username'] : ''));
}

function act_notify_tg_check($u) {
    trk_ensure_profile();
    trk_notify_limit($u, 'tgcheck', 30);
    $n = trk_notify_row($u['id']);
    if ($n['tg_code'] === '' || time() - (int)$n['tg_code_ts'] > 900) { fail('The code ran out. Press Connect Telegram again.'); }
    $r = trk_tg_call('getUpdates', array('limit' => 100, 'timeout' => 0), 15);
    if (!$r || empty($r['json']['ok'])) { fail('Could not reach Telegram. Try again in a minute.'); }
    $chat = '';
    $list = isset($r['json']['result']) && is_array($r['json']['result']) ? $r['json']['result'] : array();
    foreach ($list as $up) {
        if (!isset($up['message']['text'], $up['message']['chat']['id'], $up['message']['chat']['type'])) { continue; }
        if ($up['message']['chat']['type'] !== 'private') { continue; }
        if (stripos($up['message']['text'], $n['tg_code']) !== false) { $chat = (string)$up['message']['chat']['id']; }
    }
    if ($chat === '' || !preg_match('/^-?[0-9]{3,20}$/', $chat)) { fail('We did not see your message yet. Send the code to the bot, wait a few seconds, then press again.'); }
    q('UPDATE trk_notify SET tg_chat = ?, tg_on = 1, tg_code = ?, tg_code_ts = 0 WHERE user_id = ?', array($chat, '', (int)$u['id']));
    trk_tg_send($chat, 'Etel Track: this chat is now connected. You will get alerts here.');
    trk_audit($u, 'notify_tg_link', 'Telegram connected');
    ok(true);
}

function act_notify_tg_unlink($u) {
    trk_ensure_profile();
    trk_notify_row($u['id']);
    q("UPDATE trk_notify SET tg_chat = '', tg_on = 0, tg_code = '', tg_code_ts = 0 WHERE user_id = ?", array((int)$u['id']));
    trk_audit($u, 'notify_tg_unlink', 'Telegram removed');
    ok(true);
}

function act_notify_test($u) {
    trk_ensure_profile();
    trk_notify_limit($u, 'ntest', 6);
    $n = trk_notify_row($u['id']);
    $queued = 0;
    $text = 'Etel Track test message. If you can read this, alerts will reach you. ' . date('Y-m-d H:i');
    if ((int)$n['tg_on'] === 1 && $n['tg_chat'] !== '') { trk_outbox_add($u['id'], 'telegram', $n['tg_chat'], '', $text); $queued++; }
    if ((int)$n['mail_on'] === 1 && trk_real_email($u['email'])) { trk_outbox_add($u['id'], 'email', $u['email'], '[Etel Track] Test message', $text); $queued++; }
    if ($queued === 0) { fail('Turn on Telegram or email first, then save.'); }
    $res = trk_outbox_run(10, (int)$u['id']);
    ok($res);
}

function trk_report_title($u) {
    $t = 'Fleet report';
    if ((int)$u['agency_id'] > 0) {
        $a = q_val('SELECT name FROM trk_agencies WHERE id = ?', array((int)$u['agency_id']));
        if ($a) { $t .= ' - ' . $a; }
    }
    return $t;
}

function act_report_pdf($u) {
    $r = trk_range();
    if ($r[1] - $r[0] > 31 * 86400) { fail('Choose at most 31 days'); }
    trk_audit_view($u, 'view_report', 'PDF ' . date('Y-m-d', $r[0]) . ' to ' . date('Y-m-d', $r[1]));
    $pdf = trk_report_pdf($u, $r[0], $r[1], trk_report_title($u));
    ok(array('name' => 'etel-track-report-' . date('Y-m-d', $r[0]) . '.pdf', 'pdf_b64' => base64_encode($pdf)));
}

function act_report_mail_me($u) {
    trk_notify_limit($u, 'rmail', 3);
    if (!trk_real_email($u['email'])) { fail('Your account has no email address. Ask an administrator to add one in Team.'); }
    $to = time(); $from = $to - 7 * 86400;
    $pdf = trk_report_pdf($u, $from, $to, trk_report_title($u));
    $res = trk_mail_send($u['email'], '[Etel Track] Fleet report, last 7 days', "Your Etel Track fleet report for the last 7 days is attached.\n", array('etel-track-report-' . date('Y-m-d') . '.pdf', $pdf));
    if (!$res[0]) { fail($res[1]); }
    ok(true);
}
