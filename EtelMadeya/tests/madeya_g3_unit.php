<?php
/* Etel Madeya G3 (stations): what the public list of stations carries. No liters, no invented time.
   php EtelMadeya/tests/madeya_g3_unit.php      (database settings: see madeya_testkit.php) */
require __DIR__ . '/madeya_testkit.php';
list($base, $pdo) = kit_start('madeya_test_g3');
(new Visitor($base))->api('get_vehicle_types');
$pdo->exec("UPDATE vehicle_types SET tank_liters = 10");
$pdo->exec("UPDATE controllers SET station_name = 'Station One', full_name = 'First Person' WHERE id = 1");
$pdo->exec("INSERT INTO controllers (id, username, password, full_name, station_name) VALUES (2,'two','x','Second','Station Two'), (3,'three','x','Third','Gone Station')");
$one = new Visitor($base, array('controller_id' => 1, 'controller_name' => 'First Person'));
$guest = new Visitor($base);
$one->api('register', array('plate_number' => '1-SD-10001', 'vehicle_type_id' => 1));
$one->api('register', array('plate_number' => '1-SD-10002', 'vehicle_type_id' => 3));
$one->api('register', array('plate_number' => '1-SD-10004', 'vehicle_type_id' => 3));
$pdo->exec("UPDATE controllers SET is_active = 0 WHERE id = 3");
$get = function () use ($guest) { $r = $guest->get('/api/index.php?action=public_stations'); $o = array(); foreach (($r['stations'] ?? array()) as $s) $o[$s['name']] = $s; return $o; };

$s = $get();
t('every active station, not the removed one', array_keys($s) === array('Station One', 'Station Two'), $guest->raw);
$a = $s['Station One'];
t('today rule of the station', ($a['rule'] ?? null) === 'all' && ($s['Station Two']['rule'] ?? null) === 'all', $guest->raw);
t('no tank reading: no fuel words and no time of reading', $a['fuel_status'] === '' && array_key_exists('fuel_at', $a) && $a['fuel_at'] === '');
t('cars waiting, and by vehicle type', $a['queued'] === 3 && array_sum(array_column($a['types'], 'count')) === 3 && count($a['types']) === 2, $guest->raw);
t('no serving data: no wait number', $a['wait']['minutes'] === null);
$pdo->exec("UPDATE controllers SET odd_even_rule = 'odd' WHERE id = 1");
$one->api('set_fuel_available', array('liters' => 500)); $a = $get()['Station One'];
t('odd day is told', $a['rule'] === 'odd', $guest->raw);
t('fuel words and when the tank was read', $a['fuel_status'] === 'ok' && preg_match('/^\d\d:\d\d$/', $a['fuel_at']), $guest->raw);
t('never liters', !preg_match('/liters|remaining|available|short_by/i', $guest->raw), $guest->raw);
$pdo->exec("UPDATE controllers SET fuel_updated_at = '2026-01-05 10:00:00' WHERE id = 1"); $a = $get()['Station One'];
t('an older reading shows its day', $a['fuel_at'] === '5 Jan', $a['fuel_at']);
$one->api('close_day'); $a = $get()['Station One'];
t('closed day: closed', $a['is_open'] === false && $a['day_closed'] === true);
$pdo->exec("INSERT INTO settings (setting_key, setting_value) VALUES ('require_etelid_drivers','1')");
$guest->get('/api/index.php?action=public_stations'); t('sign-in rule for drivers still holds', $guest->code === 401);
$src = rtrim(kit_env('MADEYA_SRC', dirname(__DIR__)), '/');
foreach (array('includes/stations_view.php', 'assets/js/driver-map-r1.js', 'assets/js/driver-stations-r9.js', 'assets/css/madeya-stations-r5.css') as $f) t("$f under 30KB", is_file("$src/$f") && filesize("$src/$f") < 30000);
t('new PHP is ASCII', is_file("$src/includes/stations_view.php") && !preg_match('/[^\x00-\x7F]/', file_get_contents("$src/includes/stations_view.php")));
kit_finish();
