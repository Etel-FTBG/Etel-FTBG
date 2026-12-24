<?php
/**
 * E4 of the approved look: Product, Reviews and questions, supplier (drop-ship) products (G4, G13, G14).
 *  - photos to swipe, price and saving in ETB, the shop with its Verified tick, one gold "Buy now";
 *  - a supplier product says so, with its days and the refund rule (7 days after the last
 *    promised day, the shop pays) and never "Today in Hawassa";
 *  - reviews with a star summary and "Verified buyer"; saving a review no longer fails;
 *  - questions: asked by buyers, shown to everyone only after the shop answers.
 *
 * Run: php EtelGebeya/tests/market_e4_unit.php
 */
require __DIR__ . '/lib/harness.php';

$seed = eg_seed_live_like() . "
CREATE TABLE user_roles (user_id INTEGER, role TEXT, granted_at TEXT);
CREATE TABLE orders (id INTEGER PRIMARY KEY, order_ref TEXT, user_id INTEGER, total_amount REAL, payment_method TEXT, payment_status TEXT, status TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS order_items (id INTEGER PRIMARY KEY, order_id INTEGER, product_id INTEGER, seller_id INTEGER);
CREATE TABLE review_photos (id INTEGER PRIMARY KEY, review_id INTEGER, path TEXT, sort_order INTEGER);
CREATE TABLE product_questions (id INTEGER PRIMARY KEY, product_id INTEGER, user_id INTEGER, question TEXT, answer TEXT, answered_at TEXT, created_at TEXT);
INSERT INTO user_roles (user_id,role) VALUES (1,'vendor');
INSERT INTO users (id,full_name,email,status) VALUES (7,'Selam Tesfaye','selam@example.test','active');
INSERT INTO users (id,full_name,email,status) VALUES (8,'Other Buyer','o@example.test','active');
UPDATE products SET compare_price=20500, avg_rating=5, review_count=1 WHERE id=1;
INSERT INTO product_images (id,product_id,path,sort_order) VALUES (1,1,'/EtelGebeya/public/uploads/products/a.jpg',0),(2,1,'/EtelGebeya/public/uploads/products/b.jpg',1);
INSERT INTO reviews (id,product_id,user_id,rating,body,is_verified,status,created_at) VALUES (1,1,7,5,'Original phone, came the same day.',1,'approved','2026-12-01');
INSERT INTO review_photos (id,review_id,path,sort_order) VALUES (1,1,'/EtelGebeya/public/uploads/reviews/r.jpg',0);
INSERT INTO products (id,seller_id,category_id,name_en,slug,price,stock_qty,status,is_dropship,dropship_lead_days_min,dropship_lead_days_max) VALUES (2,1,2,'sweatshirt','sweatshirt',1450,5,'active',1,3,7);
";
list($proc, $port) = eg_start($seed);

echo "Product\n";
list($st, $html) = eg_get($port, '/product/iphone-x');
$main = substr($html, (int)strpos($html, '<main'), (int)strpos($html, '<footer') - (int)strpos($html, '<main'));
$text = eg_text($main);
eg_ok($st === 200 && preg_match('#css/market-e4\.css\?v=\d#', $html) === 1, 'opens with market-e4.css');
eg_ok(substr_count($main, 'class="p-slide"') === 2, 'both photos to swipe');
eg_ok(strpos($text, 'ETB 20,000') !== false && strpos($text, 'Save ETB 500') !== false && !preg_match('/\d\s*%/', $text), 'price and saving in ETB, no percent');
eg_ok(preg_match("#class=\"p-buy\"[^>]*>\\s*Buy now \u{00B7} ETB 20,000#u", $main) === 1, 'one gold Buy now with the price');
eg_ok(substr_count($main, 'class="p-buy"') === 1, 'only one');
eg_ok(strpos($text, 'Verified by ETEL') !== false && strpos($main, '/vendor/etelgebeya') !== false, 'the shop, verified, with a link');
eg_ok(strpos($text, 'Today in Hawassa') !== false && strpos($text, 'Check it first, then pay') !== false, 'honest promises for a shop product');
eg_ok(strpos($text, 'From a supplier') === false, 'no supplier words on a shop product');

eg_ok(strpos($html, '\\u{') === false, 'no raw escape codes on the page');

echo "Supplier product\n";
list(, $html) = eg_get($port, '/product/sweatshirt');
$main = substr($html, (int)strpos($html, '<main'), (int)strpos($html, '<footer') - (int)strpos($html, '<main'));
$text = eg_text($main);
eg_ok(strpos($text, 'From a supplier') !== false && strpos($text, 'Arrives in 3-7 days') !== false, 'says it and gives the days');
eg_ok(strpos($text, 'Today in Hawassa') === false, 'never "Today in Hawassa"');
eg_ok(strpos($text, 'Not here 14 days after you order') !== false && strpos($text, 'The shop pays') !== false, 'refund rule: 7 days after the last promised day, the shop pays');

echo "Reviews\n";
list(, $html) = eg_get($port, '/product/iphone-x');
$text = eg_text($html);
eg_ok(strpos($html, 'class="p-summary"') !== false && strpos($text, 'Verified buyer') !== false, 'star summary and Verified buyer');
eg_ok(strpos($html, '/uploads/reviews/r.jpg') !== false, 'the review photo');
eg_ok(strpos($text, 'Selam T.') !== false && strpos($text, 'Selam Tesfaye') === false, 'only the first name and an initial');

$buyer = eg_login_as($port, 8);
list(, $html) = eg_get($port, '/product/iphone-x', $buyer);
$tok = preg_match('#name="_token" value="([^"]+)"#', $html, $m) ? $m[1] : '';
eg_post($port, '/product/iphone-x/review', array('_token' => $tok, 'rating' => 4, 'body' => 'Good phone'), $buyer);
list(, $html) = eg_get($port, '/product/iphone-x', $buyer);
eg_ok(strpos($html, 'Could not submit review') === false, 'saving a review no longer says it failed');

echo "Questions\n";
eg_post($port, '/product/iphone-x/question', array('_token' => $tok, 'question' => 'Does it take two SIM cards?'), $buyer);
list(, $html) = eg_get($port, '/product/iphone-x', $buyer);
eg_ok(strpos($html, 'Does it take two SIM cards?') !== false, 'the asker sees the question');
list(, $html) = eg_get($port, '/product/iphone-x');
eg_ok(strpos($html, 'Does it take two SIM cards?') === false, 'others do not see it before the shop answers');
$shop = eg_login_as($port, 1);
list($st, $html) = eg_get($port, '/vendor-panel/questions', $shop);
eg_ok($st === 200 && strpos($html, 'Does it take two SIM cards?') !== false, 'the shop sees it in its panel');
$stok = preg_match('#name="_token" value="([^"]+)"#', $html, $m) ? $m[1] : '';
$qid = preg_match('#name="question_id" value="(\d+)"#', $html, $m) ? $m[1] : 0;
eg_post($port, '/vendor-panel/questions', array('_token' => $stok, 'question_id' => $qid, 'answer' => 'Yes, two SIM cards.'), $shop);
list(, $html) = eg_get($port, '/product/iphone-x');
eg_ok(strpos($html, 'Does it take two SIM cards?') !== false && strpos($html, 'Yes, two SIM cards.') !== false, 'after the answer everyone sees both');

echo "Rules pages, install, Amharic\n";
list(, $html) = eg_get($port, '/seller-rules');
eg_ok(strpos(eg_text($html), '7 days after the last promised day') !== false, 'seller rules say the shop pays late supplier orders');
list(, $html) = eg_get($port, '/returns');
eg_ok(strpos(eg_text($html), '7 days after the last promised day') !== false, 'the returns page says it too');
$sql = file_get_contents(eg_root() . '/database/deploy_schema.sql');
$mig = (string)@file_get_contents(eg_root() . '/database/migrations/reviews_and_questions.sql');
foreach (array('review_photos', 'product_questions') as $t) {
    eg_ok(strpos($sql, "CREATE TABLE IF NOT EXISTS `$t`") !== false && strpos($mig, "CREATE TABLE IF NOT EXISTS `$t`") !== false, "$t in the install file and the migration");
}
$am = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/am.json'), true);
$en = json_decode(file_get_contents(eg_root() . '/app/Views/i18n/en.json'), true);
foreach (array('p.buy', 'p.check_first', 'p.supplier_send', 'p.track', 'p.refund', 'p.refund_text', 'p.verified_buyer', 'p.questions', 'p.ask', 'p.answer') as $k) {
    eg_ok(!empty($en[$k]) && !empty($am[$k]), "text $k in English and Amharic");
}

eg_done();
