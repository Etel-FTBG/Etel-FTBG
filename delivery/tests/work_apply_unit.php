<?php
// Run: php delivery/tests/work_apply_unit.php (needs pdo_sqlite). A person applies for courier work by themselves and waits for an admin;
// a driver who fills the driver form also waits for an admin (no automatic switch-on).
define('APP_VER', 't');
$kin = array('member' => array('etel_id' => 'ET-1', 'dob' => '1999-02-03'), 'desk' => array('photo' => 'data:image/jpeg;base64,' . base64_encode("\xFF\xD8\xFF\xE0xxxxxxxx"), 'fayda_on_file' => true, 'fin' => '123456789012', 'kin_name' => 'Hana', 'kin_phone' => '0922000000'));
function etelid_bridge_service_call($route, $args, $t = 5) {
    global $kin;
    if ($route === 'kyc') return $kin;
    return $args['identifier'] === 'ET-1' ? array('ok' => true, 'member' => array('etel_id' => 'ET-1', 'full_name' => 'Abel', 'phone' => '0911000001', 'status' => 'active', 'phone_trusted' => true)) : array('code' => 'not_found');
}
function etel_courier_approval_ready($pdo) { return true; }
function etel_courier_details_ensure($pdo) {}
function etel_ensure_courier_vehicle_column($pdo) {}
function etel_courier_vehicle_needs_plate($v) { return $v !== '' && $v !== 'bicycle' && $v !== 'on_foot'; }
$lib = __DIR__ . '/../api/lib/work_apply.php';
if (!is_file($lib)) { echo "FAIL work_apply.php does not exist\n"; exit(1); }
require $lib;
$fails = 0;
function check($n, $c) { global $fails; echo ($c ? '  PASS  ' : '  FAIL  ') . $n . "\n"; if (!$c) $fails++; }
$pdo = new PDO('sqlite::memory:'); $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->exec('CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, phone TEXT, role TEXT, etel_id TEXT)');
$pdo->exec('CREATE TABLE couriers (id INTEGER PRIMARY KEY, user_id INT, courier_code TEXT, vehicle_type TEXT, plate_number TEXT, home_zone TEXT, zone TEXT, status TEXT, approval_status TEXT, created_at TEXT)');
$pdo->exec('CREATE TABLE courier_details (user_id INT PRIMARY KEY, id_type TEXT, id_number TEXT, selfie_url TEXT, emergency_name TEXT, emergency_phone TEXT, created_by INT)');
$pdo->exec("INSERT INTO users VALUES (5,'Abel','0911000001','customer','ET-1'), (6,'B','0911000002','customer',NULL), (7,'D','0911000003','driver','ET-1')");
$u = function ($id) use ($pdo) { return $pdo->query("SELECT * FROM users WHERE id=$id")->fetch(PDO::FETCH_ASSOC); };
$saved = array(); $copy = function ($photo, $uid) use (&$saved) { $saved[] = $uid; return "/uploads/driver_documents/csel_{$uid}_1_abcdef12.jpg"; };
$ok = array('vehicle_type' => 'motorcycle', 'plate_number' => 'aa 1', 'home_zone' => 'Tabor');
check('a driver is sent to the driver app, not registered here', !etel_apply_courier($pdo, $u(7), $ok, $copy)['ok']);
check('without an Etel-ID sign-in it is refused', !etel_apply_courier($pdo, $u(6), $ok, $copy)['ok']);
check('a vehicle must be chosen', !etel_apply_courier($pdo, $u(5), array('vehicle_type' => 'rocket') + $ok, $copy)['ok']);
check('a motorcycle needs a plate', !etel_apply_courier($pdo, $u(5), array('plate_number' => '') + $ok, $copy)['ok']);
check('nothing was written by the refused tries', intval($pdo->query('SELECT COUNT(*) FROM couriers')->fetchColumn()) === 0);
$r = etel_apply_courier($pdo, $u(5), $ok, $copy);
$c = $pdo->query('SELECT * FROM couriers WHERE user_id=5')->fetch(PDO::FETCH_ASSOC);
$d = $pdo->query('SELECT * FROM courier_details WHERE user_id=5')->fetch(PDO::FETCH_ASSOC);
check('the application waits for approval and is offline', $r['ok'] && $c['approval_status'] === 'pending' && $c['status'] === 'offline' && $c['plate_number'] === 'AA 1' && $u(5)['role'] === 'courier');
check('photo, Fayda and next of kin come from Etel-ID', $d['id_type'] === 'etelid' && $d['id_number'] === '123456789012' && strpos($d['selfie_url'], 'csel_5_') !== false && $d['emergency_phone'] === '0922000000' && $saved === array(5));
check('it is not vouched: an admin has to approve', !etel_desk_courier_ok($pdo, $u(5), 'courier_accept_order'));
check('but they can see they are waiting', etel_desk_courier_ok($pdo, $u(5), 'courier_get_profile'));
check('applying twice is refused', !etel_apply_courier($pdo, $u(5), $ok, $copy)['ok']);
check('the state says pending', etel_apply_state($pdo, $u(5)) === array('role' => 'courier', 'state' => 'pending'));
$src = function ($f) { return file_get_contents(__DIR__ . '/../' . $f); };
check('admin approval vouches for them', strpos($src('api/controllers/UserAdminController.php'), 'etel_desk_vouch(') !== false);
$ride = $src('api/controllers/RideController.php');
check('the driver form never switches a driver on by itself', strpos($ride, "\$sets[] = 'onboarded=1'") === false);
check('the actions are routed', strpos($src('api/boot.php'), "case 'work_apply_courier'") !== false);
$js = $src('js/apply.js');
check('signed out, the page says to sign in instead of jumping to the sign-in page by itself', strpos($js, 'location.replace') === false && strpos($js, "'Sign in first'") !== false);
check('a hidden field on the apply page stays hidden', strpos($src('css/apply.css'), '.wa [hidden]{display:none}') !== false);
echo $fails ? "$fails FAILED\n" : "ALL PASS\n";
exit($fails ? 1 : 0);
