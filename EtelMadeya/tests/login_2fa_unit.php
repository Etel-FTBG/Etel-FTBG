<?php
// Etel Madeya: two-step sign-in (authenticator code) is passed to EtelID and the "requires_2fa" answer reaches the page.
// Source checks (no server needed).  php EtelMadeya/tests/login_2fa_unit.php
$root = dirname(__DIR__);
$pass = 0; $fails = array();
function t($name, $ok) { global $pass, $fails; if ($ok) $pass++; else $fails[] = $name; }
function src($p) { global $root; $s = @file_get_contents($root . '/' . $p); return $s === false ? '' : $s; }

$bridge = src('includes/etelid_bridge.php');
t('bridge: authenticate takes a code', (bool) preg_match('/function etelid_bridge_authenticate\(\$identifier, \$password, \$totpCode = \'\'\)/', $bridge));
t('bridge: the code is sent to EtelID as totp_code', strpos($bridge, "'totp_code'") !== false && strpos($bridge, '(string) $totpCode') !== false);
t('bridge: requires_2fa is returned to the caller', strpos($bridge, "\$svc['data']['requires_2fa']") !== false && strpos($bridge, "\$res['requires_2fa'] = true") !== false);

$admin = src('admin/api.php'); $api = src('api/index.php');
t('admin api: passes the code', strpos($admin, "etelid_bridge_authenticate(\$identifier, \$password, \$totp)") !== false && strpos($admin, "\$_POST['totp_code']") !== false);
t('admin api: answers requires_2fa', strpos($admin, "'requires_2fa' => !empty(\$auth['requires_2fa'])") !== false);
t('controller + driver api: both pass the code', substr_count($api, "etelid_bridge_authenticate(\$identifier, \$password, \$totp)") === 2);
t('controller + driver api: both answer requires_2fa', substr_count($api, "'requires_2fa' => !empty(\$auth['requires_2fa'])") === 2);
t('no call is left without the code', substr_count($admin . $api, 'etelid_bridge_authenticate(') === 3);

foreach (array('admin/index.php' => 'admin-app-r14.js', 'controller.php' => 'controller-app-r15.js') as $page => $js) {
    $h = src($page);
    t($page . ': has the hidden code box', strpos($h, 'id="etelidCodeRow" style="display:none"') !== false && strpos($h, 'id="etelidCode"') !== false);
    t($page . ': loads the new script name', strpos($h, $js) !== false);
    $j = src('assets/js/' . $js);
    t($js . ': sends totp_code', strpos($j, "formData.append('totp_code'") !== false);
    t($js . ': shows the box on requires_2fa', strpos($j, 'data.requires_2fa') !== false && strpos($j, "codeRow.style.display = ''") !== false);
}
$acc = src('assets/js/madeya-access.js');
t('driver sign-in: has the code box and sends totp_code', strpos($acc, 'madLcodeRow') !== false && strpos($acc, "fd.append('totp_code'") !== false && strpos($acc, 'd.requires_2fa') !== false);
t('driver page loads the new script version', (bool) preg_match('/madeya-access\.js\?v=([2-9]|\d\d)/', src('index.php')));
foreach (array('includes/etelid_bridge.php', 'admin/api.php', 'api/index.php') as $f) {
    $lint = array(); $rc = 0; exec('php -l ' . escapeshellarg($root . '/' . $f) . ' 2>&1', $lint, $rc);
    t($f . ': PHP syntax ok', $rc === 0);
}
echo $fails ? implode("\n", $fails) . "\n" . count($fails) . " FAILED\n" : "ALL PASS\n" . $pass . " checks passed\n";
exit($fails ? 1 : 0);
