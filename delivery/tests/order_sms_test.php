<?php
// Checks of api/lib/order_sms.php: the decision, the wording, the settings and the once-per-event log. A real (in-memory) database,
// a fake SMS sender: nothing is ever sent.  Run: php delivery/tests/order_sms_test.php
require __DIR__ . '/../api/lib/order_sms.php';
$f = 0; $total = 0; function t($n, $c) { global $f, $total; $total++; if (!$c) { $f++; echo "FAIL: $n\n"; } }

$on = array('on' => true, 'events' => array('on_the_way', 'delivered'), 'cap' => 3);
$off = array('on' => false, 'events' => array('delivered'), 'cap' => 3);
t('off by default: nothing is decided without the switch', etel_order_sms_decide($off, 'delivered', array(), '0911234567', 'smsethiopia', 0, false) === 'off');
t('a missing config is off', etel_order_sms_decide(null, 'delivered', array(), '0911234567', 'smsethiopia', 0, false) === 'off');
t('a normal order change is sent', etel_order_sms_decide($on, 'delivered', array(), '0911234567', 'smsethiopia', 0, false) === 'send');
t('an event the admin did not tick is not sent', etel_order_sms_decide($on, 'preparing', array(), '0911234567', 'smsethiopia', 0, false) === 'event_not_chosen');
t('a customer with Order updates off gets none', etel_order_sms_decide($on, 'delivered', array('notif_order_updates' => false), '0911234567', 'smsethiopia', 0, false) === 'customer_updates_off');
t('a customer with the SMS switch off gets none', etel_order_sms_decide($on, 'delivered', array('notif_order_sms' => false), '0911234567', 'smsethiopia', 0, false) === 'customer_sms_off');
t('the SMS switch set to 0 also counts as off', etel_order_sms_decide($on, 'delivered', array('notif_order_sms' => 0), '0911234567', 'smsethiopia', 0, false) === 'customer_sms_off');
t('a customer who never touched the switch gets it (default on)', etel_order_sms_decide($on, 'delivered', array('language' => 'am'), '0911234567', 'smsethiopia', 0, false) === 'send');
t('no SMS service on the server: not sent', etel_order_sms_decide($on, 'delivered', array(), '0911234567', '', 0, false) === 'no_provider');
t('a bad or empty phone: not sent', etel_order_sms_decide($on, 'delivered', array(), '12', 'smsethiopia', 0, false) === 'no_phone' && etel_order_sms_decide($on, 'delivered', array(), '', 'smsethiopia', 0, false) === 'no_phone');
t('the same order + event is never sent twice', etel_order_sms_decide($on, 'delivered', array(), '0911234567', 'smsethiopia', 0, true) === 'already');
t('the daily limit stops the 4th text', etel_order_sms_decide($on, 'delivered', array(), '0911234567', 'smsethiopia', 2, false) === 'send' && etel_order_sms_decide($on, 'delivered', array(), '0911234567', 'smsethiopia', 3, false) === 'daily_cap');

// the wording: only the code and the status
foreach (array_keys(etel_order_sms_events()) as $ev) {
    $en = etel_order_sms_text($ev, 'E-1234', 'en'); $am = etel_order_sms_text($ev, 'E-1234', 'am');
    t("$ev English has the code and ETEL, is ASCII and fits one credit", strpos($en, 'E-1234') !== false && strpos($en, 'ETEL') === 0 && !preg_match('/[^\x20-\x7E]/', $en) && strlen($en) <= 160 && strpos($en, '{') === false);
    t("$ev Amharic has the code, differs from English and keeps no marks", strpos($am, 'E-1234') !== false && $am !== $en && strpos($am, '{') === false && preg_match('/[\x{1200}-\x{137F}]/u', $am) === 1);
    t("$ev Amharic fits two credits (140 letters)", mb_strlen($am, 'UTF-8') <= 140);
}
t('an unknown event has no text', etel_order_sms_text('nope', 'E-1', 'en') === null);
t('an unknown language is English', etel_order_sms_text('delivered', 'E-1', 'zz') === etel_order_sms_text('delivered', 'E-1', 'en'));
t('the order code is cleaned (no markup, no spaces)', etel_order_sms_text('delivered', '<b>E 12</b>', 'en') === 'ETEL: your order bE12b has arrived. Thank you!');
$all = ''; foreach (array('en', 'am') as $l) foreach (array_keys(etel_order_sms_events()) as $ev) $all .= etel_order_sms_text($ev, 'E-1', $l) . ' ';
t('the wording never asks for or shows a name, address, price, courier or phone', !preg_match('/name|address|price|birr|ETB|phone|courier name|\+251|http/i', preg_replace('/a courier is on the way to the shop/i', '', $all)));
t('the file itself is plain ASCII', !preg_match('/[^\x00-\x7F]/', file_get_contents(__DIR__ . '/../api/lib/order_sms.php')));
t('events are cleaned to known ones, in a fixed order', etel_order_sms_clean_events(array('delivered', 'hack', 'preparing')) === array('preparing', 'delivered') && etel_order_sms_clean_events('delivered,xx') === array('delivered'));
t('the daily cap is kept between 1 and 50', etel_order_sms_clean_cap(0) === 1 && etel_order_sms_clean_cap(999) === 50 && etel_order_sms_clean_cap('7') === 7);

// a real in-memory database
$pdo = new PDO('sqlite::memory:'); $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->exec("CREATE TABLE pricing_rules (rule_key VARCHAR(80) PRIMARY KEY, rule_value TEXT, description TEXT)");
$pdo->exec("CREATE TABLE users (id INTEGER PRIMARY KEY, phone TEXT, settings_json TEXT)");
$pdo->exec("INSERT INTO users (id, phone) VALUES (1, '0911234567'), (2, '0922000111'), (3, '')");
$s = etel_order_sms_settings($pdo);
t('a fresh database: OFF, default events, cap 10', $s['on'] === false && $s['events'] === array('on_the_way', 'delivered', 'cancelled') && $s['cap'] === 10);
$GLOBALS['ETEL_ORDER_SMS_PROVIDER'] = 'smsethiopia'; $sent = array();
$GLOBALS['ETEL_ORDER_SMS_SENDER'] = function ($phone, $text) use (&$sent) { $sent[] = array($phone, $text); return 'sent'; };
$u = array();
t('while OFF nothing is sent and nothing is written', etel_order_sms_for_order($pdo, 10, 1, 'E-10', 'delivered', $u) === 'off' && count($sent) === 0);
etel_order_sms_settings_save($pdo, true, array('delivered', 'bogus', 'on_the_way'), 2);
$s = etel_order_sms_settings($pdo);
t('saving keeps only known events and the cap', $s['on'] === true && $s['events'] === array('on_the_way', 'delivered') && $s['cap'] === 2);
t('saving the same values again works (no duplicate key)', etel_order_sms_settings_save($pdo, true, array('delivered', 'on_the_way'), 2)['cap'] === 2);
t('ON: the delivered text is sent to the customer\'s phone', etel_order_sms_for_order($pdo, 10, 1, 'E-10', 'delivered', $u) === 'send' && count($sent) === 1 && $sent[0][0] === '0911234567' && strpos($sent[0][1], 'E-10') !== false);
t('the same order + event again: not sent twice', etel_order_sms_for_order($pdo, 10, 1, 'E-10', 'delivered', $u) === 'already' && count($sent) === 1);
t('another event of the same order is sent', etel_order_sms_for_order($pdo, 10, 1, 'E-10', 'on_the_way', $u) === 'send' && count($sent) === 2);
t('the daily limit (2) stops the next order of that customer', etel_order_sms_for_order($pdo, 11, 1, 'E-11', 'delivered', $u) === 'daily_cap' && count($sent) === 2);
t('another customer is not affected by that limit', etel_order_sms_for_order($pdo, 12, 2, 'E-12', 'delivered', $u) === 'send' && count($sent) === 3);
t('a customer with no phone gets nothing', etel_order_sms_for_order($pdo, 13, 3, 'E-13', 'delivered', $u) === 'no_phone');
t('an event not ticked is not sent', etel_order_sms_for_order($pdo, 14, 2, 'E-14', 'preparing', $u) === 'event_not_chosen');
t('the customer\'s Amharic choice sends the Amharic text', etel_order_sms_for_order($pdo, 15, 2, 'E-15', 'on_the_way', array('language' => 'am')) === 'send' && preg_match('/[\x{1200}-\x{137F}]/u', $sent[count($sent) - 1][1]) === 1);
$GLOBALS['ETEL_ORDER_SMS_PROVIDER'] = '';
t('no SMS service: nothing is sent', etel_order_sms_for_order($pdo, 16, 2, 'E-16', 'delivered', $u) === 'no_provider' && count($sent) === 4);
$GLOBALS['ETEL_ORDER_SMS_PROVIDER'] = 'smsethiopia';
$GLOBALS['ETEL_ORDER_SMS_SENDER'] = function ($p, $t) { return 'failed'; };
etel_order_sms_settings_save($pdo, true, array('delivered'), 50);
t('a failed send is recorded as failed', etel_order_sms_for_order($pdo, 17, 2, 'E-17', 'delivered', $u) === 'send' && $pdo->query("SELECT status FROM order_sms_log WHERE order_id = 17")->fetchColumn() === 'failed');
$GLOBALS['ETEL_ORDER_SMS_SENDER'] = function ($p, $t) { throw new Exception('boom'); };
t('a sender that throws does not break the order', etel_order_sms_for_order($pdo, 18, 2, 'E-18', 'delivered', $u) === 'send' && $pdo->query("SELECT status FROM order_sms_log WHERE order_id = 18")->fetchColumn() === 'failed');
$st = etel_order_sms_stats($pdo);
t('stats count sent and failed', $st['sent_7d'] === 4 && $st['failed_7d'] === 2);
$log = $pdo->query("SELECT * FROM order_sms_log")->fetchAll(PDO::FETCH_ASSOC);
t('the log keeps only order id, event, customer id and status (no phone, no text)', count($log) > 0 && array_keys($log[0]) === array('order_id', 'event', 'customer_id', 'status', 'created_at') && strpos(json_encode($log), '0911') === false && strpos(json_encode($log), 'ETEL:') === false);

// wiring
$base = __DIR__ . '/../api/';
$notify = file_get_contents($base . 'lib/order_notify.php'); $ctl = file_get_contents($base . 'controllers/OrderSmsController.php'); $boot = file_get_contents($base . 'boot.php');
t('every order change reaches the SMS through etel_notify_order_status', strpos($notify, "order_sms.php") !== false && strpos($notify, 'etel_order_sms_for_order(') !== false);
t('the SMS hook is wrapped so it can never break an order', preg_match('/try \{\s*require_once __DIR__ \. \'\/order_sms\.php\';.*?\} catch \(Exception \$e\)/s', $notify) === 1);
t('every admin action (order and ride) needs settings.manage', substr_count($ctl, "require_admin(\$pdo, 'settings.manage')") === 4);
t('both admin actions are routed in boot.php', strpos($boot, "case 'admin_get_order_sms': case 'admin_save_order_sms':") !== false);
t('nothing logs a phone number or a message text', !preg_match('/error_log\([^;]*(phone|\$text|\$key)/i', file_get_contents($base . 'lib/order_sms.php') . $ctl));
t('a customer can switch it off (allowed in customer_update_settings, shown in the app)', strpos(file_get_contents($base . 'controllers/OrderController.php'), "'notif_order_sms'") !== false && strpos(file_get_contents(__DIR__ . '/../js/customer-sms-switch.js'), 'notif_order_sms') !== false && strpos(file_get_contents(__DIR__ . '/../customer.html'), 'js/customer-sms-switch.js') !== false);

// end to end through the real hook, etel_notify_order_status() (the phone-alert part cannot run on this test database; that is expected and harmless)
ini_set('error_log', '/dev/null');
require_once __DIR__ . '/../api/lib/order_notify.php';
$e = new PDO('sqlite::memory:'); $e->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$e->exec("CREATE TABLE pricing_rules (rule_key TEXT PRIMARY KEY, rule_value TEXT, description TEXT)");
$e->exec("CREATE TABLE users (id INTEGER PRIMARY KEY, phone TEXT, settings_json TEXT)");
$e->exec("CREATE TABLE orders (id INTEGER PRIMARY KEY, customer_id INT, order_code TEXT, status TEXT)");
$e->exec("INSERT INTO users VALUES (1,'0911234567',NULL),(2,'0922000111','{\"notif_order_sms\":false}'),(3,'0933000222','{\"notif_order_updates\":false}')");
$e->exec("INSERT INTO orders VALUES (1,1,'E-1','in_transit'),(2,2,'E-2','in_transit'),(3,3,'E-3','in_transit')");
$GLOBALS['ETEL_ORDER_SMS_PROVIDER'] = 'smsethiopia'; $got = array();
$GLOBALS['ETEL_ORDER_SMS_SENDER'] = function ($p, $t) use (&$got) { $got[] = array($p, $t); return 'sent'; };
etel_notify_order_status($e, 1);
t('end to end: an order change sends nothing while the admin switch is off', count($got) === 0);
etel_order_sms_settings_save($e, true, array('on_the_way'), 10);
etel_notify_order_status($e, 1); etel_notify_order_status($e, 1);
t('end to end: switched on, the customer gets ONE text even if the change is reported twice', count($got) === 1 && $got[0][0] === '0911234567' && $got[0][1] === 'ETEL: your order E-1 is on the way.');
etel_notify_order_status($e, 2); etel_notify_order_status($e, 3);
t('end to end: a customer who switched SMS off, or order updates off, gets nothing', count($got) === 1);
echo $f ? "FAILED $f\n" : "ok ($total checks)\n";
exit($f ? 1 : 0);
