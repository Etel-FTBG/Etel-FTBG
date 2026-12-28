<?php
/* Etel Madeya G1 (style base and frame): the driver page as the server sends it, the fonts and the plate drawing.
   php EtelMadeya/tests/madeya_g1_unit.php      (database settings: see madeya_testkit.php) */
require __DIR__ . '/madeya_testkit.php';
list($base, $pdo) = kit_start('madeya_test_g1');
$src = rtrim(kit_env('MADEYA_SRC', dirname(__DIR__)), '/');
$read = function ($f) use ($src) { return is_file("$src/$f") ? file_get_contents("$src/$f") : ''; };
$pdo->exec("INSERT INTO settings (setting_key, setting_value) VALUES ('site_phone','+251-900-111-222'), ('footer_links','Our partner | https://example.org'), ('footer_info','Test station note')");
$guest = new Visitor($base); $guest->get('/index.php'); $page = $guest->raw;
t('name on screen is Etel-Madeya', strpos($page, '<title>Etel-Madeya') !== false && strpos($page, 'class="m-name">Etel-Madeya<') !== false);
t('no outside fonts on the driver page', stripos($page, 'fonts.googleapis') === false);
t('four bottom tabs', preg_match_all('/class="nav-link[^"]*" data-page="(home|stations|mine|account)"/', $page) === 4);
t('the old top bar and big footer are gone', strpos($page, 'class="topbar"') === false && strpos($page, '<footer') === false);
t('account page: language, theme and help', strpos($page, 'id="accountPage"') !== false && strpos($page, 'id="langBtn"') !== false && strpos($page, 'id="accTheme"') !== false && strpos($page, '/delivery/help/?app=madeya') !== false);
t('no floating help or apps buttons', strpos($page, 'ETEL_NO_HELP_FAB') !== false && strpos($page, 'ETEL_NO_APPS') !== false);
t('settings from Admin still show: phone, links, note', strpos($page, '+251-900-111-222') !== false && strpos($page, 'href="https://example.org"') !== false && strpos($page, 'Test station note') !== false);
t('staff sign in link', strpos($page, 'href="controller.php"') !== false);
t('visitors have no Admin link', stripos($page, 'href="admin') === false);
$adm = new Visitor($base, array('admin_id' => 1)); $adm->get('/index.php'); t('an admin still has the link', strpos($adm->raw, 'href="admin/index.php"') !== false);
$mem = new Visitor($base, array('driver_member' => array('name' => 'Test <b>Driver', 'phone' => '0933000001'))); $mem->get('/index.php');
t('signed in: name is shown safely with sign out', strpos($mem->raw, 'Test &lt;b&gt;Driver') !== false && strpos($mem->raw, 'madLogout()') !== false);
foreach (array('outfit-400', 'outfit-700', 'noto-sans-ethiopic-400', 'noto-sans-ethiopic-700') as $f) {
    $mine = $read("assets/fonts/$f.woff2"); t("font $f is in the app", $mine !== '' && $mine === file_get_contents(dirname(__DIR__, 2) . "/delivery/fonts/$f.woff2"));
    $h = curl_init("$base/assets/fonts/$f.woff2"); curl_setopt_array($h, array(CURLOPT_RETURNTRANSFER => true, CURLOPT_PROXY => '')); curl_exec($h); t("font $f loads", curl_getinfo($h, CURLINFO_HTTP_CODE) === 200);
}
t('font licence is included', $read('assets/fonts/OFL-Outfit.txt') !== '');
$css = $read('assets/css/madeya-base-r1.css');
t('one plate drawing in the base style', strpos($css, '.plate{') !== false && strpos($css, '@font-face') !== false);
foreach (array('index.php', 'controller.php', 'admin/index.php') as $p) t("$p loads the plate style and the new plate script", preg_match('/madeya-base-r1\.css\?v=\d+/', $read($p)) && preg_match('/madeya-plates-r2\.js\?v=\d+/', $read($p)));
t('plate script draws the one plate', strpos($read('assets/js/madeya-plates-r2.js'), 'class="plate"') !== false);
t('new PHP is ASCII', $read('includes/driver_frame.php') !== '' && !preg_match('/[^\x00-\x7F]/', $read('includes/driver_frame.php')));
foreach (array('assets/css/madeya-base-r1.css', 'assets/css/madeya-frame-r1.css', 'includes/driver_frame.php', 'index.php', 'assets/js/driver-app-r8.js') as $f) t("$f under 30KB", $read($f) !== '' && strlen($read($f)) < 30000);
kit_finish();
