<?php
// Run: php delivery/tests/work_apply_driver_unit.php (needs pdo_sqlite). The short driver form on apply.html: the name, date of birth and
// photo come from Etel-ID; the person gives only vehicle and licence; an admin still approves every driver.
define('APP_VER', 't');
$kyc = array('member' => array('etel_id' => 'ET-1', 'dob' => '1999-02-03'), 'desk' => array('photo' => 'data:image/jpeg;base64,' . base64_encode("\xFF\xD8\xFF\xE0xxxxxxxx")));
function etelid_bridge_service_call($route, $args, $t = 5) {
    global $kyc;
    if ($route === 'kyc') return $kyc;
    return $args['identifier'] === 'ET-1' ? array('ok' => true, 'member' => array('etel_id' => 'ET-1', 'full_name' => 'Abel Test', 'phone' => '0911000001', 'status' => 'active', 'phone_trusted' => true)) : array('ok' => false);
}
$lib = __DIR__ . '/../api/lib/work_apply.php';
require $lib;
$fails = 0;
function check($n, $c) { global $fails; echo ($c ? '  PASS  ' : '  FAIL  ') . $n . "\n"; if (!$c) $fails++; }
if (!function_exists('etel_apply_driver')) { echo "FAIL there is no driver application\n"; exit(1); }
$pdo = new PDO('sqlite::memory:'); $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->exec('CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, phone TEXT, role TEXT, etel_id TEXT)');
$pdo->exec('CREATE TABLE ride_drivers (user_id INTEGER PRIMARY KEY, online INT DEFAULT 0, last_seen TEXT, vehicle_type TEXT, vehicle_make TEXT, vehicle_color TEXT, vehicle_year INT, vehicle_plate TEXT, license_number TEXT, license_name TEXT, license_dob TEXT, identity_match TEXT, selfie_url TEXT, license_photo_url TEXT, onboarded INT DEFAULT 0)');
$pdo->exec("INSERT INTO users VALUES (5,'Abel','0911000001','customer','ET-1'), (6,'B','0911000002','customer',NULL), (7,'D','0911000003','driver','ET-1')");
$u = function ($id) use ($pdo) { return $pdo->query("SELECT * FROM users WHERE id=$id")->fetch(PDO::FETCH_ASSOC); };
$row = function () use ($pdo) { return $pdo->query('SELECT * FROM ride_drivers WHERE user_id=5')->fetch(PDO::FETCH_ASSOC); };
$copy = function ($photo, $uid) { return "/uploads/driver_selfies/selfie_{$uid}_1_abcdef12.jpg"; };
$owned = function ($url, $uid, $folder, $prefix) { return strpos($url, "/uploads/$folder/$prefix{$uid}_") === 0; };
$lic = '/uploads/driver_licenses/license_5_1_abcdef12.jpg';
$ok = array('vehicle_type' => 'bajaj', 'vehicle_plate' => '3-b 45218', 'license_number' => 'L-77', 'license_photo_url' => $lic);
$go = function ($id, $in) use ($pdo, $u, $copy, $owned) { return etel_apply_driver($pdo, $u($id), $in, $copy, $owned); };
$i = etel_apply_driver_info($pdo, $u(5));
check('the form learns the name and what Etel-ID has', $i['ok'] && $i['name'] === 'Abel Test' && $i['has_dob'] === true && $i['has_photo'] === true && !isset($i['dob']));
check('a working driver is not registered again', !$go(7, $ok)['ok']);
check('without an Etel-ID sign-in it is refused', !$go(6, $ok)['ok']);
check('a vehicle must be chosen', !$go(5, array('vehicle_type' => 'rocket') + $ok)['ok']);
check('a plate is needed', !$go(5, array('vehicle_plate' => '') + $ok)['ok']);
check('a licence number is needed', !$go(5, array('license_number' => '') + $ok)['ok']);
check('a licence photo is needed', !$go(5, array('license_photo_url' => '') + $ok)['ok']);
check('another person\'s licence photo is refused', !$go(5, array('license_photo_url' => '/uploads/driver_licenses/license_9_1_abcdef12.jpg') + $ok)['ok']);
check('nothing was written by the refused tries', !$row());
$r = $go(5, $ok + array('license_name' => 'Somebody Else', 'license_dob' => '1950-01-01'));
$d = $row();
check('the application is saved', $r['ok'] && $d && $d['vehicle_type'] === 'bajaj' && $d['vehicle_plate'] === '3-B 45218' && $d['license_number'] === 'L-77' && $d['license_photo_url'] === $lic);
check('name, date of birth and photo come from Etel-ID, not from the page', $d['license_name'] === 'Abel Test' && $d['license_dob'] === '1999-02-03' && strpos($d['selfie_url'], 'selfie_5_') !== false);
check('it does not switch the driver on, and is not marked as matched', intval($d['onboarded']) === 0 && $d['identity_match'] === 'unverified' && $u(5)['role'] === 'customer');
$s = etel_apply_state($pdo, $u(5));
check('they can see they are waiting', $s['state'] === 'pending' && !empty($s['driver']));
$pdo->exec('UPDATE ride_drivers SET onboarded = 1');
check('an approved driver can not overwrite the record', !$go(5, $ok)['ok']);
$pdo->exec('DELETE FROM ride_drivers'); $kyc = array('member' => array('etel_id' => 'ET-1'), 'desk' => array());
$i = etel_apply_driver_info($pdo, $u(5));
check('when Etel-ID has no date of birth or photo the form is told', $i['has_dob'] === false && $i['has_photo'] === false);
check('then the date of birth is asked', !$go(5, $ok)['ok']);
check('and a selfie is asked', !$go(5, $ok + array('license_dob' => '1999-02-03'))['ok']);
$r = $go(5, $ok + array('license_dob' => '1999-02-03', 'selfie_url' => '/uploads/driver_selfies/selfie_5_2_abcdef12.jpg'));
check('with both given it is saved', $r['ok'] && $row()['license_dob'] === '1999-02-03' && strpos($row()['selfie_url'], 'selfie_5_2') !== false);
if ($fails) { echo "$fails FAILED\n"; exit(1); }
echo "work_apply_driver: all passed\n";
