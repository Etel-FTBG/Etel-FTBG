<?php
/* Etel Madeya G6 (Add a car): the "can this car fuel today" answer uses the same rules as adding, and changes nothing.
   php EtelMadeya/tests/madeya_g6_unit.php      (database settings: see madeya_testkit.php) */
require __DIR__ . '/madeya_testkit.php';
list($base, $pdo) = kit_start('madeya_test_g6');
(new Visitor($base))->api('get_vehicle_types');
$pdo->exec("INSERT INTO controllers (id, username, password, full_name, station_name) VALUES (2,'two','x','Second','Station Two')");
$one = new Visitor($base, array('controller_id' => 1, 'controller_name' => 'First Person'));
$two = new Visitor($base, array('controller_id' => 2, 'controller_name' => 'Second'));
$val = function ($sql) use ($pdo) { try { return $pdo->query($sql)->fetchColumn(); } catch (PDOException $e) { return 0; } };   // a table not made yet has no rows
$counts = function () use ($val) { return array($val('SELECT COUNT(*) FROM queue'), $val('SELECT COUNT(*) FROM plate_confirmations'), $val('SELECT COUNT(*) FROM report')); };
$check = function ($v, $p, $type = 3) { return $v->api('check_car', array('plate_number' => $p, 'vehicle_type_id' => $type)); };
$add = function ($v, $p, $type = 3, $more = array()) { return $v->api('register', array('plate_number' => $p, 'vehicle_type_id' => $type) + $more); };

$r = $check($one, '1-SD-10001'); t('a new car can fuel today', !empty($r['success']) && ($r['code'] ?? '') === 'CAN_FUEL', $one->raw);
t('the place it would get', ($r['new_place'] ?? 0) === 1 && array_key_exists('last_date', $r) && $r['last_date'] === null, $one->raw);
t('asking adds nothing', $val('SELECT COUNT(*) FROM queue') == 0 && $val('SELECT COUNT(*) FROM plate_registry') == 0);
$add($one, '1-SD-20001'); $add($one, '1-SD-20002', 1);
$r = $check($one, '1-SD-10001'); t('the place counts the whole normal queue', ($r['new_place'] ?? 0) === 3, $one->raw);
$before = $counts();
$r = $check($one, '1 sd 20001'); t('already in the queue', ($r['code'] ?? '') === 'DUPLICATE_IN_QUEUE' && ($r['position'] ?? 0) === 1, $one->raw);
$r = $check($two, '1-SD-20001'); t('another station sees it too', ($r['code'] ?? '') === 'DUPLICATE_IN_QUEUE', $two->raw);
$r = $check($one, '2-SD-20001'); t('same number, other color: asks to look', ($r['code'] ?? '') === 'NEEDS_CONFIRM', $one->raw);
$r = $check($one, '1-SD-20002'); t('wrong vehicle type', ($r['code'] ?? '') === 'WRONG_VEHICLE_TYPE', $one->raw);
$pdo->exec("UPDATE controllers SET odd_even_rule = 'even' WHERE id = 1");
$r = $check($one, '1-SD-30001'); t('odd and even rule', ($r['code'] ?? '') === 'WRONG_PARITY', $one->raw);
$pdo->exec("UPDATE controllers SET odd_even_rule = 'all' WHERE id = 1");
$pdo->exec("INSERT INTO controller_vehicle_types (controller_id, vehicle_type_id) VALUES (1, 3)");
$r = $check($one, '1-SD-30002', 1); t('type not served here', ($r['code'] ?? '') === 'TYPE_NOT_ALLOWED', $one->raw);
$pdo->exec("DELETE FROM controller_vehicle_types");
t('no refusal changed anything', $counts() === $before, json_encode($counts()));

$q = (int) $val("SELECT id FROM queue WHERE plate_number = '1-SD-20001'");
$one->api('serve_vehicle', array('queue_id' => $q, 'fuel_liters' => 5));
$r = $check($two, '1-SD-20001'); t('fuelled today: refused at every station', ($r['code'] ?? '') === 'SERVED_TODAY', $two->raw);
$pdo->exec("UPDATE report SET report_date = CURDATE() - INTERVAL 5 DAY, served_at = NOW() - INTERVAL 5 DAY");
$r = $check($one, '1-SD-20001'); t('last fuel day is told', ($r['code'] ?? '') === 'CAN_FUEL' && ($r['last_date'] ?? '') === date('Y-m-d', strtotime('-5 day')), $one->raw);
$pdo->exec("UPDATE vehicle_types SET cooldown_days = 10 WHERE id = 3");
$r = $check($one, '1-SD-20001'); t('day limit of the type', ($r['code'] ?? '') === 'FUEL_LIMIT', $one->raw);
$pdo->exec("UPDATE vehicle_types SET cooldown_days = 1 WHERE id = 3");

// the server still decides when the car is added
$check($one, '1-SD-40001'); $add($two, '1-SD-40001'); $r = $add($one, '1-SD-40001');
t('a "can fuel" answer does not skip the final check', ($r['code'] ?? '') === 'DUPLICATE_IN_QUEUE' && $val("SELECT COUNT(*) FROM queue WHERE plate_number = '1-SD-40001'") == 1, $one->raw);
$r = $check($one, ''); t('empty plate', empty($r['success']) && $one->code === 400, $one->raw);
$g = new Visitor($base); $check($g, '1-SD-10001'); t('signed-in staff only', $g->code === 401, $g->raw);
$one->api('close_day'); $r = $check($one, '1-SD-50001'); t('closed day', ($r['code'] ?? '') === 'DAY_CLOSED', $one->raw);

$src = rtrim(kit_env('MADEYA_SRC', dirname(__DIR__)), '/');
foreach (array('includes/queue_logic.php', 'api/index.php', 'controller.php', 'assets/js/controller-add-r1.js', 'assets/css/madeya-add-r1.css') as $x) t("$x under 30KB", is_file("$src/$x") && filesize("$src/$x") < 30000, is_file("$src/$x") ? filesize("$src/$x") : 'missing');
t('controller-app-r15.js got smaller', filesize("$src/assets/js/controller-app-r15.js") < 26783, filesize("$src/assets/js/controller-app-r15.js"));
kit_finish();
