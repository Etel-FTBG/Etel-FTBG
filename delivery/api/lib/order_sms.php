<?php
// ============================================================
// ETEL Delivery - order messages by SMS (built on the one SMS sender, api/lib/sms_send.php).
//
// A customer gets a short text when their order changes: the shop is preparing it, a courier is on the way to the shop,
// the order is on the way, delivered, or cancelled. It is called from etel_notify_order_status() (api/lib/order_notify.php),
// the one place every order change already goes through.
//
// Rules (all of them are checked in etel_order_sms_decide(), a pure function with its own test):
//   * OFF until an admin turns it on (Admin > Settings > Order messages by SMS). Nothing is ever sent before that.
//   * Only the events the admin ticked are sent. Default when first turned on: on the way + delivered + cancelled.
//   * A customer who switched "Order updates" off, or "Order updates by SMS" off, gets none.
//   * One text per order per event (table order_sms_log), and at most N texts per customer per day (default 10).
//   * The text holds ONLY the order code and the status. Never a name, address, price, courier name or phone number.
//   * Sent after the page has answered (like the phone alerts), so a slow SMS service never slows a shop or courier.
//   * It never throws, and nothing is logged but the order id, the event and sent/failed (never the phone, the text or the key).
// Settings live in pricing_rules: order_sms_on (0/1), order_sms_events (comma list), order_sms_daily_cap (1..50).
// Amharic wording is a DRAFT until a native speaker has checked it. An Amharic text uses up to 70 letters per SMS credit (English 160).
// ASCII only (the Amharic is stored as \u escapes).
// ============================================================
require_once __DIR__ . '/sms_send.php';

if (!function_exists('etel_order_sms_events')) {

/* event => label shown to the admin. Same event names as the phone alerts in order_notify.php. */
function etel_order_sms_events() {
    return array(
        'preparing'        => 'The shop is preparing the order',
        'courier_assigned' => 'A courier is on the way to the shop',
        'on_the_way'       => 'The order is on the way',
        'delivered'        => 'The order was delivered',
        'cancelled'        => 'The order was cancelled',
    );
}

function etel_order_sms_default_events() { return array('on_the_way', 'delivered', 'cancelled'); }

/* Built-in wording. {code} becomes the order code. */
function etel_order_sms_wording() {
    static $w = null;
    if ($w !== null) return $w;
    $en = array(
        'preparing'        => 'ETEL: the shop is preparing your order {code}.',
        'courier_assigned' => 'ETEL: a courier is on the way to the shop for your order {code}.',
        'on_the_way'       => 'ETEL: your order {code} is on the way.',
        'delivered'        => 'ETEL: your order {code} has arrived. Thank you!',
        'cancelled'        => 'ETEL: your order {code} was cancelled.',
    );
    $am = array(
        'preparing' => '"\\u12a2\\u1275\\u12a4\\u120d\\u1366 \\u1231\\u1241 \\u1275\\u12d5\\u12db\\u12dd\\u12ce\\u1295 {code} \\u12a5\\u12eb\\u12d8\\u130b\\u1300 \\u1290\\u12cd\\u1362"',
        'courier_assigned' => '"\\u12a2\\u1275\\u12a4\\u120d\\u1366 \\u1208\\u1275\\u12d5\\u12db\\u12dd\\u12ce {code} \\u1239\\u134c\\u122d \\u12c8\\u12f0 \\u1231\\u1241 \\u12a5\\u12e8\\u1204\\u12f0 \\u1290\\u12cd\\u1362"',
        'on_the_way' => '"\\u12a2\\u1275\\u12a4\\u120d\\u1366 \\u1275\\u12d5\\u12db\\u12dd\\u12ce {code} \\u1260\\u1218\\u1295\\u1308\\u12f5 \\u120b\\u12ed \\u1290\\u12cd\\u1362"',
        'delivered' => '"\\u12a2\\u1275\\u12a4\\u120d\\u1366 \\u1275\\u12d5\\u12db\\u12dd\\u12ce {code} \\u12f0\\u122d\\u1237\\u120d\\u1362 \\u12a5\\u1293\\u1218\\u1230\\u130d\\u1293\\u1208\\u1295!"',
        'cancelled' => '"\\u12a2\\u1275\\u12a4\\u120d\\u1366 \\u1275\\u12d5\\u12db\\u12dd\\u12ce {code} \\u1270\\u1230\\u122d\\u12df\\u120d\\u1362"'
    );
    foreach ($am as $k => $v) $am[$k] = json_decode($v);
    $w = array('en' => $en, 'am' => $am);
    return $w;
}

/* The text for one event, in 'en' or 'am' (anything else is English). The order code is cleaned to letters, digits and dashes. null for an unknown event. */
function etel_order_sms_text($event, $code, $lang) {
    $w = etel_order_sms_wording();
    $l = ($lang === 'am') ? 'am' : 'en';
    if (!isset($w[$l][$event])) return null;
    $code = preg_replace('/[^A-Za-z0-9\-]/', '', (string) $code);
    return str_replace('{code}', $code, $w[$l][$event]);
}

/* Keep only known events, in a fixed order. */
function etel_order_sms_clean_events($list) {
    if (!is_array($list)) $list = explode(',', (string) $list);
    $known = etel_order_sms_events(); $out = array();
    foreach ($known as $k => $label) { if (in_array($k, $list, true)) $out[] = $k; }
    return $out;
}

function etel_order_sms_clean_cap($v) { $v = (int) $v; return $v < 1 ? 1 : ($v > 50 ? 50 : $v); }

/* ---- settings (pricing_rules key/value) ---- */
function etel_order_sms_rule($pdo, $key, $default) {
    try {
        $q = $pdo->prepare('SELECT rule_value FROM pricing_rules WHERE rule_key = ?');
        $q->execute(array($key));
        $v = $q->fetchColumn();
        return ($v === false || $v === null) ? $default : $v;
    } catch (Exception $e) { return $default; }
}

function etel_order_sms_save_rule($pdo, $key, $value, $desc) {
    $u = $pdo->prepare('UPDATE pricing_rules SET rule_value = ? WHERE rule_key = ?');
    $u->execute(array((string) $value, $key));
    if ($u->rowCount() > 0) return;
    $c = $pdo->prepare('SELECT COUNT(*) FROM pricing_rules WHERE rule_key = ?'); $c->execute(array($key));
    if ((int) $c->fetchColumn() > 0) return;   /* the value did not change */
    $pdo->prepare('INSERT INTO pricing_rules (rule_key, rule_value, description) VALUES (?, ?, ?)')->execute(array($key, (string) $value, $desc));
}

function etel_order_sms_settings($pdo) {
    $ev = etel_order_sms_rule($pdo, 'order_sms_events', null);
    return array(
        'on'     => ((string) etel_order_sms_rule($pdo, 'order_sms_on', '0') === '1'),
        'events' => ($ev === null) ? etel_order_sms_default_events() : etel_order_sms_clean_events($ev),
        'cap'    => etel_order_sms_clean_cap(etel_order_sms_rule($pdo, 'order_sms_daily_cap', 10)),
    );
}

function etel_order_sms_settings_save($pdo, $on, $events, $cap) {
    etel_order_sms_save_rule($pdo, 'order_sms_on', $on ? '1' : '0', 'Order messages by SMS: 1 = on (costs SMS credit), 0 = off');
    etel_order_sms_save_rule($pdo, 'order_sms_events', implode(',', etel_order_sms_clean_events($events)), 'Order messages by SMS: which order changes send a text');
    etel_order_sms_save_rule($pdo, 'order_sms_daily_cap', etel_order_sms_clean_cap($cap), 'Order messages by SMS: most texts one customer can get in a day');
    return etel_order_sms_settings($pdo);
}

/* ---- the decision (pure) ----
 * $cfg: etel_order_sms_settings();  $user: the customer's settings_json as an array;  $phone: raw phone;  $provider: etel_sms_provider();
 * $sent_today: texts this customer already got today;  $already: a text for this order + event was already tried.
 * Returns 'send' or the reason it is not sent. */
function etel_order_sms_decide($cfg, $event, $user, $phone, $provider, $sent_today, $already, $sms_key = 'notif_order_sms') {
    if (!is_array($cfg) || empty($cfg['on'])) return 'off';
    if (!isset($cfg['events']) || !in_array($event, $cfg['events'], true)) return 'event_not_chosen';
    if (!is_array($user)) $user = array();
    if (array_key_exists('notif_order_updates', $user) && !$user['notif_order_updates']) return 'customer_updates_off';
    if (array_key_exists($sms_key, $user) && !$user[$sms_key]) return 'customer_sms_off';
    if ($provider === '' || $provider === null) return 'no_provider';
    if (etel_sms_msisdn($phone) === '') return 'no_phone';
    if ($already) return 'already';
    if ((int) $sent_today >= (int) $cfg['cap']) return 'daily_cap';
    return 'send';
}

function etel_order_sms_ensure_table($pdo) {
    static $done = array();
    $id = spl_object_hash($pdo);
    if (!empty($done[$id])) return true;
    try {
        $pdo->exec('CREATE TABLE IF NOT EXISTS order_sms_log (
            order_id INT NOT NULL,
            event VARCHAR(30) NOT NULL,
            customer_id INT NOT NULL DEFAULT 0,
            status VARCHAR(10) NOT NULL DEFAULT \'queued\',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (order_id, event)
        )');
        $done[$id] = true;
    } catch (Exception $e) { error_log('[ETEL] order_sms_log table: ' . $e->getMessage()); return false; }
    return true;
}

/* Called for one order change. Returns the decision ('send' = queued, else the reason). Never throws. */
function etel_order_sms_for_order($pdo, $order_id, $customer_id, $order_code, $event, $user_settings) {
    try {
        $cfg = etel_order_sms_settings($pdo);
        if (empty($cfg['on'])) return 'off';
        if (!etel_order_sms_ensure_table($pdo)) return 'error';
        $q = $pdo->prepare('SELECT phone FROM users WHERE id = ?'); $q->execute(array((int) $customer_id));
        $phone = (string) $q->fetchColumn();
        $a = $pdo->prepare('SELECT COUNT(*) FROM order_sms_log WHERE order_id = ? AND event = ?'); $a->execute(array((int) $order_id, $event));
        $already = ((int) $a->fetchColumn() > 0);
        $d = $pdo->prepare("SELECT COUNT(*) FROM order_sms_log WHERE customer_id = ? AND status = 'sent' AND created_at > ?");
        $d->execute(array((int) $customer_id, date('Y-m-d H:i:s', time() - 86400)));
        $provider = function_exists('etel_sms_provider') ? etel_sms_provider() : '';
        if (isset($GLOBALS['ETEL_ORDER_SMS_PROVIDER'])) $provider = (string) $GLOBALS['ETEL_ORDER_SMS_PROVIDER'];
        $r = etel_order_sms_decide($cfg, $event, $user_settings, $phone, $provider, (int) $d->fetchColumn(), $already);
        if ($r !== 'send') return $r;
        $lang = (is_array($user_settings) && isset($user_settings['language']) && $user_settings['language'] === 'am') ? 'am' : 'en';
        $text = etel_order_sms_text($event, $order_code, $lang);
        if ($text === null) return 'unknown_event';
        try { $pdo->prepare('INSERT INTO order_sms_log (order_id, event, customer_id, status) VALUES (?, ?, ?, ?)')->execute(array((int) $order_id, $event, (int) $customer_id, 'queued')); }
        catch (Exception $e) { return 'already'; }   /* another request just did it */
        etel_order_sms_queue($pdo, (int) $order_id, $event, $phone, $text);
        return 'send';
    } catch (Exception $e) { error_log('[ETEL] order sms failed (non-fatal): ' . $e->getMessage()); return 'error'; }
}

/* Send after the page has answered (same idea as etel_push_send_async). On the command line, or a host with no finish-request function, it is sent at once. */
function etel_order_sms_queue($pdo, $order_id, $event, $phone, $text) {
    $job = array($order_id, $event, $phone, $text);
    if (PHP_SAPI === 'cli' || (!function_exists('litespeed_finish_request') && !function_exists('fastcgi_finish_request'))) { etel_order_sms_deliver($pdo, $job); return; }
    static $queue = array(); static $registered = false;
    $queue[] = $job;
    if (!$registered) {
        $registered = true;
        ignore_user_abort(true);
        register_shutdown_function(function () use ($pdo, &$queue) {
            while (ob_get_level() > 0) { @ob_end_flush(); }
            if (function_exists('litespeed_finish_request')) { @litespeed_finish_request(); }
            elseif (function_exists('fastcgi_finish_request')) { @fastcgi_finish_request(); }
            foreach ($queue as $j) { etel_order_sms_deliver($pdo, $j); }
        });
    }
}

function etel_order_sms_deliver($pdo, $job) {
    $status = 'failed';
    try {
        $sender = isset($GLOBALS['ETEL_ORDER_SMS_SENDER']) ? $GLOBALS['ETEL_ORDER_SMS_SENDER'] : 'etel_sms_send';
        $r = call_user_func($sender, $job[2], $job[3]);
        $status = ($r === 'sent') ? 'sent' : 'failed';
    } catch (Exception $e) { $status = 'failed'; }
    try { $pdo->prepare('UPDATE order_sms_log SET status = ? WHERE order_id = ? AND event = ?')->execute(array($status, $job[0], $job[1])); } catch (Exception $e) { /* the text was still tried */ }
    return $status;
}

/* For the admin screen: how many texts in the last 7 days, and how many failed. */
function etel_order_sms_stats($pdo) {
    $out = array('sent_7d' => 0, 'failed_7d' => 0);
    try {
        if (!etel_order_sms_ensure_table($pdo)) return $out;
        $q = $pdo->prepare('SELECT status, COUNT(*) c FROM order_sms_log WHERE created_at > ? GROUP BY status');
        $q->execute(array(date('Y-m-d H:i:s', time() - 7 * 86400)));
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) { if ($r['status'] === 'sent') $out['sent_7d'] = (int) $r['c']; elseif ($r['status'] === 'failed') $out['failed_7d'] = (int) $r['c']; }
    } catch (Exception $e) { /* none */ }
    return $out;
}

}
