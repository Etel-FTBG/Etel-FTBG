<?php
/* Unit test for Premium step I9 (desktop portal layout). Run: php EtelId/tests/premium_i9_unit.php
 * Desktop (900px and wider) gets: a left menu (the same 5 links, the bottom tabs turned into a side rail), a wider page,
 * Home in two columns. Phone looks exactly as before. This step is look only: no PHP logic, no security file changes. */
$bad = 0;
function t($c, $m) { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = realpath(dirname($_SERVER['SCRIPT_FILENAME']) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
$css = rd("$root/public/css/etelid-desktop.css"); $home = rd("$root/templates/portal/home.php"); $hc = rd("$root/public/css/etelid-home.css"); $portal = rd("$root/templates/portal.php");
t($css !== '', 'etelid-desktop.css exists');
t(strpos($home, 'etelid-desktop.css') !== false, 'Home loads the desktop css (with a ?v= version)');
t(strpos($hc, '.eid-home-tabs{display:none}') === false, 'the old rule that HID the menu on desktop is gone (desktop had no menu at all)');
t(preg_match('/@media\s*\(min-width:\s*900px\)/', $css) === 1, 'desktop rules sit inside @media (min-width:900px), so phone is unchanged');
$outside = preg_replace('/@media\s*\(min-width:\s*900px\)\s*\{(?:[^{}]|\{[^{}]*\})*\}/s', '', $css);
t(strpos($outside, '.p-wrap') === false && strpos($outside, '.eid-home-tabs') === false, 'outside the media query nothing touches the page grid or the menu: only the Home wrappers (display:contents) and the two old banners');
t(strpos($css, '.eid-home-tabs') !== false && strpos($css, 'position:sticky') !== false, 'the menu is a sticky side rail');
t(strpos($css, 'grid-template-columns') !== false && strpos($css, '.p-wrap') !== false, 'the page is a grid: menu + content');
t(strpos($home, 'eid-home-l') !== false && strpos($home, 'eid-home-r') !== false, 'Home has a left column (card, buttons) and a right column');
t(substr_count($home, '<nav class="eid-home-tabs"') === 1 && substr_count($home, 'data-view=') >= 5, 'one menu, 5 links (Home, Card, Apps, Security, Profile), same markup for phone and desktop');
foreach (array('home', 'card', 'apps', 'security', 'profile') as $v) t(strpos($home, "eidView('$v')") !== false, "menu link $v still calls eidView");
t(preg_match('/min-height:\s*4[4-9]px|min-height:\s*5\d px/', $css) === 1, 'menu links are at least 44px high');
t(strpos($css, ':focus-visible') !== false && strpos($css, ':hover') !== false, 'menu has focus and hover states');
t(preg_match('/\.eid-home-score-tx\{[^}]*min-height:44px/', $hc) === 1, 'the Home security text link is a 44px target (the final check found it was 35px)');
t(strpos($css, 'transition') === false && strpos($css, 'animation') === false, 'the desktop layout adds no motion (so nothing to reduce)');
t(strpos($css, 'gradient') === false && !preg_match('#https?://#', $css) && !preg_match('/Syne|Cormorant|JetBrains|Manrope|Poppins|Oswald/', $css), 'no gradient, no outside host, no old font');
$small = 0; if (preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $css, $fm)) foreach ($fm[1] as $x) if ((float) $x < 13) $small++;
t($small === 0, 'no font-size under 13px');
foreach (array('.eid-mycard', '.eid-security-view', '.eid-profile-view', '.eid-apps-view', '.eid-emerg-view', '.eid-lost-view') as $c) t(strpos($css, $c) !== false, "view $c has a desktop width");
t(strpos($css, '#etelid-pass2-banner') !== false && strpos($css, '#etelid-complete-profile-banner') !== false, 'the two old banners get flat colours and readable text (they were pale text on pale gold)');
t(preg_match('/#B3261E|#8A6100/', $css) === 1, 'uses the design colours');
t(strlen($css) < 30000, 'css under 30KB (' . strlen($css) . ')');
t(preg_match('/[^\x00-\x7F]/', $css . $home) === 0, 'ASCII only');
t(filesize("$root/templates/portal.php") <= 166237, 'portal.php did not grow (' . filesize("$root/templates/portal.php") . ')');
t(filesize("$root/templates/portal/home.php") < 30000, 'home.php under 30KB');
/* final check 2: the portal top bar and two NFC page buttons were 34-41px */
$pro = rd("$root/public/css/etelid-portal-pro.css"); $nfcc = rd("$root/public/css/nfc-premium.css"); $nem = rd("$root/public/js/nfc-emergency.js");
$tail = substr($pro, strrpos($pro, '/* final check 2'));
t(strpos($pro, '/* final check 2') !== false && preg_match('/\.p-theme-btn\{[^}]*width:44px;height:44px/', $tail) === 1, 'portal top bar: the theme button is 44px');
t(preg_match('/\.p-signout\{[^}]*min-height:44px/', $tail) === 1 && preg_match('/@media \(max-width:600px\)\{[^}]*\.p-signout\{[^}]*width:44px;height:44px/', $tail) === 1, 'portal top bar: Sign out is 44px high on desktop and 44px square on a phone');
t(preg_match('/\.np-eye \{[^}]*width: 44px; height: 44px/', $nfcc) === 1, 'NFC page: the show-password eye is 44px');
t(strpos($nem, 'min-height:44px') !== false, 'NFC page: the Emergency info button is at least 44px high');
foreach (array('class-etelid-auth.php', 'class-etelid-2fa.php', 'class-etelid-webauthn.php', 'class-etelid-service-api.php', 'class-etelid-service-kyc.php', 'class-etelid-card-block.php', 'class-etelid-nfc.php', 'class-etelid-nfc-emergency.php', 'class-etelid-security.php') as $f) t(strpos(rd("$root/includes/$f"), 'etelid-desktop') === false, "$f untouched");
exit($bad ? 1 : 0);
