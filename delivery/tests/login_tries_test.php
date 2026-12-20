<?php
/**
 * G2: how many sign-in tries are left (api/lib/login_tries.php).
 *   php delivery/tests/login_tries_test.php
 * Runs the REAL lib file on an in-memory SQLite database. The numbers must match boot.php: rate_limit_check() allows 5 wrong tries
 * in 10 minutes for one "identifier|IP", then waits 15 minutes.
 */
$f = __DIR__ . '/../api/lib/login_tries.php';
if (!file_exists($f)) { echo "FAIL: api/lib/login_tries.php is missing\n"; exit(1); }
require_once $f;
$p = new PDO('sqlite::memory:');
$p->exec('CREATE TABLE login_attempts (id INTEGER PRIMARY KEY, identifier TEXT, attempted_at TEXT)');
$bad = array(); $n = 0;
function chk($name, $ok, $info = '') { global $bad, $n; $n++; if (!$ok) $bad[] = $name . ($info !== '' ? ' -> ' . $info : ''); }
$_SERVER['REMOTE_ADDR'] = '10.1.2.3';
$key = 'etelid:911000001';
function add($p, $k, $secAgo) { $p->prepare('INSERT INTO login_attempts (identifier, attempted_at) VALUES (?,?)')->execute(array($k, date('Y-m-d H:i:s', time() - $secAgo))); }
$r = etel_login_tries_info($p, $key);
chk('no failed try yet: 5 left', $r['tries_left'] === 5, json_encode($r));
chk('the wait is 15 minutes', $r['wait_minutes'] === 15, json_encode($r));
add($p, $key . '|10.1.2.3', 30);
$r = etel_login_tries_info($p, $key); chk('after 1 wrong try: 4 left', $r['tries_left'] === 4, json_encode($r));
add($p, $key . '|10.1.2.3', 20); add($p, $key . '|10.1.2.3', 10);
$r = etel_login_tries_info($p, $key); chk('after 3 wrong tries: 2 left', $r['tries_left'] === 2, json_encode($r));
add($p, $key . '|10.1.2.3', 5); add($p, $key . '|10.1.2.3', 2);
$r = etel_login_tries_info($p, $key); chk('after 5 wrong tries: 0 left', $r['tries_left'] === 0, json_encode($r));
add($p, $key . '|10.1.2.3', 1);
$r = etel_login_tries_info($p, $key); chk('never below 0', $r['tries_left'] === 0, json_encode($r));
add($p, 'etelid:911000002|10.1.2.3', 5);
$r = etel_login_tries_info($p, 'etelid:911000002'); chk('another account has its own count (4 left)', $r['tries_left'] === 4, json_encode($r));
add($p, 'etelid:911000003|10.1.2.3', 700);
$r = etel_login_tries_info($p, 'etelid:911000003'); chk('a try older than 10 minutes does not count', $r['tries_left'] === 5, json_encode($r));
$_SERVER['REMOTE_ADDR'] = '10.9.9.9';
$r = etel_login_tries_info($p, $key); chk('another phone (other IP) has its own count', $r['tries_left'] === 5, json_encode($r));
$_SERVER['REMOTE_ADDR'] = '10.1.2.3';
$p->exec('DROP TABLE login_attempts');
$r = etel_login_tries_info($p, $key); chk('no table: no numbers, no crash', $r === array(), json_encode($r));
// the controller sends the numbers only for a wrong password
$ctl = file_get_contents(__DIR__ . '/../api/controllers/AuthController.php');
chk('etelid_login adds tries_left to the failed answer', strpos($ctl, "etel_login_tries_info(") !== false && strpos($ctl, "login_tries.php") !== false);
echo $bad ? "FAIL (" . count($bad) . " of $n):\n - " . implode("\n - ", $bad) . "\n" : "ok: $n checks\n";
exit($bad ? 1 : 0);
