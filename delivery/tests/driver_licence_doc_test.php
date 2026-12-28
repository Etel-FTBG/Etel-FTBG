<?php
/* The driving licence as the 4th driver document (api/lib/driver_licence_doc.php, api/lib/driver_docs.php). Pure logic, no database.
 * Run:  php delivery/tests/driver_licence_doc_test.php        ASCII only. */
define('APP_VER', 'test');
require_once __DIR__ . '/../api/lib/driver_licence_doc.php';
require_once __DIR__ . '/../api/lib/driver_docs.php';
$fail = 0; $pass = 0;
function ok_($name, $cond, $info = '') { global $fail, $pass; if ($cond) { $pass++; } else { $fail++; echo 'FAIL: ' . $name . ($info !== '' ? ' -> ' . $info : '') . "\n"; } }

$t = etel_compliance_doc_types();
ok_('four document types, the driving licence is the 4th', $t === array('insurance', 'technical_inspection', 'road_fund', 'driving_licence'), json_encode($t));
ok_('only these four names can become a column name', count(array_filter($t, function ($x) { return preg_match('/^[a-z_]+$/', $x); })) === 4);

ok_('the reminders watch 3 documents until the licence columns exist', array_keys(dd_types()) === array('insurance', 'technical_inspection', 'road_fund'), json_encode(array_keys(dd_types())));
dd_licence_flag(true);
ok_('with the licence columns: 4 documents, the licence is called "driving licence"', array_keys(dd_types()) === array('insurance', 'technical_inspection', 'road_fund', 'driving_licence') && dd_types()['driving_licence'] === 'driving licence');
dd_licence_flag(false);
ok_('the flag can be switched off again', count(dd_types()) === 3);

list($title, $body) = dd_reminder_text('driving licence', 7, false);
ok_('licence reminder: "Driving licence expires in 7 days", asks for a photo of the new licence (not a receipt)', $title === 'Driving licence expires in 7 days' && strpos($body, 'a photo of the new licence') !== false && strpos($body, 'receipt') === false, $title . ' | ' . $body);
list($title, $body) = dd_reminder_text('driving licence', -1, true);
ok_('licence expired + blocking switch on: says you cannot go online', $title === 'Your driving licence has expired' && stripos($body, 'cannot go online') !== false, $title . ' | ' . $body);
list($title, $body) = dd_reminder_text('insurance', 3, false);
ok_('the other documents still say receipt', $title === 'Insurance expires in 3 days' && strpos($body, 'the new receipt') !== false, $title . ' | ' . $body);
list($title, $body) = dd_reminder_text('road fund', 0, false);
ok_('today wording unchanged for the others', $title === 'Your road fund expires today' && strpos($body, 'the new receipt') !== false);

echo ($fail ? 'FAILED ' : 'OK ') . $pass . ' passed, ' . $fail . " failed\n";
exit($fail ? 1 : 0);
