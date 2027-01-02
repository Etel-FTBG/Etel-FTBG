<?php
/* Etel Madeya G5 (staff Now and Queue): giving fuel, recording liters, and what the staff list carries.
   php EtelMadeya/tests/madeya_g5_unit.php      (database settings: see madeya_testkit.php) */
putenv('PHP_CLI_SERVER_WORKERS=5');
require __DIR__ . '/madeya_testkit.php';
list($base, $pdo) = kit_start('madeya_test_g5');
(new Visitor($base))->api('get_vehicle_types');
$pdo->exec("UPDATE vehicle_types SET tank_liters = 40 WHERE id = 3");
$pdo->exec("INSERT INTO controllers (id, username, password, full_name, station_name) VALUES (2,'two','x','Second','Station Two')");
$one = new Visitor($base, array('controller_id' => 1, 'controller_name' => 'First Person'));
$two = new Visitor($base, array('controller_id' => 2, 'controller_name' => 'Second'));
$val = function ($sql, $p = array()) use ($pdo) { $s = $pdo->prepare($sql); $s->execute($p); return $s->fetchColumn(); };
$add = function ($p, $type = 3) use ($one) { $r = $one->api('register', array('plate_number' => $p, 'vehicle_type_id' => $type)); return (int) ($r['data']['id'] ?? 0); };
$serve = function ($v, $id, $more = array()) { return $v->api('serve_vehicle', array('queue_id' => $id) + $more); };
$fills = function ($p) use ($val) { return (int) $val('SELECT COUNT(*) FROM report WHERE plate_number = ?', array($p)); };

$a = $add('1-SD-10001'); $b = $add('1-SD-10002'); $c = $add('1-SD-10003', 1);
$pdo->exec("UPDATE queue SET registered_at = NOW() - INTERVAL 197 MINUTE WHERE id = $a");
$r = $one->get('/api/index.php?action=get_queue&queue_type=all'); $q = $r['queue'] ?? array();
t('staff list: minutes waiting', isset($q[0]['waited_min']) && (int) $q[0]['waited_min'] >= 196 && (int) $q[0]['waited_min'] <= 198, $one->raw);
t('staff list: tank size of the type, or none', (float) ($q[0]['tank_liters'] ?? 0) === 40.0 && array_key_exists('tank_liters', $q[2]) && $q[2]['tank_liters'] === null, $one->raw);

$r = $serve($two, $a, array('fuel_liters' => 5)); t('another station cannot serve it', empty($r['success']) && $fills('1-SD-10001') === 0);
$r = $serve($one, $a, array('fuel_liters' => -5)); t('negative liters are refused', $one->code === 400 && $fills('1-SD-10001') === 0, $one->raw);
$r = $serve($one, $a, array('fuel_liters' => 100000)); t('impossible liters are refused', $one->code === 400 && $fills('1-SD-10001') === 0, $one->raw);
$r = $serve($one, $a); t('"Fuel given": one tap, no liters invented', !empty($r['success']) && $fills('1-SD-10001') === 1 && (float) $val("SELECT fuel_amount_liters FROM report WHERE plate_number = '1-SD-10001'") === 0.0, $one->raw);
$r = $serve($one, $b, array('fuel_liters' => 23.5)); t('"Other liters": the real liters are kept', !empty($r['success']) && (float) $val("SELECT fuel_amount_liters FROM report WHERE plate_number = '1-SD-10002'") === 23.5, $one->raw);
$r = $serve($one, $c); t('no tank size for the type: the liters are asked', ($r['code'] ?? '') === 'NEED_LITERS' && $one->code === 400 && $fills('1-SD-10003') === 0, $one->raw);
$r = $serve($one, $c, array('fuel_gallons' => 2)); t('gallons from an older page still work', !empty($r['success']) && $fills('1-SD-10003') === 1, $one->raw);

// --- Two phones tap at the same moment: one fill only ---
$twice = 0;
for ($n = 0; $n < 15; $n++) {
    $id = $add('1-SD-2' . sprintf('%04d', $n));
    $mh = curl_multi_init(); $hs = array();
    for ($i = 0; $i < 4; $i++) {
        $v = new Visitor($base, array('controller_id' => 1));
        $h = curl_init("$base/api/index.php");
        curl_setopt_array($h, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_PROXY => '', CURLOPT_COOKIE => $v->jar, CURLOPT_POSTFIELDS => http_build_query(array('action' => 'serve_vehicle', 'queue_id' => $id, 'fuel_liters' => 1))));
        curl_multi_add_handle($mh, $h); $hs[] = $h;
    }
    do { curl_multi_exec($mh, $run); curl_multi_select($mh); } while ($run);
    if ($fills('1-SD-2' . sprintf('%04d', $n)) !== 1) $twice++;
}
t('a car is never served twice', $twice === 0, "$twice of 15");

$d = $add('1-SD-30001'); $e = $add('1-SD-30002');
$one->api('move_to_waiting', array('queue_id' => $d)); $one->api('move_to_vip', array('queue_id' => $e));
$two->api('move_to_waiting', array('queue_id' => $e));
t('"Not here" goes to the waiting list, only at my station', $val("SELECT queue_type FROM queue WHERE id = $d") === 'waiting' && $val("SELECT queue_type FROM queue WHERE id = $e") === 'vip');
$r = $serve($one, $d, array('fuel_liters' => 3)); t('a waiting car can get fuel', !empty($r['success']));
$f = $add('1-SD-40001'); $one->api('close_day'); $r = $serve($one, $f, array('fuel_liters' => 3));
t('closed day: no fuel given', ($r['code'] ?? '') === 'DAY_CLOSED' && $fills('1-SD-40001') === 0);
$g = new Visitor($base); $serve($g, $f); t('signed-in staff only', $g->code === 401);
$src = rtrim(kit_env('MADEYA_SRC', dirname(__DIR__)), '/');
foreach (array('includes/serve_logic.php', 'assets/js/controller-now-r1.js', 'assets/css/madeya-staff-r1.css', 'controller.php') as $x) t("$x under 30KB", is_file("$src/$x") && filesize("$src/$x") < 30000, is_file("$src/$x") ? filesize("$src/$x") : 'missing');
t('new PHP is ASCII', is_file("$src/includes/serve_logic.php") && !preg_match('/[^\x00-\x7F]/', file_get_contents("$src/includes/serve_logic.php")));
foreach (array('api/index.php' => 28658, 'assets/js/controller-app-r15.js' => 48050) as $x => $max) t("$x did not grow", filesize("$src/$x") <= $max, filesize("$src/$x"));
kit_finish();
