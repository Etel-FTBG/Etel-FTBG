<?php
/* Unit test: the "Etel Pay is locked" message is hidden while the admin has Etel Pay marked "coming soon". It is only a message: the lock itself is untouched.   php EtelId/tests/pay_banner_unit.php */
$bad = 0; $total = 0;
function t($c, $m) { global $bad, $total; $total++; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = realpath(dirname(__FILE__) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
$p = rd("$root/templates/portal.php");
t(strpos($p, "\$etelid_pay_soon = in_array( 'pay', array_map( 'trim', explode( ',', (string) get_option( 'etelid_apps_soon', '' ) ) ), true );") !== false, 'Etel Pay "coming soon" is read from the same admin setting as the Home tiles (etelid_apps_soon)');
t(strpos($p, 'if ( $etelid_kyc_level < 2 && ! $etelid_must_change && ! $etelid_pay_soon ): ?>') !== false, 'the "Etel Pay is locked" banner needs: second verification not done, no forced password change, and Pay NOT coming soon');
/* evaluate the same condition */
$cond = function ($kyc, $must, $soon) { $pay = in_array('pay', array_map('trim', explode(',', $soon)), true); return $kyc < 2 && !$must && !$pay; };
t($cond(1, false, '') === true && $cond(0, false, 'ride,gebeya') === true, 'Pay is live (not in the coming-soon list): the banner shows, as before');
t($cond(1, false, 'pay') === false && $cond(1, false, 'ride, pay ,gebeya') === false, 'Pay is coming soon (also in a longer list with spaces): the banner is hidden');
t($cond(2, false, '') === false && $cond(1, true, '') === false, 'verified members, and members who must change their password first, still never see it');
$a = strpos($p, 'id="etelid-pass2-banner"'); $b = strpos($p, '<?php endif; ?>', $a);
$banner = substr($p, $a, $b - $a);
t(strpos($banner, 'update_member') === false && strpos($banner, 'kyc_level') === false && strpos($banner, '/verify-pass2/') !== false, 'the banner is only a message and a link to the verification page: it changes no data');
$svc = rd("$root/includes/class-etelid-service-api.php") . rd("$root/includes/class-etelid-pass2.php");
t(strpos($svc, 'kyc_level') !== false, 'the Etel Pay lock itself (kyc_level, checked where the service answers) is still there and untouched');
t(is_file("$root/templates/verify-pass2.php"), 'the second verification page still exists: a member can still finish it');
exit($bad ? 1 : 0);
