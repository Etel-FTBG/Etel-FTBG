<?php
/* Etel Madeya G0b (bugs): My Cars, one queue order, Check, no alert promises. Real API, real test database.
   php EtelMadeya/tests/madeya_g0b_unit.php      (database settings: see madeya_testkit.php) */
require __DIR__ . '/madeya_testkit.php';
list($base, $pdo, $app) = kit_start('madeya_test_g0b');
$val = function ($sql, $p = array()) use ($pdo) { try { $s = $pdo->prepare($sql); $s->execute($p); return $s->fetchColumn(); } catch (Exception $e) { return -1; } };
$pdo->exec("UPDATE controllers SET station_name = 'Station One', full_name = 'First Person', phone = '0911000001' WHERE id = 1");
$pdo->exec("INSERT INTO controllers (id, username, password, full_name, phone, station_name) VALUES (2,'two','x','Second Person','0911000002','Station Two')");
$one = new Visitor($base, array('controller_id' => 1, 'controller_name' => 'First Person'));
$two = new Visitor($base, array('controller_id' => 2, 'controller_name' => 'Second Person'));
$adm = new Visitor($base, array('admin_id' => 1, 'admin_name' => 'The Admin'));
$guest = new Visitor($base);
$add = function ($v, $plate, $type, $more = array()) { return $v->api('register', array('plate_number' => $plate, 'vehicle_type_id' => $type) + $more); };
$id = function ($plate) use ($val) { return (int) $val("SELECT id FROM queue WHERE plate_number = ? AND status = 'queued'", array($plate)); };
$check = function ($plate) use ($guest) { return $guest->get('/api/index.php?action=check_position&plate=' . urlencode($plate)); };
$list = function ($v, $type = 0, $q = 'normal') { $r = $v->get("/api/index.php?action=get_queue&vehicle_type_id=$type&queue_type=$q"); $o = array(); foreach (($r['queue'] ?? array()) as $x) $o[$x['plate_number']] = (int) $x['display_position']; return $o; };

// --- One order for all vehicle types: first come, first served ---
$order = array('1-SD-10001' => 1, '1-SD-10002' => 1, '2-SD-10003' => 3, '1-SD-10004' => 1, '2-SD-10005' => 3);
$n = 0;
foreach ($order as $p => $type) { $n++; $r = $add($one, $p, $type); t("adding car $n answers with its real place", ($r['data']['position'] ?? 0) === $n, $one->raw); }
$want = array_combine(array_keys($order), array(1, 2, 3, 4, 5));
t('staff list: order of arrival', $list($one) === $want, json_encode($list($one)));
t('staff list, one vehicle type: keeps the real places', $list($one, 3) === array('2-SD-10003' => 3, '2-SD-10005' => 5), json_encode($list($one, 3)));
$d = $guest->get('/api/index.php?action=driver_active_queue&controller_id=1'); $o = array();
foreach (($d['queue'] ?? array()) as $x) $o[$x['plate_number']] = $x['display_position'];
t('driver list: the same order', $o === $want, json_encode($o));
foreach ($want as $p => $place) { $r = $check($p); t("check $p: place $place", ($r['vehicle']['position'] ?? 0) === $place && ($r['vehicle']['ahead'] ?? -1) === $place - 1, $guest->raw); }
$r = $add($two, '1-SD-10004', 1); t('the "already in queue" warning shows the real place', ($r['code'] ?? '') === 'DUPLICATE_IN_QUEUE' && ($r['position'] ?? 0) === 4, $two->raw);
$r = $one->api('bulk_import', array('plates' => "1-SD-10006\n1-SD-10007", 'vehicle_type_id' => 1));
$add($one, '2-SD-10008', 3);
t('import and later cars stand behind', array_keys($list($one)) === array_merge(array_keys($want), array('1-SD-10006', '1-SD-10007', '2-SD-10008')), json_encode($list($one)));
$m = $adm->admin('get_queue_monitor'); $veh = $m['queue'][0]['vehicles'] ?? array();
t('admin monitor: same order and places', array_column($veh, 'plate_number') === array_keys($list($one)) && ($veh[1]['place'] ?? '') === 'Position: #2', $adm->raw);

// --- VIP and waiting stay as they are, and have no normal place ---
$one->api('move_to_vip', array('queue_id' => $id('1-SD-10002')));
$one->api('move_to_waiting', array('queue_id' => $id('2-SD-10003')));
t('the normal queue closes the gaps', array_slice($list($one), 0, 3, true) === array('1-SD-10001' => 1, '1-SD-10004' => 2, '2-SD-10005' => 3), json_encode($list($one)));
t('VIP list and waiting list keep their cars', $list($one, 0, 'vip') === array('1-SD-10002' => 1) && $list($one, 0, 'waiting') === array('2-SD-10003' => 1));
foreach (array('1-SD-10002' => 'vip', '2-SD-10003' => 'waiting') as $p => $q) {
    $r = $check($p); $v = $r['vehicle'] ?? array();
    t("check a $q car: its list, no normal place", ($v['queue_type'] ?? '') === $q && array_key_exists('position', $v) && $v['position'] === null && $v['ahead'] === null && empty($v['alert']), $guest->raw);
    $d = $guest->get("/api/index.php?action=driver_active_queue&controller_id=1&list=$q");
    t("driver sees the $q list", array_column($d['queue'] ?? array(), 'plate_number') === array($p), $guest->raw);
    $r = $add($two, $p, $p === '1-SD-10002' ? 1 : 3); t("warning for a $q car shows no place", ($r['code'] ?? '') === 'DUPLICATE_IN_QUEUE' && array_key_exists('position', $r) && $r['position'] === null, $two->raw);
}
$m = $adm->admin('get_queue_monitor'); $pl = array_column($m['queue'][0]['vehicles'] ?? array(), 'place', 'plate_number');
t('admin monitor names the lists', ($pl['1-SD-10002'] ?? '') === 'VIP list' && ($pl['2-SD-10003'] ?? '') === 'Waiting list', $adm->raw);
$d = $guest->get('/api/index.php?action=driver_active_queue&controller_id=1&list=bad'); t('an unknown list name gives the normal queue', ($d['total'] ?? 0) === 6, $guest->raw);

// --- Check: two cars with the same number ---
$add($two, '1-AA-10001', 1);
$r = $check('10001'); $c = $r['choices'] ?? array();
t('same number, two regions: asks which one', ($r['code'] ?? '') === 'WHICH_CAR' && empty($r['success']) && array_column($c, 'plate_number') === array('1-SD-10001', '1-AA-10001') && !isset($r['vehicle']), $guest->raw);
t('the choice shows the station, no person data', ($c[1]['station_name'] ?? '') === 'Station Two' && array_keys($c[0]) === array('plate_number', 'station_name'), $guest->raw);
$r = $check('1-AA-10001'); t('the full plate gives that car', ($r['vehicle']['plate_number'] ?? '') === '1-AA-10001' && $r['vehicle']['position'] === 1, $guest->raw);
$r = $check('10004'); t('one car with the number: answers at once', ($r['vehicle']['plate_number'] ?? '') === '1-SD-10004', $guest->raw);
$r = $check('999999'); t('unknown number: not found', empty($r['success']) && !isset($r['choices']));
$r = $check('%'); t('a percent sign finds nothing', empty($r['success']) && !isset($r['choices']) && !isset($r['vehicle']), $guest->raw);

// --- My Cars ---
$me = new Visitor($base, array('driver_member' => array('name' => 'Driver A', 'phone' => '0933000001')));
$you = new Visitor($base, array('driver_member' => array('name' => 'Driver B', 'phone' => '0933000002')));
$pdo->exec("INSERT INTO driver_vehicles (phone, phone_last9, plate_number, vehicle_type_id, driver_name) VALUES ('0933000001','933000001','1-SD-70001',1,'Driver A')");
$r = $me->get('/api/index.php?action=driver_my_vehicles'); t('My Cars opens', !empty($r['success']) && ($r['vehicles'] ?? null) === array(), $me->raw);
$save = function ($v, $plate, $type = 1) { return $v->api('driver_add_vehicle', array('plate_number' => $plate, 'vehicle_type_id' => $type, 'nickname' => 'Mine')); };
$r = $save($me, '1-SD-10004'); t('a car can be saved', !empty($r['success']), $me->raw);
$r = $me->get('/api/index.php?action=driver_my_vehicles'); $v = $r['vehicles'][0] ?? array();
t('My Cars shows the same place as the queue', ($v['now']['position'] ?? 0) === 2 && ($v['now']['queue_type'] ?? '') === 'normal' && ($v['now']['station'] ?? '') === 'Station One', $me->raw);
$r = $save($you, '3-SD-10004'); t('the plate belongs to one account', $you->code === 409 && empty($r['success']), $you->raw);
$save($me, '1-SD-10002'); $r = $me->get('/api/index.php?action=driver_my_vehicles'); $v = $r['vehicles'][1] ?? array();
t('My Cars: VIP car has no number', ($v['now']['queue_type'] ?? '') === 'vip' && array_key_exists('position', $v['now']) && $v['now']['position'] === null, $me->raw);
$r = $save($me, '5-SD-10005', 3); t('the other plate can be saved', !empty($r['success']), $me->raw); $r = $me->get('/api/index.php?action=driver_my_vehicles');
t('another plate with the same number is not shown as queued', isset($r['vehicles'][2]) && $r['vehicles'][2]['now'] === null, $me->raw);
$save($me, '1-SD-70002'); $save($me, '1-SD-70003'); $r = $save($me, '1-SD-70004'); t('at most 5 cars', $me->code === 400, $me->raw);
$r = $me->get('/api/index.php?action=driver_fuel_history'); t('fuel history opens', !empty($r['success']) && isset($r['totals']), $me->raw);
$r = $guest->get('/api/index.php?action=driver_my_vehicles'); t('My Cars needs an EtelID sign-in', $guest->code === 401);
$r = $adm->get('/admin/api.php?action=get_plate_registry&q=1000'); $cl = array_column($r['rows'] ?? array(), 'claimed', 'plate_number');
t('admin plate list marks saved plates', ($cl['1-SD-10004'] ?? null) === true && ($cl['1-SD-10001'] ?? null) === false, $adm->raw);
$r = $adm->admin('unlink_driver_vehicle', array('plate_number' => '1-SD-10004')); t('admin can unlink', !empty($r['success']) && (int) $val("SELECT COUNT(*) FROM driver_saved_cars WHERE plate_number = '1-SD-10004'") === 0, $adm->raw);
$save($me, '1-SD-70001'); $adm->admin('unlink_driver_vehicle', array('plate_number' => '1-SD-70001'));
t('unlink does not touch the NFC card link', (int) $val("SELECT COUNT(*) FROM driver_vehicles WHERE phone_last9 = '933000001'") === 1);
$mid = (int) $val("SELECT id FROM driver_saved_cars LIMIT 1"); $you->api('driver_remove_vehicle', array('id' => $mid));
t('only the owner removes a car', (int) $val("SELECT COUNT(*) FROM driver_saved_cars WHERE id = $mid") === 1);
$me->api('driver_remove_vehicle', array('id' => $mid)); t('the owner removes it', (int) $val("SELECT COUNT(*) FROM driver_saved_cars WHERE id = $mid") === 0);
$v = new Visitor($base); $r = $v->send('/api/service_nfc_register.php', json_encode(array('controller_phone' => '0911000001', 'driver_phone' => '0933000001')), array('Content-Type: application/json', 'X-Etel-Service-Key: test-key'));
t('the NFC card still works', !empty($r['success']) && $r['data']['position'] === count($list($one)), $v->raw);

// --- Words and the Admin link ---
$guest->get('/index.php'); $page = $guest->raw; $js = $guest->get('/assets/js/driver-app-r8.js') ? '' : $guest->raw;
t('the public page loads', strpos($page, 'mainContent') !== false, substr($page, 0, 200));
t('no promise of alerts', !preg_match('/get notified|notifications|sms/i', $js . $page));
t('visitors see no Admin link', stripos($page, 'href="admin') === false);
$a2 = new Visitor($base, array('admin_id' => 1)); $a2->get('/index.php'); t('an admin still has the link', strpos($a2->raw, 'href="admin/index.php"') !== false);

// --- Driver sign-in rule still holds ---
$pdo->exec("INSERT INTO settings (setting_key, setting_value) VALUES ('require_etelid_drivers','1')");
$check('10001'); t('check needs sign-in when the admin says so', $guest->code === 401);
$guest->get('/api/index.php?action=driver_active_queue&controller_id=1&list=vip'); t('driver list too', $guest->code === 401);

// --- Files ---
$src = rtrim(kit_env('MADEYA_SRC', dirname(__DIR__)), '/');
foreach (array('includes/queue_order.php', 'includes/driver_actions.php', 'includes/driver_account.php') as $f)
    t("$f: ASCII, under 30KB", is_file("$src/$f") && filesize("$src/$f") < 30000 && !preg_match('/[^\x00-\x7F]/', file_get_contents("$src/$f")));
foreach (array('api/index.php' => 42758, 'admin/api.php' => 49997, 'assets/js/admin-app-r14.js' => 77284) as $f => $max) t("$f did not grow", filesize("$src/$f") <= $max, filesize("$src/$f"));
kit_finish();
