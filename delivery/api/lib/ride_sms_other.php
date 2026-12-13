<?php
/**
 * Ride for someone else: one SMS to the person who rides ("Someone else" on the Book screen).
 *
 * When a driver takes a ride that was booked for another person AND a phone was typed, that person gets ONE text with the
 * driver's first name, the car, the plate and the trip PIN (the PIN the driver must type to start the trip, so the right
 * person is in the right car). The account that booked still pays and keeps the receipt.
 *
 * - One text per ride (ride_other_sms, primary key ride_id). A phone gets at most 3 of these texts in 24 hours.
 * - Without a phone, or with no SMS service set up (etel_sms_send says 'off'), nothing is sent and nothing breaks:
 *   the answer is saved so the admin can see what happened. This code never throws and never blocks accepting a ride.
 * - The text is English and ASCII (a Unicode text is split into many parts and costs more).
 * ASCII only.
 */
if (!function_exists('etel_ride_other_sms_text')) {

/* The text itself. $pin '' = no PIN line (PIN switched off, or a street hail). Pure: no database. */
function etel_ride_other_sms_text($by, $driver, $vehicle, $plate, $pin) {
    $clean = function ($s, $n) {
        $s = preg_replace('/[^A-Za-z0-9 .\-]/', '', (string) $s);
        $s = trim(preg_replace('/\s+/', ' ', $s));
        return substr($s, 0, $n);
    };
    $by = $clean($by, 20); $driver = $clean($driver, 20); $vehicle = $clean($vehicle, 24); $plate = $clean($plate, 14);
    $t = 'ETEL Ride: ' . ($by !== '' ? $by : 'Someone') . ' booked a ride for you.';
    $t .= ' Driver ' . ($driver !== '' ? $driver : 'on the way');
    $car = trim($vehicle . ' ' . $plate);
    if ($car !== '') $t .= ', ' . $car;
    $t .= '.';
    if ($pin !== '') $t .= ' Your trip PIN is ' . preg_replace('/\D/', '', (string) $pin) . '. Tell it to the driver to start.';
    return $t;
}

function etel_ride_other_sms_ensure($pdo) {
    static $done = false;
    if ($done) return;
    $done = true;
    try {
        $pdo->exec("CREATE TABLE IF NOT EXISTS ride_other_sms (ride_id INT NOT NULL PRIMARY KEY, phone_hash CHAR(40) NOT NULL, status VARCHAR(10) NOT NULL DEFAULT 'new', created_at DATETIME NOT NULL, KEY k_hash (phone_hash, created_at)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    } catch (Exception $e) { error_log('[ETEL][sms_other] ensure: ' . $e->getMessage()); }
}

/* Send after the answer has gone to the driver, so a slow SMS service never makes accepting a ride wait. Never throws. */
function etel_ride_other_sms_later($pdo, $rideId) {
    try {
        register_shutdown_function(function () use ($pdo, $rideId) {
            if (function_exists('fastcgi_finish_request')) @fastcgi_finish_request();
            elseif (function_exists('litespeed_finish_request')) @litespeed_finish_request();
            etel_ride_other_sms_send($pdo, $rideId);
        });
    } catch (Exception $e) { /* nothing to do */ }
}

/* Send the text for an accepted ride. Returns 'sent', 'failed', 'off', 'skip' (nothing to send, or already done) or 'limit'. Never throws. */
function etel_ride_other_sms_send($pdo, $rideId) {
    try {
        require_once __DIR__ . '/sms_send.php';
        require_once __DIR__ . '/ride_pin.php';
        $s = $pdo->prepare("SELECT r.id, r.passenger_id, r.driver_id, r.for_name, r.for_phone, r.pickup_address, p.name AS booker
                            FROM rides r LEFT JOIN users p ON p.id = r.passenger_id WHERE r.id=? LIMIT 1");
        $s->execute(array(intval($rideId)));
        $r = $s->fetch();
        if (!$r || empty($r['for_name']) || empty($r['for_phone']) || empty($r['driver_id'])) return 'skip';
        $to = etel_sms_msisdn($r['for_phone']);
        if ($to === '') return 'skip';
        etel_ride_other_sms_ensure($pdo);
        $hash = sha1($to);
        $c = $pdo->prepare("SELECT COUNT(*) FROM ride_other_sms WHERE phone_hash=? AND created_at > DATE_SUB(NOW(), INTERVAL 24 HOUR)");
        $c->execute(array($hash));
        if (intval($c->fetchColumn()) >= 3) return 'limit';
        $claim = $pdo->prepare("INSERT IGNORE INTO ride_other_sms (ride_id, phone_hash, status, created_at) VALUES (?, ?, 'new', NOW())");
        $claim->execute(array(intval($rideId), $hash));
        if (!$claim->rowCount()) return 'skip';   // this ride already has its text
        $d = $pdo->prepare("SELECT u.name, rd.vehicle_make, rd.vehicle_color, rd.vehicle_plate FROM users u LEFT JOIN ride_drivers rd ON rd.user_id = u.id WHERE u.id=? LIMIT 1");
        $d->execute(array(intval($r['driver_id'])));
        $dr = $d->fetch();
        $pin = '';
        if (etel_ride_pin_required($pdo) && $r['pickup_address'] !== 'Street hail' && !etel_ride_pin_is_exempt($pdo, $r['id'])) {
            $pin = etel_ride_pin($r['id'], $r['passenger_id']);
        }
        $first = function ($n) { $n = trim((string) $n); return preg_replace('/\s.*$/', '', $n); };
        $text = etel_ride_other_sms_text($first($r['booker']), $first($dr ? $dr['name'] : ''),
            $dr ? trim((string) $dr['vehicle_color'] . ' ' . (string) $dr['vehicle_make']) : '', $dr ? (string) $dr['vehicle_plate'] : '', $pin);
        $st = etel_sms_send($r['for_phone'], $text);
        $pdo->prepare("UPDATE ride_other_sms SET status=? WHERE ride_id=?")->execute(array(substr($st, 0, 10), intval($rideId)));
        return $st;
    } catch (Exception $e) { error_log('[ETEL][sms_other] send: ' . $e->getMessage()); return 'failed'; }
}

}
