<?php
/* Etel Madeya G8 (Admin overview): fuel left is the station's real tank, closed stations and the last 7 days are right.
   php EtelMadeya/tests/madeya_g8_unit.php      (database settings: see madeya_testkit.php) */
require __DIR__ . '/madeya_testkit.php';
list($base, $pdo) = kit_start('madeya_test_g8');
(new Visitor($base))->api('get_vehicle_types');
$pdo->exec("UPDATE vehicle_types SET tank_liters = 40 WHERE id = 3");
$pdo->exec("INSERT INTO controllers (id, username, password, full_name, station_name) VALUES (2,'two','HASH-TWO','Second','Station Two')");
$pdo->exec("INSERT INTO controllers (id, username, password, full_name, station_name, is_active) VALUES (3,'off','HASH-OFF','Gone','Station Off', 0)");
$one = new Visitor($base, array('controller_id' => 1, 'controller_name' => 'First Person'));
$two = new Visitor($base, array('controller_id' => 2, 'controller_name' => 'Second'));
$adm = new Visitor($base, array('admin_id' => 1, 'admin_name' => 'Boss'));
$val = function ($sql) use ($pdo) { return $pdo->query($sql)->fetchColumn(); };
$one->api('set_fuel_available', array('liters' => 500));
foreach (array('1-SD-10001', '1-SD-10002', '1-SD-10003') as $p) $one->api('register', array('plate_number' => $p, 'vehicle_type_id' => 3));
$one->api('serve_vehicle', array('queue_id' => (int) $val('SELECT MIN(id) FROM queue'), 'fuel_liters' => 20));
$two->api('close_day');
$pdo->exec("INSERT INTO report (controller_id, vehicle_type_id, plate_number, plate_parity, token, queue_type, position, priority_tier, fuel_amount_gallons, fuel_amount_liters, registered_at, served_at, report_date)
            SELECT controller_id, vehicle_type_id, '1-SD-90001', plate_parity, 'OLD', queue_type, position, priority_tier, 0, 10, NOW(), NOW() - INTERVAL 3 DAY, CURDATE() - INTERVAL 3 DAY FROM report LIMIT 1");

$d = $adm->get('/admin/api.php?action=get_dashboard_stats');
$s = $d['stats'] ?? array(); $c = array(); foreach ($d['controllers'] ?? array() as $x) $c[(int) $x['id']] = $x;
t('fuel left is the real tank', (float) ($c[1]['fuel']['remaining'] ?? 0) === 480.0 && empty($c[2]['fuel']['set']), $adm->raw);
t('each station: waiting and served today', (int) ($c[1]['queued_count'] ?? -1) === 2 && (int) ($c[1]['served_today'] ?? -1) === 1, $adm->raw);
t('a closed day is marked', ($c[1]['day_closed'] ?? null) === false && ($c[2]['day_closed'] ?? null) === true, $adm->raw);
t('stations open of all active', ($s['stations_open'] ?? null) === 1 && ($s['stations_total'] ?? null) === 2, json_encode($s));
$w = $d['week'] ?? array();
t('the last 7 days, days without cars too', count($w) === 7 && ($w[6]['date'] ?? '') === date('Y-m-d') && ($w[6]['served'] ?? 0) === 1 && ($w[3]['served'] ?? 0) === 1 && ($w[0]['served'] ?? -1) === 0, json_encode($w));
t('totals', (int) ($s['served_today'] ?? 0) === 1 && (int) ($s['total_queued'] ?? 0) === 2 && (float) ($s['liters']['liters'] ?? 0) === 20.0, json_encode($s));
t('a station that is not active is not listed', !isset($c[3]));
t('overview data: safety check', strpos($adm->raw, 'HASH-TWO') === false && strpos($adm->raw, '"password"') === false);
$adm->get('/admin/api.php?action=get_controllers');
t('controller list data: safety check', strpos($adm->raw, 'HASH-TWO') === false && strpos($adm->raw, '"password"') === false);
t('the controller list still works', strpos($adm->raw, 'Station Two') !== false && strpos($adm->raw, 'vehicle_type_ids') !== false);
$g = new Visitor($base); $g->get('/admin/api.php?action=get_dashboard_stats'); t('admins only', $g->code === 401, $g->raw);
$one->get('/admin/api.php?action=get_dashboard_stats'); t('station staff are not admins', $one->code === 401);

$src = rtrim(kit_env('MADEYA_SRC', dirname(__DIR__)), '/');
foreach (array('includes/admin_overview.php', 'assets/js/admin-overview-r1.js', 'assets/css/madeya-admin-r1.css') as $x) t("$x under 30KB", is_file("$src/$x") && filesize("$src/$x") < 30000, is_file("$src/$x") ? filesize("$src/$x") : 'missing');
t('new PHP is ASCII', is_file("$src/includes/admin_overview.php") && !preg_match('/[^\x00-\x7F]/', file_get_contents("$src/includes/admin_overview.php")));
foreach (array('admin/api.php' => 48969, 'assets/js/admin-app-r14.js' => 77279, 'admin/index.php' => 33690) as $x => $max) t("$x got smaller", filesize("$src/$x") < $max, filesize("$src/$x"));
kit_finish();
