<?php
// Gebeya person card: source wiring checks (the look is tested by ui_card.js, run by hand).
$P = 0; $F = 0;
function t($ok, $name) { global $P, $F; if ($ok) { $P++; } else { $F++; echo "FAIL: $name\n"; } }
$d = __DIR__ . '/..';
$adm = file_get_contents("$d/api/admin.php");
$h = file_get_contents("$d/admin.html");
$pj = file_get_contents("$d/admin-panel.js");
$c = file_get_contents("$d/admin-card.js");
t(strpos($adm, "'phone_hint'") !== false && strpos($adm, "'etel_id'") !== false, 'capabilities answer has phone hint and EtelID');
t(strpos($adm, "substr(preg_replace('/[^0-9]/', '', (string) \$admin['phone']), -4)") !== false, 'phone is cut to the last 4 digits');
t(strpos($adm, "!\$isDemo && !empty(\$admin['etel_id'])") !== false, 'demo accounts show no EtelID');
t(strpos($h, 'admin-card.js') !== false, 'admin.html loads the card');
t(strpos($pj, "'egInitCard'") !== false && strpos($pj, "'egRefreshStaffBar'") !== false && strpos($pj, "'loadNotifPanel'") !== false, 'sign-in refreshes card, bar and bell (no reload)');
t(strpos($c, 'position:sticky;z-index:60;bottom:0') !== false, 'card is sticky at the bottom');
t(strpos($c, 'doLogout') !== false && strpos($c, 'EtelLangs') !== false && strpos($c, 'data-etel-display-open') !== false, 'menu uses sign out, language, display size');
t(strpos($c, 'password') === false && strpos($c, 'token') === false, 'card never touches password or token');
t(preg_match('/admin-panel\.js\?v=(\d+)/', $h, $m) && (int) $m[1] >= 9, 'admin-panel.js cache number bumped');
$nv = file_get_contents("$d/admin-nav.js");
t(strpos($h, 'admin-nav.js?v=') !== false, 'admin.html loads the Home/search/theme script');
t(strpos($nv, 'egBuildTabs') !== false && strpos($nv, '#eg-tabs') !== false && strpos(file_get_contents("$d/admin-panel.js"), 'egBuildTabs') !== false, 'phone bottom tab bar is built and refreshed after the role menu is applied');
t(strpos(file_get_contents("$d/admin-panel.js"), 'z-index:9998;width:min(340px') !== false, 'Health Monitor panel is sized to fit a phone');
t(!preg_match('/[^\x00-\x7F]/', $nv) && strlen($nv) < 30000, 'admin-nav.js is ASCII only and under 30KB');
t(strpos($pj, "home: () => { if (typeof egRenderHome") !== false && strpos($pj, "nav-item-home") !== false, 'admin-panel.js opens the Home page');
t(strpos($nv, 'eg_theme') !== false && strpos($nv, 'password') === false && strpos($nv, 'token') === false, 'theme is remembered; script never touches password or token');
t(strpos($nv, "EG_CAPS.indexOf('*')") !== false && strpos($nv, 'noopener') !== false && preg_match_all('#https://[a-z.]+etel\\.et/#', $nv) >= 9, 'Etel apps links: Super Admin only, safe new tab, no token');
echo "passed $P, failed $F\n"; exit($F ? 1 : 0);
