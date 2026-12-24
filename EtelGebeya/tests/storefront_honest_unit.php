<?php
/**
 * Market phase 1: honest numbers on the storefront.
 *
 * Runs the real app (see tests/lib/harness.php) and checks:
 *  - the homepage shows no made-up totals (10K+ / 500+ / 50K+);
 *  - each product shows only once on the homepage;
 *  - the category page counts the same products it shows
 *    (live products have status 'active'; the count used only 'published');
 *  - the product page says "No reviews yet" / hides "0 sold" and the view
 *    counter when there is no history, but still shows real counts;
 *  - the seller card reads the real rating columns and says "New seller"
 *    when the seller has no reviews.
 *
 * Run: php EtelGebeya/tests/storefront_honest_unit.php
 */
require __DIR__ . '/lib/harness.php';

$seed = eg_seed_live_like() . "
INSERT INTO categories (id,name_en,slug,sort_order) VALUES (3,'Books','books',3);
INSERT INTO users (id,full_name,email,status) VALUES (2,'Second Owner','two@example.test','active');
INSERT INTO sellers (id,user_id,store_name,store_slug,city,status,avg_rating,review_count) VALUES (2,2,'Rated Shop','rated-shop','Hawassa','active',4.6,7);
INSERT INTO products (id,seller_id,category_id,name_en,slug,description_en,price,stock_qty,status,avg_rating,review_count,sold_count,sales_count,created_at)
  VALUES (2,2,2,'Cotton scarf','cotton-scarf','Soft scarf.',500,10,'published',4.5,2,5,5,'2026-11-01 10:00:00');
";
list($proc, $port) = eg_start($seed);

echo "Homepage\n";
list($st, $html) = eg_get($port, '/');
$text = eg_text($html);
eg_ok($st === 200, 'homepage opens (200)');
eg_ok(strpos($text, '10K+') === false, 'no made-up "10K+" products');
eg_ok(strpos($text, '500+') === false, 'no made-up "500+" sellers');
eg_ok(strpos($text, '50K+') === false, 'no made-up "50K+" customers');
eg_ok(stripos($text, 'thousands') === false, 'no "thousands of" claims on the homepage');
eg_ok(substr_count($html, 'href="http://127.0.0.1:' . $port . '/product/iphone-x"') === 1, 'the iPhone card shows once on the homepage');
eg_ok(substr_count($html, '/product/cotton-scarf"') === 1, 'the scarf card shows once on the homepage');
eg_ok(strpos($text, 'No products yet') === false, 'no "no products" message when products exist');

echo "Category page\n";
list($st, $html) = eg_get($port, '/category/electronics');
$text = eg_text($html);
eg_ok($st === 200, 'category opens (200)');
eg_ok(strpos($text, '0 products available') === false, 'does not say "0 products available" for a category with a product');
// E3 (approved look): the count is "Products: N, Shops: M".
eg_ok(strpos($text, 'Products: 1 ') !== false, 'says "Products: 1"');
list($st, $html) = eg_get($port, '/category/electronics?price=0-100');
$text = eg_text($html);
eg_ok(strpos($text, 'Products: 0 ') !== false, 'a price filter counts only matching products');
list($st, $html) = eg_get($port, '/category/books');
$text = eg_text($html);
eg_ok(strpos($text, 'Showing 0 of 0') === false && $st === 200, 'an empty category shows the empty message, not "Showing 0 of 0"');

echo "Product page without history\n";
list($st, $html) = eg_get($port, '/product/iphone-x');
$text = eg_text($html);
eg_ok($st === 200, 'product opens (200)');
eg_ok(!preg_match('/\b0 sold\b/i', $text), 'no "0 sold"');
eg_ok(!preg_match('/\(0\s*reviews\)/i', $text), 'no "(0 reviews)"');
eg_ok(!preg_match('/0\.0\s*\x{00B7}\s*0 reviews/u', $text), 'seller card has no "0.0 - 0 reviews"');
eg_ok(strpos($text, 'No reviews yet') !== false, 'says "No reviews yet"');
eg_ok(strpos($text, 'New seller') !== false, 'seller with no reviews is a "New seller"');
eg_ok(!preg_match('/\bViews\s*\d/', $text), 'the view counter is not shown to shoppers');

echo "Product page with real history\n";
list($st, $html) = eg_get($port, '/product/cotton-scarf');
$text = eg_text($html);
eg_ok(preg_match('/\b5 sold\b/', $text) === 1, 'real sales still show ("5 sold")');
eg_ok(preg_match('/\(2\s*reviews\)/', $text) === 1, 'real reviews still show ("(2 reviews)")');
eg_ok(preg_match('/4\.6\s*\x{00B7}\s*7 reviews/u', $text) === 1, 'seller card shows the real seller rating (4.6 - 7 reviews)');

echo "Hero text colour\n";
$css = file_get_contents(eg_root() . '/public/assets/css/etel-v2.css');
eg_ok(preg_match('/\.eg-hero p\{[^}]*color:rgba\(255,248,230/', $css) === 1, 'hero sentence is light on the always-dark hero');
list($st, $html) = eg_get($port, '/');
$light = file_get_contents(eg_root() . '/public/assets/css/etel-theme-light.css');
eg_ok(preg_match('/data-theme="light"\]\s*\.eg-hero p\s*\{\s*color:\s*rgba\(255,248,230/', $light) === 1, 'light theme keeps the hero sentence light');
eg_ok(preg_match('#etel-theme-light\.css\?v=1\.(\d+)#', $html, $lm) === 1 && (int)$lm[1] >= 1, 'the page asks for the new light-theme version (?v=1.1 or later)');
eg_ok(preg_match('#etel-v2\.css\?v=(\d+)#', $html, $vm) === 1 && (int)$vm[1] >= 2, 'the page asks for the new CSS version (?v=2 or later)');

eg_done();
