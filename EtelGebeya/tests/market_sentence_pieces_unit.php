<?php
/**
 * Market: sentences that came in pieces can be translated whole.
 *
 * The family language picker (Oromo, Tigrinya, Somali) swaps each text on
 * screen for its translation. Some Market sentences were built from
 * pieces ("Showing" <b>12</b> "of" <b>40</b> "products in" <b>Phones</b>;
 * "Built with" star "in Ethiopia"; "I agree to the" link "and" link;
 * "The marketplace" / "built for" <em>Ethiopia</em>). Each piece was
 * translated alone, in English word order, so the sentence came out
 * wrong or stayed English.
 *
 * Checks: each of those sentences is now one text on the page, and the
 * shared table has Oromo, Tigrinya and Somali drafts for it ({n}/{t} for
 * the parts that change); agree lines are "lead:" then the links, so
 * each link is a whole name that translates alone.
 *
 * Run: php EtelGebeya/tests/market_sentence_pieces_unit.php
 */
require __DIR__ . '/lib/harness.php';

$repo = dirname(eg_root());
$en = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/en.json'), true);
$am = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/am.json'), true);
$table = array();
foreach (explode("\n", file_get_contents($repo . '/tools/i18n/strings.tsv')) as $i => $line) {
    if ($i === 0 || trim($line) === '') continue;
    $c = explode("\t", $line) + array('', '', '', '', '', '');
    $table[trim($c[0])] = array('om' => trim($c[2]), 'ti' => trim($c[3]), 'so' => trim($c[4]));
}
function eg_has3b($table, $text) {
    return isset($table[$text]) && $table[$text]['om'] !== '' && $table[$text]['ti'] !== '' && $table[$text]['so'] !== '';
}

echo "Shared table\n";
foreach (array('Showing {n1} of {n2} products in {t}', 'Built with love in Ethiopia', 'I agree to:', 'I have read and accept:', 'The marketplace', 'built for Ethiopia.', 'Market terms') as $p) {
    eg_ok(eg_has3b($table, $p), "\"$p\" has om, ti and so drafts");
}
$sr = $table['Showing {n1} of {n2} products in {t}'] ?? array('om' => '', 'ti' => '', 'so' => '');
eg_ok(strpos($sr['om'] . $sr['ti'] . $sr['so'], '{n1}') !== false && substr_count($sr['om'] . $sr['ti'] . $sr['so'], '{t}') === 3, 'the translations keep {n1}, {n2} and {t}');

echo "Language files\n";
eg_ok(($en['category.showing_results'] ?? '') === 'Showing :shown of :total products in :cat', 'English count line is plain text, no bold pieces');
eg_ok(isset($am['category.showing_results']) && strpos($am['category.showing_results'], '<') === false, 'Amharic count line is plain text too');
eg_ok(($en['storefront.footer.built_line'] ?? '') === 'Built with love in Ethiopia' && !empty($am['storefront.footer.built_line']), 'footer line is one text (en and am)');
eg_ok(($en['auth.terms_agree'] ?? '') === 'I agree to:' && ($en['sell.agree.prefix'] ?? '') === 'I have read and accept:', 'agree lines are a lead with a colon');
eg_ok(($en['auth.brand_title_2'] ?? '') === 'built for Ethiopia.' && !empty($am['auth.brand_title_2']), 'login headline second line is one text');
foreach (array('auth.brand_title_2_prefix', 'auth.brand_title_2_em', 'storefront.footer.built_with', 'storefront.footer.in_ethiopia') as $k) {
    eg_ok(!isset($en[$k]) && !isset($am[$k]), "old piece $k is gone");
}

echo "Versions\n";
eg_ok(strpos(file_get_contents($repo . '/delivery/js/etel-langs.js'), "i18n/' + cur + '.js?v=13'") !== false, 'the picker asks for the rebuilt dictionaries (?v=13)');
foreach (array('public', 'dark') as $lay) {
    eg_ok(strpos(file_get_contents(eg_root() . "/app/Views/_layouts/$lay.php"), '/delivery/js/etel-langs.js?v=16"') !== false, "$lay layout loads the picker with ?v=16");
}

echo "Pages\n";
$seed = eg_seed_live_like();
list($proc, $port) = eg_start($seed);
list($st, $html) = eg_get($port, '/');
eg_ok($st === 200 && preg_match('#>\s*Built with love in Ethiopia\s*<#', $html) === 1, 'footer shows "Built with love in Ethiopia" as one text');
list($st, $html) = eg_get($port, '/register');
eg_ok($st === 200 && preg_match('#>\s*I agree to:\s*<a#', $html) === 1, 'register: "I agree to:" then the links');
eg_ok(strpos($html, 'I agree to the') === false, 'register: no "I agree to the" piece');
list($st, $html) = eg_get($port, '/login');
eg_ok($st === 200 && preg_match('#<em>built for Ethiopia\.</em>#', $html) === 1, 'login: "built for Ethiopia." is one text');
list($st, $html) = eg_get($port, '/sell');
eg_ok($st === 200 && preg_match('#I have read and accept:\s*<a#', $html) === 1 && strpos($html, 'Seller rules</a>,') === false, 'sell form: "I have read and accept:" then the links, no comma piece');
$cat = '';
foreach (array('/category/electronics', '/category/phones', '/categories') as $u) {
    list($st, $h) = eg_get($port, $u);
    if ($st === 200 && strpos($h, 'l-head') !== false) { $cat = $h; break; }
}
if ($cat === '' && preg_match('#href="([^"]*/category/[^"]+)"#', $html . eg_get($port, '/')[1], $cm)) {
    list($st, $cat) = eg_get($port, preg_replace('#^https?://[^/]+#', '', $cm[1]));
}
// E3 (approved look): the category count is one text under the title.
eg_ok(preg_match('#<h1>[^<]+</h1><p>\s*Products: [\d,]+ . Shops: \d+\s*</p>#u', $cat) === 1, 'category: the count line is one text');

eg_done();
