<?php
/* Unit test: emergency info cleaning + what a finder may see. Run: php nfc_emergency_unit.php */
define('ABSPATH', '/');
$opts = array();
function get_option($k, $d = false) { global $opts; return isset($opts[$k]) ? $opts[$k] : $d; }
function update_option($k, $v, $a = null) { global $opts; $opts[$k] = $v; return true; }
function add_action() {}
require __DIR__ . '/../includes/class-etelid-nfc-emergency.php';
$bad = 0;
function t($c, $m) { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }

t(EtelID_NFC_Emergency::public_view(1) === null, 'default is OFF: nothing shown');
EtelID_NFC_Emergency::set(1, array('on' => '0', 'blood' => 'O+', 'c_phone' => '0911'));
t(EtelID_NFC_Emergency::public_view(1) === null, 'filled but OFF: nothing shown');
EtelID_NFC_Emergency::set(1, array('on' => '1', 'blood' => 'O+', 'notes' => 'penicillin <b>x</b>', 'c_name' => 'Abel', 'c_phone' => '+251 911-22abc33'));
$v = EtelID_NFC_Emergency::public_view(1);
t($v && $v['blood'] === 'O+', 'blood type shown when ON');
t($v && strpos($v['notes'], '<') === false, 'angle brackets removed from notes');
t($v && $v['c_phone'] === '+251 9112233', 'phone keeps only digits, plus, space');
t($v && $v['c_name'] === 'Abel', 'contact name shown with phone');
EtelID_NFC_Emergency::set(2, array('on' => '1', 'blood' => 'Z+', 'c_name' => 'OnlyName'));
t(EtelID_NFC_Emergency::public_view(2) === null, 'bad blood type and name without phone: nothing to show');
EtelID_NFC_Emergency::set(3, array('on' => '1', 'notes' => str_repeat('a', 500)));
$v3 = EtelID_NFC_Emergency::public_view(3);
t($v3 && strlen($v3['notes']) === 200, 'notes cut to 200 characters');
$keys = array_keys(EtelID_NFC_Emergency::public_view(1));
t(!array_diff($keys, array('blood', 'notes', 'c_name', 'c_phone')), 'only the 4 allowed fields can ever leave');
t(EtelID_NFC_Emergency::public_view(4) === null, 'other member has nothing');
exit($bad ? 1 : 0);
