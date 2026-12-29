<?php
/* Unit test for the admin-dialog stylesheet fix (Etel-ID, 29 Dec 2026).
 * Run: php EtelId/tests/premium_a3_unit.php
 * Bug: since A1 the stylesheet that HIDES and styles the admin dialogs (.eap-modal) was linked only inside templates/portal/admin.php,
 * which stops early for every member who is not the site admin or staff. The dialogs' HTML is on the page for everybody, so an ordinary
 * member saw all ten admin dialogs dumped on the page as plain text. The stylesheet must be linked by portal.php itself, in the head. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m, $x = '') { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . ($c || $x === '' ? '' : " [$x]") . "\n"; if (!$c) $bad++; }
$root = realpath(dirname($_SERVER['SCRIPT_FILENAME']) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
$portal = rd("$root/templates/portal.php"); $ad = rd("$root/templates/portal/admin.php"); $kit = rd("$root/public/css/etelid-adminkit.css");
$head = substr($portal, 0, (int) strpos($portal, '</head>'));
t($portal !== '' && $head !== '' && $kit !== '', 'portal.php, its head and etelid-adminkit.css exist');
t(strpos($head, 'public/css/etelid-adminkit.css') !== false, 'portal.php links etelid-adminkit.css in the head, for every member (not only admins)');
t(preg_match('/\.eap-modal\{[^}]*display:none/', $kit) === 1, 'etelid-adminkit.css hides every .eap-modal by default');
$pos = strpos($ad, 'return;'); $lnk = strpos($ad, 'etelid-adminkit.css');
t($lnk === false || $pos === false || $lnk < $pos, 'admin.php does not keep the only link after its early return for non-admins');
$n = substr_count($portal, 'class="eap-modal"');
foreach (glob("$root/templates/portal/*.php") as $f) $n += substr_count(rd($f), 'class="eap-modal"');
t($n >= 10, 'the admin dialogs are on the page for every member, so the stylesheet is needed there (' . $n . ' dialogs)', (string) $n);
t(strpos($head, 'public/css/etelid-adminkit.css') < strpos($portal, 'class="eap-modal"'), 'the stylesheet comes before the first dialog');
t(filesize("$root/templates/portal.php") > 0 && substr_count($portal, '<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . \'public/css/etelid-adminkit.css') === 1, 'exactly one link in portal.php');
exit($bad ? 1 : 0);
