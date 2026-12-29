<?php
/**
 * ETEL Pay: Me and Verify ID in the new look. Page checks.
 *   php Etel.Pay/tests/pay_me_unit.php
 */
$W = __DIR__ . '/../wallet';
$fails = 0;
function check($name, $cond) { global $fails; echo ($cond ? '  PASS  ' : '  FAIL  ') . $name . "\n"; if (!$cond) $fails++; }
function src($f) { global $W; return is_file("$W/$f") ? (string)file_get_contents("$W/$f") : ''; }
foreach (array('profile' => 'js/me.js', 'kyc' => 'js/verify.js') as $p => $own) {
    $h = src("$p.html"); $j = src($own);
    check("$p: new style base, not the old ones", strpos($h, 'css/ep-base.css') !== false && !preg_match('#css/(pay\.css|pay-theme|pay-desktop|pay-polish|etel-design)#', $h));
    check("$p: no inline scripts, nothing from other sites, no floating helpers", strpos($h, $own) !== false && !preg_match('#<script(?![^>]*src=)[^>]*>#', $h) && !preg_match('#(src)="https?://#', $h) && strpos($h, 'etel-help-fab') === false && strpos($h, 'etel-ai-widget') === false);
    check("$p: server words are never written as HTML", $j !== '' && strpos($j, 'innerHTML') === false);
    check("$p: files stay small", $j !== '' && strlen($j) < 30000 && strlen($h) < 30000);
}
$me = src('js/me.js'); $ky = src('js/verify.js'); $api = implode('', array_map('file_get_contents', glob("$W/api/ep_r*.php")));
preg_match_all("/EP_API\.call\('([a-z_]+)'/", $me . $ky, $m);
$missing = array_values(array_filter($m[1], function ($a) use ($api) { return strpos($api, "case '$a'") === false; }));
check('every server action the two pages call exists' . ($missing ? ' (missing: ' . implode(', ', $missing) . ')' : ''), $m[1] && !$missing && strpos($me, 'uploadAvatar') !== false);
check('no claim that all limits are unlocked', $ky !== '' && stripos($ky . src('kyc.html'), 'limits are unlocked') === false && stripos($ky . src('kyc.html'), 'full limits') === false);
check('the pages move no money', $me !== '' && !preg_match('/etel_pay_send|qr_process|paylink_pay|topup_|ep_change_pin/', $me . $ky));
$sw = src('sw.js');
check('service worker knows the new files', preg_match('/etelpay-v(\d+)/', $sw, $v) && (int)$v[1] >= 44 && strpos($sw, 'me.js') !== false && strpos($sw, 'verify.js') !== false);
echo $fails ? "FAILED: $fails\n" : "ALL PASSED\n";
exit($fails ? 1 : 0);
