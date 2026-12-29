<?php
// ============================================================
// Courier documents: what a self-registered courier must send (ID, selfie, licence, emergency contact, plate, vehicle photos),
// what is still missing, and what the admin can ask them to fix. Data lives in courier_details (lib/courier_details.php);
// "ask for changes" reuses the table driver_fix_requests (lib/driver_fix.php), keyed by the user id.
// ============================================================
if (!defined('APP_VER')) { http_response_code(403); exit; }
require_once __DIR__ . '/courier_details.php';
require_once __DIR__ . '/vehicle_photos.php';
require_once __DIR__ . '/driver_fix.php';

function etel_cdoc_items() {
    return array('id' => 'ID kind, number and photo', 'selfie' => 'selfie', 'licence' => 'driving licence number and photo',
                 'emergency' => 'emergency contact', 'plate' => 'plate number', 'vehicle_photos' => 'vehicle photos (front, side, back)', 'other' => 'other (see the note)');
}

/* A photo link must be a file THIS user uploaded for that type (upload.php names it <prefix><userId>_<time>_<hex>.<ext>) and still on disk. '' when not sent. */
function etel_cdoc_photo($url, $uid, $prefix) {
    $url = trim((string)$url);
    if ($url === '') return '';
    $path = parse_url($url, PHP_URL_PATH);
    if (!is_string($path) || strlen($url) > 500 || !preg_match('#/uploads/driver_documents/(' . preg_quote($prefix, '#') . intval($uid) . '_\d+_[0-9a-f]{8}\.(?:jpg|png|gif|webp))$#', $path, $m)) return false;
    return is_file(dirname(__DIR__, 2) . '/uploads/driver_documents/' . $m[1]) ? $url : false;
}

/* 'etelid' (Fayda on file in Etel-ID, no photo needed) is set by the server only: a courier may keep it, never claim it. */
function etel_cdoc_id_claim_ok($new, $stored) { return $new !== 'etelid' || $stored === 'etelid'; }

/* Keys (see etel_cdoc_items) still missing, from the details row (or null), the vehicle type and the plate. */
function etel_cdoc_missing($det, $vehicle, $plate) {
    $d = is_array($det) ? $det : array();
    $g = function ($k) use ($d) { return isset($d[$k]) ? trim((string)$d[$k]) : ''; };
    $out = array();
    /* 'etelid': the Courier desk took their identity from a Fayda on file in Etel-ID; no picture is copied here. */
    if ($g('id_type') === '' || $g('id_number') === '' || ($g('id_photo_url') === '' && $g('id_type') !== 'etelid')) $out[] = 'id';
    if ($g('selfie_url') === '') $out[] = 'selfie';
    if ($vehicle === 'motorcycle' && ($g('licence_number') === '' || $g('licence_photo_url') === '')) $out[] = 'licence';
    if ($g('emergency_name') === '' || $g('emergency_phone') === '') $out[] = 'emergency';
    if (etel_courier_vehicle_needs_plate($vehicle) && trim((string)$plate) === '') $out[] = 'plate';
    if ($vehicle !== 'on_foot' && !($g('vehicle_photo_front') !== '' && $g('vehicle_photo_side') !== '' && $g('vehicle_photo_back') !== '')) $out[] = 'vehicle_photos';
    return $out;
}

/* The courier row (couriers.*) of a user, or null. */
function etel_cdoc_courier($pdo, $uid) {
    $q = $pdo->prepare('SELECT * FROM couriers WHERE user_id = ? ORDER BY id DESC LIMIT 1');
    $q->execute(array(intval($uid)));
    $r = $q->fetch(PDO::FETCH_ASSOC);
    return $r ? $r : null;
}
