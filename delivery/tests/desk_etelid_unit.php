<?php
// Run: php delivery/tests/desk_etelid_unit.php (needs pdo_sqlite). Desk registration from an Etel-ID: who can be picked, which account is used,
// and that a courier registered at the desk works without a Fayda ID, for courier jobs only.
define('APP_VER', 't');
$GLOBALS['eid'] = array();
function etelid_bridge_service_call($route, $args, $t = 5) {
    if ($GLOBALS['eid'] === null) return null;                                    // EtelID not reachable
    if ($route === 'kyc') return isset($GLOBALS['kyc']) && !empty($args['desk']) ? $GLOBALS['kyc'] : null;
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
/* what Etel-ID already has: photo, Fayda, next of kin (from the EtelID "kyc" service with desk=1) */
$jpg = 'data:image/jpeg;base64,' . base64_encode("\xFF\xD8\xFF\xE0" . str_repeat('x', 40));
$GLOBALS['kyc'] = array('member' => array('etel_id' => 'ET-1', 'dob' => '1999-02-03'), 'desk' => array('photo' => $jpg, 'fayda_on_file' => true, 'fin' => '1234 5678 9012', 'kin_name' => 'Hana', 'kin_phone' => '0922000000'));
$x = etel_desk_extras($mem);
check('photo, Fayda, number, next of kin and birth date come from EtelID', $x['photo'] === $jpg && $x['fayda'] && $x['fin'] === '123456789012' && $x['kin_name'] === 'Hana' && $x['kin_phone'] === '0922000000' && $x['dob'] === '1999-02-03');
$GLOBALS['kyc']['desk']['kin_phone'] = '+251 911 000 001';
check('their own number is not their emergency contact', etel_desk_extras($mem)['kin_phone'] === '');
$GLOBALS['kyc']['member']['etel_id'] = 'ET-9';
check('details of another member with the same number are never used', !etel_desk_extras($mem)['fayda'] && etel_desk_extras($mem)['photo'] === '');
unset($GLOBALS['kyc']['desk']); $GLOBALS['kyc']['member']['etel_id'] = 'ET-1';
check('an EtelID not updated yet gives nothing (the desk asks)', etel_desk_extras($mem)['photo'] === '' && !etel_desk_extras($mem)['fayda']);
$dir = sys_get_temp_dir() . '/desk_t_' . getmypid();
$f = etel_desk_save_photo($jpg, $dir, 'csel_', 7);
check('the photo is saved as a file', preg_match('/^csel_7_[0-9]+_[0-9a-f]{8}\.jpg$/', $f) === 1 && is_file("$dir/$f"));
check('anything that is not a picture is not saved', etel_desk_save_photo('data:image/jpeg;base64,' . base64_encode('<?php x'), $dir, 'csel_', 7) === '' && etel_desk_save_photo('https://x/y.jpg', $dir, 'csel_', 7) === '');
if ($f !== '') { unlink("$dir/$f"); rmdir($dir); }
require __DIR__ . '/../api/lib/courier_docs.php';
$det = array('id_type' => 'etelid', 'id_number' => 'ET-1', 'selfie_url' => 'x', 'emergency_name' => 'a', 'emergency_phone' => 'b');
check('a courier identified by Etel-ID is not asked for an ID photo', !in_array('id', etel_cdoc_missing($det, 'bicycle', ''), true));
check('a courier can not claim "Fayda on file" themselves', function_exists('etel_cdoc_id_claim_ok') && !etel_cdoc_id_claim_ok('etelid', 'national_id') && !etel_cdoc_id_claim_ok('etelid', ''));
check('it stays when the server set it, and other kinds are free', function_exists('etel_cdoc_id_claim_ok') && etel_cdoc_id_claim_ok('etelid', 'etelid') && etel_cdoc_id_claim_ok('passport', 'etelid'));
check('the save refuses it', strpos(file_get_contents(__DIR__ . '/../api/controllers/CourierDocsController.php'), 'etel_cdoc_id_claim_ok(') !== false);
/* the live /courier/ address shows courier-index.html (see .htaccess), so both pages must load the same fixed scripts */
foreach (array('courier-docs.js', 'courier-approval.js') as $js) {
    $v = array();
    foreach (array('index.html', 'courier-index.html') as $page) $v[] = preg_match('/' . preg_quote($js, '/') . '\?v=([0-9]+)/', file_get_contents(__DIR__ . '/../courier/' . $page), $m) ? $m[1] : '-';
    check("both courier pages load the same $js", $v[0] === $v[1] && intval($v[0]) > 1);
}
$sg = file_get_contents(__DIR__ . '/../js/admin-sg-register.js');
check('the business desk asks who the owner is first, like the courier desk', strpos($sg, 'data-sec="owner"') !== false && strpos($sg, 'data-sec="owner"') < strpos($sg, 'data-sec="biz"'));
check('a note for the other way of registering stays hidden', strpos($sg, '.ak-reg [hidden]{display:none!important}') !== false);
$kyc = file_get_contents(__DIR__ . '/../../EtelId/includes/class-etelid-service-kyc.php');
check('EtelID sends these only when the desk asks', strpos($kyc, "get_param('desk')") !== false && strpos($kyc, 'next_of_kin_phone') !== false);

$GLOBALS['eid'] = null;
$r = etel_desk_find('0911000001');
check('EtelID not reachable is said plainly', !$r['ok'] && $r['code'] === 503);
echo $fails ? "$fails FAILED\n" : "ALL PASS\n";
exit($fails ? 1 : 0);
