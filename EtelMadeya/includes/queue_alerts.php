<?php
/* Etel Madeya - "tell me when 3 cars are left". A phone alert (free) or an SMS (costs money).
   SMS goes only to the phone of the signed-in driver's own EtelID, is off until an admin switches it on, and has a daily limit.
   Each alert is sent once. Plain ASCII: Amharic words are HTML entities (draft, needs a native reader). */

require_once __DIR__ . '/queue_view.php';
require_once __DIR__ . '/webpush.php';

const MADEYA_ALERT_AHEAD = 3;      // tell when this many cars, or fewer, are before the driver
const MADEYA_SMS_PER_PHONE = 3;    // SMS alerts one phone can ask for in a day

function ensureAlertTables() {
    static $done = false; if ($done) return; $done = true;
    db()->query("CREATE TABLE IF NOT EXISTS queue_alerts (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        queue_id INT UNSIGNED NOT NULL,
        controller_id INT UNSIGNED NOT NULL,
        channel VARCHAR(4) NOT NULL,
        target_hash CHAR(64) NOT NULL,
        target TEXT NULL,
        lang VARCHAR(2) NOT NULL DEFAULT 'en',
        status VARCHAR(8) NULL,
        created_at DATETIME NOT NULL,
        sent_at DATETIME NULL,
        UNIQUE KEY uq_qa (queue_id, channel, target_hash),
        KEY idx_qa_station (controller_id, sent_at),
        KEY idx_qa_phone (target_hash, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    db()->query("CREATE TABLE IF NOT EXISTS alert_config (k VARCHAR(40) NOT NULL PRIMARY KEY, v TEXT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
}
function madeyaAlertGet($k, $default = '') {
    ensureAlertTables();
    $r = db()->fetchOne("SELECT v FROM alert_config WHERE k = ?", [$k]);
    return $r ? (string)$r['v'] : $default;
}
function madeyaAlertSet($k, $v) {
    ensureAlertTables();
    db()->query("INSERT INTO alert_config (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v)", [$k, (string)$v]);
}

/** The server's own key pair for phone alerts, made on first use. The private key stays on the server. */
function madeyaVapidKeys() {
    $pem = madeyaAlertGet('vapid_private'); $pub = madeyaAlertGet('vapid_public');
    if ($pem !== '' && $pub !== '') return [$pem, $pub];
    $key = openssl_pkey_new(['curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC]);
    if (!$key || !openssl_pkey_export($key, $new)) return ['', ''];
    $d = openssl_pkey_get_details($key);
    $raw = "\x04" . str_pad($d['ec']['x'], 32, "\x00", STR_PAD_LEFT) . str_pad($d['ec']['y'], 32, "\x00", STR_PAD_LEFT);
    // both keys in one row, so two first visitors cannot mix two pairs
    db()->query("INSERT IGNORE INTO alert_config (k, v) VALUES ('vapid_pair', ?)", [json_encode(['p' => $new, 'u' => madeya_push_b64url_encode($raw)])]);
    $pair = json_decode(madeyaAlertGet('vapid_pair'), true);
    madeyaAlertSet('vapid_private', $pair['p']); madeyaAlertSet('vapid_public', $pair['u']);
    return [$pair['p'], $pair['u']];
}

function madeyaSmsKey() {
    if (defined('MADEYA_SMSET_API_KEY') && MADEYA_SMSET_API_KEY !== '') return MADEYA_SMSET_API_KEY;
    return trim(madeyaAlertGet('sms_key'));
}
function madeyaSmsReady() { return madeyaAlertGet('sms_on', '0') === '1' && madeyaSmsKey() !== ''; }
function madeyaSmsDailyLimit() { return max(0, (int)madeyaAlertGet('sms_limit', '100')); }
function madeyaSmsUsedToday() {
    ensureAlertTables();
    return (int)db()->fetchOne("SELECT COUNT(*) AS n FROM queue_alerts WHERE channel = 'sms' AND status IS NOT NULL AND sent_at >= ?", [date('Y-m-d 00:00:00')])['n'];
}

/** 251 + the last 9 digits, or '' when it is not a phone number. */
function madeyaMsisdn($phone) {
    $d = preg_replace('/\D+/', '', (string)$phone);
    return strlen($d) < 9 ? '' : '251' . substr($d, -9);
}

/** SMSEthiopia, the provider the other Etel apps use. 'sent' or 'failed'. Never logs the key, the number or the text. */
function madeyaSmsSend($phone, $text) {
    $key = madeyaSmsKey(); $to = madeyaMsisdn($phone);
    if ($key === '' || $to === '') return 'failed';
    if ($log = getenv('MADEYA_ALERT_LOG')) { file_put_contents($log, json_encode(['channel' => 'sms', 'to' => $to, 'text' => $text]) . "\n", FILE_APPEND); return 'sent'; }   // tests
    if (!function_exists('curl_init')) return 'failed';
    $ch = curl_init('https://smsethiopia.com/api/sms/send');
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_POST => true, CURLOPT_TIMEOUT => 8,
        CURLOPT_HTTPHEADER => ['KEY: ' . $key, 'API_KEY: ' . $key, 'Content-Type: application/json', 'Accept: application/json'],
        CURLOPT_POSTFIELDS => json_encode(['msisdn' => $to, 'text' => $text])]);
    $resp = curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
    $j = $resp ? json_decode($resp, true) : null;
    $bad = is_array($j) && ((isset($j['success']) && !$j['success']) || isset($j['error']) || (isset($j['status']) && in_array(strtolower((string)$j['status']), ['error', 'failed', 'fail'], true)));
    if ($resp !== false && $code >= 200 && $code < 300 && !$bad) return 'sent';
    error_log('[Madeya][sms] the SMS service answered HTTP ' . $code);
    return 'failed';
}

/** One phone alert. 'sent', 'gone' (the phone removed the permission) or 'failed'. */
function madeyaPushSend($sub, $payload) {
    if (empty($sub['endpoint']) || !madeya_push_endpoint_allowed($sub['endpoint'])) return 'failed';
    if ($log = getenv('MADEYA_ALERT_LOG')) { file_put_contents($log, json_encode(['channel' => 'push', 'to' => $sub['endpoint'], 'text' => $payload['body']]) . "\n", FILE_APPEND); return 'sent'; }   // tests
    list($pem, $pub) = madeyaVapidKeys();
    $body = madeya_push_encrypt(json_encode($payload), $sub['keys']['p256dh'] ?? '', $sub['keys']['auth'] ?? '');
    $head = $pem === '' ? false : madeya_push_vapid_header($sub['endpoint'], $pem, $pub, 'mailto:admin@ethelmarket.com');
    if ($body === false || !$head || !function_exists('curl_init')) return 'failed';
    $ch = curl_init($sub['endpoint']);
    curl_setopt_array($ch, [CURLOPT_PROTOCOLS => CURLPROTO_HTTPS, CURLOPT_FOLLOWLOCATION => false, CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body,
        CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 3, CURLOPT_TIMEOUT => 6,
        CURLOPT_HTTPHEADER => ['Authorization: ' . $head['Authorization'], 'Content-Type: application/octet-stream', 'Content-Encoding: aes128gcm', 'TTL: 1800', 'Urgency: high', 'Content-Length: ' . strlen($body)]]);
    curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
    if ($code >= 200 && $code < 300) return 'sent';
    return ($code === 404 || $code === 410) ? 'gone' : 'failed';
}

function madeyaAlertText($ahead, $station, $plate, $lang) {
    $plate = preg_replace('/^[1-5]-/', '', str_replace('-', ' ', preg_replace('/^([1-5])-/', '$1|', $plate)));
    $plate = trim(str_replace('|', ' ', $plate));
    if ($lang === 'am') {
        $t = $ahead === 0 ? '&#x1240;&#x1323;&#x12E9; &#x12A5;&#x122D;&#x1235;&#x12CE; &#x1290;&#x12CE;&#x1275;' : '&#x12A8;&#x134A;&#x1275;&#x12CE; ' . $ahead . ' &#x1218;&#x12AA;&#x1293; &#x1240;&#x122D;&#x1277;&#x120D;';
        $t .= '&#x1362; ' . '&#x12A5;&#x1263;&#x12AD;&#x12CE; &#x12A0;&#x1201;&#x1295; &#x12ED;&#x121D;&#x1321;&#x1362;';
        return 'Etel-Madeya: ' . html_entity_decode($t, ENT_QUOTES, 'UTF-8') . ' ' . $station . ' (' . $plate . ')';
    }
    $t = $ahead === 0 ? 'You are next' : ($ahead === 1 ? 'Only 1 car is before you' : "Only $ahead cars are before you");
    return "Etel-Madeya: $t at $station. Please come now. ($plate)";
}

/** Sends what is due at one station. Safe to call often: an alert is claimed first, so it goes out once. */
function madeyaQueueAlertRun($controllerId) {
    try {
        ensureAlertTables();
        if (madeyaDayClosed($controllerId)) return;
        $front = db()->fetchAll("SELECT id, plate_number FROM queue WHERE controller_id = ? AND status = 'queued' AND queue_type = 'normal'
                                 ORDER BY " . madeyaQueueOrderSql() . " LIMIT " . (MADEYA_ALERT_AHEAD + 1), [(int)$controllerId]);
        if (!$front) return;
        $st = db()->fetchOne("SELECT station_name FROM controllers WHERE id = ?", [(int)$controllerId]);
        foreach ($front as $ahead => $q) {
            foreach (db()->fetchAll("SELECT id, channel, target, lang FROM queue_alerts WHERE queue_id = ? AND sent_at IS NULL", [$q['id']]) as $a) {
                if ($a['channel'] === 'sms' && (!madeyaSmsReady() || madeyaSmsUsedToday() >= madeyaSmsDailyLimit())) continue;
                $mine = db()->query("UPDATE queue_alerts SET sent_at = ?, status = 'sending' WHERE id = ? AND sent_at IS NULL", [date('Y-m-d H:i:s'), $a['id']]);
                if (!$mine || $mine->rowCount() !== 1) continue;
                $text = madeyaAlertText($ahead, (string)($st['station_name'] ?? ''), $q['plate_number'], $a['lang']);
                $status = $a['channel'] === 'sms' ? madeyaSmsSend($a['target'], $text)
                        : madeyaPushSend((array)json_decode((string)$a['target'], true), ['title' => 'Etel-Madeya', 'body' => $text, 'data' => ['url' => './']]);
                // the phone number or the phone's address is not kept after sending
                db()->query("UPDATE queue_alerts SET status = ?, target = NULL WHERE id = ?", [$status, $a['id']]);
            }
        }
        if (random_int(1, 20) === 1) db()->query("DELETE FROM queue_alerts WHERE created_at < ?", [date('Y-m-d H:i:s', time() - 3 * 86400)]);
    } catch (Exception $e) { error_log('madeyaQueueAlertRun: ' . $e->getMessage()); }
}

/** After the queue moved: send when the staff already have their answer, so a slow SMS service never delays them. */
function madeyaQueueAlertLater($controllerId) {
    static $ids = null;
    if ($ids === null) {
        $ids = [];
        register_shutdown_function(function () use (&$ids) {
            if (session_status() === PHP_SESSION_ACTIVE) session_write_close();
            if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
            elseif (function_exists('litespeed_finish_request')) litespeed_finish_request();
            foreach (array_keys($ids) as $id) madeyaQueueAlertRun($id);
        });
    }
    $ids[(int)$controllerId] = true;
}

/** The driver's own actions: alert_status, alert_subscribe, alert_stop. */
function madeyaAlertAction($action) {
    madeyaDriverGate();
    ensureAlertTables();
    $bad = function ($code, $msg, $http = 400) { jsonResponse(['success' => false, 'code' => $code, 'message' => $msg], $http); };
    $member = madeyaDriverMember();
    if ($action === 'alert_status') {
        list(, $pub) = madeyaVapidKeys();
        jsonResponse(['success' => true, 'key' => $pub, 'sms' => madeyaSmsReady(), 'signed_in' => (bool)$member, 'ahead' => MADEYA_ALERT_AHEAD]);
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST' || ($_SERVER['HTTP_SEC_FETCH_SITE'] ?? '') === 'cross-site') $bad('BAD_REQUEST', 'Open Etel-Madeya and try again.');
    if (!checkRateLimit('madeya_alert', 30, 3600)) $bad('SLOW_DOWN', 'Too many tries. Try again later.', 429);
    $channel = ($_POST['channel'] ?? '') === 'sms' ? 'sms' : 'push';
    $plate = trim((string)($_POST['plate'] ?? ''));
    $rows = $plate !== '' && !ctype_digit($plate) ? madeyaFindQueued($plate) : [];
    if (!$rows) $bad('NOT_QUEUED', 'This car is not in a queue now.');
    $q = $rows[0];

    if ($channel === 'sms') {
        if (!$member || madeyaMsisdn($member['phone']) === '') $bad('NOT_SIGNED_IN', 'Sign in with your EtelID to get an SMS.', 401);
        $target = madeyaMsisdn($member['phone']);
        $hash = hash('sha256', 'sms|' . $target);
    } else {
        $sub = json_decode((string)($_POST['subscription'] ?? ''), true);
        $endpoint = is_array($sub) ? (string)($sub['endpoint'] ?? '') : '';
        if (strlen($endpoint) > 700 || !madeya_push_endpoint_allowed($endpoint) || empty($sub['keys']['p256dh']) || empty($sub['keys']['auth'])) $bad('NO_PHONE_ALERT', 'This phone cannot get alerts.');
        $target = json_encode(['endpoint' => $endpoint, 'keys' => ['p256dh' => substr((string)$sub['keys']['p256dh'], 0, 120), 'auth' => substr((string)$sub['keys']['auth'], 0, 40)]]);
        $hash = hash('sha256', 'push|' . $endpoint);
    }
    if ($action === 'alert_stop') {
        db()->query("DELETE FROM queue_alerts WHERE queue_id = ? AND channel = ? AND target_hash = ? AND sent_at IS NULL", [$q['id'], $channel, $hash]);
        jsonResponse(['success' => true]);
    }
    if ($q['queue_type'] !== 'normal') $bad('NO_NUMBER', 'This list has no queue number. Ask the station staff.');
    if (madeyaQueuePlace($q) - 1 <= MADEYA_ALERT_AHEAD) $bad('ALREADY_NEAR', 'Your turn is near already. Please be ready.');
    $have = db()->fetchOne("SELECT id FROM queue_alerts WHERE queue_id = ? AND channel = ? AND target_hash = ?", [$q['id'], $channel, $hash]);
    if (!$have) {
        if (db()->count('queue_alerts', 'queue_id = ? AND channel = ?', [$q['id'], $channel]) >= ($channel === 'sms' ? 2 : 5)) $bad('FULL', 'This car already has alerts on other phones.');
        if ($channel === 'sms') {
            if (!madeyaSmsReady() || madeyaSmsUsedToday() >= madeyaSmsDailyLimit()) $bad('NO_SMS', 'SMS is not available now.');
            if (db()->count('queue_alerts', "channel = 'sms' AND target_hash = ? AND created_at >= ?", [$hash, date('Y-m-d 00:00:00')]) >= MADEYA_SMS_PER_PHONE) $bad('SMS_LIMIT', 'You have used your SMS alerts for today.');
        }
    }
    db()->query("INSERT INTO queue_alerts (queue_id, controller_id, channel, target_hash, target, lang, created_at) VALUES (?,?,?,?,?,?,?)
                 ON DUPLICATE KEY UPDATE target = IF(sent_at IS NULL, VALUES(target), target), lang = VALUES(lang)",
        [$q['id'], $q['controller_id'], $channel, $hash, $target, ($_POST['lang'] ?? '') === 'am' ? 'am' : 'en', date('Y-m-d H:i:s')]);
    jsonResponse(['success' => true, 'channel' => $channel]);
}
