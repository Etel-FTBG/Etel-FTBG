<?php
// ============================================================
// ETEL TRACK - alerts to people (Telegram, email) - Phase 3
// An alert is written to a queue (trk_outbox). api/cron.php sends the queue every minute.
// Nothing here may break the GPS intake, so trk_alert() wraps the queueing in try/catch.
// ============================================================

function trk_sev_rank($s) {
    if ($s === 'critical') { return 3; }
    if ($s === 'warning') { return 2; }
    return 1;
}

function trk_real_email($e) {
    return is_string($e) && $e !== '' && strlen($e) <= 190 && filter_var($e, FILTER_VALIDATE_EMAIL) && !preg_match('/@etelid\.invalid$/i', $e);
}

function trk_tg_enabled() { return strlen(TRK_TG_TOKEN) >= 20; }

// ---- Telegram Bot API. Returns array('status', 'json') or null. The token never appears in answers or logs. ----
function trk_tg_call($method, $params, $timeout) {
    if (!trk_tg_enabled() || !function_exists('curl_init')) { return null; }
    $base = defined('TRK_TG_BASE') ? TRK_TG_BASE : 'https://api.telegram.org/bot' . TRK_TG_TOKEN . '/';
    if (strpos($base, 'https://') !== 0 && strpos($base, 'http://127.0.0.1') !== 0 && strpos($base, 'http://localhost') !== 0) { return null; }
    $ch = curl_init($base . $method);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($params));
    curl_setopt($ch, CURLOPT_HTTPHEADER, array('Content-Type: application/json'));
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_FOLLOWLOCATION, false);
    curl_setopt($ch, CURLOPT_CONNECTTIMEOUT, 5);
    curl_setopt($ch, CURLOPT_TIMEOUT, $timeout);
    $out = curl_exec($ch);
    $st = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if ($out === false) { return null; }
    $j = json_decode($out, true);
    return array('status' => $st, 'json' => is_array($j) ? $j : array());
}

function trk_tg_send($chat, $text) {
    if (!trk_tg_enabled()) { return array(false, 'Telegram is not set up on the server'); }
    $r = trk_tg_call('sendMessage', array('chat_id' => (string)$chat, 'text' => $text, 'disable_web_page_preview' => true), 10);
    if (!$r) { return array(false, 'Could not reach Telegram'); }
    if ($r['status'] === 200 && !empty($r['json']['ok'])) { return array(true, ''); }
    $d = isset($r['json']['description']) ? $r['json']['description'] : ('HTTP ' . $r['status']);
    return array(false, clean_str('Telegram: ' . $d, 150));
}

// ---- Email. $att = array(name, bytes) or null. In tests TRK_MAIL_FILE collects mails instead of sending them. ----
function trk_hdr($s) { return trim(str_replace(array("\r", "\n"), ' ', (string)$s)); }

function trk_mail_send($to, $subject, $body, $att) {
    if (!trk_real_email($to)) { return array(false, 'No valid email address'); }
    $subject = trk_hdr($subject);
    if (defined('TRK_MAIL_FILE')) {
        file_put_contents(TRK_MAIL_FILE, json_encode(array('to' => $to, 'subject' => $subject, 'body' => $body, 'att' => $att ? $att[0] : '', 'att_bytes' => $att ? strlen($att[1]) : 0)) . "\n", FILE_APPEND);
        return array(true, '');
    }
    $subj = '=?UTF-8?B?' . base64_encode($subject) . '?=';
    $h = 'From: ' . trk_hdr(TRK_MAIL_FROM) . "\r\nMIME-Version: 1.0\r\n";
    if ($att) {
        $b = 'trk' . md5(uniqid('', true));
        $h .= 'Content-Type: multipart/mixed; boundary="' . $b . "\"\r\n";
        $msg = '--' . $b . "\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($body)) .
            '--' . $b . "\r\nContent-Type: application/pdf; name=\"" . trk_hdr($att[0]) . "\"\r\nContent-Transfer-Encoding: base64\r\n" .
            'Content-Disposition: attachment; filename="' . trk_hdr($att[0]) . "\"\r\n\r\n" . chunk_split(base64_encode($att[1])) . '--' . $b . "--\r\n";
    } else {
        $h .= "Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n";
        $msg = chunk_split(base64_encode($body));
    }
    $ok = @mail($to, $subj, $msg, $h);
    return $ok ? array(true, '') : array(false, 'The server could not send the email');
}

// ---- Queue ----
function trk_outbox_add($uid, $channel, $dest, $subject, $body) {
    q('INSERT INTO trk_outbox (user_id, channel, dest, subject, body, ts) VALUES (?,?,?,?,?,?)',
        array((int)$uid, $channel, clean_str($dest, 190), clean_str($subject, 190), (string)$body, time()));
}

function trk_alert_text($type, $sev, $msg, $lat, $lng, $ts) {
    $icon = $sev === 'critical' ? "\xF0\x9F\x9A\xA8 " : ($sev === 'warning' ? "\xE2\x9A\xA0 " : '');
    $t = $icon . $msg . "\n" . date('Y-m-d H:i', (int)$ts);
    if (abs((float)$lat) > 0.0001) { $t .= "\nhttps://www.openstreetmap.org/?mlat=" . round($lat, 5) . '&mlon=' . round($lng, 5) . '#map=16/' . round($lat, 5) . '/' . round($lng, 5); }
    return $t;
}

// Called for every new alert: queue one message per person (and channel) who should get it.
function trk_notify_alert($vid, $type, $sev, $msg, $lat, $lng, $ts) {
    $v = q_one('SELECT agency_id FROM trk_vehicles WHERE id = ?', array((int)$vid));
    if (!$v) { return; }
    $rows = q_all('SELECT n.*, u.email AS email FROM trk_notify n JOIN trk_users u ON u.id = n.user_id
        WHERE u.active = 1 AND (n.mail_on = 1 OR n.tg_on = 1) AND (u.agency_id = 0 OR u.agency_id = ?)', array((int)$v['agency_id']));
    if (!$rows) { return; }
    $rank = trk_sev_rank($sev);
    $text = trk_alert_text($type, $sev, $msg, $lat, $lng, $ts);
    foreach ($rows as $n) {
        $min = $n['min_sev'] === 'all' ? 1 : ($n['min_sev'] === 'critical' ? 3 : 2);
        if ($rank < $min) { continue; }
        // Flood guard: a person with a long unsent queue gets no more until it clears
        if ((int)q_val('SELECT COUNT(*) FROM trk_outbox WHERE user_id = ? AND sent_ts = 0 AND tries < 3', array((int)$n['user_id'])) >= 40) { continue; }
        if ((int)$n['tg_on'] === 1 && $n['tg_chat'] !== '') { trk_outbox_add($n['user_id'], 'telegram', $n['tg_chat'], '', $text); }
        if ((int)$n['mail_on'] === 1 && trk_real_email($n['email'])) {
            trk_outbox_add($n['user_id'], 'email', $n['email'], '[Etel Track] ' . strtoupper($sev) . ': ' . $msg, $text);
        }
    }
}

// Send what is waiting. Each message gets up to 3 tries and is dropped after 24 hours.
function trk_outbox_run($max, $userId) {
    $w = 'sent_ts = 0 AND tries < 3 AND ts > ?'; $a = array(time() - 86400);
    if ($userId > 0) { $w .= ' AND user_id = ?'; $a[] = (int)$userId; }
    $rows = q_all('SELECT * FROM trk_outbox WHERE ' . $w . ' ORDER BY id LIMIT ' . (int)$max, $a);
    $sent = 0; $failed = 0;
    foreach ($rows as $r) {
        q('UPDATE trk_outbox SET tries = tries + 1 WHERE id = ?', array((int)$r['id']));
        $res = $r['channel'] === 'telegram' ? trk_tg_send($r['dest'], $r['body']) : trk_mail_send($r['dest'], $r['subject'], $r['body'], null);
        if ($res[0]) { q('UPDATE trk_outbox SET sent_ts = ?, err = ? WHERE id = ?', array(time(), '', (int)$r['id'])); $sent++; }
        else { q('UPDATE trk_outbox SET err = ? WHERE id = ?', array(clean_str($res[1], 160), (int)$r['id'])); $failed++; }
    }
    return array('sent' => $sent, 'failed' => $failed);
}

// A person's settings row (made on first use, everything off).
function trk_notify_row($uid) {
    $n = q_one('SELECT * FROM trk_notify WHERE user_id = ?', array((int)$uid));
    if (!$n) {
        q('INSERT INTO trk_notify (user_id) VALUES (?)', array((int)$uid));
        $n = q_one('SELECT * FROM trk_notify WHERE user_id = ?', array((int)$uid));
    }
    return $n;
}
