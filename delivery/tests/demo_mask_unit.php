<?php
// Unit test for api/lib/demo_mask.php (audit C2). No database. Run: php tests/demo_mask_unit.php
require_once __DIR__ . '/../api/lib/demo_mask.php';
$fails = 0;
function t($name, $cond, $detail = '') { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . ($cond ? '' : '  -> ' . $detail) . "\n"; if (!$cond) $fails++; }

t('phone 0911223344 -> 0911****44', etel_demo_mask_phone('0911223344') === '0911****44', etel_demo_mask_phone('0911223344'));
t('+251 format keeps the first 4 digits and the last 2', etel_demo_mask_phone('+251911223344') === '+2519******44', etel_demo_mask_phone('+251911223344'));
t('a short number is not touched', etel_demo_mask_phone('12345') === '12345');
t('an already hidden hint is not touched', etel_demo_mask_phone('***1234') === '***1234');
t('email a***@mail.com', etel_demo_mask_email('abebe@mail.com') === 'a***@mail.com');

$json = json_encode(array('success' => true, 'data' => array(
    'drivers' => array(array('name' => 'Abebe', 'phone' => '0911223344', 'customer_phone' => '0922334455', 'license_photo_url' => '/uploads/driver_licenses/a.jpg', 'selfie_url' => '/uploads/driver_selfies/s.jpg', 'plate' => 'AA-1234')),
    'receipt' => 'https://x.et/uploads/topup_receipts/r.png',
    'doc' => '/uploads/driver_documents/d.jpg',
    'email' => 'abebe@mail.com',
    'empty_obj' => new stdClass(),
    'note' => 'call 0911223344 now',
    'phone_hint' => '***4455',
    'count' => 3,
)));
$out = json_decode(etel_demo_mask_json($json), true);
$d = $out['data'];
t('phone key masked', $d['drivers'][0]['phone'] === '0911****44', $d['drivers'][0]['phone']);
t('customer_phone key masked', $d['drivers'][0]['customer_phone'] === '0922****55', $d['drivers'][0]['customer_phone']);
t('licence picture removed', $d['drivers'][0]['license_photo_url'] === '');
t('top-up receipt removed', $d['receipt'] === '');
t('driver document removed', $d['doc'] === '');
t('public selfie stays (riders see it)', $d['drivers'][0]['selfie_url'] === '/uploads/driver_selfies/s.jpg');
t('other fields stay', $d['drivers'][0]['name'] === 'Abebe' && $d['drivers'][0]['plate'] === 'AA-1234' && $d['count'] === 3);
t('email masked', $d['email'] === 'a***@mail.com');
t('phone_hint stays', $d['phone_hint'] === '***4455');
t('an empty object stays an object ({} not [])', strpos(etel_demo_mask_json($json), '"empty_obj":{}') !== false);
t('bad JSON is returned as it was', etel_demo_mask_json('not json') === 'not json');
echo $fails ? "\n$fails failed\n" : "\nall passed\n";
exit($fails ? 1 : 0);
