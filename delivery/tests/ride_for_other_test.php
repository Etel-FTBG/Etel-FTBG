<?php
// Pure checks of api/lib/ride_for_other.php (no database). Run: php delivery/tests/ride_for_other_test.php
require __DIR__ . '/../api/lib/ride_for_other.php';
$f = 0; function t($n, $c) { global $f; if (!$c) { $f++; echo "FAIL: $n\n"; } }
t('no name = ride for the account holder', rides_for_other_read(array()) === null && rides_for_other_read(array('for_name' => '  ')) === null);
$r = rides_for_other_read(array('for_name' => '  <b>Meron</b>   Tadesse ', 'for_phone' => '+251 91-234 5678'));
t('name cleaned', $r[0] === 'Meron Tadesse'); t('phone keeps digits and plus', $r[1] === '+251912345678');
t('short phone dropped', rides_for_other_read(array('for_name' => 'A', 'for_phone' => '123'))[1] === '');
t('long name cut to 60', strlen(rides_for_other_read(array('for_name' => str_repeat('a', 90)))[0]) === 60);
$row = array('passenger_name' => 'Dagi Kasso', 'passenger_phone' => '0911', 'for_name' => 'Meron', 'for_phone' => '0922');
$a = rides_for_other_apply($row);
t('driver sees the rider and who booked', $a['passenger_name'] === 'Meron (booked by Dagi)' && $a['passenger_phone'] === '0922' && $a['for_other'] === 1);
$a = rides_for_other_apply($row, true);
t('offer view keeps the booker phone private', $a['passenger_phone'] === '0911');
$n = array('passenger_name' => 'Dagi Kasso', 'passenger_phone' => '0911');
t('a normal ride is unchanged', rides_for_other_apply($n) === $n);
echo $f ? "FAILED $f\n" : "ok\n";
exit($f ? 1 : 0);
