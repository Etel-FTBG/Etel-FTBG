<?php
/**
 * Book a ride for someone else ("Someone else" chip on the Book tab).
 *
 * The rider (the account that pays) can type the name and phone of the person who will ride. They are saved on the ride
 * (rides.for_name, rides.for_phone, added on first use). The driver then sees the rider's name and phone on the offer and on the
 * trip card, with "booked by <first name>" next to the name, so the driver calls the right person. Wallet, receipt, rating and chat
 * stay with the account that booked. Nothing here blocks a booking: any problem leaves the ride as a normal one.
 */
if (!function_exists('rides_for_other_ensure')) {

function rides_for_other_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $done = true;
    try {
        $have = array();
        foreach ($pdo->query("SHOW COLUMNS FROM `rides`")->fetchAll() as $c) $have[strtolower($c['Field'])] = true;
        if (!isset($have['for_name']))  $pdo->exec("ALTER TABLE rides ADD COLUMN for_name VARCHAR(60) NULL DEFAULT NULL");
        if (!isset($have['for_phone'])) $pdo->exec("ALTER TABLE rides ADD COLUMN for_phone VARCHAR(20) NULL DEFAULT NULL");
    } catch (Exception $e) { error_log('[ETEL][for_other] ensure: ' . $e->getMessage()); }
}

/* name and phone from a request body; returns array(name, phone) or null when the ride is for the account holder */
function rides_for_other_read($body) {
    $name = isset($body['for_name']) ? trim(strip_tags((string) $body['for_name'])) : '';
    $name = preg_replace('/\s+/', ' ', $name);
    if (function_exists('mb_substr')) $name = mb_substr($name, 0, 60, 'UTF-8'); else $name = substr($name, 0, 60);
    if ($name === '') return null;
    $phone = isset($body['for_phone']) ? preg_replace('/[^0-9+]/', '', (string) $body['for_phone']) : '';
    $digits = strlen(preg_replace('/\D/', '', $phone));
    if ($digits < 7 || $digits > 15) $phone = '';
    return array($name, substr($phone, 0, 20));
}

function rides_for_other_save($pdo, $rideId, $body) {
    $f = rides_for_other_read($body);
    if (!$f) return false;
    try {
        rides_for_other_ensure($pdo);
        $pdo->prepare("UPDATE rides SET for_name=?, for_phone=? WHERE id=?")->execute(array($f[0], $f[1] !== '' ? $f[1] : null, intval($rideId)));
        return true;
    } catch (Exception $e) { error_log('[ETEL][for_other] save: ' . $e->getMessage()); return false; }
}

/* Driver side: show the person who rides. $r is a ride row with passenger_name (and passenger_phone when the row has it). */
function rides_for_other_apply($r, $short = false) {
    if (!is_array($r) || empty($r['for_name'])) return $r;
    $by = isset($r['passenger_name']) ? preg_replace('/\s.*$/', '', (string) $r['passenger_name']) : '';
    $r['booked_by'] = $by;
    $r['for_other'] = 1;
    $r['passenger_name'] = $r['for_name'] . ($by !== '' ? ' (booked by ' . $by . ')' : '');
    if (!$short && !empty($r['for_phone'])) $r['passenger_phone'] = $r['for_phone'];
    return $r;
}

}
