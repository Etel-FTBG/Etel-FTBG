<?php
/* Unit test for Premium step M2 (Connect & Pay accounts page + Telegram link).
 * Run: php EtelId/tests/premium_m2_unit.php
 * The old "Social & Bank Accounts" card and the Telegram tile in "More tools" move into premium places. Same server calls and fields. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m, $x = '') { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . ($c || $x === '' ? '' : " [$x]") . "\n"; if (!$c) $bad++; }
$root = realpath(dirname($_SERVER['SCRIPT_FILENAME']) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
$portal = rd("$root/templates/portal.php"); $card = rd("$root/public/js/portal-card.js"); $sf = rd("$root/templates/portal/secflows.php");
$ac = rd("$root/templates/portal/accounts.php"); $js = rd("$root/public/js/portal-accounts.js"); $css = rd("$root/public/css/etelid-accounts.css");
$prof = rd("$root/templates/portal/profile.php"); $myc = rd("$root/templates/portal/mycard.php"); $sjs = rd("$root/public/js/portal-secflows.js");
t($ac !== '' && $js !== '' && $css !== '', 'accounts.php, portal-accounts.js and etelid-accounts.css exist');
t(strpos($portal, 'templates/portal/accounts.php') !== false, 'portal.php includes the accounts page');
foreach (array('p-links-list', 'toggleLinkForm', 'saveLink()', 'deleteLink', 'renderLinksList', 'openTelegramLink', 'Social &amp; Bank Accounts', 'p-link-form', 'setLinkType') as $s) t(strpos($portal, $s) === false, "portal.php no longer has: $s");
t(strpos($portal, 'function openPlatformLogosModal') !== false && strpos($portal, 'eap-platform-logos-modal') !== false, 'the ADMIN platform-logos panel is untouched');
t(filesize("$root/templates/portal.php") < 158520, 'portal.php is smaller than before (158,520): ' . filesize("$root/templates/portal.php"));
/* routing */
t(strpos($card, "accounts: '#accounts'") !== false, 'portal-card.js knows the #accounts page');
t(strpos($myc, "eidView('accounts')") !== false, 'the Card page links to the accounts page');
t(strpos($prof, 'id="eid-tg-btn"') !== false && strpos($prof, 'tg_chat_id') !== false, 'the Profile page has the Telegram row (linked or not)');
/* page */
t(preg_match('/\son(change|input|submit|keydown)=/', $ac) === 0 && strpos($ac, '<style') === false && strpos($ac, 'style="') === false && preg_match('/<script(?![^>]*\bsrc=)/', $ac) === 0, 'no inline style or script in the accounts page');
t(strpos($ac, 'id="eid-ac-add"') !== false && strpos($ac, 'id="eid-ac-list"') !== false && strpos($ac, 'id="p-logos-admin-btn"') !== false && strpos($ac, 'hidden') !== false, 'list, add button, and the admin logos button (hidden until the server says is_admin)');
t(strpos($sf, 'id="eid-sh-link"') !== false && substr_count($sf, 'role="dialog"') === 4 && substr_count($sf, 'aria-modal="true"') === 4, 'the add/edit form is a 4th sheet in secflows.php, with dialog role');
foreach (array('eid-lk-social', 'eid-lk-bank', 'p-link-platform', 'p-link-account-name', 'p-link-value', 'eid-lk-save', 'eid-lk-del') as $id) t(strpos($sf, 'id="' . $id . '"') !== false, "form field $id");
t(strpos($sjs, 'window.eidSheet') !== false, 'portal-secflows.js shares open/close/post with the accounts script');
/* script: same calls and fields */
$acts = array(); if (preg_match_all("/post\('(etelid_[a-z0-9_]+)'/", $js, $m)) $acts = array_unique($m[1]); sort($acts);
t($acts === array('etelid_get_telegram_link', 'etelid_links_delete', 'etelid_links_list', 'etelid_links_save'), 'the script calls exactly the same 4 server actions as the old code', implode(',', $acts));
foreach (array('link_type', 'platform:', 'account_value', 'account_name', 'already_linked') as $f) t(strpos($js, $f) !== false, "it still sends / reads $f");
t(preg_match('/id:\s*PL\.editingId \|\| 0, link_type: PL\.type, platform:.*account_value:.*account_name:/', $js) === 1, 'save sends id, link_type, platform, account_value, account_name in the old order');
t(strpos($js, 'confirm(') === false && strpos($js, 'alert(') === false && strpos($js, 'eval(') === false && strpos($js, 'innerHTML') === false, 'no confirm, alert, eval or innerHTML (account text is set with textContent)');
t(strpos($js, 'window.loadLinks') !== false && strpos($js, 'window._PL') !== false, 'loadLinks and _PL stay global (the admin logos panel uses them)');
$all = $css . $js . $ac;
t(preg_match('/[^\x00-\x7F]/', $all) === 0, 'ASCII only');
t(preg_match('/[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]/u', $all) === 0 && strpos($css, 'gradient') === false && strpos($css, 'animation') === false && !preg_match('#https?://#', $css . $js), 'no emoji, gradient, animation or outside host');
$small = 0; if (preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $css, $fm)) foreach ($fm[1] as $x) if ((float) $x < 13) $small++;
t($small === 0, 'no font-size under 13px');
foreach (array('public/js/portal-accounts.js', 'public/css/etelid-accounts.css', 'templates/portal/accounts.php', 'templates/portal/secflows.php') as $f) t(filesize("$root/$f") < 30000, "$f under 30KB");
foreach (array('class-etelid-links.php', 'class-etelid-telegram.php', 'class-etelid-card.php', 'class-etelid-privacy.php') as $f) t(strpos(rd("$root/includes/$f"), 'portal-accounts') === false, "$f untouched");
exit($bad ? 1 : 0);
