<?php
/* Unit test for Premium step M2 part 2 (My NFC card page + Add to Home Screen on the Profile page).
 * Run: php EtelId/tests/premium_m2b_unit.php
 * The old gold "My NFC Card" and "Add to Home Screen" panels leave "More tools". Same server calls and fields. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m, $x = '') { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . ($c || $x === '' ? '' : " [$x]") . "\n"; if (!$c) $bad++; }
$root = realpath(dirname($_SERVER['SCRIPT_FILENAME']) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
$portal = rd("$root/templates/portal.php"); $card = rd("$root/public/js/portal-card.js");
$pg = rd("$root/templates/portal/nfcmanage.php"); $js = rd("$root/public/js/portal-nfcmanage.js"); $css = rd("$root/public/css/etelid-nfcmanage.css");
$a2 = rd("$root/public/js/portal-a2hs.js"); $prof = rd("$root/templates/portal/profile.php"); $myc = rd("$root/templates/portal/mycard.php");
t($pg !== '' && $js !== '' && $css !== '', 'nfcmanage.php, portal-nfcmanage.js and etelid-nfcmanage.css exist');
t(!is_file("$root/public/js/portal-nfc-card.js"), 'the old portal-nfc-card.js is deleted');
t(strpos($portal, 'templates/portal/nfcmanage.php') !== false, 'portal.php includes the NFC page');
foreach (array('p-nfc-body', 'portal-nfc-card', 'portal-a2hs', 'p-a2hs-body', 'My NFC Card</h3>', 'Add to Home Screen') as $s) t(strpos($portal, $s) === false, "portal.php no longer has: $s");
t(filesize("$root/templates/portal.php") < 146499, 'portal.php is smaller than before (146,499): ' . filesize("$root/templates/portal.php"));
t(strpos($card, "nfc: '#nfc'") !== false && strpos($myc, "eidView('nfc')") !== false, 'portal-card.js knows #nfc and the Card page links to it');
t(strpos($prof, 'id="p-a2hs-body"') !== false && strpos($prof, 'data-icon192') !== false && strpos($prof, 'data-icon512') !== false, 'the Profile page has the Add to Home Screen card with both icons as data attributes');
t(strpos($pg, 'portal-a2hs.js') !== false && strpos($pg, 'defer') !== false, 'the page loads portal-a2hs.js');
/* page */
t(preg_match('/\son(click|change|input|submit)=/', preg_replace("/onclick=\"return eidView\('card'\)\"/", '', $pg)) === 0 && strpos($pg, '<style') === false && strpos($pg, 'style="') === false && preg_match('/<script(?![^>]*\bsrc=)/', $pg) === 0, 'no inline style or script in the page');
foreach (array('p-nfc-freeze', 'p-nfc-limit', 'p-nfc-limit-save', 'eid-nm-events', 'eid-nm-t-taps', 'eid-nm-pill') as $id) t(strpos($pg, 'id="' . $id . '"') !== false, "element $id");
t(strpos($pg, 'type="number"') !== false && strpos($pg, 'inputmode="decimal"') !== false && strpos($pg, 'for="p-nfc-limit"') !== false, 'the limit field has a label, number type and decimal keypad');
/* script: same calls and fields */
$acts = array(); if (preg_match_all("/post\('(etelid_[a-z0-9_]+)'/", $js, $m)) $acts = array_unique($m[1]); sort($acts);
t($acts === array('etelid_nfc_owner_freeze', 'etelid_nfc_owner_limit', 'etelid_nfc_owner_state'), 'the script calls exactly the same 3 server actions as the old code', implode(',', $acts));
t(strpos($js, "{ limit: ") !== false && strpos($js, "freeze: '0', current_password:") !== false && strpos($js, "{ freeze: '1' }") !== false, 'it still sends limit, and freeze as the strings 0 / 1; unfreezing also sends current_password (privacy step)');
t(strpos($js, 'innerHTML') === false && strpos($js, 'confirm(') === false && strpos($js, 'alert(') === false && strpos($js, 'eval(') === false, 'no innerHTML, confirm, alert or eval (server text is set with textContent)');
t(strpos($js, 'Tap again to FREEZE') !== false && strpos($js, 'Tap again to UNFREEZE') !== false && strpos($js, '6000') !== false, 'freeze still needs two taps (6 seconds) and says so');
t(strpos($a2, 'innerHTML') === false && strpos($a2, 'beforeinstallprompt') !== false && strpos($a2, 'standalone') !== false && strpos($a2, 'application/manifest+json') !== false, 'add-to-home-screen keeps the install prompt, standalone check and manifest; no innerHTML');
$all = $css . $js . $pg . $a2;
t(preg_match('/[^\x00-\x7F]/', $all) === 0, 'ASCII only');
t(preg_match('/[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]/u', $all) === 0 && strpos($css, 'gradient') === false && strpos($css, 'animation') === false && !preg_match('#https?://#', $css . $js . $a2), 'no emoji, gradient, animation or outside host');
$small = 0; if (preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $css, $fm)) foreach ($fm[1] as $x) if ((float) $x < 13) $small++;
t($small === 0, 'no font-size under 13px');
foreach (array('public/js/portal-nfcmanage.js', 'public/css/etelid-nfcmanage.css', 'templates/portal/nfcmanage.php', 'public/js/portal-a2hs.js') as $f) t(filesize("$root/$f") < 30000, "$f under 30KB");
foreach (array('class-etelid-nfc-owner.php', 'class-etelid-nfc.php', 'class-etelid-card.php', 'class-etelid-privacy.php') as $f) t(strpos(rd("$root/includes/$f"), 'nfcmanage') === false, "$f untouched");
exit($bad ? 1 : 0);
