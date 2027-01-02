<?php
/* Etel Madeya G7 (Fuel and Reports): deliveries and closing the day stay right when two phones tap at once.
   php EtelMadeya/tests/madeya_g7_unit.php      (database settings: see madeya_testkit.php) */
putenv('PHP_CLI_SERVER_WORKERS=6');
require __DIR__ . '/madeya_testkit.php';
list($base, $pdo) = kit_start('madeya_test_g7');
(new Visitor($base))->api('get_vehicle_types');
$pdo->exec("UPDATE vehicle_types SET tank_liters = 40 WHERE id = 3");
$one = new Visitor($base, array('controller_id' => 1, 'controller_name' => 'First Person'));
$val = function ($sql) use ($pdo) { try { return $pdo->query($sql)->fetchColumn(); } catch (PDOException $e) { return 0; } };
$tank = function () use ($val) { return (float) $val('SELECT fuel_available_liters FROM controllers WHERE id = 1'); };
/* The same request from several phones at the same moment. Returns the answers. */
$together = function ($fields, $n) use ($base) {
    $mh = curl_multi_init(); $hs = array(); $jars = array();
    for ($i = 0; $i < $n; $i++) {
        $v = new Visitor($base, array('controller_id' => 1, 'controller_name' => 'First Person')); $jars[] = $v;
        $h = curl_init("$base/api/index.php");
        curl_setopt_array($h, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_PROXY => '', CURLOPT_COOKIE => $v->jar, CURLOPT_POSTFIELDS => http_build_query($fields)));
        curl_multi_add_handle($mh, $h); $hs[] = $h;
    }
    do { curl_multi_exec($mh, $run); curl_multi_select($mh); } while ($run);
    $out = array(); foreach ($hs as $h) $out[] = array(curl_getinfo($h, CURLINFO_HTTP_CODE), json_decode(curl_multi_getcontent($h), true));
    return $out;
};

$r = $one->api('add_fuel_delivery', array('liters' => 100, 'supplier' => 'Depot')); t('a delivery sets the tank', !empty($r['success']) && $tank() === 100.0, $one->raw);
$bad = 0;
for ($n = 0; $n < 8; $n++) {
    $before = $tank();
    $together(array('action' => 'add_fuel_delivery', 'liters' => 10), 4);
    if (abs($tank() - $before - 40) > 0.05) $bad++;
}
t('deliveries at the same moment are all counted', $bad === 0, "$bad of 8");
$r = $one->api('add_fuel_delivery', array('liters' => 0)); t('empty delivery refused', $one->code === 400);
$r = $one->api('set_fuel_available', array('liters' => 500)); t('a tank reading replaces the number', !empty($r['success']) && $tank() === 500.0, $one->raw);
$r = $one->api('set_fuel_available', array('liters' => -1)); t('negative reading refused', $one->code === 400 && $tank() === 500.0);
$one->api('register', array('plate_number' => '1-SD-10001', 'vehicle_type_id' => 3));
$id = (int) $val('SELECT id FROM queue LIMIT 1'); $one->api('serve_vehicle', array('queue_id' => $id, 'fuel_liters' => 20));
$d = $one->get('/api/index.php?action=get_stats'); $f = $d['stats']['fuel'] ?? array();
t('a fill lowers what is left', (float) ($f['remaining'] ?? 0) === 480.0, $one->raw);
$d = $one->get('/api/index.php?action=get_report&date=' . date('Y-m-d'));
t('the report has the served car and its real liters', count($d['report'] ?? array()) === 1 && (float) $d['report'][0]['fuel_amount_liters'] === 20.0, $one->raw);
date_default_timezone_set('Africa/Addis_Ababa');
$shown = (string) ($d['report'][0]['served_time'] ?? '');
t('the report shows the station time of the fill', preg_match('/^\d\d:\d\d$/', $shown) && abs(strtotime(date('Y-m-d ') . $shown) - time()) < 180, $shown . ' now ' . date('H:i'));

$bad = 0;
for ($n = 0; $n < 8; $n++) {
    $pdo->exec('DELETE FROM day_closings');
    $a = $together(array('action' => 'close_day'), 4);
    $ok = 0; foreach ($a as $x) { if (!empty($x[1]['success'])) $ok++; elseif ($x[0] !== 400) $bad++; }
    if ($ok !== 1) $bad++;
}
t('two taps close the day once, with a clear answer to the other', $bad === 0, "$bad problems");

$src = rtrim(kit_env('MADEYA_SRC', dirname(__DIR__)), '/');
foreach (array('includes/ops.php', 'controller.php', 'assets/js/controller-fuel-r1.js', 'assets/css/madeya-fuel-r1.css') as $x) t("$x under 30KB", is_file("$src/$x") && filesize("$src/$x") < 30000, is_file("$src/$x") ? filesize("$src/$x") : 'missing');
t('controller-app-r15.js got smaller', filesize("$src/assets/js/controller-app-r15.js") < 15000, filesize("$src/assets/js/controller-app-r15.js"));
kit_finish();
