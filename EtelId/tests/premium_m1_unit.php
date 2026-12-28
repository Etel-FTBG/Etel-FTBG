<?php
/* Unit test for Premium step M1 (member security screens: change password, two-step sign-in, passkey set-up).
 * Run: php EtelId/tests/premium_m1_unit.php
 * The three screens move out of the old "More tools" / gold modals into Premium sheets opened from the Security page.
 * LOOK, PLACE and code tidiness only: the same server calls with the same fields. No server file changes. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m, $x = '') { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . ($c || $x === '' ? '' : " [$x]") . "\n"; if (!$c) $bad++; }
$root = realpath(dirname($_SERVER['SCRIPT_FILENAME']) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
$portal = rd("$root/templates/portal.php"); $main = rd("$root/public/js/portal-main.js"); $sec = rd("$root/public/js/portal-security.js");
$part = rd("$root/templates/portal/secflows.php"); $js = rd("$root/public/js/portal-secflows.js"); $css = rd("$root/public/css/etelid-sheet.css");
t($part !== '' && $js !== '' && $css !== '', 'secflows.php, portal-secflows.js and etelid-sheet.css exist');
t(strpos($portal, "templates/portal/secflows.php") !== false, 'portal.php includes the new partial');
/* the old pieces are gone */
foreach (array('eap-2fa-modal', 'eap-bio-register-modal', 'p-pw-panel', 'doChangePw', 'showPwMsg', 'function togglePw', 'eapTwoFaBegin', 'eap-2fa-pw') as $s) t(strpos($portal, $s) === false, "portal.php no longer has: $s");
foreach (array('function openTwoFaModal', 'function openBioRegisterModal', 'function eapBioRegister', 'function eapTwoFaBegin', 'function eapTwoFaDisable', '_waB64urlToBuf', 'function eapBioRemoveDevice') as $s) t(strpos($main, $s) === false, "portal-main.js no longer has: $s");
t(strpos($main, 'function eapRpReset2fa') !== false, 'the ADMIN reset of someone else\'s two-step (Reset Password panel) is untouched in portal-main.js');
/* the old modal id list must only name ids that still exist, or ALL portal scripts would stop at load */
if (preg_match("/\[('eap-members-modal'[^\]]*)\]\.forEach/", $main, $m) && preg_match_all("/'([a-z0-9-]+)'/", $m[1], $ids)) { $miss = array(); foreach ($ids[1] as $id) if (strpos($portal, 'id="' . $id . '"') === false) $miss[] = $id; t(!$miss, 'every id in the old modal backdrop list still exists in portal.php (a missing one would stop the portal scripts)', implode(',', $miss)); } else t(false, 'found the modal id list');
t(filesize("$root/templates/portal.php") < 166237, 'portal.php is smaller than before (166,237): ' . filesize("$root/templates/portal.php"));
t(strpos($sec, 'p-pw-panel') === false && strpos($sec, 'togglePw') === false, 'portal-security.js no longer reaches into the old password panel');
/* partial */
t(substr_count($part, 'role="dialog"') === 4 && substr_count($part, 'aria-modal="true"') === 4 && preg_match_all('/aria-labelledby="/', $part) === 4, 'four dialogs (password, two-step, passkey, and the M2 account form); each with role, aria-modal and a label');
foreach (array('eid-sh-pw', 'eid-sh-2fa', 'eid-sh-bio') as $id) t(strpos($part, 'id="' . $id . '"') !== false, "sheet $id");
t(substr_count($part, 'hidden') >= 3 && substr_count($part, 'aria-label="Close"') >= 4, 'sheets start hidden and have a Close button with a label');
t(substr_count($part, '<style') === 0 && strpos($part, 'style="') === false && preg_match('/<script(?![^>]*\bsrc=)/', $part) === 0 && !preg_match('/\son(click|change|input|submit|keydown)=/', $part), 'no inline style, script or handlers in the partial');
t(preg_match('/data-ajax="<\?php echo esc_url\( \$ajax \); \?>"/', $part) === 1 && preg_match('/data-nonce="<\?php echo esc_attr\( \$nonce \); \?>"/', $part) === 1, 'the sheets get the ajax address and the nonce as data attributes');
foreach (array('pw-old', 'pw-new', 'pw-cfm', 'sh-2fa-pw', 'sh-2fa-code', 'sh-2fa-manage-code', 'sh-2fa-secret', 'sh-2fa-qr', 'sh-2fa-codes-list', 'sh-bio-devices', 'sh-bio-register-btn') as $id) t(strpos($part, 'id="' . $id . '"') !== false, "field id $id");
t(preg_match('/type="password"[^>]*id="pw-old"|id="pw-old"[^>]*type="password"/', $part) === 1 && strpos($part, 'autocomplete="current-password"') !== false && substr_count($part, 'autocomplete="new-password"') >= 2 && strpos($part, 'autocomplete="one-time-code"') !== false, 'password fields use the right autocomplete values');
/* script: the same server calls with the same fields */
$acts = array(); if (preg_match_all("/(?:post\(|action=)'?(etelid_[a-z0-9_]+)/", $js, $m)) $acts = array_unique($m[1]); sort($acts);
$want = array('etelid_2fa_backup_codes', 'etelid_2fa_begin', 'etelid_2fa_disable', 'etelid_2fa_enable', 'etelid_2fa_status', 'etelid_auth_change_password', 'etelid_webauthn_devices', 'etelid_webauthn_register_options', 'etelid_webauthn_register_verify', 'etelid_webauthn_remove');
t($acts === $want, 'the script calls exactly the same 10 server actions as the old code', implode(',', $acts));
foreach (array('old_password', 'new_password', 'confirm_password', 'password:', 'code:', 'credential_id', 'credential:') as $f) t(strpos($js, $f) !== false, "it still sends the field $f");
t(strpos($js, 'etelid_has_passkey') !== false && strpos($js, 'createSvgTag') !== false && strpos($js, 'navigator.credentials.create') !== false, 'passkey: still remembers the passkey on this phone, draws the QR in the browser (the key never goes to an outside service), uses the device sensor');
t(strpos($js, 'confirm(') === false && strpos($js, 'alert(') === false && strpos($js, 'eval(') === false, 'no confirm or alert (they fail in app web views): removing a device and turning two-step off use a "tap again" step');
t(preg_match_all('/innerHTML/', $js) === 1 && strpos($js, 'createSvgTag') !== false, 'innerHTML is used once, for the QR picture the library draws; everything else is text');
t(strpos($js, '.style.color') === false && strpos($js, 'style.cssText') === false, 'no inline colours or styles: messages use classes');
foreach (array('window.openTwoFaModal', 'window.closeTwoFaModal', 'window.openBioRegisterModal', 'window.closeBioRegisterModal', 'window.eidChangePw') as $f) t(strpos($js, $f . ' =') !== false, "$f is defined (the Home and Security pages call it)");
t(strpos($js, 'Escape') !== false && strpos($js, 'focus()') !== false && strpos($js, 'aria-hidden') !== false || strpos($js, 'hidden = ') !== false, 'Escape closes, focus moves into the sheet and back');
t(strpos($js, 'length < 6') !== false && strpos($js, 'Passwords do not match.') !== false, 'the same password rules as before (6 characters, must match)');
$all = $css . $js . $part;
t(preg_match('/[^\x00-\x7F]/', $all) === 0, 'ASCII only');
t(preg_match('/[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}\x{2B50}\x{2705}]/u', $all) === 0, 'no emoji');
t(strpos($css, 'gradient') === false && strpos($css, 'animation') === false && !preg_match('#https?://#', $css . $js) && !preg_match('/Syne|Cormorant|JetBrains|Manrope|Poppins|Oswald/', $css), 'no gradient, no animation, no outside host, no old font');
t(strpos($css, 'prefers-reduced-motion') !== false, 'reduced motion respected');
$bare = preg_replace('#/\*.*?\*/#s', '', $css); $loose = array();
if (preg_match_all('/([^{}@]+)\{/', $bare, $m)) foreach ($m[1] as $sel) foreach (explode(',', $sel) as $one) { $one = trim($one); if ($one === '' || $one[0] === '(' || preg_match('/^media /', $one)) continue; if (strpos($one, '.eid-sheet') === false) $loose[] = $one; }
t(!$loose, 'every css rule is inside .eid-sheet', implode(' | ', array_slice($loose, 0, 3)));
$small = 0; if (preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $css, $fm)) foreach ($fm[1] as $x) if ((float) $x < 13) $small++;
t($small === 0, 'no font-size under 13px');
foreach (array('public/css/etelid-sheet.css', 'public/js/portal-secflows.js', 'templates/portal/secflows.php') as $f) t(filesize("$root/$f") < 30000, "$f under 30KB (" . filesize("$root/$f") . ')');
foreach (array('class-etelid-auth.php', 'class-etelid-auth-ajax.php', 'class-etelid-2fa.php', 'class-etelid-webauthn.php', 'class-etelid-security.php', 'class-etelid-service-api.php', 'class-etelid-service-kyc.php') as $f) t(strpos(rd("$root/includes/$f"), 'secflows') === false && strpos(rd("$root/includes/$f"), 'etelid-sheet') === false, "$f untouched");
exit($bad ? 1 : 0);
