<?php
/* Unit test for Premium step I2 (premium card component + Home). Run: php EtelId/tests/premium_i2_unit.php
 * Checks: the card component (front + back), what it shows to the OWNER and what a PUBLIC context may show
 * (never more than a name, photo, id, status, valid-to), the security score from real states, the Home page
 * markup, reduced motion, sizes, and that no old tool was lost from the portal. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m, $x = '') { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . ($c || $x === '' ? '' : " [$x]") . "\n"; if (!$c) $bad++; }
$root = dirname(__DIR__);
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }

/* WordPress stubs */
function esc_html($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function esc_attr($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function esc_url($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function get_option($k, $d = false) { return $d; }
define('ETELID_URL', 'https://x/p/'); define('ETELID_PATH', $root . '/');
class EtelID_QR { static function src($id, $size = 160, $c = '', $b = '', $m = 4) { return 'https://x/qr/' . $id . '.png'; } static function verify_url($id) { return 'https://x/verify/' . $id; } }

$cp = "$root/includes/class-etelid-card.php"; $sp = "$root/includes/class-etelid-score.php";
t(is_file($cp) && is_file($sp), 'card and score classes exist');
$member = (object) array('id' => 7, 'etel_id' => 'EG-2026-00007', 'full_name' => 'Hana <b>Bekele</b>', 'full_name_am' => '', 'photo_url' => 'https://x/hana.jpg', 'status' => 'active',
    'expiry_date' => '2031-11-05', 'issue_date' => '2026-11-02', 'dob' => '1998-04-12', 'serial_number' => '4532007', 'tier' => 'standard', 'phone' => '+251911223344', 'email' => 'h@x.et', 'blood_type' => 'O+', 'sex' => 'Female', 'fin' => '1234567890123456', 'nationality' => 'Ethiopian', 'zone' => 'Hawassa');
if (is_file($cp) && is_file($sp)) {
    require "$root/includes/class-etelid-barcode.php"; require "$root/includes/class-etelid-ui.php"; require $cp; require $sp;
    $front = EtelID_Card::render($member, 'front', 'owner');
    $back  = EtelID_Card::render($member, 'back', 'owner');
    t(strpos($front, 'eid-card') !== false && strpos($front, 'eid-card-front') !== false, 'front renders');
    t(strpos($front, 'EG-2026-00007') !== false, 'front shows the Etel-ID');
    t(strpos($front, '<b>Bekele') === false && strpos($front, '&lt;b&gt;Bekele') !== false, 'name is escaped');
    t(strpos($front, 'https://x/hana.jpg') !== false, 'front shows the real photo');
    t(strpos($front, 'https://x/qr/EG-2026-00007.png') !== false, 'front has the QR');
    foreach (array('eid-card-guil', 'eid-card-wm', 'eid-card-holo', 'eid-card-shine', 'eid-card-chip', 'eid-card-flag', 'eid-card-qr-e') as $c) t(strpos($front, $c) !== false, "front has $c (card art)");
    t(substr_count($front, 'etel-master-coin') >= 2, 'coin in the header and as the watermark');
    t(strpos($front, 'Verified') !== false && strpos($front, '11/2031') !== false, 'front says Verified and Valid to 11/2031');
    $inact = clone $member; $inact->status = 'suspended';
    t(strpos(EtelID_Card::render($inact, 'front', 'owner'), 'Verified') === false, 'a suspended card does not say Verified');
    $nophoto = clone $member; $nophoto->photo_url = '';
    t(strpos(EtelID_Card::render($nophoto, 'front', 'owner'), 'eid-card-init') !== false, 'no photo: initials');
    t(strpos($back, '12 Apr 1998') !== false && strpos($back, '02 Nov 2026') !== false, 'back (owner) shows date of birth and issued date');
    t(strpos($back, '4532') !== false && strpos($back, 'Member') !== false || strpos($back, 'Standard') !== false, 'back (owner) shows card number and tier');
    t(strpos($back, 'data:image/svg+xml') !== false, 'back has the barcode');
    t(strpos($back, 'If found') !== false, 'back says if found, return it');
    /* PUBLIC context: never more than name, photo, id, status, valid-to */
    $pf = EtelID_Card::render($member, 'front', 'public'); $pb = EtelID_Card::render($member, 'back', 'public');
    foreach (array('12 Apr 1998', '1998', '4532007', '4532', '+251911223344', 'h@x.et', 'O+', '1234567890123456', 'Ethiopian', 'Female') as $secret)
        t(strpos($pf . $pb, $secret) === false, "public card never shows: $secret");
    t(strpos($pf, 'EG-2026-00007') !== false && strpos($pf, 'Hana') !== false, 'public card still shows name and id');
    $keys = array_keys(EtelID_Card::data($member, 'public'));
    t(!array_diff($keys, array('name', 'name_am', 'etel_id', 'photo', 'initials', 'verified', 'valid_to', 'org', 'qr', 'context', 'issued', 'card_no', 'tier', 'dob')) && !in_array('dob', $keys, true) && !in_array('card_no', $keys, true) && !in_array('issued', $keys, true), 'public data has no dob, issued or card number', implode(',', $keys));
    t(EtelID_Card::render($member, 'front', 'anything-else') === $pf, 'an unknown context is treated as public (hides more)');
    /* score */
    $s = EtelID_Score::compute(array('password' => true, 'phone' => true, 'twofa' => false, 'passkey' => false));
    t($s['score'] === 60 && $s['next'] === 'twofa', 'password + phone = 60%, next step two-step', json_encode($s));
    $s = EtelID_Score::compute(array('password' => true, 'phone' => false, 'twofa' => false, 'passkey' => false));
    t($s['score'] === 40 && $s['next'] === 'phone', 'phone not verified: 40%, next step verify phone');
    $s = EtelID_Score::compute(array('password' => true, 'phone' => true, 'twofa' => true, 'passkey' => false));
    t($s['score'] === 90 && $s['next'] === 'passkey', 'two-step on: 90%, next step passkey');
    $s = EtelID_Score::compute(array('password' => true, 'phone' => true, 'twofa' => true, 'passkey' => true));
    t($s['score'] === 100 && $s['next'] === '', '100% and nothing left to do');
    $s = EtelID_Score::compute(array());
    t($s['score'] === 0, 'unknown states count as not done (never a flattering guess)');
}

/* --- Home page markup --- */
$home = rd("$root/templates/portal/home.php");
$portal = rd("$root/templates/portal.php");
t($home !== '' && strpos($portal, "templates/portal/home.php") !== false, 'portal.php includes the new Home partial');
foreach (array('eid-home', 'eid-home-card', 'eid-home-actions', 'eid-home-score', 'eid-home-apps', 'eid-home-nfc', 'eid-home-tabs') as $c) t(strpos($home, $c) !== false, "home has $c");
t(strpos($home, 'EtelID_Card::render') !== false, 'home uses the one card component');
t(strpos($home, 'EtelID_Score') !== false, 'home uses the real score');
t(strpos($home, 'openTwoFaModal') !== false, 'the score button opens the existing two-step set-up');
t(preg_match('/[^\x00-\x7F]/', $home) === 0, 'home.php is ASCII only');
t(!preg_match('/->(phone|email|dob|blood_type|fin|nationality)\b/', $home), 'home never reads phone, email, birth date, blood type or FIN');
t(strpos($home, 'ti ti-') === false && !preg_match('/&#1[2-9][0-9]{4};|&#x1F/', $home), 'no icon font and no emoji in home');
t(substr_count($home, 'EtelID_UI::icon') >= 6, 'icons come from the ETEL sprite');
/* M3: the old member tiles are gone from "More tools"; every one has a premium home (checked here), and members see no "More tools" at all */
foreach (array('flipCard()', 'openTwoFaModal(event)', 'openBioRegisterModal(event)', 'p-card-3d', 'Personal Details', 'Identity Numbers') as $old) t(strpos($portal, $old) === false, "old member tool is gone from portal.php: $old");
$sec = rd("$root/templates/portal/security.php"); $myc = rd("$root/templates/portal/mycard.php"); $prof = rd("$root/templates/portal/profile.php");
t(strpos($sec, 'eidChangePw()') !== false && strpos($sec, 'openTwoFaModal(event)') !== false && strpos($sec, 'openBioRegisterModal(event)') !== false, 'Change password, two-step and Face/fingerprint live on the Security page');
t(strpos($myc, 'eidFlip()') !== false && strpos($myc, '$print_url') !== false && strpos($myc, '$verify_url') !== false && strpos($myc, 'qr_scan_count') !== false, 'flip, print, verify and the QR scan count live on the Card page');
t(strpos($prof, "home_url( '/profile/' )") !== false, 'Edit profile is on the Profile page');
t(strpos($home, 'driver_app_url') !== false && strpos($home, 'rider_app_url') !== false && strpos($home, 'customer_app_url') !== false && strpos($home, '$more_apps') !== false, 'the app tiles live on the Home page');
t(strpos($portal, 'eid-more') === false && strpos($portal, 'templates/portal/admin.php') !== false, 'the old "More tools" tile grid is gone (A1): the admin and staff get the Admin tools page instead');
t(strpos(rd("$root/templates/portal/admin.php"), 'openFaydaModal') !== false && strpos(rd("$root/public/js/portal-fayda.js"), 'openFaydaModal') !== false, 'the admin tools are still there (Admin tools page and the Fayda dialog)');
t(filesize("$root/templates/portal.php") <= 168218, 'portal.php did not grow (' . filesize("$root/templates/portal.php") . ' <= 168218)');
t(strpos(rd("$root/public/js/etelid-portal-pro.js"), 'p-hero') === false, 'old welcome hero removed (the new Home has the greeting)');

/* --- css / js --- */
$cc = rd("$root/public/css/etelid-card2.css"); $hc = rd("$root/public/css/etelid-home.css"); $cj = rd("$root/public/js/etelid-card2.js"); $hj = rd("$root/public/js/portal-home.js");
t($cc !== '' && $hc !== '' && $cj !== '' && $hj !== '', 'card css, home css, card js and home js exist');
foreach (array($cc, $hc, $cj, $hj, $home) as $i => $s) t(strlen($s) < 30000, "file $i under 30KB");
$gr = array(); preg_match_all('/([^{}]+)\{[^}]*(?:linear|radial)-gradient/', $cc, $gm); foreach ($gm[1] as $sel) $gr[] = trim($sel);
t(!array_filter($gr, function ($s) { return !preg_match('/holo|shine/', $s); }), 'gradients in the card css only on the hologram and the shine', implode(' | ', $gr));
t(strpos($hc, 'gradient') === false, 'no gradient in the Home css');
t(strpos($cc, 'prefers-reduced-motion') !== false && strpos($cj, 'prefers-reduced-motion') !== false, 'card motion is off for reduced motion (css and js)');
t(strpos($cj, 'deviceorientation') !== false, 'card shine moves a little with device tilt');
foreach (array($cc, $hc) as $s) {
    $n = preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $s, $fm) ? count(array_filter($fm[1], function ($v) { return (float) $v < 13; })) : 0;
    t($n === 0, 'no font-size under 13px');
    t(!preg_match('/Syne|Cormorant|JetBrains|Manrope|Poppins|Oswald/', $s), 'no old fonts');
}
t(!preg_match('#https?://#', $cc . $hc . $cj . $hj), 'no outside hosts');
t(strpos($hc, '#061230') !== false && strpos($hc, '#F6C22B') !== false && strpos($hc, 'html[data-eid-theme="dark"]') !== false, 'Home css: navy, gold, dark theme');
t(strpos($hc, 'min-height:44px') !== false || strpos($hc, 'min-height: 44px') !== false, 'touch targets 44px');
t(is_file("$root/public/images/card-guilloche.svg"), 'guilloche line pattern file exists');
exit($bad ? 1 : 0);
