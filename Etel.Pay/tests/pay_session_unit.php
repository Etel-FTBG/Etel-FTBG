<?php
/**
 * ETEL Pay: an old sign-in must lead to the Sign in page.
 *   php Etel.Pay/tests/pay_session_unit.php
 * Checks that the words the server uses for an ended session are the words the pages react to.
 */
$W = __DIR__ . '/../wallet';
$fails = 0;
function check($name, $cond) { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . "\n"; if (!$cond) $fails++; }
$api = (string)file_get_contents($W . '/js/api.js');
$server = (string)file_get_contents($W . '/api/v2_verify.php') . (string)file_get_contents($W . '/api/ep_r3.php');
preg_match('#/\^(Session expired)/#', $api, $m);
check('the pages react to "Session expired" with a 401', !empty($m[1]) && strpos($api, '401') !== false);
preg_match_all("/ep_err\('(Session expired[^']*)', 401\)/", $server, $s);
check('the server says it in the ways the pages know', count($s[1]) >= 2);
check('a wrong password does not sign anyone out (only that sentence does)', !empty($m[1]) && strpos($api, 'r.status === 401') !== false);
preg_match_all('#js/api\.js\?v=([\d.]+)#', implode('', array_map('file_get_contents', glob($W . '/*.html'))), $v);
check('every page asks for the new api.js', $v[1] && count(array_unique($v[1])) === 1 && (float)$v[1][0] >= 5);
check('service worker cache is newer than v38', preg_match('/etelpay-v(\d+)/', (string)file_get_contents($W . '/sw.js'), $c) && (int)$c[1] > 38);
echo $fails ? "FAILED: $fails\n" : "ALL PASSED\n";
exit($fails ? 1 : 0);
