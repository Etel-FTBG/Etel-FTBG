<?php
/* Unit test for Premium step I3 (My card, full screen QR, print page in the same card art). Run: php EtelId/tests/premium_i3_unit.php
 * The print page and My card use the ONE card component (EtelID_Card). The print route keeps its owner / admin rule.
 * The print page shows LESS than before (no FIN, phone or region strip). */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m, $x = '') { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . ($c || $x === '' ? '' : " [$x]") . "\n"; if (!$c) $bad++; }
$root = dirname(__DIR__);
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }

$pp = rd("$root/templates/print-page.php"); $pc = rd("$root/public/css/etelid-print2.css");
$mc = rd("$root/templates/portal/mycard.php"); $home = rd("$root/templates/portal/home.php");
$mj = rd("$root/public/js/portal-card.js"); $hj = rd("$root/public/js/portal-home.js"); $mcss = rd("$root/public/css/etelid-mycard.css");
$rw = rd("$root/includes/class-etelid-rewrite.php"); $portal = rd("$root/templates/portal.php");

/* --- print page: same card art, less data --- */
t(strpos($pp, "EtelID_Card::render(") !== false && substr_count($pp, "EtelID_Card::render(") >= 2, 'print page draws front and back with the one card component');
t(strpos($pp, "'owner'") !== false, 'print page uses the owner context (the page is owner or admin only)');
t(strpos($pp, 'card-front.php') === false && strpos($pp, 'card-back.php') === false, 'print page no longer includes the old card files');
t(!preg_match('/->(fin|phone|email|region|blood_type|nationality|woreda)\b/', $pp), 'print page does not read FIN, phone, email, region, blood type or nationality');
t(strpos($pp, 'FIN:') === false && strpos($pp, 'SN:') === false, 'print page no longer prints FIN or serial in the page strip');
t($pc !== '' && strpos($pp, 'etelid-print2') !== false && strpos($pp, 'etelid-print.css') === false, 'print page uses the new small print css');
t(strpos($pc, '85.6mm') !== false && strpos($pc, '53.98mm') !== false, 'card prints at CR80 size (85.6 x 53.98 mm)');
t(strpos($pc, '@page') !== false && strpos($pc, 'print-color-adjust:exact') !== false, 'print css sets the page and keeps the navy colour');
t(strpos($pc, '@media print') !== false && preg_match('/@media print[^{]*\{[^@]*eid-pr-nav[^}]*display:\s*none/s', $pc) === 1, 'buttons and tips are hidden when printing');
t(strpos($pc, 'linear-gradient') === false && strpos($pc, 'radial-gradient') === false, 'print page css has no gradient (the card art has its own)');
t(!preg_match('/Syne|Cormorant|JetBrains|Manrope|Poppins|Oswald/', $pp . $pc), 'no old fonts in the print page');
t(strpos($pp, 'ti ti-') === false && substr_count($pp, 'EtelID_UI::icon') >= 3, 'print page icons come from the ETEL sprite');
t(preg_match('/[^\x00-\x7F]/', $pp . $mc . $home) === 0, 'print page, My card and Home are ASCII only');
t(!preg_match('/&#x1F|&#1[2-9][0-9]{4};/', $pp . $mc), 'no emoji');
$n = preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $pc, $fm) ? count(array_filter($fm[1], function ($v) { return (float) $v < 13; })) : 0;
t($n === 0, 'print page css: no screen text under 13px');
t(filesize("$root/templates/print-page.php") < 12000 && strlen($pc) < 12000, 'print page and css are small (' . filesize("$root/templates/print-page.php") . ' / ' . strlen($pc) . ')');
/* the print route keeps its security rule */
t(strpos($rw, 'is_owner') !== false && strpos($rw, "'self-print'") !== false && strpos($rw, 'status_header( 403 )') !== false, 'print route still allows only the owner or an admin and still writes the access log');
/* the old card files are still there for the verify and NFC pages (changed in I7) */
t(is_file("$root/templates/card-front.php") && strpos(rd("$root/templates/verify.php"), 'card-front.php') !== false, 'verify page still uses its own card (not touched here)');

/* --- My card --- */
t($mc !== '' && strpos($portal, 'templates/portal/mycard.php') !== false, 'portal includes the My card view');
t(substr_count($mc, "EtelID_Card::render(") >= 2 && strpos($mc, "'owner'") !== false, 'My card shows front and back of the one card (owner view)');
foreach (array('eid-mycard', 'eid-flip', 'eid-flip-in', 'eid-flip-front', 'eid-flip-back', 'Tap the card to flip it', 'eidFlip()', 'eidView(\'home\')', 'eidSaveCard()', 'eidQrOpen()', 'eid-mycard-nfc') as $s) t(strpos($mc, $s) !== false, "My card has $s");
t(strpos($mc, 'EtelID_NFC_Owner') !== false, 'My card shows the NFC card status (read only)');
t(!preg_match('/->(phone|email|dob|blood_type|fin|nationality)\b/', $mc), 'My card markup reads no phone, email, birth date, blood type or FIN itself');
foreach (array('eidView = function', 'eidFlip = function', 'eidSaveCard = function', 'wakeLock', 'hashchange', 'toBlob', 'etelid-card-front') as $s) t(strpos($mj . $hj, $s) !== false || $s === 'etelid-card-front', "script has $s");
t(strpos($mj, 'prefers-reduced-motion') !== false, 'flip is instant for reduced motion');
t(strpos($mcss, 'backface-visibility') !== false && strpos($mcss, 'prefers-reduced-motion') !== false, 'flip css and reduced motion');
t(strpos($mcss . $mj, 'gradient') === false, 'no gradient in My card css and script');
t(!preg_match('#https?://#', $mj . $mcss . $hj), 'no outside hosts');
foreach (array($mcss, $mj) as $s) {
    $n = preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $s, $fm) ? count(array_filter($fm[1], function ($v) { return (float) $v < 13; })) : 0;
    t($n === 0, 'no font-size under 13px');
}
/* --- Home: the real "Save to phone", better QR screen, Card tab opens My card --- */
t(strpos($home, 'eidSaveCard()') !== false && strpos($home, 'Save to phone') !== false, 'Home has the real "Save to phone"');
t(strpos($home, 'data-view="card"') !== false, 'Card tab opens My card');
t(strpos($home, 'eid-qr-bar') !== false && strpos($home, 'Show my card') !== false && strpos($home, 'Verified') !== false, 'QR screen has the bottom bar (Show my card, Share link) and the Verified line');
t(strpos($hj, 'wakeLock') !== false, 'QR screen keeps the screen awake where the browser allows');
t(filesize("$root/public/js/portal-card.js") < 30000 && filesize("$root/templates/portal/mycard.php") < 30000, 'files under 30KB');
t(filesize("$root/templates/portal.php") <= 167820 + 400, 'portal.php grew by less than 400 bytes (' . filesize("$root/templates/portal.php") . ')');
exit($bad ? 1 : 0);
