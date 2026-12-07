<?php
// Etel Madeya admin: "Continue with EtelID" hand-off. Source checks (no server needed).  php EtelMadeya/tests/sso_unit.php
$root = dirname(__DIR__);
$pass = 0; $fails = array();
function t($name, $ok) { global $pass, $fails; if ($ok) $pass++; else $fails[] = $name; }
function src($p) { global $root; $s = @file_get_contents($root . '/' . $p); return $s === false ? '' : $s; }

$api = src('admin/api.php'); $fin = src('includes/admin_etelid_finish.php'); $br = src('includes/etelid_bridge.php');
$i = strpos($api, "case 'admin_etelid_sso':");
t('api: admin_etelid_sso is routed', $i !== false);
$blk = $i === false ? '' : substr($api, $i, 1500);
$j = strpos($blk, 'break;'); if ($j !== false) $blk = substr($blk, 0, $j);
t('sso case: reads only code and state', strpos($blk, "\$_POST['code']") !== false && strpos($blk, "\$_POST['state']") !== false && strpos($blk, 'password') === false);
t('sso case: checks code and state shape', strpos($blk, '[a-f0-9]{64}') !== false && strpos($blk, 'A-Za-z0-9_-') !== false);
t('sso case: is rate limited', strpos($blk, 'checkRateLimit(') !== false);
t('sso case: swaps the code on the server', strpos($blk, 'etelid_bridge_sso_redeem(') !== false);
t('sso case: finishes with the shared function', strpos($blk, 'madeya_admin_etelid_finish(') !== false);
$k = strpos($api, "case 'admin_etelid_login':");
$pw = $k === false ? '' : substr($api, $k, 4000);
$e = strpos($pw, 'break;'); if ($e !== false) $pw = substr($pw, 0, $e);
t('password sign-in: uses the same shared finish', strpos($pw, 'madeya_admin_etelid_finish(') !== false);
t('shared finish: admin role is still required', strpos($fin, "etelid_bridge_check_role('etel-madeya'") !== false && strpos($fin, "'admin'") !== false);
t('shared finish: session id renewed and admin set', strpos($fin, 'session_regenerate_id') !== false && strpos($fin, "\$_SESSION['admin_id']") !== false);
t('bridge: sso redeem calls service/sso_redeem with the app', strpos($br, 'function etelid_bridge_sso_redeem(') !== false && strpos($br, 'sso_redeem') !== false && strpos($br, "'madeya-admin'") !== false);
$js = src('assets/js/admin-sso.js'); $pg = src('admin/index.php');
t('script: ASCII only', !preg_match('/[^\x00-\x7F]/', $js));
t('script: random state in sessionStorage, compared before the server call', strpos($js, 'crypto.getRandomValues') !== false && strpos($js, 'sessionStorage.setItem(KEY') !== false && strpos($js, 'want !== g.state') !== false);
t('script: fragment wiped at once', strpos($js, 'history.replaceState') !== false);
t('script: sends only code and state', strpos($js, "fd.append('code'") !== false && strpos($js, "fd.append('state'") !== false && strpos($js, "fd.append('password'") === false && strpos($js, "fd.append('identifier'") === false);
t('script: app name madeya-admin', strpos($js, 'app=madeya-admin') !== false);
t('page: loads the script after the admin app', (int) strpos($pg, 'admin-sso.js') > (int) strpos($pg, 'admin-app-r14.js') && strpos($pg, 'admin-sso.js') !== false);
foreach (array('admin/api.php', 'includes/admin_etelid_finish.php', 'includes/etelid_bridge.php') as $f) {
    $lint = array(); $rc = 0; exec('php -l ' . escapeshellarg($root . '/' . $f) . ' 2>&1', $lint, $rc);
    t($f . ': PHP syntax ok', $rc === 0);
    if ($f === 'includes/admin_etelid_finish.php') t($f . ': ASCII and under 30KB', !preg_match('/[^\x00-\x7F]/', src($f)) && strlen(src($f)) < 30000);
}
echo $fails ? implode("\n", $fails) . "\n" . count($fails) . " FAILED\n" : "ALL PASS\n" . $pass . " checks passed\n";
exit($fails ? 1 : 0);
