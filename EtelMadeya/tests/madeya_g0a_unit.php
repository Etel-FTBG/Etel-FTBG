<?php
/* Etel Madeya G0a (safety fix): the rules for adding cars and for sign-in, on the real API with a real test database.
   php EtelMadeya/tests/madeya_g0a_unit.php      (database settings: see madeya_testkit.php) */
require __DIR__ . '/madeya_testkit.php';
list($base, $pdo, $app) = kit_start('madeya_test_g0a');
$val = function ($sql, $p = array()) use ($pdo) { $s = $pdo->prepare($sql); $s->execute($p); return $s->fetchColumn(); };
$inQueue = function ($plate) use ($val) { return (int) $val("SELECT COUNT(*) FROM queue WHERE plate_number = ? AND status = 'queued'", array($plate)); };
$today = date_create('now', new DateTimeZone('Africa/Addis_Ababa'))->format('Y-m-d');
$pdo->exec("INSERT INTO controllers (id, username, password, full_name, phone, station_name) VALUES (2,'two','x','Second Person','0911000002','Station Two'), (3,'three','x','Third Person','0911000003','Station Three')");
$pdo->exec("UPDATE controllers SET phone = '0911000001', station_name = 'Station One', full_name = 'First Person' WHERE id = 1");
$pdo->exec("UPDATE admin_users SET phone = '0911000009' WHERE id = 1");
$served = function ($plate, $type, $daysAgo = 0, $ctl = 2) use ($pdo, $today) {
    $d = date('Y-m-d', strtotime("$today -$daysAgo days"));
    $pdo->prepare("INSERT INTO report (controller_id, vehicle_type_id, plate_number, token, served_at, registered_at, report_date) VALUES (?,?,?,'T',?,?,?)")->execute(array($ctl, $type, $plate, "$d 08:00:00", "$d 07:00:00", $d));
};
$car = function ($plate, $type = 3, $more = array()) { return array('plate_number' => $plate, 'vehicle_type_id' => $type) + $more; };

// --- Adding a car: who, and which station ---
$guest = new Visitor($base);
$r = $guest->api('register', $car('1-SD-10001', 3, array('controller_id' => 1, 'driver_phone' => '0922000001')));
t('add a car: signed-in staff only', $guest->code === 401 && empty($r['success']) && $inQueue('1-SD-10001') === 0, $guest->code);
t('add a car: the phone link needs signed-in staff', (int) $val("SELECT COUNT(*) FROM driver_vehicles") === 0);
$one = new Visitor($base, array('controller_id' => 1, 'controller_name' => 'First Person'));
$two = new Visitor($base, array('controller_id' => 2, 'controller_name' => 'Second Person'));
$r = $one->api('register', $car('1-SD-10001', 3, array('controller_id' => 2, 'driver_name' => 'A', 'driver_phone' => '0922000001')));
t('add a car: staff can add', !empty($r['success']), $one->raw);
t('add a car: it goes to the station of the sign-in', (int) $val("SELECT controller_id FROM queue WHERE plate_number = '1-SD-10001'") === 1);
t('add a car: the phone is linked for the card', $val("SELECT plate_number FROM driver_vehicles WHERE phone_last9 = '922000001'") === '1-SD-10001');
$r = $two->api('register', $car('1-SD-10001', 3, array('driver_phone' => '0922000001')));
t('same plate: still refused, at every station', ($r['code'] ?? '') === 'DUPLICATE_IN_QUEUE' && $inQueue('1-SD-10001') === 1, $two->raw);
$r = $one->api('register', $car('1-SD-10001', 4, array('driver_phone' => '0922000001')));
t('other vehicle type: still refused by the plate registry', ($r['code'] ?? '') === 'WRONG_VEHICLE_TYPE', $one->raw);
t('a refused car does not change the phone link', (int) $val("SELECT vehicle_type_id FROM driver_vehicles WHERE phone_last9 = '922000001'") === 3);
$r = $one->api('register', $car('   '));
t('empty plate: refused', $one->code === 400 && empty($r['success']));
$r = $one->api('register', $car('1-SD-123456789012345678901234'));
t('too long plate: a clear refusal, not a server error', $one->code === 400 && empty($r['success']), $one->code . $one->raw);
foreach (array('1 sd 10001', '1-SD10001', '1sd-10001') as $w) {
    $r = $one->api('register', $car($w)); t("the plate written as \"$w\" is the same plate", ($r['code'] ?? '') === 'DUPLICATE_IN_QUEUE', $one->raw);
}

// --- Same region and number, another category: warn, confirm, save who ---
$r = $two->api('register', $car('3-SD-10001', 3, array('driver_phone' => '0922000003')));
t('same number, other category: not added without a confirm', ($r['code'] ?? '') === 'NEEDS_CONFIRM' && empty($r['success']) && $two->code === 409 && $inQueue('3-SD-10001') === 0, $two->raw);
$need = $r['need_confirm'][0] ?? array(); $o = $need['others'][0] ?? array();
t('the warning names the other plate and the station', ($need['plate'] ?? '') === '3-SD-10001' && ($o['plate'] ?? '') === '1-SD-10001' && ($o['where'] ?? '') === 'queue' && ($o['station'] ?? '') === 'Station One');
t('the plain message says it too (an old page shows only the message)', strpos($r['message'] ?? '', '1-SD-10001') !== false && stripos($r['message'] ?? '', 'refresh') !== false);
t('a car that waits for a confirm does not link the phone', (int) $val("SELECT COUNT(*) FROM driver_vehicles WHERE phone_last9 = '922000003'") === 0);
$r = $two->api('register', $car('3-SD-10001', 3, array('confirm_plate' => '4-SD-10001')));
t('a confirm for another plate does not count', ($r['code'] ?? '') === 'NEEDS_CONFIRM');
$r = $two->api('register', $car('3-SD-10001', 3, array('confirm_plate' => '3-SD-10001', 'driver_phone' => '0922000003')));
t('confirmed: the car is added', !empty($r['success']) && $inQueue('3-SD-10001') === 1, $two->raw);
try { $c = $pdo->query("SELECT * FROM plate_confirmations")->fetchAll(); } catch (Exception $e) { $c = array(); }
t('the confirm is saved with the staff name', count($c) === 1 && $c[0]['confirmed_by'] === 'Second Person' && (int) $c[0]['confirmed_by_id'] === 2 && $c[0]['plate_number'] === '3-SD-10001' && strpos($c[0]['other_plates'], '1-SD-10001') !== false && (int) $c[0]['queue_id'] > 0);
$r = $two->api('register', $car('3-SD-10001', 3, array('confirm_plate' => '3-SD-10001')));
t('a confirm never adds the same plate twice', ($r['code'] ?? '') === 'DUPLICATE_IN_QUEUE' && $inQueue('3-SD-10001') === 1);
$r = $one->api('register', $car('SD-10001'));
t('no category: also asks', ($r['code'] ?? '') === 'NEEDS_CONFIRM', $one->raw);
$r = $one->api('register', $car('1-AA-10001'));
t('another region is another plate: no question', !empty($r['success']), $one->raw);

// --- Fuel limit ---
$served('1-SD-20001', 3);
$r = $one->api('register', $car('1-SD-20001', 3, array('confirm_plate' => '1-SD-20001')));
t('fuel limit: the same plate is refused, a confirm does not help', ($r['code'] ?? '') === 'SERVED_TODAY' && $inQueue('1-SD-20001') === 0, $one->raw);
$r = $one->api('register', $car('3-SD-20001'));
t('fuel limit: same number with another category asks', ($r['code'] ?? '') === 'NEEDS_CONFIRM' && ($r['need_confirm'][0]['others'][0]['where'] ?? '') === 'fuel', $one->raw);
$r = $one->api('register', $car('3-SD-20001', 3, array('confirm_plate' => '3-SD-20001')));
t('fuel limit: confirmed car is added', !empty($r['success']), $one->raw);
$served('1-SD-20002', 3, 1);
$r = $one->api('register', $car('3-SD-20002'));
t('fuel limit over: no question', !empty($r['success']), $one->raw);
$pdo->exec("UPDATE vehicle_types SET cooldown_days = 3 WHERE id = 5"); $served('2-SD-20005', 5, 2);
$r = $one->api('register', $car('2-SD-20005', 5)); t('3-day limit: still refused', ($r['code'] ?? '') === 'FUEL_LIMIT', $one->raw);
$r = $one->api('register', $car('4-SD-20005', 5)); t('3-day limit: another category asks', ($r['code'] ?? '') === 'NEEDS_CONFIRM', $one->raw);
$pdo->exec("UPDATE vehicle_types SET cooldown_days = 0 WHERE id = 6"); $served('2-SD-20006', 6);
$r = $one->api('register', $car('2-SD-20006', 6)); t('limit 0 = no limit, as before', !empty($r['success']), $one->raw);
$served('SD20007', 3);
$r = $one->api('register', $car('SD20007')); t('old plate text without lines is still found', ($r['code'] ?? '') === 'SERVED_TODAY', $one->raw);

// --- Odd / even, allowed types, closed day ---
$three = new Visitor($base, array('controller_id' => 3, 'controller_name' => 'Third Person'));
$pdo->exec("UPDATE controllers SET odd_even_rule = 'even' WHERE id = 3");
$r = $three->api('register', $car('1-SD-30001', 3, array('confirm_plate' => '1-SD-30001'))); t('odd / even rule holds', ($r['code'] ?? '') === 'WRONG_PARITY');
$pdo->exec("INSERT INTO controller_vehicle_types VALUES (3, 4)");
$r = $three->api('register', $car('1-SD-30002', 3)); t('vehicle types of the station hold', ($r['code'] ?? '') === 'TYPE_NOT_ALLOWED');
$pdo->exec("DELETE FROM controller_vehicle_types");

// --- File import ---
$imp = function ($v, $plates, $more = array()) { return $v->api('bulk_import', array('plates' => implode("\n", $plates), 'vehicle_type_id' => 3) + $more); };
$list = array('1-SD-40001', '3-SD-10001', '3-SD-40001', '4-SD-20001', '1-SD-40002', '1-SD-40002');
$r = $imp($one, $list);
$np = array_column($r['need_confirm'] ?? array(), 'plate');
t('import: lists the cars that need a confirm', ($r['code'] ?? '') === 'NEEDS_CONFIRM' && $np === array('3-SD-40001', '4-SD-20001'), $one->raw);
t('import: nothing is added before the answer', $inQueue('1-SD-40001') === 0 && $inQueue('4-SD-20001') === 0);
t('import: the plain message names them', strpos($r['message'] ?? '', '3-SD-40001') !== false);
$r = $imp($one, $list, array('confirm_plates' => '3-SD-40001')); t('import: one confirm does not cover another car', ($r['code'] ?? '') === 'NEEDS_CONFIRM' && $inQueue('1-SD-40001') === 0);
$r = $imp($one, $list, array('confirm_plates' => "3-SD-40001\n4-SD-20001"));
t('import: after the confirm the cars are added, doubles are skipped', !empty($r['success']) && (int) ($r['imported'] ?? 0) === 4 && (int) ($r['skipped'] ?? 0) === 2, $one->raw);
$rows = $pdo->query("SELECT plate_number FROM queue WHERE batch_id = " . (int) ($r['batch_id'] ?? 0) . " AND controller_id = 1 ORDER BY id")->fetchAll(PDO::FETCH_COLUMN);
t('import: keeps the order of the file', $rows === array('1-SD-40001', '3-SD-40001', '4-SD-20001', '1-SD-40002'), implode(',', $rows));
try { $n = (int) $val("SELECT COUNT(*) FROM plate_confirmations WHERE plate_number IN ('3-SD-40001','4-SD-20001') AND confirmed_by = 'First Person'"); } catch (Exception $e) { $n = -1; }
t('import: each confirm is saved with the staff name', $n === 2, $n);
$served('1-SD-40010', 3);
$r = $imp($three, array('1-SD-40010', '1-SD-40011', '1-SD-40012', '1-SD-40014')); t('import: fuel limit and odd / even hold', !empty($r['success']) && (int) $r['imported'] === 2 && (int) $r['skipped_served_today'] === 1 && (int) $r['skipped_parity'] === 1, $three->raw);
$one->api('register', $car('1-SD-40100', 5));
$r = $imp($one, array('1-SD-40100', '1-SD-40102')); t('import: a queued plate is skipped', !empty($r['success']) && (int) $r['imported'] === 1);
$served('1-SD-40200', 5, 10); $r = $imp($one, array('1-SD-40200')); t('import: plate registry holds', (int) ($r['skipped_wrong_type'] ?? 0) === 1 && $inQueue('1-SD-40200') === 0, $one->raw);
$r = $one->api('check_import', array('plates' => "1-SD-50001\n3-SD-40001\n5-SD-40001\n5-SD-40010", 'vehicle_type_id' => 3));
t('check: an old page never gets such a car as clean', ($r['clean'] ?? null) === array('1-SD-50001') && in_array('5-SD-40001', $r['in_queue']) && in_array('5-SD-40010', $r['in_report']), $one->raw);
$r = $one->api('check_import', array('plates' => "5-SD-40001\n1-SD-50001\n3-SD-40001", 'vehicle_type_id' => 3, 'confirm_ui' => 1));
t('check: the new page gets them in an own list', array_column($r['need_confirm'] ?? array(), 'plate') === array('5-SD-40001') && ($r['to_import'] ?? null) === array('5-SD-40001', '1-SD-50001'), $one->raw);
$g2 = new Visitor($base); $imp($g2, array('1-SD-59999')); t('import: signed-in staff only', $g2->code === 401 && $inQueue('1-SD-59999') === 0);

// --- Admin Station Console ---
$adm = new Visitor($base, array('admin_id' => 1, 'admin_name' => 'The Admin'));
$r = $adm->api('register', $car('1-SD-60001')); t('console: an admin first opens a station', $adm->code === 401);
$r = $adm->admin('open_station', array('controller_id' => 2)); t('console: opens', !empty($r['success']), $adm->raw);
$r = $adm->api('register', $car('1-SD-60001')); t('console: adds a car to the open station', !empty($r['success']) && (int) $val("SELECT controller_id FROM queue WHERE plate_number = '1-SD-60001'") === 2, $adm->raw);
$r = $adm->api('register', $car('3-SD-60001', 3, array('confirm_plate' => '3-SD-60001')));
try { $n = $val("SELECT admin_name FROM plate_confirmations WHERE plate_number = '3-SD-60001'"); } catch (Exception $e) { $n = ''; }
t('console: the confirm also saves the admin name', $n === 'The Admin', $n);
$adm->admin('close_station'); $adm->api('register', $car('1-SD-60003')); t('console: closed again', $adm->code === 401 && $inQueue('1-SD-60003') === 0);

// --- NFC service ---
$nfc = function ($body, $key = 'test-key') use ($base) { $v = new Visitor($base); $r = $v->send('/api/service_nfc_register.php', json_encode($body), array('Content-Type: application/json', 'X-Etel-Service-Key: ' . $key)); $r['_code'] = $v->code; $r['_raw'] = $v->raw; return $r; };
$pdo->exec("INSERT INTO driver_vehicles (phone, phone_last9, plate_number, vehicle_type_id, driver_name) VALUES ('0922000070','922000070','1-SD-70001',3,'B'), ('0922000071','922000071','3-SD-70001',3,'C'), ('0922000072','922000072','1-SD-70002',3,'D')");
$tap = array('controller_phone' => '+251911000001', 'driver_phone' => '+251922000070', 'driver_etel_id' => 'T-70');
$r = $nfc($tap, 'wrong'); t('nfc: the service key is needed', $r['_code'] === 401 && $inQueue('1-SD-70001') === 0);
$r = $nfc($tap); t('nfc: a tap adds the car at the station of the staff', !empty($r['success']) && (int) $val("SELECT controller_id FROM queue WHERE plate_number = '1-SD-70001'") === 1, $r['_code'] . $r['_raw']);
$r = $nfc(array('driver_phone' => '0922000071') + $tap); t('nfc: same number, other category is refused with a clear message', $r['_code'] === 409 && $inQueue('3-SD-70001') === 0 && strpos($r['message'] ?? '', '1-SD-70001') !== false, $r['_code'] . $r['_raw']);
$r = $nfc(array('controller_phone' => '0911000009', 'driver_phone' => '0922000072') + $tap); t('nfc: an admin is asked for the station', !empty($r['data']['needs_station']), $r['_raw']);
$r = $nfc(array('controller_phone' => '0911000009', 'driver_phone' => '0922000072', 'station_id' => 2) + $tap); t('nfc: an admin adds to the chosen station', !empty($r['success']), $r['_raw']);
$r = $nfc(array('controller_phone' => '0922999999') + $tap); t('nfc: other people are refused', $r['_code'] === 403);

// --- Closed day ---
$r = $two->api('close_day'); t('the day closes', !empty($r['success']), $two->raw);
$r = $two->api('register', $car('1-SD-80001')); t('closed day: no new car', ($r['code'] ?? '') === 'DAY_CLOSED' && $inQueue('1-SD-80001') === 0);
$r = $imp($two, array('1-SD-80002')); t('closed day: no import', ($r['code'] ?? '') === 'DAY_CLOSED');
$pdo->exec("DELETE FROM queue WHERE plate_number = '1-SD-70002'");
$r = $nfc(array('controller_phone' => '0911000002', 'driver_phone' => '0922000072') + $tap); t('closed day: no card tap', $r['_code'] === 403 && $inQueue('1-SD-70002') === 0, $r['_code'] . $r['_raw']);

// --- Sign-in limit ---
$try = function ($how, $who, $pw, $hdr = array()) use ($base) {
    $v = new Visitor($base); $f = array('identifier' => $who, 'password' => $pw);
    $how === 'admin' ? $v->admin('admin_etelid_login', $f, $hdr) : $v->api($how . '_etelid_login', $f, $hdr); return $v->code;
};
foreach (array(array('controller', '0911000001', 5), array('admin', '0911000009', 5), array('driver', '0933000001', 8)) as $k) {
    $codes = array(); for ($i = 0; $i < $k[2]; $i++) $codes[] = $try($k[0], $k[1], 'bad');
    t("{$k[0]} sign-in: {$k[2]} tries give a normal answer", count(array_unique($codes)) === 1 && $codes[0] === 401, implode(',', $codes));
    t("{$k[0]} sign-in: then wait", $try($k[0], $k[1], 'bad') === 429);
    t("{$k[0]} sign-in: also for the right password", $try($k[0], $k[1], 'right') === 429);
    t("{$k[0]} sign-in: the address is the real one", $try($k[0], $k[1], 'bad', array('X-Forwarded-For: 10.9.8.7', 'Client-IP: 10.9.8.6')) === 429);
    t("{$k[0]} sign-in: the same phone written another way counts too", $try($k[0], '+251 ' . substr($k[1], 1), 'bad') === 429);
}
t('another person on the same internet can still sign in', $try('controller', '0911000002', 'right') === 200);
for ($i = 0; $i < 4; $i++) $try('controller', '0911000003', 'bad');
t('a good sign-in starts the count again', $try('controller', '0911000003', 'right') === 200 && $try('controller', '0911000003', 'bad') === 401 && $try('controller', '0911000003', 'right') === 200);
$last = 0; for ($i = 0; $i < 25; $i++) $last = $try('controller', '09440000' . sprintf('%02d', $i), 'bad');
t('many accounts from one address: wait', $last === 429, $last);
try { $pdo->exec("UPDATE rate_limits SET started = started - 901"); } catch (Exception $e) {}
t('after 15 minutes it opens again', $try('controller', '0911000001', 'right') === 200);
$codes = array(); for ($i = 0; $i < 11; $i++) { $v = new Visitor($base); $v->admin('admin_etelid_sso', array('code' => str_repeat('a', 64), 'state' => str_repeat('b', 20))); $codes[] = $v->code; }
t('hand-off sign-in: 10 tries, then wait', $codes[9] === 401 && $codes[10] === 429, implode(',', $codes));
$guest->get('/test_conf.php'); t('errors are never shown on a page', in_array($guest->raw, array('', '0'), true), $guest->raw);

// --- Files ---
$src = rtrim(kit_env('MADEYA_SRC', dirname(__DIR__)), '/');
foreach (array('includes/plate_twins.php', 'includes/import_logic.php', 'assets/js/madeya-confirm-r1.js', 'assets/css/madeya-confirm-r1.css') as $f)
    t("$f: under 30KB", is_file("$src/$f") && filesize("$src/$f") < 30000);
foreach (array('includes/plate_twins.php', 'includes/import_logic.php') as $f) t("$f: ASCII only", is_file("$src/$f") && !preg_match('/[^\x00-\x7F]/', file_get_contents("$src/$f")));
foreach (array('api/index.php' => 51969, 'admin/api.php' => 50004, 'assets/js/controller-app-r15.js' => 69440) as $f => $max) t("$f did not grow", filesize("$src/$f") <= $max + 40, filesize("$src/$f"));
kit_finish();
