<?php
/* Unit test for Premium step M3: the dead old member screens are deleted from portal.php.
 * Run: php EtelId/tests/premium_m3_unit.php
 * After M1 and M2 every member tool has a premium home. M3 removes the old duplicates (old 3D card, personal details,
 * identity numbers + QR, recent activity, member tiles) and the code only they used. Admin and staff tools stay (A1 to A3). */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m, $x = '') { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . ($c || $x === '' ? '' : " [$x]") . "\n"; if (!$c) $bad++; }
$root = realpath(dirname($_SERVER['SCRIPT_FILENAME']) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
$portal = rd("$root/templates/portal.php"); $myc = rd("$root/templates/portal/mycard.php"); $sec = rd("$root/templates/portal/security.php");
$prof = rd("$root/templates/portal/profile.php"); $home = rd("$root/templates/portal/home.php");
/* 1. gone */
foreach (array('Your Etel-ID Card', 'Personal Details', 'Identity Numbers', 'p-card-3d', 'p-qr-wrap', 'p-act-item', 'p-id-fields', 'p-detail-lbl', 'flipCard', 'pCopy', 'Premium 3D tilt', 'class="p-action"', 'Print Card', 'Verify Page', 'Edit Profile', 'Driver App', 'Rider App', 'Customer App') as $s) t(strpos($portal, $s) === false, "portal.php no longer has: $s");
foreach (array('$qr_img', 'EtelID_QR::img', 'EtelID_DB::get_log', 'EtelID_DB::get_companies', '$status_color') as $s) t(strpos($portal, $s) === false, "portal.php no longer computes: $s (unused work on every page load)");
$sizeNow = filesize("$root/templates/portal.php");
t($sizeNow < 145332 - 15000, 'portal.php is at least 15 KB smaller than before (145,332): ' . $sizeNow);
/* 2. every deleted thing has a premium home */
t(strpos($myc, 'eidFlip()') !== false && strpos($myc, '$print_url') !== false && strpos($myc, '$verify_url') !== false && strpos($myc, "eidQrOpen()") !== false, 'Card page: flip, QR, print, verify');
t(strpos($myc, 'qr_scan_count') !== false && strpos($myc, 'data-no-i18n') !== false, 'Card page now shows how many times the QR was scanned (the one number only the old Identity Numbers box had)');
t(strpos($sec, 'EtelID_DB::get_log') !== false && strpos($sec, 'Recent activity') !== false, 'Security page: recent activity (same log)');
t(strpos($sec, 'eidChangePw()') !== false && strpos($sec, 'openTwoFaModal(event)') !== false && strpos($sec, 'openBioRegisterModal(event)') !== false, 'Security page: password, two-step, Face/fingerprint');
t(strpos($prof, 'EtelID_Privacy::rows()') !== false && strpos($prof, "home_url( '/profile/' )") !== false, 'Profile page: your details with who can see them, and Edit my details');
t(strpos($home, '$driver_app_url') !== false && strpos($home, '$rider_app_url') !== false && strpos($home, '$customer_app_url') !== false && strpos($home, '$more_apps') !== false, 'Home page: the app tiles');
/* the variables the partials still need are still set */
foreach (array('$verify_url', '$print_url', '$driver_app_url', '$rider_app_url', '$customer_app_url', '$more_apps', '$init', '$days_left', '$expiry_warn', '$nonce', '$ajax', '$org_name') as $v) t(strpos($portal, $v . ' ') !== false || strpos($portal, $v . '=') !== false, "portal.php still sets $v for the premium pages");
/* 3. More tools only for admin and staff */
t(strpos($portal, 'eid-more') === false && strpos($portal, 'templates/portal/admin.php') !== false, 'no "More tools" any more: admin and staff use the Admin tools page (A1), members see neither');
foreach (array('openFaydaModal', 'openMembersModal', 'openNfcModal', 'openUpdaterModal', 'openBrandingModal', 'openResetPwModal', 'openCompanyRolesModal', 'openBiometricCenterModal', 'openEidDiag', 'openPlatformLogosModal') as $a) t(strpos($portal . rd("$root/public/js/portal-main.js") . rd("$root/templates/portal/admin.php") . rd("$root/public/js/portal-updater.js") . rd("$root/public/js/portal-fayda.js") . rd("$root/public/js/portal-diag.js"), $a) !== false, "admin tool still there: $a");
/* 4. what other files rely on is intact */
t(strpos($portal, 'var _P = {') !== false && strpos($portal, 'async function _eidPanel(') !== false && strpos($portal, 'function doSignOut') !== false, '_P, _eidPanel and doSignOut are still defined');
t(strpos(rd("$root/public/js/portal-card.js"), 'eidFlip') !== false, 'the premium card flip (portal-card.js) is untouched');
/* 5. nothing public changed */
foreach (array('class-etelid-card.php', 'class-etelid-privacy.php', 'class-etelid-service-api.php', 'class-etelid-nfc-emergency.php', 'class-etelid-nfc-owner.php') as $f) t(is_file("$root/includes/$f"), "$f exists, not part of M3");
t(strpos(rd("$root/templates/verify.php"), 'm3') === false, 'the public verify page is not touched by M3');
exit($bad ? 1 : 0);
