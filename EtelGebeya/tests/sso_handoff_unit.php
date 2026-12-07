<?php
// Gebeya side of "Continue with EtelID": wiring and safety rules. Run: php tests/sso_handoff_unit.php
$P = 0; $F = 0;
function t($c, $m) { global $P, $F; if ($c) { $P++; } else { $F++; echo "FAIL: $m\n"; } }
$d = dirname(__DIR__);
$adm = file_get_contents($d . '/api/admin.php');
$fin = file_get_contents($d . '/api/etelid_login_finish.php');
$brg = file_get_contents($d . '/api/etelid_service_bridge.php');
$js  = file_get_contents($d . '/admin-sso.js');
$html = file_get_contents($d . '/admin.html');
// the sign-in rules live in ONE function used by both ways in
t(strpos($fin, 'function eg_finish_etelid_login(array $member)') !== false, 'shared sign-in finish function exists');
t(substr_count($adm, 'eg_finish_etelid_login($member)') === 2, 'password sign-in and hand-off both use it');
t(strpos($fin, 'eg_etelid_check_role') !== false && strpos($fin, 'eg_staff_is_demo') !== false, 'the CURRENT Etel Group role is checked and demo accounts are never reached through EtelID');
t(strpos($fin, 'is_etelgroup_managed') !== false && strpos($fin, 'gebeya_admin_sessions') !== false, 'role sync and the 30 day session are unchanged');
t(strpos($adm, 'INSERT INTO gebeya_admin_sessions') === false, 'admin.php no longer makes sessions by itself');
// the hand-off case
$i = strpos($adm, "case 'admin_etelid_sso_redeem'"); $j = strpos($adm, "case 'nonce_login'", $i);
$case = $i !== false && $j !== false ? substr($adm, $i, $j - $i) : '';
t($case !== '', 'hand-off case exists');
t(strpos($case, "'password'") === false && strpos($case, 'identifier') === false, 'hand-off takes no password and no identifier');
t(strpos($case, '[a-f0-9]{64}') !== false && strpos($case, '[A-Za-z0-9_-]{16,64}') !== false, 'code and state shape are checked before EtelID is called');
t(strpos($case, 'eg_etelid_sso_redeem') !== false && strpos($case, 'eg_finish_etelid_login') !== false, 'code is swapped by the server, then the normal checks run');
t(strpos($brg, "service/sso_redeem") !== false && strpos($brg, "'app' => 'gebeya'") !== false && strpos($brg, 'profile_limited') !== false, 'bridge calls sso_redeem as gebeya and keeps the Ride-only refusal');
t(strpos($brg, 'X-Etel-Service-Key') !== false, 'service key goes in a header');
// the browser side
t(strpos($js, 'crypto.getRandomValues') !== false && strpos($js, 'sessionStorage') !== false, 'state is random and kept only in this tab');
t(strpos($js, 'history.replaceState') !== false, 'code is removed from the address bar');
t(strpos($js, 'https://id.etel.et/wp-json/etelid/v1/sso/start') !== false, 'goes to the EtelID start address');
t(!preg_match('/etelid-password|password\s*:|\.value/', $js), 'the hand-off script never reads or sends a password');
t(strpos($html, 'admin-sso.js?v=') !== false, 'admin.html loads the hand-off script with a cache number');
foreach (array('admin-sso.js' => $js, 'api/etelid_login_finish.php' => $fin) as $n => $src) {
    t(!preg_match('/[^\x00-\x7F]/', $src) && strlen($src) < 30000, "$n is ASCII only and under 30KB");
}
echo "passed $P, failed $F\n"; exit($F ? 1 : 0);
