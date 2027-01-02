<?php
/* Etel Madeya G9: "tell me when 3 cars are left". Who may ask, what is sent, once only, and the SMS limits.
   php EtelMadeya/tests/madeya_g9_unit.php      (database settings: see madeya_testkit.php). No real message is sent. */
$LOG = sys_get_temp_dir() . '/madeya_alerts_' . getmypid() . '.log';
putenv('MADEYA_ALERT_LOG=' . $LOG);
require __DIR__ . '/madeya_testkit.php';
list($base, $pdo) = kit_start('madeya_test_g9');
(new Visitor($base))->api('get_vehicle_types');
$one = new Visitor($base, array('controller_id' => 1, 'controller_name' => 'First Person'));
$adm = new Visitor($base, array('admin_id' => 1, 'admin_name' => 'Boss'));
$val = function ($sql) use ($pdo) { try { return $pdo->query($sql)->fetchColumn(); } catch (PDOException $e) { return 0; } };
$sent = function ($channel = null) use ($LOG) {
    usleep(150000);
    $out = array(); foreach (is_file($LOG) ? file($LOG) : array() as $l) { $x = json_decode($l, true); if (!$channel || $x['channel'] === $channel) $out[] = $x; } return $out;
};
$plates = array();
for ($i = 1; $i <= 12; $i++) { $plates[$i] = '1-SD-' . (10000 + $i); $one->api('register', array('plate_number' => $plates[$i], 'vehicle_type_id' => 3)); }
$id = function ($i) use ($val, &$plates) { return (int) $val("SELECT id FROM queue WHERE plate_number = '{$plates[$i]}'"); };
$serve = function () use ($one, $val) { $one->api('serve_vehicle', array('queue_id' => (int) $val("SELECT MIN(id) FROM queue WHERE queue_type = 'normal'"), 'fuel_liters' => 5)); };
$sub = function ($n) { $k = openssl_pkey_new(array('curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC)); $d = openssl_pkey_get_details($k);
    $b = function ($s) { return rtrim(strtr(base64_encode($s), '+/', '-_'), '='); };
    return json_encode(array('endpoint' => "https://fcm.googleapis.com/fcm/send/test-$n", 'keys' => array('p256dh' => $b("\x04" . str_pad($d['ec']['x'], 32, "\0", STR_PAD_LEFT) . str_pad($d['ec']['y'], 32, "\0", STR_PAD_LEFT)), 'auth' => $b(random_bytes(16))))); };
$guest = new Visitor($base);
$driver = new Visitor($base, array('driver_member' => array('name' => 'Driver', 'phone' => '0911000111')));
$ask = function ($v, $i, $channel, $more = array()) use (&$plates) { return $v->api('alert_subscribe', array('plate' => $plates[$i], 'channel' => $channel) + $more); };

$d = $guest->get('/api/index.php?action=alert_status');
t('anyone can ask for a phone alert; SMS is off at first', !empty($d['success']) && strlen((string) ($d['key'] ?? '')) > 80 && ($d['sms'] ?? null) === false, $guest->raw);
t('the private key never leaves the server', strpos($guest->raw, 'PRIVATE') === false);
$r = $ask($guest, 10, 'push', array('subscription' => $sub(1))); t('phone alert saved', !empty($r['success']), $guest->raw);
$r = $ask($guest, 10, 'push', array('subscription' => json_encode(array('endpoint' => 'https://example.com/x', 'keys' => array('p256dh' => 'a', 'auth' => 'b'))))); t('only real phone alert services', empty($r['success']), $guest->raw);
$r = $ask($guest, 3, 'push', array('subscription' => $sub(2))); t('already near: nothing to wait for', ($r['code'] ?? '') === 'ALREADY_NEAR', $guest->raw);
$r = $guest->api('alert_subscribe', array('plate' => '10010', 'channel' => 'push', 'subscription' => $sub(3))); t('a full plate is needed', ($r['code'] ?? '') === 'NOT_QUEUED', $guest->raw);
$r = $ask($driver, 10, 'sms'); t('SMS off: refused', ($r['code'] ?? '') === 'NO_SMS', $driver->raw);

$r = $adm->admin('save_alert_config', array('sms_on' => 1, 'sms_key' => 'TEST-SECRET-KEY', 'limit' => 100)); t('admin switches SMS on', !empty($r['success']), $adm->raw);
$adm->get('/admin/api.php?action=get_alert_config'); t('the SMS key is never sent back', strpos($adm->raw, 'TEST-SECRET') === false && strpos($adm->raw, '"has_key":true') !== false, $adm->raw);
$adm->get('/admin/api.php?action=get_settings'); t('nor with the other settings', strpos($adm->raw, 'TEST-SECRET') === false && strpos($adm->raw, 'PRIVATE') === false);
$guest->admin('save_alert_config', array('sms_on' => 0)); t('admins only', $guest->code === 401);
$r = $ask($guest, 10, 'sms', array('phone' => '0922000222')); t('SMS needs the EtelID sign-in', ($r['code'] ?? '') === 'NOT_SIGNED_IN' && $guest->code === 401, $guest->raw);
$r = $ask($driver, 10, 'sms', array('phone' => '0922000222', 'lang' => 'en')); t('SMS saved for the signed-in driver', !empty($r['success']), $driver->raw);
$ask($driver, 10, 'sms'); t('asking twice keeps one', (int) $val("SELECT COUNT(*) FROM queue_alerts WHERE channel = 'sms'") === 1);

for ($i = 0; $i < 5; $i++) $serve();   // car 10 has 4 before it
t('4 cars before: nothing yet', count($sent()) === 0, json_encode($sent()));
$serve();
$m = $sent('sms');
t('3 cars before: one SMS, to the own EtelID phone only', count($m) === 1 && $m[0]['to'] === '251911000111', json_encode($m));
t('it says the station and how many cars', count($m) === 1 && strpos($m[0]['text'], '3 cars') !== false && strpos($m[0]['text'], 'SD 10010') !== false, $m[0]['text'] ?? '');
t('and one phone alert', count($sent('push')) === 1);
$serve();
t('each alert goes out once', count($sent()) === 2, json_encode($sent()));
t('the phone number is not kept after sending', (int) $val("SELECT COUNT(*) FROM queue_alerts WHERE sent_at IS NOT NULL AND target IS NOT NULL") === 0 && (int) $val("SELECT COUNT(*) FROM queue_alerts WHERE status = 'sent'") === 2);

// limits
for ($i = 13; $i <= 22; $i++) { $plates[$i] = '1-SD-' . (10000 + $i); $one->api('register', array('plate_number' => $plates[$i], 'vehicle_type_id' => 3)); }
$ask($driver, 19, 'sms'); $ask($driver, 20, 'sms');
$r = $ask($driver, 21, 'sms'); t('at most 3 SMS a day for one phone', ($r['code'] ?? '') === 'SMS_LIMIT', $driver->raw);
$r = $driver->api('alert_stop', array('plate' => $plates[20], 'channel' => 'sms')); t('a driver can stop it', !empty($r['success']) && (int) $val("SELECT COUNT(*) FROM queue_alerts WHERE queue_id = " . $id(20)) === 0, $driver->raw);
$adm->admin('save_alert_config', array('sms_on' => 1, 'limit' => 1));
$before = count($sent('sms'));
for ($i = 0; $i < 12; $i++) $serve();
t('the daily limit stops more SMS', count($sent('sms')) === $before, count($sent('sms')) . " was $before");
$ask($guest, 22, 'push', array('subscription' => $sub(9))); $n = count($sent());
$one->api('close_day'); $q = (int) $val("SELECT COUNT(*) FROM queue");
t('nothing is sent on a closed day', count($sent()) === $n);
t('the fill itself is not affected', (int) $val('SELECT COUNT(*) FROM report') >= 19);

$src = rtrim(kit_env('MADEYA_SRC', dirname(__DIR__)), '/');
foreach (array('includes/queue_alerts.php', 'includes/webpush.php', 'includes/admin_alerts.php') as $x) t("$x is there, ASCII and under 30KB", is_file("$src/$x") && filesize("$src/$x") < 30000 && !preg_match('/[^\x00-\x7F]/', file_get_contents("$src/$x")));
$mf = json_decode((string) @file_get_contents("$src/app.webmanifest"), true);
$icons = $mf['icons'] ?? array(); $okIcons = count($icons) > 0; foreach ($icons as $i) $okIcons = $okIcons && is_file("$src/" . $i['src']);
t('install: manifest for this folder only, with real icons', ($mf['scope'] ?? '') === './' && ($mf['start_url'] ?? '') === './' && $okIcons);
t('install: the service worker is there', is_file("$src/sw.js") && strpos(file_get_contents("$src/sw.js"), 'showNotification') !== false);
t('.htaccess lets the manifest through', !preg_match('/webmanifest/', file_get_contents("$src/.htaccess")));
@unlink($LOG);
kit_finish();
