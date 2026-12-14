<?php
// ============================================================
// Lost item (Ride app R10).
//   ride_lost_item { ride_id, kind, note? }   a rider tells the driver of a finished trip that something was left in the car.
// Rules: only the rider of a COMPLETED trip, within 7 days of the trip, one report per trip. The report is saved in
// ride_lost_items and sent to the driver as a normal trip message (so it shows in the driver's chat) plus a push.
// The rider reads the answer in the same chat (Messages). No phone number is shown to anyone.
// ============================================================
if (!defined('APP_VER')) { http_response_code(403); exit; }
require_once __DIR__ . '/../push.php';

$pdo = db();
$u = require_auth($pdo);
$uid = intval($u['id']);

try {
switch ($action) {

case 'ride_lost_item': {
    $rid  = isset($body['ride_id']) ? intval($body['ride_id']) : 0;
    $kind = isset($body['kind']) ? strtolower(trim((string) $body['kind'])) : '';
    $note = isset($body['note']) ? trim((string) $body['note']) : '';
    if ($rid <= 0) fail('Pick the trip first.', 400);
    if (!in_array($kind, array('phone', 'bag', 'wallet', 'keys', 'other'), true)) fail('Pick what you left.', 400);
    if (mb_strlen($note) > 300) fail('Keep the note under 300 letters.', 400);
    rate_limit_check($pdo, 'lostitem:' . $uid, 10, 86400, 86400);
    rate_limit_fail($pdo, 'lostitem:' . $uid);
    $s = $pdo->prepare("SELECT r.id, r.driver_id, r.status, r.pickup_address, r.dropoff_address, COALESCE(r.completed_at, r.created_at) AS done_at,
                               (COALESCE(r.completed_at, r.created_at) > DATE_SUB(NOW(), INTERVAL 7 DAY)) AS fresh, d.name AS driver_name
                        FROM rides r LEFT JOIN users d ON d.id = r.driver_id WHERE r.id=? AND r.passenger_id=? LIMIT 1");
    $s->execute(array($rid, $uid));
    $r = $s->fetch();
    if (!$r) fail('Trip not found.', 404);
    if ($r['status'] !== 'completed' || intval($r['driver_id']) <= 0) fail('You can report a lost item only after a finished trip.', 409, array('reason' => 'not_completed'));
    if (!intval($r['fresh'])) fail('This trip is more than 7 days old. Please write to support.', 409, array('reason' => 'too_old'));
    $pdo->exec("CREATE TABLE IF NOT EXISTS ride_lost_items (
        id INT AUTO_INCREMENT PRIMARY KEY,
        ride_id INT NOT NULL,
        rider_id INT NOT NULL,
        driver_id INT NOT NULL,
        kind VARCHAR(12) NOT NULL,
        note VARCHAR(300) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_lost_ride (ride_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    $x = $pdo->prepare("SELECT 1 FROM ride_lost_items WHERE ride_id=? LIMIT 1");
    $x->execute(array($rid));
    if ($x->fetchColumn()) fail('You already told your driver about this trip.', 409, array('reason' => 'already_sent'));
    $names = array('phone' => 'Phone', 'bag' => 'Bag', 'wallet' => 'Wallet', 'keys' => 'Keys', 'other' => 'Something');
    $text = 'Lost item: ' . $names[$kind] . '.' . ($note !== '' ? ' ' . $note : '') . ' Please reply here if you found it.';
    $pdo->exec("CREATE TABLE IF NOT EXISTS `ride_messages` (
        `id` INT AUTO_INCREMENT PRIMARY KEY,
        `ride_id` INT NOT NULL,
        `sender_id` INT NOT NULL,
        `sender_role` ENUM('driver','passenger') NOT NULL DEFAULT 'passenger',
        `body` TEXT NOT NULL,
        `sent_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
        KEY `idx_ride` (`ride_id`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4");
    try { $pdo->exec("ALTER TABLE ride_messages ADD COLUMN `read_at` DATETIME NULL DEFAULT NULL"); } catch (Exception $e) { /* already there */ }
    $pdo->prepare("INSERT INTO ride_lost_items (ride_id, rider_id, driver_id, kind, note) VALUES (?,?,?,?,?)")
        ->execute(array($rid, $uid, intval($r['driver_id']), $kind, $note !== '' ? $note : null));
    $pdo->prepare("INSERT INTO ride_messages (ride_id, sender_id, sender_role, body) VALUES (?,?,'passenger',?)")
        ->execute(array($rid, $uid, $text));
    if (function_exists('etel_push_send')) {
        try {
            etel_push_send($pdo, intval($r['driver_id']), 'A rider lost something', $text,
                array('action' => 'ride_chat', 'ride_id' => $rid, 'url' => 'https://ride.etel.et/driver/'));
        } catch (Exception $e) { /* the message is saved; the push is best-effort */ }
    }
    $first = trim((string) $r['driver_name']);
    $sp = strpos($first, ' ');
    if ($sp !== false) $first = substr($first, 0, $sp);
    ok(array('sent' => true, 'ride_id' => $rid, 'driver_first' => $first));
    break;
}

default:
    fail('Unknown action', 404);
}
} catch (PDOException $e) {
    error_log('[ETEL] RideLostController: ' . $e->getMessage());
    fail('Could not send. Try again.', 500);
}
