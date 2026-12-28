<?php
/* Passenger seats per vehicle (api/lib/ride_vehicle_seats.php): defaults, the admin's number, validation, save. In-memory SQLite, no server.
 * Run:  php delivery/tests/vehicle_seats_test.php        ASCII only. */
define('APP_VER', 'test');   // the api files refuse to load without it
require_once __DIR__ . '/../api/lib/ride_vehicle_seats.php';
$fail = 0; $pass = 0;
function ok_($name, $cond, $info = '') { global $fail, $pass; if ($cond) { $pass++; } else { $fail++; echo 'FAIL: ' . $name . ($info !== '' ? ' -> ' . $info : '') . "\n"; } }

$pdo = new PDO('sqlite::memory:'); $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->exec('CREATE TABLE ride_fare_rules (id INTEGER PRIMARY KEY, vehicle_type TEXT UNIQUE, base_fare REAL, seats INTEGER NULL)');
foreach (array('bajaj', 'qute', 'moto', 'car', 'ev_car', 'minibus', 'tricycle') as $v) $pdo->exec("INSERT INTO ride_fare_rules (vehicle_type, base_fare) VALUES ('$v', 100)");

$d = etel_vehicle_seat_defaults();
ok_('default Qute is 4 (4 riders + the driver), not 3', $d['qute'] === 4);
ok_('default Bajaj 3, moto 1, car 4, minibus 12', $d['bajaj'] === 3 && $d['moto'] === 1 && $d['car'] === 4 && $d['minibus'] === 12);

$m = etel_vehicle_seats_map($pdo);
ok_('no admin number yet: the defaults are used', $m['qute'] === 4 && $m['bajaj'] === 3 && $m['minibus'] === 12);
ok_('a new vehicle type with no number gets 4', $m['tricycle'] === 4, json_encode($m));

etel_vehicle_seats_save($pdo, 'QUTE', 6);
ok_('the admin number wins over the default (and the name is not case sensitive)', etel_vehicle_seats_of($pdo, 'qute') === 6 && etel_vehicle_seats_of($pdo, 'Qute') === 6);
etel_vehicle_seats_save($pdo, 'tricycle', 5);
ok_('the admin number works for a new vehicle type', etel_vehicle_seats_of($pdo, 'tricycle') === 5);
ok_('an unknown vehicle type is 4', etel_vehicle_seats_of($pdo, 'spaceship') === 4);

$pdo->exec("UPDATE ride_fare_rules SET seats=0 WHERE vehicle_type='car'");
ok_('a saved 0 is ignored (default 4 used)', etel_vehicle_seats_of($pdo, 'car') === 4);
$pdo->exec("UPDATE ride_fare_rules SET seats=99 WHERE vehicle_type='minibus'");
ok_('a saved number above 60 is ignored (default 12 used)', etel_vehicle_seats_of($pdo, 'minibus') === 12);

foreach (array(1 => 1, '4' => 4, 4 => 4, ' 7 ' => 7, 60 => 60, '12' => 12) as $in => $want) ok_('valid seats ' . var_export($in, true), etel_vehicle_seats_valid($in) === $want);
foreach (array(0, '0', '', null, '4.5', 4.5, -3, '-3', 61, 100, 'abc', '1e1', true, false, array(4), ' ') as $bad) ok_('invalid seats ' . json_encode($bad), etel_vehicle_seats_valid($bad) === false);

$rules = etel_vehicle_seats_attach($pdo, array(array('vehicle_type' => 'bajaj', 'base_fare' => 60), array('vehicle_type' => 'qute', 'base_fare' => 120)));
ok_('admin rows get a seats number each', $rules[0]['seats'] === 3 && $rules[1]['seats'] === 6, json_encode($rules));

/* a database without the column (before the first admin save): everything falls back to the defaults */
$old = new PDO('sqlite::memory:'); $old->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$old->exec('CREATE TABLE ride_fare_rules (id INTEGER PRIMARY KEY, vehicle_type TEXT, base_fare REAL)'); $old->exec("INSERT INTO ride_fare_rules (vehicle_type, base_fare) VALUES ('qute', 120)");
ok_('no seats column yet: defaults, no error', etel_vehicle_seats_of($old, 'qute') === 4 && etel_vehicle_seats_of($old, 'bajaj') === 3);

/* the group-trip limit follows the vehicle's seats, never more than 4 and never less than 2 */
function db() { global $pdo; return $pdo; }
require_once __DIR__ . '/../api/lib/ride_group.php';
$pdo->exec("UPDATE ride_fare_rules SET seats=4 WHERE vehicle_type='qute'");
ok_('group trips: a Qute with 4 seats can offer 4', ride_group_max_seats('qute') === 4, (string)ride_group_max_seats('qute'));
$pdo->exec("UPDATE ride_fare_rules SET seats=3 WHERE vehicle_type='qute'");
ok_('group trips: a Qute with 3 seats offers 3', ride_group_max_seats('qute') === 3);
$pdo->exec("UPDATE ride_fare_rules SET seats=10 WHERE vehicle_type='minibus'");
ok_('group trips: never more than 4', ride_group_max_seats('minibus') === 4);
ok_('group trips: a moto is still not allowed', ride_group_max_seats('moto') === 0);

echo ($fail ? 'FAILED ' : 'OK ') . $pass . ' passed, ' . $fail . " failed\n";
exit($fail ? 1 : 0);
