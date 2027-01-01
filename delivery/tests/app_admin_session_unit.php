<?php
// Run: php delivery/tests/app_admin_session_unit.php. The ETEL app (after a fingerprint) gets a separate Admin sign-in for its Admin page.
define('APP_VER', 't');
$lib = __DIR__ . '/../api/lib/app_admin_session.php';
if (!is_file($lib)) { echo "FAIL app_admin_session.php does not exist\n"; exit(1); }
require $lib;
$fails = 0;
function check($n, $c) { global $fails; echo ($c ? '  PASS  ' : '  FAIL  ') . $n . "\n"; if (!$c) $fails++; }
$marked = array(); $made = 0;
$d = function ($used, $mfa, $first = 'NEW') use (&$marked, &$made) {
    return array('used' => function ($t) use ($used) { return $used; }, 'mfa' => function ($t) use ($mfa) { return $mfa; },
        'mark' => function ($t) use (&$marked) { $marked[] = $t; }, 'make' => function () use (&$made, $first) { $made++; return $made === 1 ? $first : $first . $made; });
};
$admin = array('id' => 1, 'role' => 'admin', 'name' => 'A', 'phone' => '09', 'staff_role' => null);
$r = etel_app_admin_session($admin, 'APP', $d(false, false));
check('an admin gets a new, different sign-in', $r['ok'] && $r['token'] === 'NEW' && $r['user']['role'] === 'admin' && array_key_exists('staff_role', $r['user']));
check('no two-step mark is invented', $marked === array());
$made = 0; etel_app_admin_session($admin, 'APP', $d(false, true));
check('a two-step app sign-in stays two-step', $marked === array('NEW'));
$made = 0; check('not for other accounts', !etel_app_admin_session(array('role' => 'courier') + $admin, 'APP', $d(false, false))['ok']);
$made = 0; check('a web page sign-in (it has reported use) can not make new ones', !etel_app_admin_session($admin, 'WEB', $d(true, false))['ok'] && $made === 0);
$made = 0; $r = etel_app_admin_session($admin, 'APP', $d(false, false, 'APP'));
check('never the same string as the app sign-in (it would end the app sign-in)', $r['ok'] && $r['token'] !== 'APP');
$boot = file_get_contents(__DIR__ . '/../api/boot.php');
check('the action is routed', strpos($boot, "case 'admin_app_session'") !== false);
check('and answered', strpos(file_get_contents(__DIR__ . '/../api/controllers/SessionController.php'), "case 'admin_app_session'") !== false);
echo $fails ? "$fails FAILED\n" : "ALL PASS\n";
exit($fails ? 1 : 0);
