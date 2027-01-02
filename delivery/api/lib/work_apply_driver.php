<?php
// The short driver application on apply.html. The name, date of birth and photo come from the person's Etel-ID; they give only the
// vehicle and the licence. It never switches a driver on: an admin approves each one (Admin > Ride drivers), which also gives the
// account the driver role. ASCII only.
if (!defined('APP_VER')) { http_response_code(403); exit; }

function etel_apply_driver_types($pdo) {
    $types = array();
    try {
        foreach ($pdo->query('SELECT vehicle_type FROM ride_fare_rules WHERE active=1 ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC) as $r) $types[] = strtolower((string) $r['vehicle_type']);
    } catch (Exception $e) { /* no fare table: the usual four */ }
    return $types ? $types : array('bajaj', 'moto', 'car', 'minibus');
}

// Who is asking and what Etel-ID has about them. ok=false carries a message for the person.
function etel_apply_driver_person($pdo, $u) {
    $no = function ($msg) { return array('ok' => false, 'message' => $msg); };
    if ($u['role'] === 'driver') return $no('You are already a driver.');
    if ($u['role'] !== 'customer') return $no('This account can not apply. Ask the ETEL office.');
    $q = $pdo->prepare('SELECT etel_id FROM users WHERE id = ?');
    $q->execute(array(intval($u['id'])));
    $etelId = (string) $q->fetchColumn();
    if ($etelId === '') return $no('Sign out, then sign in with your Etel-ID and try again.');
    $found = etel_desk_find($etelId);
    if (!$found['ok']) return $no($found['message']);
    return array('ok' => true, 'member' => $found['member'], 'extras' => etel_desk_extras($found['member']));
}

function etel_apply_driver_info($pdo, $u) {
    $p = etel_apply_driver_person($pdo, $u);
    if (!$p['ok']) return $p;
    // only yes / no for the date of birth and the photo: the page does not need the values
    return array('ok' => true, 'name' => $p['member']['full_name'], 'has_dob' => $p['extras']['dob'] !== '',
        'has_photo' => $p['extras']['photo'] !== '', 'types' => etel_apply_driver_types($pdo));
}

// $copyPhoto($dataUri, $uid) saves the Etel-ID photo as the driver's selfie and returns its address ('' when it could not).
// $owned($url, $uid, $folder, $prefix) says whether the address is a picture this person uploaded.
function etel_apply_driver($pdo, $u, $in, $copyPhoto, $owned) {
    $no = function ($msg) { return array('ok' => false, 'message' => $msg); };
    $uid = intval($u['id']);
    $p = etel_apply_driver_person($pdo, $u);
    if (!$p['ok']) return $p;
    $t = function ($k, $max) use ($in) { return substr(trim(isset($in[$k]) && is_string($in[$k]) ? $in[$k] : ''), 0, $max); };
    $type = strtolower($t('vehicle_type', 40));
    if (!in_array($type, etel_apply_driver_types($pdo), true)) return $no('Choose your vehicle.');
    $plate = strtoupper($t('vehicle_plate', 30));
    if ($plate === '') return $no('Enter your plate number.');
    $number = $t('license_number', 60);
    if ($number === '') return $no('Enter your licence number.');
    $licPhoto = $t('license_photo_url', 500);
    if ($licPhoto === '' || !call_user_func($owned, $licPhoto, $uid, 'driver_licenses', 'license_')) return $no('Take a photo of your driving licence.');
    $dob = $p['extras']['dob'];
    if ($dob === '') $dob = preg_match('/^(19|20)[0-9]{2}-[0-9]{2}-[0-9]{2}$/', $t('license_dob', 10)) ? $t('license_dob', 10) : '';
    if ($dob === '') return $no('Enter your date of birth.');
    $selfie = $p['extras']['photo'] !== '' ? (string) call_user_func($copyPhoto, $p['extras']['photo'], $uid) : '';
    if ($selfie === '') {
        $selfie = $t('selfie_url', 500);
        if ($selfie === '' || !call_user_func($owned, $selfie, $uid, 'driver_selfies', 'selfie_')) return $no('Take a selfie.');
    }
    $q = $pdo->prepare('SELECT onboarded FROM ride_drivers WHERE user_id = ?');
    $q->execute(array($uid));
    $on = $q->fetchColumn();
    if ($on !== false && intval($on) === 1) return $no('You are already registered as a driver.');
    if ($on === false) $pdo->prepare('INSERT INTO ride_drivers (user_id, online, last_seen) VALUES (?, 0, ?)')->execute(array($uid, date('Y-m-d H:i:s')));
    // 'unverified': the name was not typed from the licence, so the admin compares the licence photo with it before approving
    $pdo->prepare("UPDATE ride_drivers SET vehicle_type=?, vehicle_make=?, vehicle_color=?, vehicle_year=0, vehicle_plate=?, license_number=?, license_name=?, license_dob=?, identity_match='unverified', selfie_url=?, license_photo_url=? WHERE user_id=? AND onboarded=0")
        ->execute(array($type, $t('vehicle_make', 60), $t('vehicle_color', 40), $plate, $number, substr((string) $p['member']['full_name'], 0, 100), $dob, $selfie, $licPhoto, $uid));
    return array('ok' => true, 'message' => 'Sent. An ETEL admin will check your details.');
}

// true while a driver application waits for an admin
function etel_apply_driver_waiting($pdo, $uid) {
    try {
        $q = $pdo->prepare("SELECT 1 FROM ride_drivers WHERE user_id = ? AND onboarded = 0 AND license_photo_url <> ''");
        $q->execute(array(intval($uid)));
        return (bool) $q->fetchColumn();
    } catch (Exception $e) { return false; }
}
