<?php
// The live update to the web Driver (the stream in api/boot.php) must send what the money page needs, or "Cash received" disappears on a cash trip.
// Run: php delivery/tests/driver_stream_ride_test.php
$f = 0; $total = 0; function t($n, $c) { global $f, $total; $total++; if (!$c) { $f++; echo "FAIL: $n\n"; } }
$src = file_get_contents(__DIR__ . '/../api/boot.php');
preg_match('/\$ar = \$pdo->prepare\("(SELECT r\.id, r\.status.*?)"\);(.*?)\$dp = \$pdo->prepare/s', $src, $m);
t('the stream\'s active ride query was found', !empty($m));
$sql = isset($m[1]) ? $m[1] : ''; $after = isset($m[2]) ? $m[2] : '';
t('it sends how the trip is paid', strpos($sql, 'r.payment_method') !== false);
t('after End trip it sends what to collect (cash_due)', strpos($after, "\$active['status'] === 'arrived'") !== false && strpos($after, 'etel_trip_extra(') !== false);
t('the money page shows the button only for a cash trip', strpos(file_get_contents(__DIR__ . '/../js/driver-ontrip.js'), "toLowerCase() === 'cash'") !== false);
echo ($total - $f) . "/$total passed\n";
exit($f ? 1 : 0);
