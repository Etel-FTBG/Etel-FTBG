<?php
// Run: php delivery/tests/desk_etelid_unit.php (needs pdo_sqlite). Desk registration from an Etel-ID: who can be picked, which account is used,
// and that a courier registered at the desk works without a Fayda ID, for courier jobs only.
define('APP_VER', 't');
$GLOBALS['eid'] = array();
function etelid_bridge_service_call($route, $args, $t = 5) {
    if ($GLOBALS['eid'] === null) return null;                                    // EtelID not reachable
    $k = $args['identifier'];
    return isset($GLOBALS['eid'][$k]) ? array('ok' => true, 'member' => $GLOBALS['eid'][$k]) : array('code' => 'not_found');
}
$lib = __DIR__ . '/../api/lib/desk_etelid.php';
if (!is_file($lib)) { echo "FAIL desk_etelid.php does not exist\n"; exit(1); }
require $lib;
$fails = 0;
function check($n, $c) { global $fails; echo ($c ? '  PASS  ' : '  FAIL  ') . $n . "\n"; if (!$c) $fails++; }
$pdo = new PDO('sqlite::memory:'); $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->exec('CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT, phone TEXT, role TEXT, etel_id TEXT)');
etel_desk_ensure($pdo); etel_desk_ensure($pdo);
$m = array('etel_id' => 'ET-1', 'full_name' => 'Abel T', 'phone' => '0911000001', 'status' => 'active', 'profile_limited' => true, 'phone_trusted' => true);
$GLOBALS['eid'] = array('0911000001' => $m, 'ET-1' => $m,
    'ET-2' => array('etel_id' => 'ET-2', 'phone' => '0911000002', 'status' => 'active', 'phone_trusted' => false) + $m,
    'ET-3' => array('etel_id' => 'ET-3', 'status' => 'suspended') + $m);
$r = etel_desk_find(' 0911 000001 ');
check('found by phone, a Ride-only (no Fayda) Etel-ID is allowed', $r['ok'] && $r['member']['etel_id'] === 'ET-1' && !$r['member']['full_id']);
check('unknown is refused', !etel_desk_find('0999999999')['ok']);
check('empty is refused', !etel_desk_find('  ')['ok']);
check('an unverified phone number is refused', !etel_desk_find('ET-2')['ok']);
check('a suspended Etel-ID is refused', !etel_desk_find('ET-3')['ok']);
$mem = $r['member'];
check('no account yet', etel_desk_account($pdo, $mem, 'courier')['mode'] === 'new');
$pdo->exec("INSERT INTO users (id,name,phone,role) VALUES (5,'A','+251911000001','customer')");
$a = etel_desk_account($pdo, $mem, 'courier');
check('a customer account with this number is upgraded', $a['mode'] === 'upgrade' && $a['id'] === 5);
$pdo->exec("UPDATE users SET role='courier' WHERE id=5");
check('a courier account with this number is linked', etel_desk_account($pdo, $mem, 'courier')['mode'] === 'link');
check('a courier can not become a driver here', etel_desk_account($pdo, $mem, 'driver')['mode'] === 'taken');
$pdo->exec("UPDATE users SET role='admin' WHERE id=5");
check('an admin account is never touched', etel_desk_account($pdo, $mem, 'courier')['mode'] === 'taken');
$pdo->exec("UPDATE users SET role='customer', etel_id='ET-9' WHERE id=5");
check('an account of another Etel-ID is never taken', etel_desk_account($pdo, $mem, 'courier')['mode'] === 'taken');
$pdo->exec("UPDATE users SET role='courier', etel_id=NULL WHERE id=5");
$u = array('id' => 5, 'role' => 'courier');
check('not vouched: courier work stays blocked', !etel_desk_courier_ok($pdo, $u, 'courier_accept_order'));
etel_desk_mark($pdo, 5, 'ET-1');
check('the link is saved', $pdo->query('SELECT etel_id FROM users WHERE id=5')->fetchColumn() === 'ET-1');
foreach (array('courier_accept_order', 'courier_go_online', 'order_chat_send', 'request_pickup_confirmation', 'check_delivery_confirmation') as $x)
    check("registered at the desk: $x allowed", etel_desk_courier_ok($pdo, $u, $x));
foreach (array('equb_join_group', 'customer_create_order', 'fa_agent_apply', 'sg_orders') as $x)
    check("but not $x", !etel_desk_courier_ok($pdo, $u, $x));
check('only for a courier account', !etel_desk_courier_ok($pdo, array('id' => 5, 'role' => 'customer'), 'courier_accept_order'));
$boot = file_get_contents(__DIR__ . '/../api/boot.php');
check('boot.php asks before refusing a Ride-only account', strpos($boot, 'etel_desk_courier_ok(') !== false);
check('boot.php routes the lookup', strpos($boot, "case 'admin_etelid_person'") !== false);
$GLOBALS['eid'] = null;
$r = etel_desk_find('0911000001');
check('EtelID not reachable is said plainly', !$r['ok'] && $r['code'] === 503);
echo $fails ? "$fails FAILED\n" : "ALL PASS\n";
exit($fails ? 1 : 0);
