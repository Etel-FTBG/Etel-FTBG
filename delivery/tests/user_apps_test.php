<?php
/**
 * G4: which apps an account can open (api/lib/user_apps.php). Real lib file on an in-memory SQLite database.
 *   php delivery/tests/user_apps_test.php
 * Rule: a plain customer is NOT asked. A question only when there is a real choice: customer + an extra app, or two extra apps.
 */
$f = __DIR__ . '/../api/lib/user_apps.php';
if (!file_exists($f)) { echo "FAIL: api/lib/user_apps.php is missing\n"; exit(1); }
require_once $f;
$p = new PDO('sqlite::memory:');
$p->exec('CREATE TABLE couriers (id INTEGER PRIMARY KEY, user_id INT)');
$p->exec('CREATE TABLE ride_drivers (user_id INT)');
$p->exec('CREATE TABLE service_givers (id INTEGER PRIMARY KEY, user_id INT)');
$p->exec('CREATE TABLE fa_agents (id INTEGER PRIMARY KEY, user_id INT, status TEXT)');
$bad = array(); $n = 0;
function chk($name, $ok, $info = '') { global $bad, $n; $n++; if (!$ok) $bad[] = $name . ($info !== '' ? ' -> ' . $info : ''); }
function keys($r) { $k = array(); foreach ($r['apps'] as $a) $k[] = $a['key'] . ($a['ready'] ? '' : '(wait)'); return implode(',', $k); }

$r = etel_user_apps($p, array('id' => 1, 'role' => 'customer'));
chk('plain customer: Delivery and Ride, no question', keys($r) === 'delivery,ride' && $r['ask'] === false, keys($r));
$p->exec("INSERT INTO fa_agents (user_id, status) VALUES (2, 'approved')");
$r = etel_user_apps($p, array('id' => 2, 'role' => 'customer'));
chk('customer + approved agent: asked', $r['ask'] === true && keys($r) === 'delivery,ride,agent', keys($r));
$p->exec("INSERT INTO fa_agents (user_id, status) VALUES (3, 'pending')");
$r = etel_user_apps($p, array('id' => 3, 'role' => 'customer'));
chk('customer + agent waiting for approval: not asked, the agent app is listed as not ready', $r['ask'] === false && keys($r) === 'delivery,ride,agent(wait)', keys($r));
$r = etel_user_apps($p, array('id' => 4, 'role' => 'courier'));
chk('a courier account with nothing else: not asked', $r['ask'] === false, keys($r));
$p->exec("INSERT INTO fa_agents (user_id, status) VALUES (4, 'approved')");
$r = etel_user_apps($p, array('id' => 4, 'role' => 'courier'));
chk('courier + approved agent: asked (two extra apps)', $r['ask'] === true, keys($r));
$p->exec("INSERT INTO ride_drivers (user_id) VALUES (5)");
$r = etel_user_apps($p, array('id' => 5, 'role' => 'driver'));
chk('a driver with nothing else: not asked', $r['ask'] === false, keys($r));
$p->exec("INSERT INTO service_givers (user_id) VALUES (6)");
$r = etel_user_apps($p, array('id' => 6, 'role' => 'customer'));
chk('customer who also runs a shop: asked', $r['ask'] === true && strpos(keys($r), 'service') !== false, keys($r));
$r = etel_user_apps($p, array('id' => 7, 'role' => 'admin'));
chk('staff: no list, no question', $r['ask'] === false && !$r['apps']);
$r = etel_user_apps($p, array('role' => 'customer'));
chk('no user id: empty and no question', $r['ask'] === false && !$r['apps']);
$q = new PDO('sqlite::memory:');
$r = etel_user_apps($q, array('id' => 9, 'role' => 'customer'));
chk('missing tables never throw: plain customer list', $r['ask'] === false && keys($r) === 'delivery,ride', keys($r));
if ($bad) { echo "FAIL: " . count($bad) . " of $n checks\n  - " . implode("\n  - ", $bad) . "\n"; exit(1); }
echo "OK: $n checks\n";
