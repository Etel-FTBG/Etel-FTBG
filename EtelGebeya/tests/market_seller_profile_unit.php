<?php
/**
 * Market phase 5a: honest seller profile pages (/vendor/<slug>).
 *
 * Runs the real app (tests/lib/harness.php) and checks:
 *  - "Verified seller" shows only when the team really verified the shop
 *    (sellers.verified_at), and links the rule that explains it;
 *  - no "0 / 5.0" rating when nobody reviewed the shop: it says
 *    "New seller" instead; a reviewed shop shows its real rating;
 *  - the seller's phone and email are never shown (the phone is the
 *    ETEL Pay payout account); buyers are sent to Help instead;
 *  - "Member since" works with the real columns (created_at);
 *  - the shop name is not repeated as a fake tagline;
 *  - "items sold" counts only products on sale.
 *
 * Run: php EtelGebeya/tests/market_seller_profile_unit.php
 */
require __DIR__ . '/lib/harness.php';

$seed = eg_seed_live_like() . "
UPDATE sellers SET created_at='2026-03-15 09:00:00', email='shop1@example.test' WHERE id=1;
INSERT INTO users (id,full_name,email,status) VALUES (2,'Second Owner','two@example.test','active'),(3,'Buyer One','buyer@example.test','active');
INSERT INTO sellers (id,user_id,store_name,store_slug,phone,email,city,status,created_at) VALUES (2,2,'Unchecked Shop','unchecked-shop','0922333444','private2@example.test','Adama','active','2026-10-02 10:00:00');
INSERT INTO products (id,seller_id,category_id,name_en,slug,price,stock_qty,status,sold_count) VALUES (2,2,2,'Cotton scarf','cotton-scarf',500,10,'published',5);
INSERT INTO products (id,seller_id,category_id,name_en,slug,price,stock_qty,status,sold_count) VALUES (3,2,2,'Old draft','old-draft',10,1,'draft',40);
INSERT INTO reviews (id,product_id,user_id,rating,body,status,created_at) VALUES (1,2,3,5,'Lovely scarf','approved','2026-11-01'),(2,2,3,4,'Good','approved','2026-11-02'),(3,2,3,1,'Hidden','pending','2026-11-03');
";
list($proc, $port) = eg_start($seed);

echo "Verified shop with no reviews\n";
list($st, $html) = eg_get($port, '/vendor/etelgebeya');
$text = eg_text($html);
eg_ok($st === 200, '/vendor/etelgebeya opens (200)');
eg_ok(strpos($text, 'Verified seller') !== false, 'a verified shop shows "Verified seller"');
eg_ok(strpos($html, '/seller-rules#verified"') !== false, 'the badge links the rule that explains it');
eg_ok(preg_match('#Checked by the Etel Gebeya team \([A-Z][a-z]{2} 20\d\d\)#', $text) === 1 && strpos($text, 'not a guarantee for every product') !== false, 'a verified shop says what was checked, when, and that it is not a product guarantee');
eg_ok(preg_match('#(^|[^0-9.,])0(\.0)? / 5#', $text) === 0 && preg_match('#vendor-stat-num">0(\.0)? <i#', $html) === 0, 'no "0 / 5" or 0-star rating without reviews');
eg_ok(strpos($text, 'New seller') !== false, 'says "New seller" instead');
eg_ok(strpos($text, 'Member since Mar 2026') !== false, '"Member since" comes from the real join date');
eg_ok(strpos($html, 'shop1@example.test') === false, 'the seller email is not shown');
eg_ok(preg_match('#<h1>EtelGebeya</h1>\s*<p>EtelGebeya</p>#', $html) === 0, 'the shop name is not repeated as a tagline');
$card = substr($html, (int)strpos($html, 'vendor-contact'), 1500);
eg_ok(strpos($html, 'vendor-contact') !== false && strpos($card, '/help"') !== false, 'the shop card points buyers to Help for questions');

echo "Shop the team has not checked\n";
list($st, $html) = eg_get($port, '/vendor/unchecked-shop');
$text = eg_text($html);
eg_ok($st === 200, '/vendor/unchecked-shop opens (200)');
eg_ok(strpos($text, 'Verified seller') === false && strpos($text, 'Verified Seller') === false, 'no "Verified seller" badge without a check');
eg_ok(strpos($text, 'has not been verified by the Etel Gebeya team yet') !== false && strpos($text, 'Checked by the Etel Gebeya team') === false, 'an unchecked shop says it is not verified yet');
eg_ok(strpos($html, '0922333444') === false, 'the payout phone number is never shown');
eg_ok(strpos($html, 'private2@example.test') === false, 'the seller email is never shown');
eg_ok(strpos($text, '4.5') !== false && strpos($text, '2 reviews') !== false, 'real rating from approved reviews only (4.5, 2 reviews)');
eg_ok(strpos($text, 'New seller') === false, 'a reviewed shop is not called "New seller"');
eg_ok(preg_match('#vendor-stat-num">5</div>\s*<div class="vendor-stat-lbl">Items sold#', $html) === 1, 'items sold counts only products on sale (5, not 45)');
eg_ok(strpos($text, 'Adama') !== false, 'the city is shown');

eg_done();
