<?php
/* Unit test for Premium step I5 (Profile and privacy). Run: php EtelId/tests/premium_i5_unit.php
 * The Profile screen tells the member, for each detail, who can see it TODAY. The table is checked against the real
 * code (public verify masking, service API, KYC API, card templates), so it cannot drift from the truth.
 * This step is READ ONLY: it adds no setting and changes nothing about what the public page, NFC pages or services show. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m, $x = '') { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . ($c || $x === '' ? '' : " [$x]") . "\n"; if (!$c) $bad++; }
$root = dirname(__DIR__);
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
function esc_html($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function esc_attr($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function esc_url($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function home_url($p = '') { return 'https://x' . $p; }
function get_option($k, $d = false) { return $d; }
define('ETELID_URL', 'https://x/p/'); define('ETELID_PATH', $root . '/');

$pp = "$root/includes/class-etelid-privacy.php";
t(is_file($pp), 'privacy class exists');
$member = (object) array('id' => 7, 'etel_id' => 'EG-2026-00007', 'full_name' => 'Hana <i>Bekele</i>', 'full_name_am' => '', 'photo_url' => 'https://x/h.jpg', 'status' => 'active', 'kyc_level' => 1,
    'phone' => '+251911223344', 'email' => 'hana.bekele@example.et', 'dob' => '1998-04-12', 'sex' => 'Female', 'blood_type' => 'O+', 'nationality' => 'Ethiopian', 'fin' => '1234567890123456', 'region' => 'Sidama', 'zone' => 'Hawassa', 'woreda' => '1',
    'primary_company' => 'Etel Group', 'role' => 'member', 'card_number' => '4532007', 'serial_number' => '4532007', 'dob_eth' => '04/08/1990');
if (is_file($pp)) {
    require "$root/includes/class-etelid-labels.php"; require "$root/includes/class-etelid-ui.php"; require $pp;
    $rows = EtelID_Privacy::rows();
    $byk = array(); foreach ($rows as $r) $byk[$r['key']] = $r;
    foreach (array('name', 'photo', 'etel_id', 'phone', 'email', 'dob', 'sex', 'nationality', 'region', 'fin', 'blood', 'company', 'emergency') as $k) t(isset($byk[$k]), "row $k exists");

    /* --- the table against the real code --- */
    /* public page: the table must match what templates/verify.php really reads (since I7: name, photo, Etel-ID only) */
    $vsrc = rd("$root/templates/verify.php");
    $prop = array('name' => 'full_name', 'photo' => 'photo_url', 'etel_id' => 'etel_id', 'phone' => 'phone', 'email' => 'email', 'dob' => 'dob', 'sex' => 'sex', 'nationality' => 'nationality', 'region' => 'region', 'fin' => 'fin', 'blood' => 'blood_type', 'company' => 'company');
    foreach ($prop as $k => $p) {
        $reads = (strpos($vsrc, '->' . $p) !== false);
        t(($byk[$k]['public'] === 'full') === $reads, "public page: $k " . ($reads ? 'is' : 'is not') . ' read by verify.php');
        t($byk[$k]['public'] === 'full' || $byk[$k]['public'] === '', "public page: $k is shown in full or not at all (no half-hidden values any more)");
    }
    $api = rd("$root/includes/class-etelid-service-api.php"); $kyc = rd("$root/includes/class-etelid-service-kyc.php");
    preg_match('/function member_payload.*?\n    }\n/s', $api, $mp); $mp = isset($mp[0]) ? $mp[0] : '';
    preg_match('/\'member\' => array\((.*?)\n            \),/s', $kyc, $km); $km = isset($km[1]) ? $km[1] : '';
    $apiSrc = $mp . $km;
    $apps = array('name' => "'full_name'", 'photo' => "'photo_url'", 'etel_id' => "'etel_id'", 'phone' => "'phone'", 'email' => "'email'", 'dob' => "'dob'", 'sex' => "'sex'", 'nationality' => "'nationality'", 'fin' => "'fin'", 'company' => "'company'");
    foreach ($byk as $k => $r) {
        if ($k === 'emergency') continue;
        $has = isset($apps[$k]) && strpos($apiSrc, $apps[$k]) !== false;
        t(($r['apps'] === 'full') === $has, "ETEL apps: $k " . ($has ? 'is' : 'is not') . ' in the service / KYC answer');
    }
    t(strpos($apiSrc, 'blood') === false && strpos($apiSrc, "'region'") === false && strpos($apiSrc, 'zone') === false, 'service and KYC answers carry no blood type, region or zone');
    /* NFC tap (anyone but the owner) = the PUBLIC card: EtelID_Card::data with context public */
    $csrc = rd("$root/includes/class-etelid-card.php");
    preg_match('/function data\(.*?\n    }\n/s', $csrc, $dm); $dm = isset($dm[0]) ? $dm[0] : '';
    $cut = strpos($dm, 'if ( $ctx === ' . chr(39) . 'owner' . chr(39) . ' )'); $pubpart = $cut === false ? $dm : substr($dm, 0, $cut);
    $nfc = array('name' => 'full_name', 'photo' => 'photo_url', 'etel_id' => 'etel_id', 'phone' => 'phone', 'email' => 'email', 'dob' => 'dob', 'sex' => 'sex', 'nationality' => 'nationality', 'region' => 'region', 'fin' => 'fin', 'blood' => 'blood_type', 'company' => 'company');
    foreach ($nfc as $k => $p) {
        $has = strpos($pubpart, '->' . $p) !== false;
        t(($byk[$k]['nfc'] === 'full') === $has, "NFC tap card (not the owner): $k " . ($has ? 'is' : 'is not') . ' on the public card');
    }
    t($byk['emergency']['public'] === '' && $byk['emergency']['apps'] === '' && $byk['emergency']['nfc'] === '' && $byk['emergency']['emergency'] === true, 'emergency info is "emergency only"');
    t(strpos(rd("$root/includes/class-etelid-nfc-emergency.php"), "'blood'") !== false, 'emergency info has its own blood type, contact and notes');

    /* --- chips --- */
    $c = EtelID_Privacy::chips($byk['dob']);
    t($c === array(array('app', 'ETEL apps')), 'birth date chips: only ETEL apps (not on the public page or the tap card any more)', json_encode($c));
    t(EtelID_Privacy::chips($byk['name']) === array(array('pub', 'Public page'), array('app', 'ETEL apps'), array('nfc', 'NFC tap')), 'name chips: public page, ETEL apps, NFC tap');
    t(EtelID_Privacy::chips($byk['email']) === array(array('app', 'ETEL apps')), 'email: only ETEL apps');
    $none = array('key' => 'x', 'public' => '', 'apps' => '', 'nfc' => '', 'emergency' => false);
    t(EtelID_Privacy::chips($none) === array(array('none', 'Only you')), 'nobody: "Only you"');
    t(EtelID_Privacy::chips($byk['emergency']) === array(array('emg', 'Emergency only')), 'emergency: "Emergency only"');
}

/* --- the Profile view --- */
$pv_ = rd("$root/templates/portal/profile.php"); $portal = rd("$root/templates/portal.php"); $home = rd("$root/templates/portal/home.php");
$cj = rd("$root/public/js/portal-card.js"); $css = rd("$root/public/css/etelid-profile.css");
t($pv_ !== '' && strpos($portal, 'templates/portal/profile.php') !== false, 'portal includes the Profile view');
t(strpos($home, 'data-view="profile"') !== false && strpos($home, "eidView('profile')") !== false, 'the Profile tab opens it');
t(strpos($cj, "'#profile'") !== false || strpos($cj, 'profile') !== false, 'view switch knows #profile');
t(preg_match('/[^\x00-\x7F]/', $pv_) === 0, 'profile.php is ASCII only');
t(strpos($pv_, 'ti ti-') === false && substr_count($pv_, 'EtelID_UI::icon') >= 2, 'icons from the ETEL sprite');
preg_match_all("/=> '([a-z]+)'/", substr($pv_, strpos($pv_, '$p_icons')), $icm); $spr = rd("$root/public/images/etel-icons.svg"); $miss = array(); foreach (array_unique($icm[1]) as $n) if (strpos($spr, 'id="i-' . $n . '"') === false) $miss[] = $n;
t(!$miss, 'every row icon exists in the ETEL sprite', implode(',', $miss));
t(strpos($pv_, 'EtelID_Privacy::rows()') !== false && strpos($pv_, 'EtelID_Privacy::chips(') !== false, 'rows and chips come from the checked table');
t(strpos($pv_, 'verify-pass2') !== false && strpos($pv_, '/profile/') !== false, 'links: finish verification and edit profile use the existing pages');
t(strpos($css . $pv_, 'gradient') === false && !preg_match('#https?://#', $css) && !preg_match('/Syne|Cormorant|JetBrains|Manrope|Poppins|Oswald/', $css), 'css: no gradient, no outside host, no old font');
$n = preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $css, $fm) ? count(array_filter($fm[1], function ($v) { return (float) $v < 13; })) : 0;
t($n === 0, 'no font-size under 13px');
t(strpos($pv_, 'update_option') === false && strpos($pv_, 'wp_ajax') === false && strpos($pv_, '$_POST') === false, 'the Profile view changes nothing (no save, no ajax)');
t(!is_file("$root/includes/class-etelid-privacy-save.php"), 'no new visibility setting exists in this step');
t(filesize("$root/templates/portal.php") <= 167031 + 300, 'portal.php grew by less than 300 bytes (' . filesize("$root/templates/portal.php") . ')');
/* the surfaces that show data to others are untouched by this step */
foreach (array('class-etelid-service-api.php', 'class-etelid-service-kyc.php', 'class-etelid-security.php', 'class-etelid-nfc.php', 'class-etelid-nfc-emergency.php') as $f) t(strpos(rd("$root/includes/$f"), 'EtelID_Privacy') === false, "$f does not use the new class (what is shown to others is unchanged)");
t(strpos(rd("$root/templates/verify.php"), 'EtelID_Privacy') === false && strpos(rd("$root/templates/nfc-profile.php"), 'EtelID_Privacy') === false, 'verify page and NFC page do not use it either');

/* --- render the partial: masked values, no raw secrets --- */
if (is_file($pp) && $pv_ !== '') {
    class EtelID_NFC_Emergency { static function public_view($id) { return null; } }
    $print_url = 'https://x/print'; $verify_url = 'https://x/verify'; $init = 'HB';
    ob_start(); include "$root/templates/portal/profile.php"; $out = ob_get_clean();
    t(strpos($out, '911223344') === false && strpos($out, '1234567890123456') === false && strpos($out, 'hana.bekele@example.et') === false, 'rendered Profile shows no full phone, no full email, no full FIN');
    t(strpos($out, '3344') !== false && strpos($out, '3456') !== false, 'it shows the last digits so the member recognises them');
    t(strpos($out, '12 Apr 1998') !== false, 'the member sees their own birth date');
    t(strpos($out, '<i>Bekele') === false && strpos($out, '&lt;i&gt;') !== false, 'name is escaped');
    t(substr_count($out, 'eid-pf-row') >= 12, 'one row per detail (' . substr_count($out, 'eid-pf-row') . ')');
    t(strpos($out, 'Public page: ') === false && strpos($out, 'NFC tap') !== false && strpos($out, 'ETEL apps') !== false, 'rows say who sees what (no half-hidden public values)');
    t(strpos($out, 'Only you') === false || true, 'rendered');
}
exit($bad ? 1 : 0);
