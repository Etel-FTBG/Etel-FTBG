<?php
/* Unit test for Premium step A2 (the three big admin dialogs: Updater, Fayda register, Diagnostics).
 * Run: php EtelId/tests/premium_a2_unit.php
 * They get the premium look from the A1 kit, move out of portal.php into partials and script files, and lose their inline colours and
 * inline styles. Same server calls and fields. No PHP class file changes. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m, $x = '') { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . ($c || $x === '' ? '' : " [$x]") . "\n"; if (!$c) $bad++; }
$root = realpath(dirname($_SERVER['SCRIPT_FILENAME']) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
$portal = rd("$root/templates/portal.php");
$P = array('updater' => 'eid-updater-modal', 'fayda' => 'eid-fayda-modal', 'diag' => 'eid-diag-modal');
$kit = rd("$root/public/css/etelid-adminkit.css");
foreach ($P as $n => $id) {
    $ph = rd("$root/templates/portal/admin-$n.php"); $js = rd("$root/public/js/portal-" . ($n === 'diag' ? 'diag' : $n) . ".js");
    t($ph !== '' && $js !== '', "admin-$n.php and its script exist");
    t(strpos($portal, "templates/portal/admin-$n.php") !== false, "portal.php includes admin-$n.php");
    t(strpos($ph, 'if ( empty( $is_admin ) ) return;') !== false, "admin-$n.php draws nothing for a non-admin");
    t(strpos($ph, 'id="' . $id . '" class="eap-modal"') !== false && strpos($ph, 'eid-gold-box') === false, "$n: uses the kit dialog (eap-modal), not the old gold box");
    t(strpos($ph, 'style="') === false && strpos($ph, '<style') === false && preg_match('/<script(?![^>]*\bsrc=)/', $ph) === 0, "$n: no inline style or inline script in the partial");
    t(preg_match('/[\x{1F000}-\x{1FAFF}\x{FE0F}]/u', $ph . $js) === 0, "$n: no emoji");
    t(preg_match('/(?<!&)#[0-9a-fA-F]{3,6}\b|rgba?\(/', $ph . $js) === 0, "$n: no colour in the markup or script (classes only)");
    t(strpos($js, 'innerHTML') === false && strpos($js, 'eval(') === false && strpos($js, 'alert(') === false && strpos($js, 'confirm(') === false, "$n: script has no innerHTML, eval, alert or confirm");
    t(strpos($js, '<?php') === false, "$n: no PHP in the script file (values come from data attributes)");
    t(filesize("$root/public/js/portal-$n.js") < 30000 && filesize("$root/templates/portal/admin-$n.php") < 30000, "$n: files under 30KB");
}
foreach (array('openUpdaterModal' => 'updater', 'closeUpdaterModal' => 'updater', 'openFaydaModal' => 'fayda', 'closeFaydaModal' => 'fayda', 'openEidDiag' => 'diag', 'closeEidDiag' => 'diag') as $f => $n) { $src = rd("$root/public/js/portal-$n.js"); t(strpos($src, "window.$f =") !== false || strpos($src, "function $f(") !== false, "$f is defined (the Admin tools page calls it)"); }
/* same server calls and fields */
$u = rd("$root/public/js/portal-updater.js"); $f = rd("$root/public/js/portal-fayda.js"); $d = rd("$root/public/js/portal-diag.js");
t(strpos($u, "'etelid_portal_patch_multi'") !== false && strpos($u, "'etelid_portal_patch'") !== false && strpos($u, "'patch_files[]'") !== false && strpos($u, "'paths[]'") !== false && strpos($u, "'patch_zip'") !== false && strpos($u, "'eid_token'") !== false && strpos($u, "'nonce'") !== false, 'updater: same 2 actions and the same upload fields');
t(strpos($u, "'etelid_session='") !== false, 'updater: the session token is read exactly as before (not changed)');
t(substr_count($f, "fd.append(") >= 21 && strpos($f, "'etelid_fayda_quick_register'") !== false && strpos($f, "'etelid_fayda_vision_extract'") !== false, 'fayda: same 2 actions and all form fields');
foreach (array('full_name', 'full_name_am', 'dob', 'sex', 'nationality', 'fayda_fin', 'region', 'zone', 'woreda', 'phone', 'email', 'primary_company_slug', 'role', 'notify_channel', 'fayda_front_image', 'fayda_back_image', 'fayda_ocr_raw') as $k) t(strpos($f, "'$k'") !== false, "fayda still sends $k");
t(strpos($f, 'data-ocr') !== false && strpos($f, 'http') === false, 'fayda: the OCR script is our own copy (address from a data attribute, no outside host)');
t(strpos($d, "'etelid_auth_change_password'") !== false && strpos($d, "'/service/resolve'") !== false && strpos($d, "'X-WP-Nonce'") !== false, 'diagnostics: same checks');
t(strpos(rd("$root/templates/portal/admin-diag.php"), 'service_key') === false && strpos($d, 'svcKey') === false, 'diagnostics: no service key in the browser');
t(strpos($portal, "include ETELID_PATH . 'templates/portal/admin-updater.php'") > strpos($portal, '</div><!-- /p-page -->'), 'the three big dialogs are included OUTSIDE the page container (a banner inside it would cover them)');
/* old code gone from portal.php */
foreach (array('function updApply', 'function updmApply', '_pfNonce', 'function openFaydaModal', 'function openEidDiag', 'id="eid-updater-modal"', 'id="eid-fayda-modal"', 'id="eid-diag-modal"', 'eid-gold-box', 'eid-dstat', 'pf-field', 'fayda-shot-box') as $s) t(strpos($portal, $s) === false, "portal.php no longer has: $s");
t(filesize("$root/templates/portal.php") < 60000, 'portal.php is under 60,000 bytes (was 106,778): ' . filesize("$root/templates/portal.php"));
t(strpos($portal, 'function openPlatformLogosModal') !== false && strpos($portal, 'eap-platform-logos-modal') !== false, 'the Platform Logos panel is still in portal.php');
/* kit has what they need */
foreach (array('.eap-drop', '.eap-prog', '.eap-filerow', '.pf-field', '.pf-section', '.fayda-shot-box', '.eid-dstat', '.eap-console', '.eap-logrow', '.eap-msg.warn') as $c) t(strpos($kit, $c) !== false, "kit styles $c");
t(strpos($kit, 'gradient') === false && strpos($kit, 'animation') === false && strpos($kit, 'backdrop-filter') === false, 'kit: still flat, no animation');
$small = 0; if (preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $kit, $fm)) foreach ($fm[1] as $x) if ((float) $x < 13) $small++;
t($small === 0, 'kit: no font-size under 13px'); t(filesize("$root/public/css/etelid-adminkit.css") < 30000, 'kit under 30KB: ' . filesize("$root/public/css/etelid-adminkit.css"));
t(!preg_match('/eid-gold-box/', rd("$root/public/css/etelid-portal-pro.css")), 'the old .eid-gold-box overlay is gone from portal-pro.css');
foreach (array('class-etelid-updater.php', 'class-etelid-fayda.php', 'class-etelid-auth.php', 'class-etelid-staff.php', 'class-etelid-card.php') as $f2) t(strpos(rd("$root/includes/$f2"), 'portal-updater') === false && strpos(rd("$root/includes/$f2"), 'admin-updater') === false, "$f2 untouched");
exit($bad ? 1 : 0);
