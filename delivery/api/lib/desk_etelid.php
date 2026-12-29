<?php
// Desk registration of a courier or driver from their Etel-ID: the name and phone come from EtelID, the account is linked to it (so the
// person signs in with their Etel-ID password) and the desk staff vouch for them. A Fayda ID is NOT required (owner's choice, 29 Dec 2026):
// a courier registered this way may do courier work with a Ride-only Etel-ID; everything else stays closed to them. ASCII only.
if (!defined('APP_VER')) { http_response_code(403); exit; }

// array(ok=>true, member=>...) or array(ok=>false, code=>http status, message=>...). $typed: phone, Etel Code or Etel-ID.
function etel_desk_find($typed) {
    $no = function ($code, $msg) { return array('ok' => false, 'code' => $code, 'message' => $msg); };
    $typed = preg_replace('/\s+/', '', (string) $typed);
    if ($typed === '' || strlen($typed) > 200) return $no(400, 'Enter a phone number, Etel Code or Etel-ID');
    if (!function_exists('etelid_bridge_service_call')) require_once __DIR__ . '/../etelid_bridge.php';
    $svc = etelid_bridge_service_call('resolve', array('identifier' => $typed), 10);
    if (!is_array($svc)) return $no(503, 'EtelID can not be reached just now. Try again in a minute.');
    if (empty($svc['ok']) || empty($svc['member']['etel_id'])) return $no(404, 'No Etel-ID was found for that. Ask the person to create their Etel-ID first.');
    $m = $svc['member'];
    if (!isset($m['status']) || $m['status'] !== 'active') return $no(403, 'This Etel-ID is not active.');
    if (array_key_exists('phone_trusted', $m) && empty($m['phone_trusted'])) return $no(403, 'This person has not verified their phone number. Ask them to verify it in their Etel-ID first.');
    if (empty($m['phone'])) return $no(403, 'This Etel-ID has no phone number.');
    return array('ok' => true, 'member' => array('etel_id' => (string) $m['etel_id'], 'full_name' => (string) $m['full_name'],
        'phone' => (string) $m['phone'], 'full_id' => empty($m['profile_limited'])));
}

// Which ETEL account this person gets: new | upgrade (their customer account) | link (already this job) | taken.
// Sign-in picks the OLDEST account with the number, so that is the one looked at.
function etel_desk_account($pdo, $member, $role) {
    $last9 = substr(preg_replace('/[^0-9]/', '', $member['phone']), -9);
    $q = $pdo->prepare('SELECT id, role, etel_id FROM users WHERE etel_id = ? ORDER BY id ASC LIMIT 1');
    $q->execute(array($member['etel_id']));
    $u = $q->fetch(PDO::FETCH_ASSOC);
    $q = $pdo->prepare("SELECT id, role, etel_id FROM users WHERE REPLACE(REPLACE(phone,'+',''),' ','') LIKE ? ORDER BY id ASC LIMIT 1");
    $q->execute(array('%' . $last9));
    $p = $q->fetch(PDO::FETCH_ASSOC);
    if ($u && $p && $u['id'] != $p['id']) return array('mode' => 'taken', 'id' => 0, 'role' => $p['role']);
    if (!$u) $u = $p;
    if (!$u) return array('mode' => 'new', 'id' => 0, 'role' => '');
    $other = (string) $u['etel_id'] !== '' && $u['etel_id'] !== $member['etel_id'];
    $mode = $other ? 'taken' : ($u['role'] === $role ? 'link' : ($u['role'] === 'customer' ? 'upgrade' : 'taken'));
    return array('mode' => $mode, 'id' => intval($u['id']), 'role' => $u['role']);
}

// Adds users.desk_vouched_at once. DDL: call before a transaction.
function etel_desk_ensure($pdo) {
    try { $pdo->query('SELECT desk_vouched_at FROM users WHERE 1=0'); }
    catch (Exception $e) { $pdo->exec('ALTER TABLE users ADD COLUMN desk_vouched_at DATETIME NULL'); }
}

function etel_desk_mark($pdo, $uid, $etelId) {
    $pdo->prepare('UPDATE users SET etel_id = ?, desk_vouched_at = ? WHERE id = ?')->execute(array($etelId, date('Y-m-d H:i:s'), intval($uid)));
}

// May this Ride-only account do this? Only courier work, only for a courier the desk registered. Any doubt: no.
function etel_desk_courier_ok($pdo, $u, $action) {
    if (empty($u['role']) || $u['role'] !== 'courier') return false;
    if (!preg_match('/^(courier_|order_chat_|(request|check)_(pickup|delivery)_confirmation$)/', (string) $action)) return false;
    try {
        $q = $pdo->prepare('SELECT desk_vouched_at FROM users WHERE id = ?');
        $q->execute(array(intval($u['id'])));
        return (string) $q->fetchColumn() !== '';
    } catch (Exception $e) { return false; }
}
