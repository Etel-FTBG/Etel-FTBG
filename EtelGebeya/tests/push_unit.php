<?php
// Gebeya phone alerts: rules, real ECDSA signing, storage and the cron tick on SQLite; plus source wiring checks.
$P = 0; $F = 0;
function t($ok, $name) { global $P, $F; if ($ok) { $P++; } else { $F++; echo "FAIL: $name\n"; } }
// stand-in for config.php's capability lookup: role text "caps:a,b" or "*"
function gebeya_admin_capabilities(PDO $pdo, array $admin): array { return $admin['role'] === 'Super Admin' ? array('*') : array_filter(explode(',', (string) ($GLOBALS['CAPS'][$admin['role']] ?? ''))); }
require __DIR__ . '/../api/staff_demo.php';
require __DIR__ . '/../api/notifications.php';
require __DIR__ . '/../api/push.php';

// ---- pure rules
foreach (array('https://fcm.googleapis.com/fcm/send/abc', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-par02p.notify.windows.com/w/?token=1', 'https://web.push.apple.com/Qx') as $u) t(eg_push_endpoint_ok($u), "allowed $u");
foreach (array('http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://evil.example.com/x', 'https://fcm.googleapis.com:8080/x', 'https://u:p@fcm.googleapis.com/x', 'https://fcm.googleapis.com/x y', '', 'https://169.254.169.254/latest', 'https://fcm.googleapis.com.evil.com/x') as $u) t(!eg_push_endpoint_ok($u), "refused $u");
t(eg_push_audience('https://FCM.googleapis.com/fcm/send/abc') === 'https://fcm.googleapis.com', 'audience');
t(eg_push_der_to_raw('x') === false && eg_push_der_to_raw("\x30\x02\x01\x01") === false, 'bad DER refused');

// real key + real signature, verified with the public key
$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
$k = eg_push_keys($pdo);
t($k && strlen(base64_decode(strtr($k['public'], '-_', '+/'))) === 65, 'VAPID key made, 65 byte public point');
t(eg_push_keys($pdo) === $k, 'key made once');
$pem = $k['pem'];
$tok = eg_push_jwt('https://fcm.googleapis.com', 'https://shop.etel.et', time() + 3600, function ($in) use ($pem) { $s = ''; openssl_sign($in, $s, $pem, OPENSSL_ALGO_SHA256); return $s; });
$parts = explode('.', $tok);
t(count($parts) === 3, 'JWT has 3 parts');
$claims = json_decode(base64_decode(strtr($parts[1], '-_', '+/')), true);
t($claims['aud'] === 'https://fcm.googleapis.com' && $claims['sub'] === 'https://shop.etel.et' && $claims['exp'] > time(), 'JWT claims');
$raw = base64_decode(strtr($parts[2], '-_', '+/'));
t(strlen($raw) === 64, 'signature is 64 raw bytes');
// raw -> DER -> openssl_verify
$der = function ($r) { $r = ltrim($r, "\x00"); if (ord($r[0]) & 0x80) $r = "\x00" . $r; return "\x02" . chr(strlen($r)) . $r; };
$body = $der(substr($raw, 0, 32)) . $der(substr($raw, 32));
$pub = openssl_pkey_get_public(openssl_pkey_get_details(openssl_pkey_get_private($pem))['key']);
t(openssl_verify($parts[0] . '.' . $parts[1], "\x30" . chr(strlen($body)) . $body, $pub, OPENSSL_ALGO_SHA256) === 1, 'signature verifies with the public key');
t(eg_push_jwt('a', 'b', 1, function () { return 'garbage'; }) === '', 'bad signature gives no token');

// pick_new + summary
$items = array(
    array('key' => 'disputes_open', 'level' => 'critical', 'count' => 2, 'text' => '2 open dispute(s) need an answer', 'unread' => true),
    array('key' => 'reviews_pending', 'level' => 'normal', 'count' => 3, 'text' => '3 review(s) to moderate', 'unread' => true),
    array('key' => 'payouts_pending', 'level' => 'normal', 'count' => 1, 'text' => '1 seller payout request(s)', 'unread' => true),
    array('key' => 'orders_late', 'level' => 'critical', 'count' => 1, 'text' => '1 order(s) waiting', 'unread' => false),
);
$new = eg_push_pick_new($items, array());
t(array_column($new, 'key') === array('disputes_open', 'payouts_pending'), 'critical + payouts only; reviews and read items stay quiet');
t(eg_push_pick_new($items, array('disputes_open:2' => true, 'payouts_pending:1' => true)) === array(), 'already pushed is skipped');
$items[0]['count'] = 3;
t(array_column(eg_push_pick_new($items, array('disputes_open:2' => true, 'payouts_pending:1' => true)), 'key') === array('disputes_open'), 'a growing count buzzes again');
t(eg_push_summary(array())['count'] === 0, 'summary of nothing');
$sm = eg_push_summary($new);
t(strpos($sm['body'], 'open dispute') !== false && strpos($sm['body'], '(+1 more)') !== false, 'summary: top item and how many more');

// ---- storage + tick
$pdo->exec("CREATE TABLE gebeya_admins (id INTEGER PRIMARY KEY AUTOINCREMENT, full_name TEXT, phone TEXT, password_hash TEXT, role TEXT, is_etelgroup_managed INT, etel_id TEXT, created_at TEXT)");
$pdo->exec("CREATE TABLE gebeya_admin_sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, admin_id INT, token TEXT, expires_at TEXT, created_at TEXT)");
$pdo->exec("CREATE TABLE gebeya_role_permissions (id INTEGER PRIMARY KEY AUTOINCREMENT, role_name TEXT, capabilities TEXT, created_at TEXT, updated_at TEXT)");
$pdo->exec("CREATE TABLE settings (key_name TEXT PRIMARY KEY, value TEXT)");
$pdo->exec("CREATE TABLE disputes (id INTEGER PRIMARY KEY, status TEXT)");
$pdo->exec("CREATE TABLE vendor_payouts (id INTEGER PRIMARY KEY, status TEXT)");
$pdo->exec("INSERT INTO gebeya_admins (full_name, phone, role, created_at) VALUES ('Owner','0911000001','Super Admin','x'),('Agent','0911000002','Agent','x'),('Nobody','0911000003','Nobody','x')");
$GLOBALS['CAPS'] = array('Agent' => 'support.view');
$ep1 = 'https://fcm.googleapis.com/fcm/send/AAA'; $ep2 = 'https://fcm.googleapis.com/fcm/send/BBB';
t(eg_push_subscribe($pdo, 1, 'https://evil.example.com/x') === '', 'bad endpoint not saved');
$ak1 = eg_push_subscribe($pdo, 1, $ep1);
t(preg_match('/^[a-f0-9]{48}$/', $ak1) === 1, 'alert key made');
$stored = $pdo->query('SELECT ak_hash FROM gebeya_push_subs')->fetchAll(PDO::FETCH_COLUMN);
t(!in_array($ak1, $stored, true) && $stored[0] === hash('sha256', $ak1), 'only the hash of the alert key is stored');
t(eg_push_admin_by_ak($pdo, $ak1) === 1 && eg_push_admin_by_ak($pdo, str_repeat('a', 48)) === 0 && eg_push_admin_by_ak($pdo, 'x') === 0, 'alert key finds the person');
eg_push_subscribe($pdo, 1, $ep1);
t((int) $pdo->query('SELECT COUNT(*) FROM gebeya_push_subs')->fetchColumn() === 1, 'same phone twice is one phone');
for ($i = 0; $i < 7; $i++) eg_push_subscribe($pdo, 2, "https://fcm.googleapis.com/fcm/send/P$i");
t(count(eg_push_subs_of($pdo, 2)) === EG_PUSH_MAX_PHONES, 'at most 5 phones per person');
eg_push_subscribe($pdo, 3, $ep2);
$pdo->exec("DELETE FROM gebeya_push_subs WHERE admin_id = 2");
$sent = array();
$send = function ($ep) use (&$sent) { $sent[] = $ep; return 'ok'; };
t(eg_push_tick($pdo, $send) === 0 && $sent === array(), 'nothing waiting: no buzz');
$pdo->exec("INSERT INTO disputes (status) VALUES ('open')");
t(eg_push_tick($pdo, $send) === 1 && $sent === array($ep1), 'a new dispute buzzes the owner once');
t(eg_push_tick($pdo, $send) === 0 && count($sent) === 1, 'not again on the next run');
$pdo->exec("INSERT INTO disputes (status) VALUES ('open')");
t(eg_push_tick($pdo, $send) === 1 && count($sent) === 2, 'a growing count buzzes again');
t((int) $pdo->query('SELECT COUNT(*) FROM gebeya_push_subs WHERE admin_id = 3')->fetchColumn() === 0, 'a person with no rights loses their phones');
// failed send: not marked sent, tried again
$pdo->exec("INSERT INTO disputes (status) VALUES ('open')");
$fail = function ($ep) { return 'fail'; };
t(eg_push_tick($pdo, $fail) === 0, 'failed send is not counted');
t(eg_push_tick($pdo, $send) === 1, 'and is tried again next time');
// gone phone is forgotten
$pdo->exec("INSERT INTO disputes (status) VALUES ('open')");
$gone = function ($ep) { return 'gone'; };
eg_push_tick($pdo, $gone);
t(eg_push_subs_of($pdo, 1) === array(), 'a phone that left is forgotten');
// 10 failures remove a phone
$ak = eg_push_subscribe($pdo, 1, $ep1);
for ($i = 0; $i < 10; $i++) eg_push_tickle_admin($pdo, 1, $fail);
t(eg_push_subs_of($pdo, 1) === array(), 'phone removed after 10 failures');
// read in the bell = no buzz
eg_push_subscribe($pdo, 1, $ep1);
$L = eg_notif_list($pdo, array('*'), 1); eg_notif_mark($pdo, 1, 'all', $L['items']);
$pdo->exec("DELETE FROM gebeya_push_sent");
$before = count($sent);
eg_push_tick($pdo, $send);
t(count($sent) === $before, 'items read in the bell do not buzz');

// demo account only while Test is ON
$pdo->exec("INSERT INTO gebeya_admins (full_name, phone, role, created_at) VALUES ('Demo','0900300001','Agent','x')");
eg_staff_ensure($pdo);
$pdo->exec("INSERT INTO gebeya_staff_demo (admin_id, demo_key, role_name, created_at) VALUES (4,'support_agent','Agent','x')");
$GLOBALS['CAPS']['Agent'] = 'support.view';
eg_push_subscribe($pdo, 4, 'https://fcm.googleapis.com/fcm/send/DEMO');
eg_push_tick($pdo, $send);
t(eg_push_subs_of($pdo, 4) === array(), 'demo phones removed while Test period is OFF');

// latest: what the phone shows
$pdo->exec("DELETE FROM gebeya_notif_reads");
$lat = eg_push_latest($pdo, 1, array('*'));
t($lat['count'] === 1 && strpos($lat['body'], 'open dispute') !== false, 'push_latest shows the waiting item');
eg_push_test_set($pdo, 1);
t(strpos(eg_push_latest($pdo, 1, array('*'))['body'], 'Test alert') === 0, 'a waiting test alert shows first');
t(strpos(eg_push_latest($pdo, 1, array('*'))['body'], 'Test alert') === false, 'and only once');
t(eg_push_latest($pdo, 1, array('nothing.view'))['count'] === 0, 'no rights, nothing shown');

// ---- wiring (source checks)
$adm = file_get_contents(__DIR__ . '/../api/admin.php');
t(strpos($adm, "strncmp(\$action, 'push_', 5)") !== false && strpos($adm, 'eg_push_api') !== false, 'admin.php dispatches push_');
$api = file_get_contents(__DIR__ . '/../api/push.php');
t(preg_match("/push_latest.*?auth\(\)/s", $api) === 1 && strpos($api, "case 'push_subscribe'") !== false, 'push_latest is before auth, the rest after');
t(strpos($api, 'settings') === false, 'the private key is not in the Settings table');
t(strpos($api, 'CURLOPT_FOLLOWLOCATION => false') !== false, 'redirects off');
$sw = file_get_contents(__DIR__ . '/../admin-sw.js');
t(strpos($sw, 'X-Auth') === false && strpos($sw, 'localStorage') === false && strpos($sw, 'eg_admin_token') === false, 'worker never touches the session token');
t(strpos($sw, "'push'") !== false && strpos($sw, 'notificationclick') !== false && strpos($sw, 'push_latest') !== false, 'worker handles push and click');
$h = file_get_contents(__DIR__ . '/../admin.html');
t(strpos($h, 'admin-push.js') !== false, 'admin.html loads the phone alerts card');
$cr = file_get_contents(__DIR__ . '/../cron/push_alerts.php');
t(strpos($cr, "PHP_SAPI !== 'cli'") !== false && strpos($cr, 'eg_push_tick') !== false, 'cron script is CLI only');
foreach (array('api/push.php', 'admin-sw.js', 'admin-push.js', 'cron/push_alerts.php') as $f) {
    t(!preg_match('/[^\x00-\x7F]/', file_get_contents(__DIR__ . '/../' . $f)), "$f is ASCII");
    t(filesize(__DIR__ . '/../' . $f) < 30000, "$f under 30KB");
}
echo "passed $P, failed $F\n"; exit($F ? 1 : 0);
