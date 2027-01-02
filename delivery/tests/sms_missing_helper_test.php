<?php
// A missing or broken text-message helper file must never break a ride or an order: every hook catches Throwable, not only Exception.
// Run: php delivery/tests/sms_missing_helper_test.php
$f = 0; $total = 0; function t($n, $c) { global $f, $total; $total++; if (!$c) { $f++; echo "FAIL: $n\n"; } }
$api = __DIR__ . '/../api';
$hooks = 0;
foreach (array('controllers/RideController.php', 'lib/ride_fare.php', 'lib/order_notify.php') as $file) {
    $src = file_get_contents("$api/$file");
    preg_match_all('/try \{\s*require_once __DIR__ \. \'[^\']*(?:ride|order)_sms\.php\';.*?\}\s*catch \((\w+) \$e\)/s', $src, $m, PREG_SET_ORDER);
    foreach ($m as $i => $hit) { $hooks++; t("$file hook " . ($i + 1) . ' catches Throwable', $hit[1] === 'Throwable'); }
}
t('all six text-message hooks were found', $hooks === 6);
// what the server does when the file is not there: an Error, which only Throwable catches
$caught = '';
set_error_handler(function () { return true; });
try { try { require_once __DIR__ . '/no_such_helper.php'; } catch (Exception $e) { $caught = 'Exception'; } } catch (Throwable $e) { $caught = 'Throwable'; }
restore_error_handler();
t('a missing file is not an Exception, only a Throwable', $caught === 'Throwable');
echo ($total - $f) . "/$total passed\n";
exit($f ? 1 : 0);
