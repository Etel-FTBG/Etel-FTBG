<?php
// Pure checks of api/lib/ride_sms_other.php (no database, nothing is sent). Run: php delivery/tests/ride_sms_other_test.php
require __DIR__ . '/../api/lib/ride_sms_other.php';
$f = 0; function t($n, $c) { global $f; if (!$c) { $f++; echo "FAIL: $n\n"; } }
$x = etel_ride_other_sms_text('Dagi', 'Abebe', 'Blue Bajaj', 'AA-12345', '4821');
t('names the booker, the driver, the car and the plate', strpos($x, 'Dagi booked a ride for you') !== false && strpos($x, 'Driver Abebe') !== false && strpos($x, 'Blue Bajaj AA-12345') !== false);
t('carries the trip PIN and says what to do with it', strpos($x, 'PIN is 4821') !== false && strpos($x, 'Tell it to the driver') !== false);
t('is plain ASCII and fits in 2 parts', !preg_match('/[^\x20-\x7E]/', $x) && strlen($x) <= 306);
$n = etel_ride_other_sms_text('Dagi', 'Abebe', 'Bajaj', 'AA1', '');
t('no PIN line when the PIN is off', strpos($n, 'PIN') === false);
$b = etel_ride_other_sms_text("<b>Da\xE1\x8B\x8Bgi</b>", '', '', '', '12ab34');
t('markup and non-ASCII letters are removed; empty driver reads well', strpos($b, '<') === false && strpos($b, 'Driver on the way') !== false && strpos($b, 'PIN is 1234') !== false && !preg_match('/[^\x20-\x7E]/', $b));
t('no booker name still reads well', strpos(etel_ride_other_sms_text('', 'A', '', '', ''), 'ETEL Ride: Someone booked a ride for you') === 0);
echo $f ? "FAILED $f\n" : "ok\n";
exit($f ? 1 : 0);
