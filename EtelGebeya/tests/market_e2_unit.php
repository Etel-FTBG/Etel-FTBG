<?php
/**
 * E2 of the approved look: the Home page (G1, G2, G9).
 *  - hero "Hawassa shops, at your door today";
 *  - round category circles, with a real product photo when there is one;
 *  - "Trusted Hawassa shops": only shops ETEL has verified;
 *  - "Popular now": real products only, saving in ETB;
 *  - "Today in Hawassa" never on a supplier (drop-ship) product.
 *
 * Run: php EtelGebeya/tests/market_e2_unit.php
 */
require __DIR__ . '/lib/harness.php';

$seed = eg_seed_live_like() . "
UPDATE products SET compare_price=20500, avg_rating=4.8, review_count=3 WHERE id=1;
INSERT INTO product_images (id,product_id,path,sort_order) VALUES (1,1,'/EtelGebeya/public/uploads/products/x.jpg',0);
INSERT INTO users (id,full_name,email,status) VALUES (2,'Other','other@example.test','active');
INSERT INTO sellers (id,user_id,store_name,store_slug,city,status,verified_at) VALUES (2,2,'Not Checked Shop','not-checked','Hawassa','active',NULL);
INSERT INTO products (id,seller_id,category_id,name_en,slug,price,stock_qty,status,is_dropship,dropship_lead_days_min,dropship_lead_days_max) VALUES (2,2,2,'far bag','far-bag',900,5,'active',1,3,7);
";
list($proc, $port) = eg_start($seed);

echo "Home\n";
list($st, $html) = eg_get($port, '/');
$main = substr($html, (int)strpos($html, '<main'), (int)strpos($html, '<footer') - (int)strpos($html, '<main'));
$text = eg_text($main);
eg_ok($st === 200 && strpos($html, '</html>') !== false, 'home opens to the end');
eg_ok(preg_match('#css/market-e2\.css\?v=\d#', $html) === 1, 'loads market-e2.css');
eg_ok(preg_match('#<h1[^>]*>\s*Hawassa shops, at your door today\s*</h1>#', $main) === 1, 'hero heading');
eg_ok(strpos($main, "Ethiopia&#039;s Marketplace") === false && strpos($text, "Ethiopia's Marketplace") === false, 'old hero is gone');
eg_ok(strpos($main, 'eg-sidebar') === false && strpos($main, 'eg-promo-strip') === false, 'old side list and promo cards are gone');
eg_ok(strpos($text, 'wallet') === false, 'no "ETEL Pay wallet" promise on the page body');
eg_ok(preg_match('#class="h-cat"[^>]*href="[^"]*/category/electronics"[^>]*>\s*<img src="/EtelGebeya/public/uploads/products/x\.jpg"#', $main) === 1, 'category circle uses a real product photo');
eg_ok(preg_match('#class="h-cat"[^>]*href="[^"]*/category/fashion"[^>]*>\s*<span class="h-cat-ph"#', $main) === 1, 'a category without a photo gets a clean placeholder');

echo "Trusted shops\n";
$shops = preg_match('#<section class="h-shops".*?</section>#s', $main, $m) ? $m[0] : '';
eg_ok(strpos($shops, 'EtelGebeya') !== false && strpos($shops, '/vendor/etelgebeya') !== false, 'the verified shop is listed');
eg_ok(strpos($shops, 'Not Checked Shop') === false, 'a shop ETEL has not verified is not listed');
eg_ok(strpos($shops, 'class="h-tick"') !== false, 'Verified tick');

echo "Popular now\n";
$pop = preg_match('#<section class="h-popular".*?</section>#s', $main, $m) ? $m[0] : '';
eg_ok(strpos(eg_text($pop), 'Popular now') !== false, 'heading');
eg_ok(preg_match('#<article class="pc"[^>]*data-id="1".*?</article>#s', $pop, $c1) === 1, 'the real product is shown');
$c1 = isset($c1[0]) ? eg_text($c1[0]) : '';
eg_ok(strpos($c1, 'ETB 20,000') !== false && strpos($c1, 'Save ETB 500') !== false && strpos($c1, '%') === false, 'price and saving in ETB, no percent');
eg_ok(strpos($c1, 'Today in Hawassa') !== false && strpos($c1, '4.8') !== false, 'today, rating');
eg_ok(preg_match('#<article class="pc"[^>]*data-id="2".*?</article>#s', $pop, $c2) === 1, 'the supplier product is shown');
$c2 = isset($c2[0]) ? eg_text($c2[0]) : '';
eg_ok(strpos($c2, 'From a supplier') !== false && strpos($c2, 'Arrives in 3-7 days') !== false, 'supplier product says so, with its days');
eg_ok(strpos($c2, 'Today in Hawassa') === false, 'never "Today in Hawassa" on a supplier product');

echo "Amharic\n";
$am = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/am.json'), true);
$en = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/en.json'), true);
foreach (array('home.kicker', 'home.title', 'home.pay_note', 'home.trusted', 'home.popular', 'home.see_all', 'home.today', 'home.shop_today', 'home.supplier', 'home.arrives', 'home.verified', 'home.save_item', 'home.categories') as $k) {
    eg_ok(!empty($en[$k]) && !empty($am[$k]), "text $k in English and Amharic");
}

echo "No products\n";
eg_stop($proc);
list($proc, $port) = eg_start(eg_seed_live_like() . "\nDELETE FROM products;\n");
list($st, $html) = eg_get($port, '/');
eg_ok($st === 200 && strpos($html, 'class="h-empty"') !== false, 'an honest empty state');
eg_ok(strpos($html, 'class="h-popular"') === false && strpos($html, 'class="h-shops"') === false, 'no empty sections');

eg_done();
