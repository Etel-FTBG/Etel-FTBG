<?php
/* Etel Madeya G4 (My cars and fuel history): each car its own answer; liters only when staff recorded them.
   php EtelMadeya/tests/madeya_g4_unit.php      (database settings: see madeya_testkit.php) */
require __DIR__ . '/madeya_testkit.php';
list($base, $pdo) = kit_start('madeya_test_g4');
(new Visitor($base))->api('get_vehicle_types');
$pdo->exec("UPDATE vehicle_types SET tank_liters = 40");
$pdo->exec("UPDATE vehicle_types SET cooldown_days = 3 WHERE id = 3");
$pdo->exec("UPDATE vehicle_types SET cooldown_days = 0 WHERE id = 4");
$pdo->exec("UPDATE controllers SET station_name = 'Station One' WHERE id = 1");
$today = date_create('now', new DateTimeZone('Africa/Addis_Ababa'))->format('Y-m-d');
$fill = function ($plate, $type, $daysAgo, $liters) use ($pdo, $today) {
    $d = date('Y-m-d', strtotime("$today -$daysAgo days"));
    $pdo->prepare("INSERT INTO report (controller_id, vehicle_type_id, plate_number, token, fuel_amount_liters, served_at, report_date) VALUES (1,?,?,'T',?,?,?)")->execute(array($type, $plate, $liters, "$d 08:00:00", $d));
};
$me = new Visitor($base, array('driver_member' => array('name' => 'Driver A', 'phone' => '0933000001')));
$you = new Visitor($base, array('driver_member' => array('name' => 'Driver B', 'phone' => '0933000002')));
$save = function ($v, $p, $type) { return $v->api('driver_add_vehicle', array('plate_number' => $p, 'vehicle_type_id' => $type)); };
$save($me, '1-SD-10001', 3); $save($me, '1-SD-10002', 1); $save($me, '1-SD-10003', 4);
$cars = function () use ($me) { $r = $me->get('/api/index.php?action=driver_my_vehicles'); $o = array(); foreach (($r['vehicles'] ?? array()) as $v) $o[$v['plate_number']] = $v['status']; return $o; };

$s = $cars()['1-SD-10001'];
t('no fill yet: can fuel, no days, no bar', $s['can_fuel_now'] === true && $s['last'] === null && $s['days_left'] === null && $s['progress'] === null, $me->raw);
$fill('1-SD-10001', 3, 1, 12.5); $fill('3-SD-10002', 1, 0, 9); $fill('1-SD-10003', 4, 0, 0);
$c = $cars();
$s = $c['1-SD-10001'];
t('3 day limit: 2 days left, a third of the wait is over', $s['can_fuel_now'] === false && $s['days_left'] === 2 && abs($s['progress'] - 0.333) < 0.001 && $s['last']['liters'] === 12.5, $me->raw);
t('a car with the same number and another category is not my car', $c['1-SD-10002']['last'] === null && $c['1-SD-10002']['can_fuel_now'] === true, $me->raw);
$s = $c['1-SD-10003'];
t('no limit: can fuel today', $s['can_fuel_now'] === true && $s['days_left'] === null);
t('liters not written down: no number, not the tank size', array_key_exists('liters', $s['last']) && $s['last']['liters'] === null, $me->raw);

$hist = function ($id = 0) use ($me) { return $me->get('/api/index.php?action=driver_fuel_history' . ($id ? "&id=$id" : '')); };
$r = $hist(); $plates = array_column($r['history'] ?? array(), 'plate_number');
t('history: my plates only, newest first', $plates === array('1-SD-10003', '1-SD-10001'), $me->raw);
t('history: a fill without liters has none', $r['history'][0]['liters'] === null && (float) $r['history'][1]['liters'] === 12.5, $me->raw);
$mine = array_filter(array($today, date('Y-m-d', strtotime("$today -1 days"))), function ($d) use ($today) { return substr($d, 0, 7) === substr($today, 0, 7); });
$m = $r['month'] ?? array();
t('this month: fills and cars are counted', ($m['fills'] ?? -1) === count($mine) && ($m['cars'] ?? -1) === count($mine), $me->raw);
t('this month: no liter total when one fill has none', array_key_exists('liters', $m) && $m['liters'] === null, $me->raw);
$pdo->exec("UPDATE report SET fuel_amount_liters = 7.5 WHERE plate_number = '1-SD-10003'");
$m = $hist()['month']; t('this month: the total of what was written', (float) $m['liters'] === (count($mine) === 2 ? 20.0 : 7.5), $me->raw);
$id = (int) $pdo->query("SELECT id FROM driver_saved_cars WHERE plate_number = '1-SD-10001'")->fetchColumn();
$r = $hist($id); t('history of one car', array_column($r['history'], 'plate_number') === array('1-SD-10001'), $me->raw);
$r = $you->get("/api/index.php?action=driver_fuel_history&id=$id"); t('another driver sees nothing of it', ($r['history'] ?? null) === array(), $you->raw);
$g = new Visitor($base); $g->get('/api/index.php?action=driver_fuel_history'); t('history needs an EtelID sign-in', $g->code === 401);
$src = rtrim(kit_env('MADEYA_SRC', dirname(__DIR__)), '/');
foreach (array('includes/driver_account.php', 'includes/driver_actions.php', 'assets/js/driver-mine-r2.js', 'assets/css/madeya-mine-r2.css') as $f) t("$f under 30KB", is_file("$src/$f") && filesize("$src/$f") < 30000);
kit_finish();
