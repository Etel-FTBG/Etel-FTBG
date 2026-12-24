<?php
/**
 * Market: Oromo, Tigrinya and Somali cover the shopper pages.
 *
 * The Market already loads the family language picker (Delivery's
 * /delivery/js/etel-langs.js): English and Amharic come from the Market's
 * own files, Oromo, Tigrinya and Somali from the shared table
 * tools/i18n/strings.tsv (English text on screen -> translation). Before
 * this change most Market texts were not in that table, so they stayed
 * English. Afar stays "coming soon" until a native translator fills it.
 *
 * Checks: the main shopper texts (taken from the Market's own en.json,
 * so a changed English wording is caught) have om, ti and so drafts;
 * texts with a number use the picker's {n}/{t} form; the dictionaries
 * were rebuilt and are asked for with a new version; the search page no
 * longer shows a literal ":q".
 *
 * Run: php EtelGebeya/tests/market_languages_unit.php
 */
require __DIR__ . '/lib/harness.php';

$repo = dirname(eg_root());
$en = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/en.json'), true);
$table = array();
foreach (explode("\n", file_get_contents($repo . '/tools/i18n/strings.tsv')) as $i => $line) {
    if ($i === 0 || trim($line) === '') continue;
    $c = explode("\t", $line) + array('', '', '', '', '', '');
    $table[trim($c[0])] = array('om' => trim($c[2]), 'ti' => trim($c[3]), 'so' => trim($c[4]));
}
function eg_has3($table, $text) {
    return isset($table[$text]) && $table[$text]['om'] !== '' && $table[$text]['ti'] !== '' && $table[$text]['so'] !== '';
}

echo "Shopper texts in the shared table (om, ti, so)\n";
// E0 (Dec 2026): the delivery and seller-banner lines now say Hawassa; their
// Oromo, Tigrinya and Somali drafts are not written yet (English shows).
$keys = array(
    'storefront.home.shop_by_category', 'storefront.home.shop_by_category_sub', 'storefront.home.featured_products',
    'storefront.home.hero_title_2', 'storefront.home.hero_sub', 'storefront.home.trust_buyer_protection',
    'storefront.home.promo_sellers_sub',
    'storefront.catnav.all_products', 'storefront.catnav.home_living', 'storefront.topbar.sell_link',
    'storefront.cart.empty_title', 'storefront.cart.empty_sub', 'storefront.cart.start_shopping',
    'storefront.search.try_different_keywords', 'storefront.product.no_description', 'storefront.product.new_seller',
    'storefront.product.add_to_wishlist', 'storefront.footer.tagline', 'storefront.footer.seller_guide',
    'product.add_to_cart', 'product.in_stock', 'site.search.placeholder', 'a11y.quantity', 'common.no_results',
);
$missing = array();
foreach ($keys as $k) {
    if (!isset($en[$k]) || !eg_has3($table, $en[$k])) $missing[] = $k;
}
eg_ok(count($missing) === 0, count($keys) . ' main shopper texts have Oromo, Tigrinya and Somali drafts' . ($missing ? ' (missing: ' . implode(', ', $missing) . ')' : ''));
$count = 0;
foreach ($en as $k => $v) {
    if (is_string($v) && strpos($k, 'storefront.') === 0 && eg_has3($table, $v)) $count++;
}
eg_ok($count >= 100, "at least 100 storefront texts are covered (now $count)");

echo "Texts with a number or a name\n";
foreach (array('Only {n} left!', '{n} products available', 'Reviews ({n})', 'Member since {t}', 'No products found for "{t}"') as $p) {
    eg_ok(eg_has3($table, $p), "\"$p\" is in the table with {n}/{t}");
}
eg_ok(strpos($table['Only {n} left!']['om'] ?? '', '{n}') !== false && strpos($table['Member since {t}']['so'] ?? '', '{t}') !== false, 'the translations keep the {n} / {t} marks');

echo "Dictionaries\n";
$om = file_get_contents($repo . '/delivery/i18n/om.js');
eg_ok(strpos($om, '"Shop by Category":') !== false && strpos($om, '"Your cart is empty":') !== false, 'delivery/i18n/om.js was rebuilt from the table');
eg_ok(preg_match("#i18n/' \+ cur \+ '\.js\?v=(\d+)'#", file_get_contents($repo . '/delivery/js/etel-langs.js'), $dv) === 1 && (int)$dv[1] >= 12, 'the picker asks for the new dictionaries (?v=12 or later)');
$pub = file_get_contents(eg_root() . '/app/Views/_layouts/public.php');
$dark = file_get_contents(eg_root() . '/app/Views/_layouts/dark.php');
eg_ok(preg_match('#/delivery/js/etel-langs\.js\?v=(\d+)"#', $pub, $pv) === 1 && (int)$pv[1] >= 15 && preg_match('#/delivery/js/etel-langs\.js\?v=(\d+)"#', $dark, $kv) === 1 && (int)$kv[1] >= 15, 'shop and admin layouts load the picker with ?v=15 or later');
eg_ok(strpos(file_get_contents($repo . '/delivery/i18n/aa.js'), '":"') === false, 'Afar stays empty until a native translator fills it');

echo "Search page\n";
list($proc, $port) = eg_start(eg_seed_live_like());
list($st, $html) = eg_get($port, '/search?q=zzzz');
eg_ok($st === 200 && strpos($html, ':q') === false, 'no literal ":q" on the no-results page');
// E3 (approved look): the empty page says where it looked.
eg_ok(strpos($html, 'No zzzz in Hawassa shops yet') !== false, 'it says No zzzz in Hawassa shops yet');
list($st, $html) = eg_get($port, '/search?q=' . rawurlencode('<b>x</b>'));
eg_ok(strpos($html, '<b>x</b>') === false && strpos($html, '&lt;b&gt;x&lt;/b&gt;') !== false, 'the search words are escaped');

eg_done();
