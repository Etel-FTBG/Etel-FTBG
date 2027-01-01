<?php
/* Etel Madeya G2 (Home and My turn): the numbers a driver gets. No data = no number; public answers never carry liters.
   php EtelMadeya/tests/madeya_g2_unit.php      (database settings: see madeya_testkit.php) */
require __DIR__ . '/madeya_testkit.php';
list($base, $pdo) = kit_start('madeya_test_g2');
$pdo->exec("UPDATE controllers SET station_name = 'Station One', full_name = 'First Person' WHERE id = 1");
(new Visitor($base))->api('get_vehicle_types'); $pdo->exec("UPDATE vehicle_types SET tank_liters = 10 WHERE id = 1");
$one = new Visitor($base, array('controller_id' => 1, 'controller_name' => 'First Person'));
$guest = new Visitor($base);
$add = function ($p) use ($one) { $r = $one->api('register', array('plate_number' => $p, 'vehicle_type_id' => 1)); return (int) ($r['data']['id'] ?? 0); };
$check = function ($p) use ($guest) { $r = $guest->get('/api/index.php?action=check_position&plate=' . urlencode($p)); return $r['vehicle'] ?? array(); };
$serve = function ($id) use ($one) { $one->api('serve_vehicle', array('queue_id' => $id, 'fuel_liters' => 8)); };
$ids = array(); for ($i = 1; $i <= 8; $i++) $ids[$i] = $add("1-SD-1000$i");

$v = $check('1-SD-10005');
t('place, cars before me, cars in the queue', ($v['position'] ?? 0) === 5 && ($v['ahead'] ?? -1) === 4 && ($v['queued'] ?? 0) === 8, $guest->raw);
t('no serving yet: no time is invented', array_key_exists('wait_minutes', $v) && $v['wait_minutes'] === null && $v['eta'] === null, $guest->raw);
t('no car served since I came: progress 0', ($v['progress'] ?? null) === 0 || ($v['progress'] ?? null) === 0.0, $guest->raw);
t('no tank reading: no fuel words', ($v['fuel'] ?? null) === '');
t('station is open', ($v['station_open'] ?? null) === true);
t('no map position saved: no coordinates', array_key_exists('lat', $v) && $v['lat'] === null && $v['lng'] === null);

for ($i = 1; $i <= 3; $i++) $serve($ids[$i]);
$v = $check('1-SD-10005');
t('after three cars: place 2', ($v['position'] ?? 0) === 2, $guest->raw);
t('now there is data: a time and an hour of arrival', is_int($v['wait_minutes'] ?? null) && $v['wait_minutes'] >= 5 && preg_match('/^\d\d:\d\d$/', (string) ($v['eta'] ?? '')), $guest->raw);
t('progress comes from cars really served', abs(($v['progress'] ?? -1) - 0.75) < 0.001, $guest->raw);
$v = $check('1-SD-10004'); t('next car: no time, progress full', $v['position'] === 1 && $v['wait_minutes'] === null && $v['eta'] === null && (float) $v['progress'] === 1.0, $guest->raw);

$pdo->exec("UPDATE report SET served_at = served_at - INTERVAL 10 MINUTE");   // served before the tank is read below
$pdo->exec("UPDATE controllers SET latitude = 7.05, longitude = 38.47 WHERE id = 1");
$fuel = function ($l) use ($one, $check) { $one->api('set_fuel_available', array('liters' => $l)); return $check('1-SD-10005'); };
$v = $fuel(1000); t('fuel words: enough', $v['fuel'] === 'enough' && $v['lat'] === 7.05 && $v['lng'] === 38.47, $guest->raw);
$v = $fuel(52); t('nearly all needed is still "enough"', $v['fuel'] === 'enough', $guest->raw);
$v = $fuel(20); t('fuel words: may run out', $v['fuel'] === 'may_run_out', $guest->raw);
t('a public answer never carries liters', !preg_match('/liters|remaining|available|short_by/i', $guest->raw), $guest->raw);
$v = $fuel(0); t('fuel words: none, and no time', $v['fuel'] === 'none' && $v['wait_minutes'] === null && $v['eta'] === null, $guest->raw);
$fuel(1000);

$one->api('move_to_vip', array('queue_id' => $ids[8]));
$v = $check('1-SD-10008'); t('VIP car: no place, no time, no progress', $v['position'] === null && $v['wait_minutes'] === null && $v['progress'] === null && $v['queued'] === 4, $guest->raw);

$me = new Visitor($base, array('driver_member' => array('name' => 'Driver A', 'phone' => '0933000001')));
$me->api('driver_add_vehicle', array('plate_number' => '1-SD-10006', 'vehicle_type_id' => 1));
$r = $me->get('/api/index.php?action=driver_my_vehicles'); $now = $r['vehicles'][0]['now'] ?? array(); $c = $check('1-SD-10006');
t('My car on Home: the same numbers as My turn', $now && $now['position'] === $c['position'] && $now['wait_minutes'] === $c['wait_minutes'] && $now['progress'] == $c['progress'] && $now['station'] === 'Station One', $me->raw);
t('and no liters of the station', !preg_match('/"(remaining|available|short_by)"/', $me->raw));

$pdo->exec("UPDATE controllers SET is_open = 0 WHERE id = 1");
$v = $check('1-SD-10006'); t('closed station: says closed, no time', $v['station_open'] === false && $v['wait_minutes'] === null && $v['eta'] === null, $guest->raw);
$pdo->exec("UPDATE controllers SET is_open = 1 WHERE id = 1");
$one->api('close_day'); $v = $check('1-SD-10006'); t('closed day: says closed, no time', $v['station_open'] === false && $v['wait_minutes'] === null, $guest->raw);

$pdo->exec("INSERT INTO settings (setting_key, setting_value) VALUES ('require_etelid_drivers','1')");
$guest->get('/api/index.php?action=check_position&plate=1-SD-10006'); t('sign-in rule for drivers still holds', $guest->code === 401);

$src = rtrim(kit_env('MADEYA_SRC', dirname(__DIR__)), '/');
foreach (array('includes/turn_info.php', 'assets/js/driver-turn-r1.js', 'assets/js/driver-home-r1.js', 'assets/css/madeya-turn-r1.css') as $f) t("$f under 30KB", is_file("$src/$f") && filesize("$src/$f") < 30000);
t('new PHP is ASCII', is_file("$src/includes/turn_info.php") && !preg_match('/[^\x00-\x7F]/', file_get_contents("$src/includes/turn_info.php")));
kit_finish();
