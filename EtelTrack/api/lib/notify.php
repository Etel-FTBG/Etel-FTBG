<?php
// ============================================================
// ETEL TRACK - alerts to people (Telegram, email) - Phase 3
// An alert is written to a queue (trk_outbox). api/cron.php sends the queue every minute.
// Nothing here may break the GPS intake, so trk_alert() wraps the queueing in try/catch.
// ============================================================

require_once __DIR__ . '/connect.php';
require_once __DIR__ . '/schema.php';

define('TRK_OUTBOX_MAX_AGE', 86400);   // a message older than this is not sent any more
define('TRK_CLAIM_SEC', 300);          // one worker holds a message this long; after that another may take it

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

// The address mails come from: the mailbox when SMTP is on (servers reject other senders), else TRK_MAIL_FROM.
function trk_mail_from() {
    if (trk_smtp_on() && filter_var(TRK_SMTP_USER, FILTER_VALIDATE_EMAIL)) { return 'Etel Track <' . TRK_SMTP_USER . '>'; }
    return trim(TRK_MAIL_FROM);
}
function trk_mail_from_addr() {
    $f = trk_mail_from();
    return preg_match('/<([^>]+)>/', $f, $m) ? $m[1] : $f;
}

function trk_smtp_on() { return TRK_SMTP_HOST !== '' && TRK_SMTP_USER !== '' && TRK_SMTP_PASS !== ''; }

// One SMTP reply (handles multi-line "250-..." answers). Returns array(code, text).
function trk_smtp_read($fp) {
    $code = 0; $text = '';
    for ($i = 0; $i < 40; $i++) {
        $l = fgets($fp, 1024);
        if ($l === false) { break; }
        $text = trim($l);
        $code = (int)substr($l, 0, 3);
        if (strlen($l) < 4 || $l[3] !== '-') { break; }
    }
    return array($code, $text);
}
function trk_smtp_cmd($fp, $cmd, $want) {
    if ($cmd !== null) { fwrite($fp, $cmd . "\r\n"); }
    $r = trk_smtp_read($fp);
    return in_array($r[0], (array)$want, true) ? array(true, $r[1]) : array(false, $r[1]);
}

// Send one finished message through the mailbox. $data = full message (headers + body, CRLF). The password never goes into an error text.
function trk_smtp_send($to, $data) {
    $secure = TRK_SMTP_SECURE;
    $local = (TRK_SMTP_HOST === '127.0.0.1' || TRK_SMTP_HOST === 'localhost');
    if ($secure === 'none' && !$local) { return array(false, 'SMTP: plain connection is allowed only to localhost'); }
    $opts = array('ssl' => array('verify_peer' => !TRK_SMTP_NOVERIFY, 'verify_peer_name' => !TRK_SMTP_NOVERIFY, 'SNI_enabled' => true));
    $ctx = stream_context_create($opts);
    $fp = @stream_socket_client(($secure === 'ssl' ? 'ssl://' : 'tcp://') . TRK_SMTP_HOST . ':' . (int)TRK_SMTP_PORT, $en, $es, 10, STREAM_CLIENT_CONNECT, $ctx);
    if (!$fp) { return array(false, 'SMTP: cannot connect to ' . TRK_SMTP_HOST . ' (' . clean_str($es, 80) . ')'); }
    stream_set_timeout($fp, 15);
    $fail = function ($r) use ($fp) { @fwrite($fp, "QUIT\r\n"); @fclose($fp); return array(false, clean_str('SMTP: ' . $r, 150)); };
    $r = trk_smtp_cmd($fp, null, 220); if (!$r[0]) { return $fail($r[1]); }
    $name = 'track.etel.et';
    $r = trk_smtp_cmd($fp, 'EHLO ' . $name, 250); if (!$r[0]) { return $fail($r[1]); }
    if ($secure === 'tls') {
        $r = trk_smtp_cmd($fp, 'STARTTLS', 220); if (!$r[0]) { return $fail($r[1]); }
        if (!@stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) { return $fail('could not start TLS'); }
        $r = trk_smtp_cmd($fp, 'EHLO ' . $name, 250); if (!$r[0]) { return $fail($r[1]); }
    }
    $r = trk_smtp_cmd($fp, 'AUTH LOGIN', 334); if (!$r[0]) { return $fail($r[1]); }
    $r = trk_smtp_cmd($fp, base64_encode(TRK_SMTP_USER), 334); if (!$r[0]) { return $fail($r[1]); }
    $r = trk_smtp_cmd($fp, base64_encode(TRK_SMTP_PASS), 235); if (!$r[0]) { return $fail($r[1]); }
    $r = trk_smtp_cmd($fp, 'MAIL FROM:<' . trk_mail_from_addr() . '>', 250); if (!$r[0]) { return $fail($r[1]); }
    $r = trk_smtp_cmd($fp, 'RCPT TO:<' . $to . '>', array(250, 251)); if (!$r[0]) { return $fail($r[1]); }
    $r = trk_smtp_cmd($fp, 'DATA', 354); if (!$r[0]) { return $fail($r[1]); }
    $data = preg_replace('/\r\n|\r|\n/', "\r\n", $data);
    $data = preg_replace('/^\./m', '..', $data);
    fwrite($fp, $data . "\r\n.\r\n");
    $r = trk_smtp_read($fp);
    if ($r[0] !== 250) { return $fail($r[1]); }
    @fwrite($fp, "QUIT\r\n"); @fclose($fp);
    return array(true, '');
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
    $h = "MIME-Version: 1.0\r\n";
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
    $from = trk_hdr(trk_mail_from());
    if (trk_smtp_on()) {
        $head = 'From: ' . $from . "\r\nTo: <" . $to . ">\r\nSubject: " . $subj . "\r\nDate: " . date('r') . "\r\nMessage-ID: <" . md5(uniqid('', true)) . '@' . preg_replace('/[^a-z0-9.-]/i', '', substr(strrchr(trk_mail_from_addr(), '@'), 1)) . ">\r\n" . $h;
        return trk_smtp_send($to, $head . "\r\n" . $msg);
    }
    $ok = @mail($to, $subj, $msg, 'From: ' . $from . "\r\n" . $h);
    return $ok ? array(true, '') : array(false, 'The server could not send the email');
}

// ---- Queue ----
function trk_outbox_add($uid, $channel, $dest, $subject, $body, $sev = 'info') {
    trk_ensure_profile();
    q('INSERT INTO trk_outbox (user_id, channel, dest, subject, body, ts, sev) VALUES (?,?,?,?,?,?,?)',
        array((int)$uid, $channel, clean_str($dest, 190), clean_str($subject, 190), (string)$body, time(), trk_sev_rank($sev)));
}

// How many messages are waiting to be sent.
function trk_outbox_waiting($where, $args) {
    trk_ensure_profile();
    $args[] = time() - TRK_OUTBOX_MAX_AGE;
    return (int)q_val('SELECT COUNT(*) FROM trk_outbox WHERE ' . $where . ' AND sent_ts = 0 AND tries < 3 AND ts > ?', $args);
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
        // Flood guard for warnings and info
        if ($sev !== 'critical' && trk_outbox_waiting('user_id = ?', array((int)$n['user_id'])) >= 40) { continue; }
        if ((int)$n['tg_on'] === 1 && $n['tg_chat'] !== '') { trk_outbox_add($n['user_id'], 'telegram', $n['tg_chat'], '', $text, $sev); }
        if ((int)$n['mail_on'] === 1 && trk_real_email($n['email'])) {
            trk_outbox_add($n['user_id'], 'email', $n['email'], '[Etel Track] ' . strtoupper($sev) . ': ' . $msg, $text, $sev);
        }
    }
}

// Send what is waiting: emergencies first, then the oldest. A message is dropped after 24 hours.
// A warning gets 3 tries. An emergency is tried until it is sent: 3 times one run after the other, then every 5 minutes.
// Two workers may run at the same time: a message is taken (claim_ts) just before it is sent, so only one of them sends it.
// If a worker dies, the claim runs out after TRK_CLAIM_SEC and the next run tries again.
function trk_outbox_run($max, $userId) {
    trk_ensure_profile();
    $w = 'sent_ts = 0 AND (tries < 3 OR sev >= 3) AND ts > ? AND claim_ts < ?'; $a = array(time() - TRK_OUTBOX_MAX_AGE, time() - TRK_CLAIM_SEC);
    if ($userId > 0) { $w .= ' AND user_id = ?'; $a[] = (int)$userId; }
    $rows = q_all('SELECT * FROM trk_outbox WHERE ' . $w . ' ORDER BY sev DESC, CASE WHEN tries >= 3 THEN 1 ELSE 0 END, ts, id LIMIT ' . (int)$max, $a);
    $sent = 0; $failed = 0;
    foreach ($rows as $r) {
        $mine = q('UPDATE trk_outbox SET tries = tries + 1, claim_ts = ? WHERE id = ? AND sent_ts = 0 AND tries = ? AND claim_ts < ?',
            array(time(), (int)$r['id'], (int)$r['tries'], time() - TRK_CLAIM_SEC))->rowCount();
        if ($mine !== 1) { continue; }   // another worker has it
        if ($r['channel'] === 'webhook') { $res = trk_hook_deliver($r); }
        else { $res = $r['channel'] === 'telegram' ? trk_tg_send($r['dest'], $r['body']) : trk_mail_send($r['dest'], $r['subject'], $r['body'], null); }
        if ($res[0]) { q('UPDATE trk_outbox SET sent_ts = ?, err = ? WHERE id = ?', array(time(), '', (int)$r['id'])); $sent++; }
        else {
            // Keeping the claim time makes an emergency that keeps failing wait TRK_CLAIM_SEC before the next try
            $wait = ((int)$r['sev'] >= 3 && (int)$r['tries'] + 1 >= 3) ? time() : 0;
            q('UPDATE trk_outbox SET err = ?, claim_ts = ? WHERE id = ?', array(clean_str($res[1], 160), $wait, (int)$r['id'])); $failed++;
        }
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
