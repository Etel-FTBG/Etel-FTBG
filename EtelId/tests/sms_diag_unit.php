<?php
/* Unit test: when an SMS code cannot be sent, the reason is captured (never the key, the number or the text) and only an admin sees it.   php EtelId/tests/sms_diag_unit.php */
define('ABSPATH', '/tmp/x/'); define('ETELID_SMSET_API_KEY', 'SECRETKEY1234567890abcdef');
$bad = 0; $total = 0;
function t($c, $m) { global $bad, $total; $total++; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = realpath(dirname(__FILE__) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
class WP_Error { function __construct($c = '', $m = '') { $this->m = $m; } function get_error_message() { return $this->m; } }
function is_wp_error($x) { return $x instanceof WP_Error; }
function wp_json_encode($x) { return json_encode($x); }
function wp_remote_retrieve_response_code($r) { return $r['code']; } function wp_remote_retrieve_body($r) { return $r['body']; }
function add_action() {} function get_option($k, $d = false) { return $d; }
$GLOBALS['resp'] = null; $GLOBALS['sent'] = array();
function wp_remote_post($url, $args) { $GLOBALS['sent'][] = array($url, $args); return $GLOBALS['resp']; }
require "$root/includes/class-etelid-password-reset.php";
$R = 'EtelID_Password_Reset';
$m = (object) array('phone' => '0911234567');
$GLOBALS['resp'] = array('code' => 200, 'body' => '{"success":true,"id":5}');
t($R::send_via_sms($m, '123456', 'phone verification code', 10) === true && $R::last_sms_error() === '', 'success: sent, and no error is left over');
$GLOBALS['resp'] = array('code' => 401, 'body' => '{"message":"Invalid API key"}');
t($R::send_via_sms($m, '123456') === false && $R::last_sms_error() === 'SMS Ethiopia answered HTTP 401: Invalid API key', 'a wrong key: "SMS Ethiopia answered HTTP 401: Invalid API key"');
$GLOBALS['resp'] = array('code' => 200, 'body' => '{"success":false,"message":"Insufficient credit"}');
t($R::send_via_sms($m, '123456') === false && strpos($R::last_sms_error(), 'Insufficient credit') !== false, 'HTTP 200 but success false (no credit): the provider words are kept');
$GLOBALS['resp'] = array('code' => 422, 'body' => '{"error":"Invalid msisdn 251911234567 for sender"}');
$R::send_via_sms($m, '123456');
t(strpos($R::last_sms_error(), '251911234567') === false && strpos($R::last_sms_error(), '#') !== false, 'a phone number the provider repeats back is hidden (digits runs of 6+ become #)');
$GLOBALS['resp'] = new WP_Error('http', 'cURL error 28: Operation timed out');
t($R::send_via_sms($m, '123456') === false && strpos($R::last_sms_error(), 'could not be reached') !== false && strpos($R::last_sms_error(), 'timed out') !== false, 'the server cannot reach SMS Ethiopia: says so, with the network reason');
$GLOBALS['resp'] = array('code' => 502, 'body' => '<html><h1>Bad gateway</h1></html>');
$R::send_via_sms($m, '123456');
t(strpos($R::last_sms_error(), 'HTTP 502') !== false && strpos($R::last_sms_error(), '<') === false, 'an HTML error page is reduced to its text');
t($R::send_via_sms((object) array('phone' => '12345'), '123456') === false && strpos($R::last_sms_error(), 'not a valid Ethiopian number') !== false, 'a bad phone number is named as the problem (no request is sent)');
t($R::send_via_sms((object) array('phone' => ''), '123456') === false && strpos($R::last_sms_error(), 'no phone number') !== false, 'no phone number: named');
$all = ''; foreach (array(401 => '{"message":"Invalid API key"}', 500 => 'oops SECRETKEY1234567890abcdef') as $c => $b) { $GLOBALS['resp'] = array('code' => $c, 'body' => $b); $R::send_via_sms($m, '654321'); $all .= $R::last_sms_error() . ' '; }
t(strpos($all, '654321') === false && strpos($all, '0911234567') === false, 'the code and the phone number never appear in the reason');
t(count($GLOBALS['sent']) >= 1 && isset($GLOBALS['sent'][0][1]['headers']['KEY']), 'the request is still sent exactly as before (KEY header)');
$pv = rd("$root/includes/class-etelid-phone-verify.php");
t(strpos($pv, 'EtelID_Auth::is_site_admin( $member )') !== false && strpos($pv, "' Admin note: ' . \$why") !== false, 'only a SITE ADMIN gets the reason in the answer; everybody else gets the plain sentence');
t(strpos($pv, "'phone_verify_send_failed', 'Verification code could not be sent by ' . \$choice . ( '' !== \$why") !== false, 'the reason is written to the audit log');
t(strpos(rd("$root/includes/class-etelid-password-reset.php"), 'ETELID_SMSET_API_KEY') !== false && !preg_match('/last_sms_error\s*=[^;]*\$key/', rd("$root/includes/class-etelid-password-reset.php")), 'the key is never put in the reason');
exit($bad ? 1 : 0);
