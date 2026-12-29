<?php
// ============================================================
// ETEL Ride - ride messages by SMS to the RIDER (built on api/lib/order_sms.php and the one SMS sender, api/lib/sms_send.php).
//
// A rider gets a short text when: a driver accepted the ride, the trip started, the trip is complete, or the driver cancelled it.
// (The separate text for "a ride booked for someone else" is api/lib/ride_sms_other.php and is not changed.)
//
// Same rules as the order messages, all checked in etel_order_sms_decide() (pure, with its own test):
//   * OFF until an admin turns it on (Admin > Settings > Ride messages by SMS). Default events when first turned on: driver accepted + driver cancelled.
//   * A rider who switched "Ride updates" off, or "Ride updates by SMS" (notif_ride_sms) off, gets none.
//   * One text per ride per event (ride_sms_log) and at most N a day per rider (default 10).
//   * The text holds NO name, plate, PIN, place, price or phone number: the app shows those. Street hails and group trips get none.
//   * Sent after the page has answered. It never throws and never blocks accepting, starting or finishing a trip.
//   * Nothing is logged but the ride id, the event and sent/failed (never the phone, the text or the key).
// Settings live in pricing_rules: ride_sms_on, ride_sms_events, ride_sms_daily_cap. The Amharic wording is a DRAFT until a native speaker checks it.
// ASCII only (Amharic is stored as \u escapes).
// ============================================================
require_once __DIR__ . '/order_sms.php';

if (!function_exists('etel_ride_sms_events')) {

function etel_ride_sms_events() {
    return array(
        'accepted'  => 'A driver accepted the ride',
        'started'   => 'The trip started',
        'finished'  => 'The trip is complete',
        'cancelled' => 'The driver cancelled the ride',
    );
}

function etel_ride_sms_default_events() { return array('accepted', 'cancelled'); }

function etel_ride_sms_wording() {
    static $w = null;
    if ($w !== null) return $w;
    $en = array(
        'accepted'  => 'ETEL Ride: a driver accepted your ride and is on the way. Open the app to see the car.',
        'started'   => 'ETEL Ride: your trip has started. Safe travels!',
        'finished'  => 'ETEL Ride: your trip is complete. Thank you for riding with ETEL.',
        'cancelled' => 'ETEL Ride: your driver cancelled the trip. Please book again in the app.',
    );
    $am = array(
        'accepted' => '"\\u12a2\\u1275\\u12a4\\u120d \\u122b\\u12ed\\u12f5\\u1366 \\u1239\\u134c\\u122d \\u1309\\u12de\\u12ce\\u1295 \\u1270\\u1240\\u1265\\u120e \\u12c8\\u12f0 \\u12a5\\u122d\\u1235\\u12ce \\u1260\\u1218\\u121d\\u1323\\u1275 \\u120b\\u12ed \\u1290\\u12cd\\u1362"',
        'started' => '"\\u12a2\\u1275\\u12a4\\u120d \\u122b\\u12ed\\u12f5\\u1366 \\u1309\\u12de\\u12ce \\u1270\\u1300\\u121d\\u122f\\u120d\\u1362 \\u1218\\u120d\\u12ab\\u121d \\u1309\\u12de!"',
        'finished' => '"\\u12a2\\u1275\\u12a4\\u120d \\u122b\\u12ed\\u12f5\\u1366 \\u1309\\u12de\\u12ce \\u1270\\u1320\\u1293\\u124b\\u120d\\u1362 \\u12a2\\u1275\\u12a4\\u120d\\u1295 \\u1235\\u1208\\u1270\\u1320\\u1240\\u1219 \\u12a5\\u1293\\u1218\\u1230\\u130d\\u1293\\u1208\\u1295\\u1362"',
        'cancelled' => '"\\u12a2\\u1275\\u12a4\\u120d \\u122b\\u12ed\\u12f5\\u1366 \\u1239\\u134c\\u1229 \\u1309\\u12de\\u12cd\\u1295 \\u1230\\u122d\\u12df\\u120d\\u1362 \\u12a5\\u1263\\u12ad\\u12ce \\u1260\\u1218\\u1270\\u130d\\u1260\\u122a\\u12eb\\u12cd \\u12a5\\u1295\\u12f0\\u1308\\u1293 \\u12ed\\u12d8\\u12d9\\u1362"'
    );
    foreach ($am as $k => $v) $am[$k] = json_decode($v);
    $w = array('en' => $en, 'am' => $am);
    return $w;
}

/* 'en' or 'am' text for one event. null for an unknown event. */
function etel_ride_sms_text($event, $lang) {
    $w = etel_ride_sms_wording();
    $l = ($lang === 'am') ? 'am' : 'en';
    return isset($w[$l][$event]) ? $w[$l][$event] : null;
}

function etel_ride_sms_clean_events($list) {
    if (!is_array($list)) $list = explode(',', (string) $list);
    $out = array();
    foreach (etel_ride_sms_events() as $k => $label) { if (in_array($k, $list, true)) $out[] = $k; }
    return $out;
}

function etel_ride_sms_settings($pdo) {
    $ev = etel_order_sms_rule($pdo, 'ride_sms_events', null);
    return array(
        'on'     => ((string) etel_order_sms_rule($pdo, 'ride_sms_on', '0') === '1'),
        'events' => ($ev === null) ? etel_ride_sms_default_events() : etel_ride_sms_clean_events($ev),
        'cap'    => etel_order_sms_clean_cap(etel_order_sms_rule($pdo, 'ride_sms_daily_cap', 10)),
    );
}

function etel_ride_sms_settings_save($pdo, $on, $events, $cap) {
    etel_order_sms_save_rule($pdo, 'ride_sms_on', $on ? '1' : '0', 'Ride messages by SMS: 1 = on (costs SMS credit), 0 = off');
    etel_order_sms_save_rule($pdo, 'ride_sms_events', implode(',', etel_ride_sms_clean_events($events)), 'Ride messages by SMS: which ride changes send a text');
    etel_order_sms_save_rule($pdo, 'ride_sms_daily_cap', etel_order_sms_clean_cap($cap), 'Ride messages by SMS: most texts one rider can get in a day');
    return etel_ride_sms_settings($pdo);
}

function etel_ride_sms_ensure_table($pdo) {
    static $done = array();
    $id = spl_object_hash($pdo);
    if (!empty($done[$id])) return true;
    try {
        $pdo->exec('CREATE TABLE IF NOT EXISTS ride_sms_log (
            ride_id INT NOT NULL,
            event VARCHAR(30) NOT NULL,
            passenger_id INT NOT NULL DEFAULT 0,
            status VARCHAR(10) NOT NULL DEFAULT \'queued\',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (ride_id, event)
        )');
        $done[$id] = true;
    } catch (Exception $e) { error_log('[ETEL] ride_sms_log table: ' . $e->getMessage()); return false; }
    return true;
}

/* Called when a ride changes. Returns 'send' (queued) or the reason it was not sent. Never throws. */
function etel_ride_sms_for_ride($pdo, $ride_id, $event) {
    try {
        $cfg = etel_ride_sms_settings($pdo);
        if (empty($cfg['on'])) return 'off';
        if (!etel_ride_sms_ensure_table($pdo)) return 'error';
        $q = $pdo->prepare('SELECT passenger_id, pickup_address FROM rides WHERE id = ?'); $q->execute(array((int) $ride_id));
        $r = $q->fetch(PDO::FETCH_ASSOC);
        if (!$r || empty($r['passenger_id'])) return 'no_rider';
        if ($r['pickup_address'] === 'Street hail') return 'street_hail';
        $uid = (int) $r['passenger_id'];
        $u = $pdo->prepare('SELECT phone, settings_json FROM users WHERE id = ?'); $u->execute(array($uid));
        $ur = $u->fetch(PDO::FETCH_ASSOC);
        if (!$ur) return 'no_rider';
        $user = $ur['settings_json'] ? json_decode($ur['settings_json'], true) : array();
        if (!is_array($user)) $user = array();
        $a = $pdo->prepare('SELECT COUNT(*) FROM ride_sms_log WHERE ride_id = ? AND event = ?'); $a->execute(array((int) $ride_id, $event));
        $already = ((int) $a->fetchColumn() > 0);
        $d = $pdo->prepare("SELECT COUNT(*) FROM ride_sms_log WHERE passenger_id = ? AND status = 'sent' AND created_at > ?");
        $d->execute(array($uid, date('Y-m-d H:i:s', time() - 86400)));
        $provider = function_exists('etel_sms_provider') ? etel_sms_provider() : '';
        if (isset($GLOBALS['ETEL_RIDE_SMS_PROVIDER'])) $provider = (string) $GLOBALS['ETEL_RIDE_SMS_PROVIDER'];
        $dec = etel_order_sms_decide($cfg, $event, $user, (string) $ur['phone'], $provider, (int) $d->fetchColumn(), $already, 'notif_ride_sms');
        if ($dec !== 'send') return $dec;
        $text = etel_ride_sms_text($event, (isset($user['language']) && $user['language'] === 'am') ? 'am' : 'en');
        if ($text === null) return 'unknown_event';
        try { $pdo->prepare('INSERT INTO ride_sms_log (ride_id, event, passenger_id, status) VALUES (?, ?, ?, ?)')->execute(array((int) $ride_id, $event, $uid, 'queued')); }
        catch (Exception $e) { return 'already'; }
        etel_ride_sms_queue($pdo, (int) $ride_id, $event, (string) $ur['phone'], $text);
        return 'send';
    } catch (Exception $e) { error_log('[ETEL] ride sms failed (non-fatal): ' . $e->getMessage()); return 'error'; }
}

/* Same as the order texts: after the page has answered, or at once on the command line / a host with no finish-request function. */
function etel_ride_sms_queue($pdo, $ride_id, $event, $phone, $text) {
    $job = array($ride_id, $event, $phone, $text);
    if (PHP_SAPI === 'cli' || (!function_exists('litespeed_finish_request') && !function_exists('fastcgi_finish_request'))) { etel_ride_sms_deliver($pdo, $job); return; }
    static $queue = array(); static $registered = false;
    $queue[] = $job;
    if (!$registered) {
        $registered = true;
        ignore_user_abort(true);
        register_shutdown_function(function () use ($pdo, &$queue) {
            while (ob_get_level() > 0) { @ob_end_flush(); }
            if (function_exists('litespeed_finish_request')) { @litespeed_finish_request(); }
            elseif (function_exists('fastcgi_finish_request')) { @fastcgi_finish_request(); }
            foreach ($queue as $j) { etel_ride_sms_deliver($pdo, $j); }
        });
    }
}

function etel_ride_sms_deliver($pdo, $job) {
    $status = 'failed';
    try {
        $sender = isset($GLOBALS['ETEL_RIDE_SMS_SENDER']) ? $GLOBALS['ETEL_RIDE_SMS_SENDER'] : 'etel_sms_send';
        $status = (call_user_func($sender, $job[2], $job[3]) === 'sent') ? 'sent' : 'failed';
    } catch (Exception $e) { $status = 'failed'; }
    try { $pdo->prepare('UPDATE ride_sms_log SET status = ? WHERE ride_id = ? AND event = ?')->execute(array($status, $job[0], $job[1])); } catch (Exception $e) { /* the text was still tried */ }
    return $status;
}

function etel_ride_sms_stats($pdo) {
    $out = array('sent_7d' => 0, 'failed_7d' => 0);
    try {
        if (!etel_ride_sms_ensure_table($pdo)) return $out;
        $q = $pdo->prepare('SELECT status, COUNT(*) c FROM ride_sms_log WHERE created_at > ? GROUP BY status');
        $q->execute(array(date('Y-m-d H:i:s', time() - 7 * 86400)));
        foreach ($q->fetchAll(PDO::FETCH_ASSOC) as $r) { if ($r['status'] === 'sent') $out['sent_7d'] = (int) $r['c']; elseif ($r['status'] === 'failed') $out['failed_7d'] = (int) $r['c']; }
    } catch (Exception $e) { /* none */ }
    return $out;
}

/* Hook helper for the ride controllers: never throws, never slows the answer. */
function etel_ride_sms_event($pdo, $ride_id, $event) {
    try { return etel_ride_sms_for_ride($pdo, $ride_id, $event); } catch (Exception $e) { return 'error'; }
}

}
