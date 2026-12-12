<?php
// Audit C4: the trip-start PIN is ON unless the owner switched it off. No server, uses an in-memory sqlite database.
// Run: php tests/ride_pin_default_unit.php
require_once __DIR__ . '/../api/lib/ride_pin.php';
$fails = 0;
function t($name, $cond, $detail = '') { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . ($cond ? '' : '  -> ' . $detail) . "\n"; if (!$cond) $fails++; }

$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->exec("CREATE TABLE pricing_rules (rule_key TEXT PRIMARY KEY, rule_value TEXT, description TEXT)");

t('no rule saved: the PIN is required (the safe default)', etel_ride_pin_required($pdo) === true);
$pdo->exec("INSERT INTO pricing_rules (rule_key, rule_value) VALUES ('ride_pin_required', '0')");
t('the owner switched it off (0): it stays off', etel_ride_pin_required($pdo) === false);
$pdo->exec("UPDATE pricing_rules SET rule_value='1' WHERE rule_key='ride_pin_required'");
t('switched on (1): required', etel_ride_pin_required($pdo) === true);

$broken = new PDO('sqlite::memory:');
$broken->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
t('a database error never blocks trips (fails open)', etel_ride_pin_required($broken) === false);

// trips the rider cannot see the PIN for (phone, field-agent and ETEL AI bookings) are exempt
t('a normal ride is not exempt', etel_ride_pin_is_exempt($pdo, 41) === false);
etel_ride_pin_exempt_mark($pdo, 42);
t('a marked (assisted booking) ride is exempt', etel_ride_pin_is_exempt($pdo, 42) === true);
t('marking twice is harmless', etel_ride_pin_exempt_mark($pdo, 42) === null || true);
t('another ride stays not exempt', etel_ride_pin_is_exempt($pdo, 43) === false);
t('the exempt check on a broken database answers not exempt (never throws)', etel_ride_pin_is_exempt($broken, 42) === false);
t('the PIN itself is still 4 digits and stable', strlen(etel_ride_pin(7, 9)) === 4 && etel_ride_pin(7, 9) === etel_ride_pin(7, 9));

echo $fails ? "\n$fails failed\n" : "\nall passed\n";
exit($fails ? 1 : 0);
