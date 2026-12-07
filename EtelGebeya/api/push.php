<?php
// ============================================================
//  ETEL GEBEYA -- Phone alerts (web push "tickle"). Plain ASCII.
//  The server sends an EMPTY push. The phone's service worker then asks push_latest what to show,
//  using a per-phone alert key (ak), so no alert text travels through the push services and the
//  admin session token never leaves the page. Only a hash of the ak is stored.
//  Works on MySQL and SQLite so the tests run the storage for real.
// ============================================================
const EG_PUSH_MAX_PHONES = 5;
const EG_PUSH_EXTRA_KEYS = 'payouts_pending,vendors_pending';   // besides every critical item

// ---------- pure rules ----------
function eg_push_b64u(string $bin): string { return rtrim(strtr(base64_encode($bin), '+/', '-_'), '='); }
function eg_push_endpoint_ok(string $url): bool {
    if ($url === '' || strlen($url) > 600 || preg_match('/[\x00-\x20\x7f]/', $url)) return false;
    $p = parse_url($url);
    if (!$p || empty($p['host']) || empty($p['scheme']) || strtolower($p['scheme']) !== 'https') return false;
    if (isset($p['user']) || isset($p['pass'])) return false;
    if (isset($p['port']) && (int) $p['port'] !== 443) return false;
    $h = strtolower($p['host']);
    foreach (array('/^fcm\.googleapis\.com$/', '/^android\.googleapis\.com$/', '/^[a-z0-9-]+\.push\.services\.mozilla\.com$/',
                   '/^[a-z0-9.-]+\.notify\.windows\.com$/', '/^[a-z0-9.-]+\.push\.apple\.com$/') as $re) if (preg_match($re, $h)) return true;
    return false;
}
function eg_push_audience(string $endpoint): string {
    $p = parse_url($endpoint);
    return ($p && !empty($p['scheme']) && !empty($p['host'])) ? strtolower($p['scheme']) . '://' . strtolower($p['host']) : '';
}
/** openssl gives a DER ECDSA signature; ES256 wants two 32 byte numbers. false on bad input. */
function eg_push_der_to_raw(string $der) {
    $n = strlen($der);
    if ($n < 8 || ord($der[0]) !== 0x30) return false;
    $i = 2; if (ord($der[1]) & 0x80) $i = 2 + (ord($der[1]) & 0x7f);
    $out = '';
    for ($k = 0; $k < 2; $k++) {
        if ($i + 2 > $n || ord($der[$i]) !== 0x02) return false;
        $len = ord($der[$i + 1]); $i += 2;
        if ($len > 33 || $i + $len > $n) return false;
        $num = ltrim(substr($der, $i, $len), "\x00"); $i += $len;
        if (strlen($num) > 32) return false;
        $out .= str_pad($num, 32, "\x00", STR_PAD_LEFT);
    }
    return $out;
}
function eg_push_public_point(string $pem) {
    $b = base64_decode(preg_replace('/-----[A-Z ]+-----|\s+/', '', $pem));
    if ($b === false || strlen($b) < 65) return false;
    $pt = substr($b, -65);
    return ord($pt[0]) === 0x04 ? $pt : false;
}
/** VAPID token (JWT ES256). $sign(input) returns the DER signature. */
function eg_push_jwt(string $aud, string $sub, int $exp, callable $sign): string {
    $in = eg_push_b64u('{"typ":"JWT","alg":"ES256"}') . '.' . eg_push_b64u(json_encode(array('aud' => $aud, 'exp' => $exp, 'sub' => $sub)));
    $raw = eg_push_der_to_raw((string) $sign($in));
    return $raw === false ? '' : $in . '.' . eg_push_b64u($raw);
}
/** Sent key for an item: the number is part of it, so a growing count buzzes again. */
function eg_push_sent_key(array $it): string { return $it['key'] . ':' . (int) $it['count']; }
/** From the bell list keep what should buzz: critical or in the extra list, unread, not already pushed. */
function eg_push_pick_new(array $items, array $sent): array {
    $extra = explode(',', EG_PUSH_EXTRA_KEYS); $out = array();
    foreach ($items as $it) {
        if ($it['level'] !== 'critical' && !in_array($it['key'], $extra, true)) continue;
        if (empty($it['unread']) || isset($sent[eg_push_sent_key($it)])) continue;
        $out[] = $it;
    }
    return $out;
}
/** What the phone shows: first item (the list is sorted, critical first) and how many more. */
function eg_push_summary(array $items): array {
    $items = array_values($items);
    if (!$items) return array('title' => 'Etel Gebeya', 'body' => 'Open the admin to see what needs you.', 'count' => 0);
    $more = count($items) - 1;
    return array('title' => 'Etel Gebeya', 'body' => substr($items[0]['text'] . ($more > 0 ? ' (+' . $more . ' more)' : ''), 0, 220), 'count' => count($items));
}

// ---------- storage ----------
function eg_push_ensure(PDO $pdo): void {
    static $done = array();
    $k = spl_object_id($pdo);
    if (isset($done[$k])) return;
    $done[$k] = true;
    $sq = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite';
    $pk = $sq ? 'INTEGER PRIMARY KEY AUTOINCREMENT' : 'INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY';
    $tail = $sq ? '' : ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4';
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS gebeya_push_subs (id $pk, admin_id INT NOT NULL, hash VARCHAR(40) NOT NULL, endpoint VARCHAR(700) NOT NULL, ak_hash VARCHAR(64) NOT NULL, created_at DATETIME NOT NULL, last_ok DATETIME NULL, fails INT NOT NULL DEFAULT 0)" . $tail);
        $pdo->exec("CREATE TABLE IF NOT EXISTS gebeya_push_sent (admin_id INT NOT NULL, item_key VARCHAR(80) NOT NULL, sent_at DATETIME NOT NULL, PRIMARY KEY (admin_id, item_key))" . $tail);
        $pdo->exec("CREATE TABLE IF NOT EXISTS gebeya_push_keys (id INT NOT NULL PRIMARY KEY, pem TEXT NOT NULL, public_key VARCHAR(200) NOT NULL, created_at DATETIME NOT NULL)" . $tail);
    } catch (\Throwable $e) {}
}
/** VAPID key pair, made once, kept in its own table (not in the Settings table, which the admin can list). */
function eg_push_keys(PDO $pdo) {
    eg_push_ensure($pdo);
    try {
        $r = $pdo->query('SELECT pem, public_key FROM gebeya_push_keys WHERE id = 1')->fetch();
        if ($r) return array('pem' => $r['pem'], 'public' => $r['public_key']);
    } catch (\Throwable $e) { return false; }
    if (!function_exists('openssl_pkey_new')) return false;
    $res = @openssl_pkey_new(array('curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC));
    if (!$res) return false;
    $pem = ''; openssl_pkey_export($res, $pem);
    $d = openssl_pkey_get_details($res); $pt = $d && !empty($d['key']) ? eg_push_public_point($d['key']) : false;
    if ($pem === '' || $pt === false) return false;
    $pub = eg_push_b64u($pt);
    try { $pdo->prepare('INSERT INTO gebeya_push_keys (id, pem, public_key, created_at) VALUES (1,?,?,?)')->execute(array($pem, $pub, date('Y-m-d H:i:s'))); }
    catch (\Throwable $e) { $r = $pdo->query('SELECT pem, public_key FROM gebeya_push_keys WHERE id = 1')->fetch(); return $r ? array('pem' => $r['pem'], 'public' => $r['public_key']) : false; }
    return array('pem' => $pem, 'public' => $pub);
}
/** Save one phone. Returns the new alert key (shown once, only its hash is kept) or '' when the endpoint is refused. */
function eg_push_subscribe(PDO $pdo, int $adminId, string $endpoint): string {
    if (!eg_push_endpoint_ok($endpoint)) return '';
    eg_push_ensure($pdo);
    $h = sha1($endpoint);
    $pdo->prepare('DELETE FROM gebeya_push_subs WHERE hash = ?')->execute(array($h));
    $st = $pdo->prepare('SELECT id FROM gebeya_push_subs WHERE admin_id = ? ORDER BY id ASC'); $st->execute(array($adminId));
    $ids = $st->fetchAll(PDO::FETCH_COLUMN);
    while (count($ids) >= EG_PUSH_MAX_PHONES) { $old = array_shift($ids); $pdo->prepare('DELETE FROM gebeya_push_subs WHERE id = ?')->execute(array($old)); }
    $ak = bin2hex(random_bytes(24));
    $pdo->prepare('INSERT INTO gebeya_push_subs (admin_id, hash, endpoint, ak_hash, created_at, fails) VALUES (?,?,?,?,?,0)')
        ->execute(array($adminId, $h, $endpoint, hash('sha256', $ak), date('Y-m-d H:i:s')));
    return $ak;
}
function eg_push_unsubscribe(PDO $pdo, int $adminId, string $endpoint): int {
    eg_push_ensure($pdo);
    $s = $pdo->prepare('DELETE FROM gebeya_push_subs WHERE admin_id = ? AND hash = ?'); $s->execute(array($adminId, sha1($endpoint)));
    return $s->rowCount();
}
function eg_push_subs_of(PDO $pdo, int $adminId): array {
    eg_push_ensure($pdo);
    $s = $pdo->prepare('SELECT id, endpoint FROM gebeya_push_subs WHERE admin_id = ?'); $s->execute(array($adminId));
    return $s->fetchAll();
}
/** The person behind an alert key, or 0. */
function eg_push_admin_by_ak(PDO $pdo, string $ak): int {
    if (!preg_match('/^[a-f0-9]{48}$/', $ak)) return 0;
    eg_push_ensure($pdo);
    $s = $pdo->prepare('SELECT admin_id FROM gebeya_push_subs WHERE ak_hash = ? LIMIT 1'); $s->execute(array(hash('sha256', $ak)));
    return (int) $s->fetchColumn();
}
function eg_push_sent_set(PDO $pdo, int $adminId): array {
    eg_push_ensure($pdo);
    $s = $pdo->prepare('SELECT item_key FROM gebeya_push_sent WHERE admin_id = ?'); $s->execute(array($adminId));
    return array_fill_keys($s->fetchAll(PDO::FETCH_COLUMN), true);
}
function eg_push_mark_sent(PDO $pdo, int $adminId, array $keys): void {
    eg_push_ensure($pdo);
    foreach (array_slice($keys, 0, 100) as $k) {
        $pdo->prepare('DELETE FROM gebeya_push_sent WHERE admin_id = ? AND item_key = ?')->execute(array($adminId, $k));
        $pdo->prepare('INSERT INTO gebeya_push_sent (admin_id, item_key, sent_at) VALUES (?,?,?)')->execute(array($adminId, substr($k, 0, 80), date('Y-m-d H:i:s')));
    }
    $pdo->prepare('DELETE FROM gebeya_push_sent WHERE sent_at < ?')->execute(array(date('Y-m-d H:i:s', time() - 14 * 86400)));
}
/** A test alert waits here until the phone fetches it (within 10 minutes). */
function eg_push_test_set(PDO $pdo, int $adminId): void { eg_push_mark_sent($pdo, $adminId, array('__test')); }
function eg_push_test_take(PDO $pdo, int $adminId): bool {
    $s = $pdo->prepare("SELECT sent_at FROM gebeya_push_sent WHERE admin_id = ? AND item_key = '__test'"); $s->execute(array($adminId));
    $t = $s->fetchColumn();
    if (!$t) return false;
    $pdo->prepare("DELETE FROM gebeya_push_sent WHERE admin_id = ? AND item_key = '__test'")->execute(array($adminId));
    return strtotime((string) $t) > time() - 600;
}
/** What the phone shows now. Unread critical/extra items; a waiting test first. */
function eg_push_latest(PDO $pdo, int $adminId, array $caps): array {
    require_once __DIR__ . '/notifications.php';
    if (eg_push_test_take($pdo, $adminId)) return array('title' => 'Etel Gebeya', 'body' => 'Test alert: phone alerts work.', 'count' => 0);
    $list = eg_notif_list($pdo, $caps, $adminId);
    $show = array();
    $extra = explode(',', EG_PUSH_EXTRA_KEYS);
    foreach ($list['items'] as $it) if ($it['unread'] && ($it['level'] === 'critical' || in_array($it['key'], $extra, true))) $show[] = $it;
    return eg_push_summary($show);
}

// ---------- sending ----------
/** One empty push. 'ok', 'gone' (the phone left) or 'fail' (try again). The private key never leaves this function. */
function eg_push_tickle(PDO $pdo, string $endpoint, string $subject) {
    if (!eg_push_endpoint_ok($endpoint)) return 'gone';
    $k = eg_push_keys($pdo); if (!$k) return 'fail';
    $pem = $k['pem'];
    $tok = eg_push_jwt(eg_push_audience($endpoint), $subject, time() + 12 * 3600, function ($in) use ($pem) { $sig = ''; openssl_sign($in, $sig, $pem, OPENSSL_ALGO_SHA256); return $sig; });
    if ($tok === '') return 'fail';
    $ch = curl_init($endpoint);
    curl_setopt_array($ch, array(CURLOPT_POST => true, CURLOPT_POSTFIELDS => '', CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_HTTPHEADER => array('Authorization: vapid t=' . $tok . ', k=' . $k['public'], 'TTL: 3600', 'Urgency: high', 'Content-Length: 0')));
    curl_exec($ch); $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE); $GLOBALS['eg_push_last'] = $code > 0 ? 'HTTP ' . $code : 'connection failed: ' . substr(curl_error($ch), 0, 80); curl_close($ch);
    if ($code >= 200 && $code < 300) return 'ok';
    return ($code === 404 || $code === 410) ? 'gone' : 'fail';
}
/** Tickle every phone of one person, with $send(endpoint) as the sender. Returns phones reached. Gone phones and phones that fail 10 times are forgotten. */
function eg_push_tickle_admin(PDO $pdo, int $adminId, callable $send): int {
    $reached = 0;
    foreach (eg_push_subs_of($pdo, $adminId) as $s) {
        $res = $send($s['endpoint']);
        if ($res === 'ok') { $reached++; $pdo->prepare('UPDATE gebeya_push_subs SET last_ok = ?, fails = 0 WHERE id = ?')->execute(array(date('Y-m-d H:i:s'), $s['id'])); }
        elseif ($res === 'gone') $pdo->prepare('DELETE FROM gebeya_push_subs WHERE id = ?')->execute(array($s['id']));
        else { $pdo->prepare('UPDATE gebeya_push_subs SET fails = fails + 1 WHERE id = ?')->execute(array($s['id'])); $pdo->prepare('DELETE FROM gebeya_push_subs WHERE id = ? AND fails >= 10')->execute(array($s['id'])); }
    }
    return $reached;
}
/** The cron job (every 5 minutes). At most 40 people and about 20 seconds per run. Returns people buzzed. */
function eg_push_tick(PDO $pdo, callable $send): int {
    require_once __DIR__ . '/notifications.php';
    require_once __DIR__ . '/staff_demo.php';
    eg_push_ensure($pdo); eg_staff_ensure($pdo);
    $t0 = time(); $buzzed = 0;
    $ids = $pdo->query('SELECT DISTINCT admin_id FROM gebeya_push_subs LIMIT 40')->fetchAll(PDO::FETCH_COLUMN);
    foreach ($ids as $aid) {
        if (time() - $t0 > 20) break;
        $s = $pdo->prepare('SELECT * FROM gebeya_admins WHERE id = ?'); $s->execute(array((int) $aid));
        $admin = $s->fetch();
        if (!$admin || (eg_staff_is_demo($pdo, $admin) && !eg_staff_test_on($pdo))) { $pdo->prepare('DELETE FROM gebeya_push_subs WHERE admin_id = ?')->execute(array((int) $aid)); continue; }   // gone, or a demo account while Test is OFF
        $caps = gebeya_admin_capabilities($pdo, $admin);
        if (!$caps) { $pdo->prepare('DELETE FROM gebeya_push_subs WHERE admin_id = ?')->execute(array((int) $aid)); continue; }
        $new = eg_push_pick_new(eg_notif_list($pdo, $caps, (int) $aid)['items'], eg_push_sent_set($pdo, (int) $aid));
        if (!$new) continue;
        $keys = array(); foreach ($new as $it) $keys[] = eg_push_sent_key($it);
        if (eg_push_tickle_admin($pdo, (int) $aid, $send) > 0 || !eg_push_subs_of($pdo, (int) $aid)) { eg_push_mark_sent($pdo, (int) $aid, $keys); $buzzed++; }
    }
    return $buzzed;
}

// ---------- API ----------
function eg_push_api(string $action): void {
    $pdo = db();
    if (!$pdo) err('Database unavailable', 500);
    eg_push_ensure($pdo);
    if ($action === 'push_latest') {   // called by the phone's service worker: the alert key is the only credential
        $aid = eg_push_admin_by_ak($pdo, trim((string) ($_POST['ak'] ?? '')));
        if (!$aid) err('Unknown phone', 401);
        $s = $pdo->prepare('SELECT * FROM gebeya_admins WHERE id = ?'); $s->execute(array($aid));
        $admin = $s->fetch();
        require_once __DIR__ . '/staff_demo.php';
        if (!$admin || (eg_staff_is_demo($pdo, $admin) && !eg_staff_test_on($pdo))) err('Not allowed', 403);
        ok(eg_push_latest($pdo, $aid, gebeya_admin_capabilities($pdo, $admin)));
    }
    auth();
    $me = function_exists('current_gebeya_admin') ? current_gebeya_admin() : null;
    if (!$me) err('Phone alerts need a personal sign-in (not the master key).', 403);
    $id = (int) $me['id'];
    switch ($action) {
        case 'push_key':
            $k = eg_push_keys($pdo);
            if (!$k) err('This server cannot make push keys (OpenSSL with elliptic curves is needed).', 500);
            ok(array('key' => $k['public'], 'phones' => count(eg_push_subs_of($pdo, $id))));
        case 'push_subscribe':
            $ak = eg_push_subscribe($pdo, $id, trim((string) ($_POST['endpoint'] ?? '')));
            if ($ak === '') err('This phone address is not accepted.', 400);
            ok(array('ak' => $ak), 'Phone alerts on');
        case 'push_unsubscribe':
            ok(array('removed' => eg_push_unsubscribe($pdo, $id, trim((string) ($_POST['endpoint'] ?? '')))));
        case 'push_test':
            eg_push_test_set($pdo, $id);
            $subject = defined('SITE_URL') ? SITE_URL : 'https://etel.et';
            $n = eg_push_tickle_admin($pdo, $id, function ($ep) use ($pdo, $subject) { return eg_push_tickle($pdo, $ep, $subject); });
            ok(array('reached' => $n, 'why' => $n > 0 ? '' : (string) ($GLOBALS['eg_push_last'] ?? 'no phone saved')));
        default:
            err("Unknown action: $action", 404);
    }
}
