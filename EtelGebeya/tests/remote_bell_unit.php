<?php
// Shared bell (Super Admin): logic + wiring. Run: php tests/remote_bell_unit.php
$P = 0; $F = 0;
function t($c, $m) { global $P, $F; if ($c) { $P++; } else { $F++; echo "FAIL: $m\n"; } }
$d = dirname(__DIR__); $root = dirname($d);
require $d . '/api/etel_remote_bell.php';
$rows = array(array('key' => 'sos', 'label' => 'Open SOS alerts', 'count' => 2, 'tone' => 'red'),
              array('key' => 'sg_pending', 'label' => 'Businesses waiting', 'count' => 1, 'tone' => 'amber'),
              array('key' => 'zero', 'label' => 'None', 'count' => 0), array('bad' => 1), 'junk');
$it = eg_remote_to_items('ride', 'Delivery and Ride', 'https://ride.etel.et/admin', $rows);
t(count($it) === 2, 'only real rows with a count become items');
t($it[0]['key'] === 'ride_sos' && $it[0]['level'] === 'critical', 'red is critical and key has the system prefix');
t($it[1]['level'] === 'normal' && strpos($it[1]['text'], 'Delivery and Ride: 1 businesses waiting') === 0, 'text names the system');
t(eg_remote_to_items('ride', 'X', 'u', null) === array(), 'bad answer gives no items');
$x = eg_remote_to_items('ride', 'X', 'u', array(array('key' => 'A<b>', 'label' => '<script>x</script>', 'count' => 1)));
t(strpos($x[0]['key'], '<') === false && strpos($x[0]['text'], '<') === false, 'remote text is cleaned');
$cache = sys_get_temp_dir() . '/eg_rb_test_' . getmypid() . '.json'; @unlink($cache); $calls = 0;
$fetch = function ($u) use (&$calls, $rows) { $calls++; return $rows; };
$a = eg_remote_items($fetch, $cache, 60); $b = eg_remote_items($fetch, $cache, 60);
t(count($a) === 2 && count($b) === 2 && $calls === 1, 'second call within 60 seconds uses the cache');
@unlink($cache);
$n = eg_remote_items(function ($u) { return null; }, $cache, 60);
t($n === array(), 'a system that does not answer adds nothing'); @unlink($cache);
t(eg_remote_fetch('https://example.invalid/', '') === null && eg_remote_fetch('https://example.invalid/', 'CHANGE_ME') === null, 'no key configured means no call');
$src = file_get_contents($d . '/api/etel_remote_bell.php');
t(strpos($src, 'CURLOPT_FOLLOWLOCATION => false') !== false && strpos($src, 'X-Etel-Service-Key') !== false, 'key goes in a header, no redirects');
t(strpos($src, '?key=') === false && strpos($src, '&key=') === false, 'key is never put in the address');
t(!preg_match('/[^\x00-\x7F]/', $src) && strlen($src) < 30000, 'ASCII only, under 30KB');
$nf = file_get_contents($d . '/api/notifications.php');
t(strpos($nf, 'if ($isOwner) {') !== false && strpos($nf, 'eg_remote_items()') !== false, 'bell adds other systems for the Super Admin only');
$js = file_get_contents($d . '/admin-notifications.js');
t(strpos($js, "/^https:\\/\\//.test(url)") !== false && strpos($js, 'noopener') !== false, 'outside links open only as https in a new tab');
$ctl = file_get_contents($root . '/delivery/api/controllers/ServiceAttentionController.php');
t(strpos($ctl, 'hash_equals') !== false && strpos($ctl, "HTTP_X_ETEL_SERVICE_KEY") !== false, 'Delivery checks the service key in constant time');
t(strpos($ctl, '$_GET') === false, 'Delivery does not accept the key in the address');
t(!preg_match('/\b(INSERT|UPDATE|DELETE|ALTER|DROP)\b/', $ctl), 'Delivery endpoint is read only');
t(!preg_match('/SELECT[^"]*(phone|full_name|address|email)/i', $ctl), 'Delivery returns counts only, no personal columns');
t(!preg_match('/[^\x00-\x7F]/', $ctl), 'Delivery file is ASCII only');
$boot = file_get_contents($root . '/delivery/api/boot.php');
t(strpos($boot, "case 'service_attention':") !== false, 'Delivery routes service_attention');
$wr = preg_match("/define\('ETEL_WRITE_ACTIONS'.*?\)\);/s", $boot, $m) ? $m[0] : '';
t($wr !== '' && strpos($wr, 'service_attention') === false, 'service_attention is a read action');
t(preg_match('/admin-notifications\.js\?v=([2-9]|\d\d)/', file_get_contents($d . '/admin.html')) === 1, 'admin.html cache number was raised');
echo "passed $P, failed $F\n"; exit($F ? 1 : 0);
