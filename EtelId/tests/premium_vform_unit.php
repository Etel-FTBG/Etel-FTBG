<?php
/* Unit test for the Premium v2 [etelid_verify] widget (templates/verify-form.php + public/css/etelid-vform.css).
 * Run: php EtelId/tests/premium_vform_unit.php
 * Look and feel only. The widget sits INSIDE a normal website page, so its css must only touch its own box (.eid-vf).
 * What it looks up and what it shows (Etel-ID, name, company, expiry, status) is exactly as before; nothing private is added. */
define('ABSPATH', '/');
$bad = 0;
function t($c, $m) { global $bad; echo ($c ? 'ok   ' : 'FAIL ') . $m . "\n"; if (!$c) $bad++; }
$root = realpath(dirname($_SERVER['SCRIPT_FILENAME']) . '/..');
function rd($p) { return is_file($p) ? file_get_contents($p) : ''; }
function esc_html($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_attr($s) { return htmlspecialchars((string) $s, ENT_QUOTES); } function esc_url($s) { return htmlspecialchars((string) $s, ENT_QUOTES); }
function sanitize_text_field($s) { return trim(strip_tags((string) $s)); } function wp_unslash($s) { return $s; }
define('ETELID_URL', 'https://x/p/'); define('ETELID_PATH', $root . '/');
$M = (object) array('id' => 7, 'etel_id' => 'EG-2026-00007', 'full_name' => 'Hana Bekele', 'status' => 'active', 'primary_company' => 'Etel Group', 'expiry_date' => '2030-12-01', 'phone' => '+251911SENTINEL', 'email' => 'SENTINEL@x.et', 'dob' => '1971-02-03SENTINEL', 'fin' => 'SENTINEL-FIN', 'card_number' => '4532007', 'blood_type' => 'SENTINEL-O', 'region' => 'SENTINEL-REGION');
class EtelID_DB { static function get_by_etel_id($q) { global $M; return strtoupper(trim($q)) === 'EG-2026-00007' ? clone $M : null; } static function get_by_card($q) { global $M; return preg_replace('/\D/', '', $q) === '4532007' ? clone $M : null; } static function increment_scan($i) {} static function log() {} }
class EtelID_QR { static function verify_url($i) { return 'https://x/verify/' . $i; } }
class EtelID_UI { static function icon($n, $c = '') { return '<svg class="eid-ic ' . $c . '"><use href="#i-' . $n . '"/></svg>'; } }
function page($q, $status = 'active') { global $M; $M->status = $status; $_GET = $q === null ? array() : array('eid_q' => $q); ob_start(); include ETELID_PATH . 'templates/verify-form.php'; return ob_get_clean(); }
$blank = page(null); $ok = page('EG-2026-00007'); $card = page('4532 007'); $sus = page('EG-2026-00007', 'suspended'); $rev = page('EG-2026-00007', 'revoked'); $none = page('EG-9999-00001'); $xss = page('<script>alert(1)</script>x');
$tpl = rd("$root/templates/verify-form.php"); $css = rd("$root/public/css/etelid-vform.css");
t(strlen($blank) > 500 && strpos($blank, 'name="eid_q"') !== false, 'the lookup form renders (field eid_q, GET)');
foreach (array('blank' => $blank, 'ok' => $ok, 'sus' => $sus, 'rev' => $rev, 'none' => $none) as $k => $pg) t(substr_count($pg, '<style') === 0 && strpos($pg, 'style="') === false && strpos($pg, '<script') === false && strpos($pg, 'ti ti-') === false, "($k) no inline style, no script, no icon font");
t(strpos($blank, 'etelid-vform.css') !== false && strpos($blank, 'etelid-fonts.css') !== false && strpos($blank, 'etelid-public.css') === false && strpos($blank, 'etelid-icons.css') === false, 'loads its own css and the fonts; the old public css and the icon font are gone');
t(strpos($blank, 'class="eid-vf"') !== false, 'everything sits in one box with the class eid-vf');
t(preg_match('/<label[^>]*for="eid-vf-q"/', $blank) === 1 && strpos($blank, 'id="eid-vf-q"') !== false, 'the field has a real label');
t(strpos($ok, 'Verified') !== false && strpos($ok, 'EG-2026-00007') !== false && strpos($ok, 'Hana Bekele') !== false && strpos($ok, 'Etel Group') === false && strpos($ok, '2030-12-01') !== false, 'a valid ID shows status, Etel-ID, name and expiry, and NO company (privacy step)');
t(strpos($ok, 'https://x/verify/EG-2026-00007') !== false, 'and a link to the public verify page');
t(strpos($card, 'Hana Bekele') === false && strpos($card, 'No Etel-ID found') !== false, 'a 16-digit card number no longer finds anyone (privacy step)');
t(strpos($ok . $card . $sus . $rev, 'SENTINEL') === false && strpos($ok . $card, '4532007') === false, 'nothing private is shown: no phone, email, birth date, FIN, blood type, region or card number');
t(strpos($sus, 'suspended') !== false && strpos($rev, 'revoked') !== false, 'suspended and revoked IDs say so');
t(strpos($none, 'No Etel-ID found') !== false && strpos($none, 'Hana') === false, 'an unknown ID: a clear message, no name');
t(strpos($xss, '<script>') === false && strpos($xss, '&lt;script&gt;') === false || strpos($xss, 'alert(1)') === false, 'what was typed is never printed as HTML');
t(strpos($blank, 'No Etel-ID found') === false && strpos($blank, 'Verified') === false, 'an empty visit shows only the form');
t($css !== '', 'etelid-vform.css exists');
/* the css must not touch the website around it */
$bare = preg_replace('#/\*.*?\*/#s', '', $css); $loose = array();
if (preg_match_all('/([^{}@]+)\{/', $bare, $m)) foreach ($m[1] as $sel) foreach (explode(',', $sel) as $one) { $one = trim($one); if ($one === '' || preg_match('/^\d+%$|^from$|^to$|^media /', $one)) continue; if (strpos($one, '.eid-vf') === false) $loose[] = $one; }
t(!$loose, 'every css rule is inside .eid-vf (nothing leaks into the website page)', implode(' | ', array_slice($loose, 0, 3)));
t(preg_match('/[^\x00-\x7F]/', $css . $tpl) === 0, 'ASCII only');
t(preg_match('/[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}\x{2B50}\x{2705}]/u', $css . $tpl) === 0, 'no emoji');
t(strpos($css, 'gradient') === false && strpos($css, 'animation') === false && !preg_match('#https?://#', $css) && !preg_match('/Syne|Cormorant|JetBrains|Manrope|Poppins|Oswald/', $css), 'no gradient, no animation, no outside host, no old font');
$small = 0; if (preg_match_all('/font-size:\s*(\d+(?:\.\d+)?)px/', $css, $fm)) foreach ($fm[1] as $x) if ((float) $x < 13) $small++;
t($small === 0, 'no font-size under 13px');
t(strpos($css, 'min-height:48px') !== false && strpos($css, 'prefers-color-scheme') === false && strpos($css, 'data-eid-theme="dark"') !== false, 'inputs and the button are 48px; dark only when the page says so (data-eid-theme), not by guessing');
t(filesize("$root/public/css/etelid-vform.css") < 30000 && filesize("$root/templates/verify-form.php") < 30000, 'files under 30KB');
foreach (array('class-etelid-ajax.php', 'class-etelid-db.php', 'class-etelid-shortcodes.php', 'class-etelid-auth.php', 'class-etelid-security.php') as $f) t(strpos(rd("$root/includes/$f"), 'etelid-vform') === false, "$f untouched");
exit($bad ? 1 : 0);
