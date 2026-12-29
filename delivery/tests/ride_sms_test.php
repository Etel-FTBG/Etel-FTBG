<?php
// Checks of api/lib/ride_sms.php: ride messages by SMS to the rider. A real (in-memory) database, a fake SMS sender: nothing is ever sent.
// Run: php delivery/tests/ride_sms_test.php
require __DIR__ . '/../api/lib/ride_sms.php';
$f = 0; $total = 0; function t($n, $c) { global $f, $total; $total++; if (!$c) { $f++; echo "FAIL: $n\n"; } }
ini_set('error_log', '/dev/null');

// the wording: no personal data, fits the credits, both languages
foreach (array_keys(etel_ride_sms_events()) as $ev) {
    $en = etel_ride_sms_text($ev, 'en'); $am = etel_ride_sms_text($ev, 'am');
    t("$ev English starts with ETEL Ride, is ASCII, fits 1 credit", strpos($en, 'ETEL Ride:') === 0 && !preg_match('/[^\x20-\x7E]/', $en) && strlen($en) <= 160);
    t("$ev Amharic is Amharic, differs from English, fits 2 credits (140 letters)", $am !== $en && preg_match('/[\x{1200}-\x{137F}]/u', $am) === 1 && mb_strlen($am, 'UTF-8') <= 140);
}
$all = ''; foreach (array('en', 'am') as $l) foreach (array_keys(etel_ride_sms_events()) as $ev) $all .= etel_ride_sms_text($ev, $l) . ' ';
t('no text carries a name, plate, PIN, price, place, phone or link', !preg_match('/PIN|plate|ETB|birr|\+251|http|driver [A-Z]/', $all) && !preg_match('/[0-9]/', $all));
t('unknown event has no text; unknown language is English', etel_ride_sms_text('nope', 'en') === null && etel_ride_sms_text('started', 'zz') === etel_ride_sms_text('started', 'en'));
t('the file is plain ASCII', !preg_match('/[^\x00-\x7F]/', file_get_contents(__DIR__ . '/../api/lib/ride_sms.php')));
t('events are cleaned to known ones, in a fixed order', etel_ride_sms_clean_events(array('cancelled', 'x', 'accepted')) === array('accepted', 'cancelled'));

// the shared decision, with the ride switch name
$on = array('on' => true, 'events' => array('accepted', 'cancelled'), 'cap' => 2);
t('ride: normal change is sent', etel_order_sms_decide($on, 'accepted', array(), '0911234567', 'smsethiopia', 0, false, 'notif_ride_sms') === 'send');
t('ride: the rider\'s own SMS switch (notif_ride_sms) turns it off', etel_order_sms_decide($on, 'accepted', array('notif_ride_sms' => false), '0911234567', 'smsethiopia', 0, false, 'notif_ride_sms') === 'customer_sms_off');
t('ride: the ORDER sms switch does not affect rides', etel_order_sms_decide($on, 'accepted', array('notif_order_sms' => false), '0911234567', 'smsethiopia', 0, false, 'notif_ride_sms') === 'send');
t('ride: "Ride updates" off (notif_order_updates) turns it off too', etel_order_sms_decide($on, 'accepted', array('notif_order_updates' => false), '0911234567', 'smsethiopia', 0, false, 'notif_ride_sms') === 'customer_updates_off');
t('order messages are unchanged: the default switch name is notif_order_sms', etel_order_sms_decide(array('on' => true, 'events' => array('delivered'), 'cap' => 2), 'delivered', array('notif_order_sms' => false), '0911234567', 'smsethiopia', 0, false) === 'customer_sms_off' && etel_order_sms_decide(array('on' => true, 'events' => array('delivered'), 'cap' => 2), 'delivered', array('notif_ride_sms' => false), '0911234567', 'smsethiopia', 0, false) === 'send');

// a real in-memory database
$pdo = new PDO('sqlite::memory:'); $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->exec("CREATE TABLE pricing_rules (rule_key VARCHAR(80) PRIMARY KEY, rule_value TEXT, description TEXT)");
$pdo->exec("CREATE TABLE users (id INTEGER PRIMARY KEY, phone TEXT, settings_json TEXT)");
$pdo->exec("CREATE TABLE rides (id INTEGER PRIMARY KEY, passenger_id INT, pickup_address TEXT, status TEXT)");
$pdo->exec("INSERT INTO users VALUES (1,'0911234567',NULL),(2,'0922000111','{\"notif_ride_sms\":false}'),(3,'0933000222','{\"language\":\"am\"}'),(4,'',NULL)");
$pdo->exec("INSERT INTO rides VALUES (1,1,'Bole','accepted'),(2,1,'Bole','accepted'),(3,1,'Bole','accepted'),(4,2,'Bole','accepted'),(5,3,'Bole','accepted'),(6,1,'Street hail','accepted'),(7,4,'Bole','accepted'),(8,NULL,'Bole','accepted')");
$s = etel_ride_sms_settings($pdo);
t('a fresh database: OFF, default events accepted + cancelled, cap 10', $s['on'] === false && $s['events'] === array('accepted', 'cancelled') && $s['cap'] === 10);
$GLOBALS['ETEL_RIDE_SMS_PROVIDER'] = 'smsethiopia'; $sent = array();
$GLOBALS['ETEL_RIDE_SMS_SENDER'] = function ($p, $x) use (&$sent) { $sent[] = array($p, $x); return 'sent'; };
t('while OFF nothing is sent', etel_ride_sms_event($pdo, 1, 'accepted') === 'off' && count($sent) === 0);
etel_ride_sms_settings_save($pdo, true, array('accepted', 'bogus', 'started'), 2);
$s = etel_ride_sms_settings($pdo);
t('saving keeps known events and the cap; the order settings are separate', $s['on'] && $s['events'] === array('accepted', 'started') && $s['cap'] === 2 && etel_order_sms_settings($pdo)['on'] === false);
t('saving the same values again works', etel_ride_sms_settings_save($pdo, true, array('started', 'accepted'), 2)['cap'] === 2);
t('ON: the rider gets the accepted text on their phone', etel_ride_sms_event($pdo, 1, 'accepted') === 'send' && count($sent) === 1 && $sent[0][0] === '0911234567' && strpos($sent[0][1], 'accepted your ride') !== false);
t('the same ride + event again is not sent twice', etel_ride_sms_event($pdo, 1, 'accepted') === 'already' && count($sent) === 1);
t('an event the admin did not tick is not sent', etel_ride_sms_event($pdo, 1, 'finished') === 'event_not_chosen');
t('another event of the same ride is sent', etel_ride_sms_event($pdo, 1, 'started') === 'send' && count($sent) === 2);
t('the daily limit (2) stops that rider\'s next ride', etel_ride_sms_event($pdo, 2, 'accepted') === 'daily_cap' && count($sent) === 2);
t('a rider who switched ride SMS off gets nothing', etel_ride_sms_event($pdo, 4, 'accepted') === 'customer_sms_off');
t('the rider\'s Amharic choice sends the Amharic text', etel_ride_sms_event($pdo, 5, 'accepted') === 'send' && preg_match('/[\x{1200}-\x{137F}]/u', $sent[count($sent) - 1][1]) === 1);
t('a street hail gets nothing', etel_ride_sms_event($pdo, 6, 'accepted') === 'street_hail');
t('a rider with no phone gets nothing', etel_ride_sms_event($pdo, 7, 'accepted') === 'no_phone');
t('a ride with no rider gets nothing and does not break', etel_ride_sms_event($pdo, 8, 'accepted') === 'no_rider' && etel_ride_sms_event($pdo, 999, 'accepted') === 'no_rider');
$GLOBALS['ETEL_RIDE_SMS_PROVIDER'] = '';
t('no SMS service: nothing sent', etel_ride_sms_event($pdo, 3, 'accepted') === 'no_provider');
$GLOBALS['ETEL_RIDE_SMS_PROVIDER'] = 'smsethiopia';
etel_ride_sms_settings_save($pdo, true, array('accepted'), 50);
$GLOBALS['ETEL_RIDE_SMS_SENDER'] = function ($p, $x) { return 'failed'; };
t('a failed send is recorded as failed', etel_ride_sms_event($pdo, 3, 'accepted') === 'send' && $pdo->query("SELECT status FROM ride_sms_log WHERE ride_id = 3")->fetchColumn() === 'failed');
$GLOBALS['ETEL_RIDE_SMS_SENDER'] = function ($p, $x) { throw new Exception('boom'); };
$pdo->exec("INSERT INTO rides VALUES (9,3,'Bole','accepted')");
t('a sender that throws does not break the ride', etel_ride_sms_event($pdo, 9, 'accepted') === 'send' && $pdo->query("SELECT status FROM ride_sms_log WHERE ride_id = 9")->fetchColumn() === 'failed');
$st = etel_ride_sms_stats($pdo);
t('stats count sent and failed', $st['sent_7d'] === 3 && $st['failed_7d'] === 2, json_encode($st));
$log = $pdo->query("SELECT * FROM ride_sms_log")->fetchAll(PDO::FETCH_ASSOC);
t('the log keeps only ride id, event, rider id and status (no phone, no text)', count($log) > 0 && array_keys($log[0]) === array('ride_id', 'event', 'passenger_id', 'status', 'created_at') && strpos(json_encode($log), '0911') === false && strpos(json_encode($log), 'ETEL Ride') === false);

// wiring: every place a ride changes
$base = __DIR__ . '/../api/';
$rc = file_get_contents($base . 'controllers/RideController.php'); $rf = file_get_contents($base . 'lib/ride_fare.php');
t('driver accepts + rider accepts a price offer both send the accepted text', substr_count($rc, "etel_ride_sms_event(\$pdo, \$rid, 'accepted')") === 2);
t('starting the trip sends the started text', strpos($rc, "etel_ride_sms_event(\$pdo, \$rid, 'started')") !== false);
t('a driver cancelling a trip in progress sends the cancelled text; a re-dispatched ride does not', strpos($rc, "etel_ride_sms_event(\$pdo, \$rid, 'cancelled')") !== false && substr_count($rc, "etel_ride_sms_event(\$pdo, \$rid, 'cancelled')") === 1);
t('completion sends the finished text from the one payment function, after the money is settled', preg_match("/rides_incentives_after_complete.*?etel_ride_sms_event\(\\\$pdo, \\\$rideId, 'finished'\).*?return true;/s", $rf) === 1);
t('every hook is wrapped so it can never break a ride', preg_match_all("/try \{ require_once [^;]*ride_sms\.php'; etel_ride_sms_event\([^;]*; \} catch \(Exception \\\$e\)/", $rc . $rf) === 5);
$ctl = file_get_contents($base . 'controllers/OrderSmsController.php'); $boot = file_get_contents($base . 'boot.php');
t('both ride admin actions need settings.manage and are routed', substr_count($ctl, "require_admin(\$pdo, 'settings.manage')") === 4 && strpos($boot, "case 'admin_get_ride_sms': case 'admin_save_ride_sms':") !== false);
t('the rider can switch it off (allowed + default on) and the Ride app shows the switch', strpos(file_get_contents($base . 'controllers/OrderController.php'), "'notif_ride_sms'") !== false && strpos(file_get_contents(__DIR__ . '/../js/ride-w2.js'), 'notif_ride_sms') !== false);
t('nothing logs a phone number or a message text', !preg_match('/error_log\([^;]*(phone|\$text|\$key)/i', file_get_contents($base . 'lib/ride_sms.php')));
echo $f ? "FAILED $f\n" : "ok ($total checks)\n";
exit($f ? 1 : 0);
