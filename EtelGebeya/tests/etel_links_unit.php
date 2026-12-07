<?php
// Etel systems status rows: pure logic + wiring. Run: php tests/etel_links_unit.php
$P = 0; $F = 0;
function t($c, $m) { global $P, $F; if ($c) { $P++; } else { $F++; echo "FAIL: $m\n"; } }
$d = dirname(__DIR__);
require $d . '/api/etel_links.php';
$r = eg_links_row('X', 'json', 200, '{"status":"ok"}', 120);  t($r['status'] === 'pass', 'healthy json passes');
$r = eg_links_row('X', 'json', 503, '{"status":"down"}', 120); t($r['status'] === 'fail' && strpos($r['msg'], 'down') !== false, 'down json fails');
$r = eg_links_row('X', 'json', 200, '<html>', 120);            t($r['status'] === 'fail', 'non-json answer fails');
$r = eg_links_row('X', 'http', 301, '', 100);                  t($r['status'] === 'pass', 'redirect counts as up');
$r = eg_links_row('X', 'http', 500, '', 100);                  t($r['status'] === 'fail', 'HTTP 500 fails');
$r = eg_links_row('X', 'http', 0, '', 0);                      t($r['status'] === 'warn', 'no answer warns');
$r = eg_links_row('X', 'http', 200, '', 4000);                 t($r['status'] === 'warn', 'slow answer warns');
$r = eg_links_row('X', 'json', 503, '{"status":"<script>"}', 1); t(strpos($r['msg'], '<') === false, 'remote text is cleaned');
$l = eg_links_list();
t(count($l) === 5, 'five systems listed');
foreach ($l as $x) { t(strpos($x[1], 'https://') === 0 && !preg_match('/[?@]/', $x[1]), 'fixed https address, no key: ' . $x[0]); }
$src = file_get_contents($d . '/api/etel_links.php');
t(!preg_match('/[^\x00-\x7F]/', $src) && strlen($src) < 30000, 'ASCII only and under 30KB');
t(strpos($src, 'CURLOPT_FOLLOWLOCATION => false') !== false, 'does not follow redirects');
$dg = file_get_contents($d . '/api/diagnostics.php');
t(strpos($dg, 'eg_links_checks()') !== false, 'diagnostics runs the Etel systems checks');
echo "passed $P, failed $F\n"; exit($F ? 1 : 0);
