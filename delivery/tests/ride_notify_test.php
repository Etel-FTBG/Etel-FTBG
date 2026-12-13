<?php
// Pure checks of api/lib/ride_notify.php (no database, nothing is sent). Run: php delivery/tests/ride_notify_test.php
require __DIR__ . '/../api/lib/ride_notify.php';
$f = 0; function t($n, $c) { global $f; if (!$c) { $f++; echo "FAIL: $n\n"; } }
t('a rider with no place is told for any driver', etel_ride_notify_near(null, null, 7.05, 38.49, 8) === true);
t('a driver 1 km away is near (8 km)', etel_ride_notify_near(7.05, 38.49, 7.059, 38.49, 8) === true);
t('a driver 50 km away is not near', etel_ride_notify_near(7.05, 38.49, 7.5, 38.49, 8) === false);
t('a driver with no place is not matched to a rider with a place', etel_ride_notify_near(7.05, 38.49, null, null, 8) === false);
t('radius is kept in a sane range', etel_ride_notify_radius(0) === 8.0 && etel_ride_notify_radius(500) === 8.0 && etel_ride_notify_radius(12) === 12.0);
$en = etel_ride_notify_text('en'); $am = etel_ride_notify_text('am'); $xx = etel_ride_notify_text('zz');
t('English text names the news', stripos($en[0], 'driver') !== false && stripos($en[1], 'ETEL Ride') !== false);
t('Amharic text differs and is not empty', $am[0] !== '' && $am[0] !== $en[0]);
t('an unknown language falls back to English', $xx === $en);
t('the PHP file itself is ASCII', !preg_match('/[^\x00-\x7F]/', file_get_contents(__DIR__ . '/../api/lib/ride_notify.php')));
t('the expiry is 2 hours', ETEL_RIDE_NOTIFY_HOURS === 2);
echo $f ? "FAILED $f\n" : "ok\n";
exit($f ? 1 : 0);
