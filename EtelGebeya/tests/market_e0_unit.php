<?php
/**
 * E0 cleanup of the approved look (Dec 2026).
 *  - no floating Aa / apps / help / AI buttons: they are in a header menu;
 *  - no "nationwide" or "all regions" claim;
 *  - a saving is shown in ETB, never as a percent;
 *  - light text on the boxes that stay dark;
 *  - storage/backups is not in git;
 *  - deploy_schema.sql has the live columns, and the installer uses it.
 *
 * Run: php EtelGebeya/tests/market_e0_unit.php
 */
require __DIR__ . '/lib/harness.php';
$root = eg_root();

$seed = eg_seed_live_like() . "
UPDATE products SET compare_price=20500 WHERE id=1;
";
list($proc, $port) = eg_start($seed);

echo "No floating buttons\n";
foreach (array('/', '/cart', '/search?q=iphone', '/login', '/product/iphone-x') as $path) {
    list($st, $html) = eg_get($port, $path);
    eg_ok(strpos($html, 'window.ETEL_NO_HELP_FAB = true') !== false, "$path: floating help button is off");
    eg_ok(preg_match('#etel-display-settings\.js[^>]*data-fab="off"#', $html) === 1, "$path: floating Aa button is off");
    eg_ok(strpos($html, 'data-eg-more') !== false && strpos($html, 'id="eg-more"') !== false, "$path: the header has the menu");
    eg_ok(preg_match('#css/market-e0\.css\?v=\d#', $html) === 1, "$path: loads market-e0.css");
}
$css = (string)@file_get_contents($root . '/public/assets/css/market-e0.css');
eg_ok(preg_match('/#etel-apps-btn,\s*#etelai-bubble\s*\{\s*display:\s*none\s*!important/', $css) === 1, 'the apps and AI bubbles are hidden');
list($st, $html) = eg_get($port, '/');
foreach (array('data-etel-display-open', '/delivery/help/?app=gebeya', 'data-eg-apps', 'data-eg-ai', 'data-eg-lang') as $needle) {
    eg_ok(strpos($html, $needle) !== false, "menu item: $needle");
}
$dark = file_get_contents($root . '/app/Views/_layouts/dark.php');
eg_ok(strpos($dark, '_etel_more') !== false, 'seller, courier and admin panels use the same menu');

echo "No claim we cannot prove\n";
foreach (array('en', 'am') as $l) {
    // Values only: an old key name may still say "nationwide".
    $json = implode("\n", array_filter(json_decode(file_get_contents($root . "/app/Views/i18n/$l.json"), true), 'is_string'));
    eg_ok(!preg_match('/nationwide|all regions|across Ethiopia|\x{1260}\x{1218}\x{120B} \x{1200}\x{1308}|\x{1201}\x{1209}\x{121D} \x{12AD}\x{120D}\x{120E}\x{127D}|\x{1260}\x{1218}\x{120B}\x{12CD} \x{12A2}\x{1275}\x{12EE}\x{1335}\x{12EB}/iu', $json), "$l.json has no nationwide claim");
}

echo "Savings in ETB, not percent\n";
foreach (array('/', '/product/iphone-x') as $path) {
    list($st, $html) = eg_get($port, $path);
    $text = eg_text($html);
    eg_ok(strpos($text, 'Save ETB 500') !== false, "$path: says Save ETB 500");
    eg_ok(!preg_match('/-\s?\d+\s?%/', $text), "$path: no -N% badge");
}

echo "Readable text on dark boxes\n";
foreach (array('.search-hero', '.cart-empty', '.auth-card') as $box) {
    eg_ok(strpos($css, $box) !== false, "market-e0.css covers $box");
}

echo "Repository\n";
$tracked = shell_exec('git -C ' . escapeshellarg($root) . ' ls-files storage/backups 2>/dev/null');
eg_ok(trim((string)$tracked) === '', 'storage/backups is not in git');
eg_ok(strpos(file_get_contents($root . '/../.gitignore'), 'EtelGebeya/storage/backups/') !== false, '.gitignore lists it');

echo "Install files\n";
$sql = file_get_contents($root . '/database/deploy_schema.sql');
$live = json_decode((string)@file_get_contents(__DIR__ . '/lib/live_columns.json'), true);
$have = array();
preg_match_all('/CREATE TABLE IF NOT EXISTS `(\w+)` \((.*?)\n\) ENGINE/s', $sql, $m, PREG_SET_ORDER);
foreach ($m as $t) {
    preg_match_all('/^\s*`(\w+)`\s/m', $t[2], $c);
    $have[$t[1]] = $c[1];
}
$bad = array();
foreach ((array)$live as $table => $cols) {
    if (!isset($have[$table]) || $have[$table] !== $cols) $bad[] = $table;
}
eg_ok(count((array)$live) > 40 && !$bad, 'deploy_schema.sql matches the live columns ' . implode(',', array_slice($bad, 0, 8)));
$seedSql = file_get_contents($root . '/database/seed.sql');
eg_ok(strpos($seedSql, '`eg_') === false, 'seed.sql has no old eg_ prefix');
preg_match_all('/^\s*\((\d+,[^\n]*)\)[,;]?\s*$/m', $seedSql, $rows);
$short = preg_grep('/\\bbi-/', $rows[1]);
eg_ok(count($rows[1]) > 15 && !$short, 'every seed category row fits its columns (no left-over icon)');
$ins = file_get_contents($root . '/app/Controllers/InstallController.php');
eg_ok(strpos($ins, 'database/deploy_schema.sql') !== false && !preg_match('/\beg_(users|user_roles)\b/', $ins), 'the installer uses the live schema and table names');

eg_done();
