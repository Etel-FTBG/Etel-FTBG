<?php
// "Work with ETEL": a signed-in customer applies for courier work by themselves. Their name, photo, Fayda and next of kin come from their
// Etel-ID; they give only the job details; an admin approves in Admin > Couriers before they can take any job. A business applies the same way, and so does a driver
// (lib/work_apply_driver.php); drivers who want deliveries use lib/driver_courier.php. ASCII only.
if (!defined('APP_VER')) { http_response_code(403); exit; }
require_once __DIR__ . '/desk_etelid.php';
require_once __DIR__ . '/work_apply_driver.php';
require_once __DIR__ . '/shop_owner.php';
if (!function_exists('etel_courier_approval_ready')) require_once __DIR__ . '/courier_approval.php';
if (!function_exists('etel_courier_details_ensure')) require_once __DIR__ . '/courier_details.php';
if (!function_exists('etel_ensure_courier_vehicle_column')) require_once __DIR__ . '/courier_schema.php';

function etel_apply_vehicles() { return array('motorcycle', 'bicycle', 'bajaj', 'car', 'qute', 'minibus', 'ev_car'); }

// array(role, state: none | pending | approved | rejected)
function etel_apply_state($pdo, $u) {
    $role = isset($u['role']) ? (string) $u['role'] : '';
    $state = 'none';
    if ($role === 'service_giver') {
        $q = $pdo->prepare('SELECT status FROM service_givers WHERE user_id = ? LIMIT 1');
        $q->execute(array(intval($u['id'])));
        $s = (string) $q->fetchColumn();
        return array('role' => $role, 'state' => $s === 'verified' ? 'approved' : ($s !== '' ? $s : 'none'));
    }
    try {
        $q = $pdo->prepare('SELECT approval_status FROM couriers WHERE user_id = ? ORDER BY id DESC LIMIT 1');
        $q->execute(array(intval($u['id'])));
        $s = $q->fetchColumn();
        if ($s !== false) $state = $s ? (string) $s : 'approved';
    } catch (Exception $e) { /* no courier table: nothing applied */ }
    if ($role === 'customer' && etel_apply_driver_waiting($pdo, $u['id'])) return array('role' => $role, 'state' => 'pending', 'driver' => true);
    $shop = etel_shop_has_job($role) ? etel_shop_status($pdo, $u['id']) : '';
    return array('role' => $role, 'state' => $state, 'shop' => $shop === '' ? 'none' : ($shop === 'verified' ? 'approved' : $shop));
}

// $copyPhoto($dataUri, $uid) saves the Etel-ID photo and returns its address ('' when it could not).
function etel_apply_courier($pdo, $u, $in, $copyPhoto) {
    $no = function ($msg) { return array('ok' => false, 'message' => $msg); };
    $uid = intval($u['id']);
    if ($u['role'] === 'driver') return $no('You are a driver. Ask for the courier job inside the Driver app.');
    if ($u['role'] === 'courier') return $no('You already applied or are already a courier.');
    if ($u['role'] !== 'customer') return $no('This account can not apply. Ask the ETEL office.');
    $q = $pdo->prepare('SELECT etel_id FROM users WHERE id = ?');
    $q->execute(array($uid));
    $etelId = (string) $q->fetchColumn();
    if ($etelId === '') return $no('Sign out, then sign in with your Etel-ID and try again.');
    $vt = isset($in['vehicle_type']) ? strtolower(trim((string) $in['vehicle_type'])) : '';
    if (!in_array($vt, etel_apply_vehicles(), true)) return $no('Choose how you travel.');
    $plate = strtoupper(substr(trim(isset($in['plate_number']) ? (string) $in['plate_number'] : ''), 0, 20));
    if (etel_courier_vehicle_needs_plate($vt) && $plate === '') return $no('Enter your plate number.');
    if (!etel_courier_vehicle_needs_plate($vt)) $plate = '';
    $zone = substr(trim(isset($in['home_zone']) ? (string) $in['home_zone'] : ''), 0, 60);
    $found = etel_desk_find($etelId);
    if (!$found['ok']) return $no($found['message']);
    if (!etel_courier_approval_ready($pdo)) return $no('Applications are not available just now. Ask the ETEL office.');
    // schema first: DDL ends a transaction
    etel_courier_details_ensure($pdo); etel_ensure_courier_vehicle_column($pdo); etel_desk_ensure($pdo);
    $x = etel_desk_extras($found['member']);
    $photo = $x['photo'] !== '' ? (string) call_user_func($copyPhoto, $x['photo'], $uid) : '';
    try {
        $pdo->beginTransaction();
        $up = $pdo->prepare("UPDATE users SET role = 'courier' WHERE id = ? AND role = 'customer'");
        $up->execute(array($uid));
        if (!$up->rowCount()) throw new Exception('role changed meanwhile');
        $pdo->prepare('DELETE FROM couriers WHERE user_id = ?')->execute(array($uid));
        $pdo->prepare("INSERT INTO couriers (user_id, courier_code, vehicle_type, plate_number, home_zone, zone, status, approval_status, created_at) VALUES (?,?,?,?,?,?,'offline','pending',?)")
            ->execute(array($uid, 'C-' . str_pad($uid, 5, '0', STR_PAD_LEFT), $vt, $plate, $zone, $zone, date('Y-m-d H:i:s')));
        $pdo->prepare('DELETE FROM courier_details WHERE user_id = ?')->execute(array($uid));
        $pdo->prepare('INSERT INTO courier_details (user_id, id_type, id_number, selfie_url, emergency_name, emergency_phone, created_by) VALUES (?,?,?,?,?,?,0)')
            ->execute(array($uid, $x['fayda'] ? 'etelid' : '', $x['fayda'] ? ($x['fin'] !== '' ? $x['fin'] : strtoupper($etelId)) : '', $photo, $x['kin_name'], $x['kin_phone']));
        $pdo->commit();
    } catch (Exception $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        error_log('[ETEL] courier apply ' . $uid . ': ' . $e->getMessage());
        return $no('Could not send your application. Try again.');
    }
    return array('ok' => true, 'message' => 'Sent. An ETEL admin will check your details.');
}

function etel_apply_types() { return array('restaurant', 'cafe', 'fastfood', 'grocery', 'pharmacy', 'laundry', 'electronics', 'retail', 'delivery', 'custom'); }

// A signed-in customer asks to sell on ETEL. The business is "pending" (closed, hidden from customers) until an admin presses Verify; the
// owner can meanwhile add the papers, menu and hours in the business app. The owner's name and phone are their account's (from Etel-ID).
function etel_apply_business($pdo, $u, $in) {
    $no = function ($msg) { return array('ok' => false, 'message' => $msg); };
    $uid = intval($u['id']);
    $job = etel_shop_has_job($u['role']);   // a courier or driver keeps the job and adds a shop
    if ($u['role'] === 'service_giver' || ($job && etel_shop_status($pdo, $uid) !== '')) return $no('You already have a business account.');
    if ($u['role'] !== 'customer' && !$job) return $no('This account can not apply. Ask the ETEL office.');
    $q = $pdo->prepare('SELECT etel_id FROM users WHERE id = ?');
    $q->execute(array($uid));
    $etelId = (string) $q->fetchColumn();
    if ($etelId === '') return $no('Sign out, then sign in with your Etel-ID and try again.');
    $f = etel_apply_business_fields($in);
    if (!$f['ok']) return $f;
    $found = etel_desk_find($etelId);
    if (!$found['ok']) return $no($found['message']);
    etel_desk_ensure($pdo);
    etel_apply_business_schema($pdo);
    try {
        $pdo->beginTransaction();
        if (!$job) {
            $up = $pdo->prepare("UPDATE users SET role = 'service_giver' WHERE id = ? AND role = 'customer'");
            $up->execute(array($uid));
            if (!$up->rowCount()) throw new Exception('role changed meanwhile');
        }
        etel_apply_business_insert($pdo, $uid, $f);
        if (!$job) etel_desk_mark($pdo, $uid, $etelId);   // a courier's own desk mark is not given by a shop application
        $pdo->commit();
    } catch (Exception $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        error_log('[ETEL] business apply ' . $uid . ': ' . $e->getMessage());
        return $no('Could not send your application. Try again.');
    }
    return array('ok' => true, 'message' => 'Sent. An ETEL admin will check your business.');
}

// The business part of both ways in (signed-in apply and self-registration): checked and cleaned.
function etel_apply_business_fields($in) {
    $no = function ($msg) { return array('ok' => false, 'message' => $msg); };
    $t = function ($k, $max) use ($in) {
        $v = trim(preg_replace('/\s+/u', ' ', isset($in[$k]) && is_string($in[$k]) ? $in[$k] : ''));
        return function_exists('mb_substr') ? mb_substr($v, 0, $max, 'UTF-8') : substr($v, 0, $max);
    };
    $name = $t('business_name', 120);
    if (strlen($name) < 2) return $no('Enter the business name.');
    $type = $t('service_type', 30);
    if (!in_array($type, etel_apply_types(), true)) return $no('Choose the kind of business.');
    $lat = isset($in['lat']) && is_numeric($in['lat']) ? floatval($in['lat']) : null;
    $lng = isset($in['lng']) && is_numeric($in['lng']) ? floatval($in['lng']) : null;
    if ($lat === null || $lng === null || abs($lat) > 90 || abs($lng) > 180) return $no('Drop a pin on the map.');
    // Google's map code ("2FWR+W8J, Hawassa") is not an address or an area
    $address = preg_replace('/(^|, )[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3},? ?/i', '$1', $t('address', 200));
    $parts = explode(',', $address);
    $first = trim($parts[0]);
    $zone = $t('zone', 60);   // an older page still sends it
    if ($zone === '') $zone = function_exists('mb_substr') ? mb_substr($first, 0, 60, 'UTF-8') : substr($first, 0, 60);
    return array('ok' => true, 'business_name' => $name, 'service_type' => $type, 'zone' => $zone, 'address' => $address, 'lat' => $lat, 'lng' => $lng);
}

// Call before a transaction: adding a column ends one.
function etel_apply_business_schema($pdo) {
    try { $pdo->query('SELECT lat, lng FROM service_givers WHERE 1=0'); }
    catch (Exception $e) { $pdo->exec('ALTER TABLE service_givers ADD COLUMN lat DECIMAL(10,7) NULL, ADD COLUMN lng DECIMAL(10,7) NULL'); }
}

function etel_apply_business_insert($pdo, $uid, $f) {
    $pdo->prepare("INSERT INTO service_givers (user_id,service_giver_code,business_name,service_type,vehicle_type,zone,address,identification_number,status,is_online,average_rating,total_deliveries,completed_deliveries,failed_deliveries,total_earnings,rating_count,created_at) VALUES (?,?,?,?,'on_foot',?,?,'','pending',0,0,0,0,0,0,0,?)")
        ->execute(array($uid, 'SG-' . str_pad($uid, 5, '0', STR_PAD_LEFT), $f['business_name'], $f['service_type'], $f['zone'], $f['address'], date('Y-m-d H:i:s')));
    $pdo->prepare('UPDATE service_givers SET lat = ?, lng = ? WHERE user_id = ?')->execute(array($f['lat'], $f['lng'], $uid));
}
