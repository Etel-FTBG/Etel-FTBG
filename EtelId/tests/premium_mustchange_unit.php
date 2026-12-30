<?php
/* Unit test: the "Set a new password" screen after a temporary password, and the two first-visit banners still in the old style.
 * Run: php EtelId/tests/premium_mustchange_unit.php */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m) { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = realpath(__DIR__ . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
$portal = rd("$root/templates/portal.php"); $part = rd("$root/templates/portal/mustchange.php");
$js = rd("$root/public/js/portal-mustchange.js"); $css = rd("$root/public/css/etelid-firstrun.css");
t($part !== '' && $js !== '' && $css !== '', 'the partial, its script and its css exist');
t(strpos($portal, 'templates/portal/mustchange.php') !== false && strpos($portal, 'id="etelid-mcp-overlay"') === false && strpos($portal, 'mcpPwCheckItem') === false, 'portal.php uses the partial; the old box and its script are gone');
/* the finished page */
define('ETELID_URL', 'https://x.test/'); define('ETELID_PATH', "$root/");
function esc_url($s) { return $s; } function esc_attr($s) { return htmlspecialchars($s, ENT_QUOTES); } function esc_html($s) { return htmlspecialchars($s, ENT_QUOTES); }
function home_url($p) { return 'https://x.test' . $p; }
class EtelID_UI { public static function icon($n) { return '<svg><use href="s.svg#i-' . $n . '"/></svg>'; } }
$render = function ($must) use ($root) { if (!is_file("$root/templates/portal/mustchange.php")) return ''; $etelid_must_change = $must; $ajax = '/ajax'; $nonce = 'n0'; ob_start(); include "$root/templates/portal/mustchange.php"; return ob_get_clean(); };
$html = $render(true);
t(strpos($render(false), 'etelid-mcp-overlay') === false && ($html === '' || strpos($render(false), 'etelid-firstrun.css') !== false), 'no screen once the password is set, the banner styles still load');
foreach (array('mcp-old', 'mcp-new', 'mcp-confirm') as $id) t(strpos($html, 'id="' . $id . '"') !== false && strpos($html, 'data-eye="' . $id . '"') !== false, "$id has a Show button");
t(strpos($html, 'autocomplete="current-password"') !== false && substr_count($html, 'autocomplete="new-password"') === 2, 'password managers can fill the fields');
t(strpos($part, 'style="') === false && !preg_match('/\son(click|input|change|submit)=/', $part) && !preg_match('/<script(?![^>]*\bsrc=)/', $part), 'no inline styles, handlers or scripts');
t(strpos($js, 'etelid_auth_change_password') !== false && strpos($js, 'old_password') !== false && strpos($js, 'new_password') !== false && strpos($js, 'confirm_password') !== false, 'the same server call and fields');
t(strpos($js, 'etelid_auth_logout') !== false, 'a person without the temporary password can sign out');
t(strpos($js . $part, '[OK]') === false && strpos($part, '[ ]') === false, 'no [OK] text marks');
t(strpos($css, '#etelid-pv-banner') !== false && strpos($css, '#etelid-limited-banner') !== false, 'the phone and limited banners are restyled');
$sheet = rd("$root/templates/portal/secflows.php") . rd("$root/templates/reset-password.php") . rd("$root/public/js/portal-secflows.js") . rd("$root/public/js/reset.js");
t(!preg_match('/at least 6|< ?6\b/i', $sheet), 'the other password screens ask for 8, the same as the server');
echo $bad ? "FAILED: $bad\n" : "all ok\n"; exit($bad ? 1 : 0);
