<?php
/* Unit test for Premium step A1 (admin tools: the Admin tools page and the premium look of the admin dialogs).
 * Run: php EtelId/tests/premium_a1_unit.php
 * The old "More tools" tile grid becomes one premium Admin tools page. Ten admin dialogs (.eap-*) get the premium look from
 * one stylesheet and lose their inline gold/dark colours. Same server calls: no PHP class file changes. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m, $x = '') { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . ($c || $x === '' ? '' : " [$x]") . "\n"; if (!$c) $bad++; }
$root = realpath(dirname($_SERVER['SCRIPT_FILENAME']) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
$portal = rd("$root/templates/portal.php"); $ad = rd("$root/templates/portal/admin.php"); $kit = rd("$root/public/css/etelid-adminkit.css");
$js = rd("$root/public/js/portal-admin.js"); $main = rd("$root/public/js/portal-main.js"); $home = rd("$root/templates/portal/home.php"); $card = rd("$root/public/js/portal-card.js");
t($ad !== '' && $kit !== '' && $js !== '', 'admin.php, etelid-adminkit.css and portal-admin.js exist');
t(strpos($portal, 'templates/portal/admin.php') !== false && strpos($portal, 'eid-more') === false && strpos($portal, 'p-admin-grid') === false, 'portal.php includes the Admin tools page; the old More tools tile grid is gone');
t(strpos($card, "admin: '#admin'") !== false && strpos($card, 'eidOpenMore') === false, 'portal-card.js knows #admin; the old eidOpenMore helper is gone');
t(preg_match('/if \( \$is_admin \|\| EtelID_Staff::console_access\( \$member \) \) :.*?href="#admin"/s', $home) === 1, 'Home links to Admin tools only for the admin and for staff');
/* page: access rules */
t(strpos($ad, 'if ( ! ( $is_admin || EtelID_Staff::console_access( $member ) ) ) return;') !== false, 'the page draws nothing for a plain member');
t(preg_match('/\$ad_links\s*=\s*array\(\s*array\( home_url\( \'\/console\/\' \)/', $ad) === 1 && strpos($ad, 'if ( $is_admin ) {') !== false, 'staff get only the Etel-ID Console row; the other consoles are admin only');
t(strpos($ad, '$ad_tools = $is_admin ? array(') !== false, 'the tools list is admin only (as before)');
foreach (array('openFaydaModal', 'openMembersModal', 'openNfcModal', 'openResetPwModal', 'openCompanyRolesModal', 'openBiometricCenterModal', 'openUpdaterModal', 'openBrandingModal', 'openPagesModal', 'openMenusModal', 'openMediaModal', 'openEidDiag') as $f) {
    t(strpos($ad, "'$f'") !== false, "tool row: $f");
    t(strpos($js, "$f: 1") !== false, "the opener list allows $f");
}
t(substr_count($ad, "'openPagesModal'") === 2, 'Pages and New page both open the Pages dialog (list / new)');
foreach (array('/delivery/admin.html', '/EtelGroup/investors/admin.html', "'/admin'", "admin.php?page=etel-id'") as $u) t(strpos($ad, $u) !== false, "console address kept: $u");
t(strpos($js, 'eval(') === false && strpos($js, 'Function(') === false && strpos($js, 'OPEN[fn]') !== false, 'the page runs only openers from a fixed list');
t(preg_match('/\son(click|change)=/', preg_replace("/onclick=\"return eidView\('home'\)\"/", '', $ad)) === 0 && strpos($ad, 'style="') === false && strpos($ad, '<style') === false, 'no inline style or handler in the page');
/* dialogs */
$modals = array('eap-members-modal', 'eap-biometric-modal', 'eap-platform-logos-modal', 'eap-company-roles-modal', 'eap-pages-modal', 'eap-media-modal', 'eap-menus-modal', 'eap-branding-modal', 'eap-resetpw-modal', 'eap-nfc-modal');
foreach ($modals as $m) t(strpos($portal, 'id="' . $m . '"') !== false, "dialog still exists: $m");
$i = strpos($portal, '<div id="eap-members-modal"'); $reg = substr($portal, $i, strpos($portal, '<div id="eid-diag-modal"') - $i);
t(strpos($reg, 'eid-gold-box') === false, 'the ten dialogs no longer use the old gold box');
t(preg_match('/#[0-9a-fA-F]{3,6}\b|rgba?\(/', $reg) === 0, 'no colour left in the dialog markup (inline colours became classes)', implode(',', array_slice(preg_match_all('/#[0-9a-fA-F]{3,6}\b|rgba?\([^)]*\)/', $reg, $mm) ? $mm[0] : array(), 0, 4)));
t(preg_match('/[\x{1F300}-\x{1FAFF}\x{FE0F}]/u', $reg) === 0, 'no emoji in the dialog markup');
t(preg_match('/[\x{1F000}-\x{1FAFF}\x{23E9}-\x{23FF}\x{2B50}\x{2705}\x{274C}\x{FE0F}]/u', $main) === 0, 'no emoji in portal-main.js');
t(preg_match('/#(666|998|999|e8e2d4|D4AF37|F2CC6B|ef9a9a|6ee7a0|f66)\b|rgba\(255,255,255|rgba\(212,175,55/', preg_replace("/'#D4AF37';/", '', $main)) === 0, 'no old gold/dark colour left in portal-main.js (colours are classes now)');
t(strpos($main, 'style.color') === false, 'portal-main.js no longer sets inline colours');
t(strpos($portal, '.eap-') === false || !preg_match('/^\.eap-[a-z-]+\{/m', $portal), 'the old .eap-* css is gone from portal.php (the kit has it)');
t(!preg_match('/^\.eap-/m', rd("$root/public/css/etelid-portal-pro.css")), 'the old dark .eap-* overlay is gone from portal-pro.css');
/* kit */
foreach (array('.eap-modal', '.eap-box', '.eap-head', '.eap-input', '.eap-btn-gold', '.eap-tab', '.eap-row', '.eap-pill', '.eap-m', '.eap-t', '.eap-g', '.eap-bad', '.eap-ok', '.eap-av', '.eap-item', '.eap-panel') as $c) t(strpos($kit, $c) !== false, "kit styles $c");
t(strpos($kit, 'gradient') === false && strpos($kit, 'animation') === false && strpos($kit, 'backdrop-filter') === false && !preg_match('#https?://#', $kit), 'kit: no gradient, animation, blur or outside host');
t(strpos($kit, 'prefers-reduced-motion') !== false && strpos($kit, 'data-eid-theme="dark"') !== false, 'kit: reduced motion and dark theme');
t(strpos($kit, 'min-height:48px') !== false && strpos($kit, 'width:44px;height:44px') !== false, 'kit: 48px inputs and buttons, 44px close button');
$small = 0; if (preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $kit, $fm)) foreach ($fm[1] as $x) if ((float) $x < 13) $small++;
t($small === 0, 'kit: no font-size under 13px');
t(preg_match('/[^\x00-\x7F]/', $kit . $js . $ad) === 0, 'new files are ASCII');
foreach (array('public/css/etelid-adminkit.css', 'public/js/portal-admin.js', 'templates/portal/admin.php') as $f) t(filesize("$root/$f") < 30000, "$f under 30KB");
t(filesize("$root/templates/portal.php") < 112924, 'portal.php did not grow (' . filesize("$root/templates/portal.php") . ')');
foreach (array('class-etelid-auth.php', 'class-etelid-card.php', 'class-etelid-privacy.php', 'class-etelid-service-api.php', 'class-etelid-staff.php') as $f) t(strpos(rd("$root/includes/$f"), 'adminkit') === false, "$f untouched");
exit($bad ? 1 : 0);
