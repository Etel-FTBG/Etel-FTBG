<?php
/**
 * Market phase 3: search engines and share cards.
 *
 * Runs the real app (tests/lib/harness.php) and checks:
 *  - /sitemap.xml is valid XML and lists home, rules pages, categories WITH
 *    products, products on sale and active shops; no drafts, no empty
 *    categories;
 *  - pages carry canonical, description, Open Graph and Twitter tags;
 *  - product pages carry Product + Offer + BreadcrumbList data built from
 *    real fields only (no placeholder picture, no rating without reviews);
 *  - private and thin pages say noindex and have no canonical;
 *  - titles no longer say "Etel Gebeya" twice;
 *  - robots.txt points at the Market sitemap.
 *
 * Run: php EtelGebeya/tests/market_seo_unit.php
 */
require __DIR__ . '/lib/harness.php';

$seed = eg_seed_live_like() . "
INSERT INTO categories (id,name_en,slug,sort_order) VALUES (3,'Books','books',3);
INSERT INTO users (id,full_name,email,status) VALUES (2,'Second Owner','two@example.test','active');
INSERT INTO sellers (id,user_id,store_name,store_slug,city,status,avg_rating,review_count) VALUES (2,2,'Rated Shop','rated-shop','Hawassa','active',4.6,7);
INSERT INTO products (id,seller_id,category_id,name_en,slug,description_en,price,stock_qty,status,avg_rating,review_count,sold_count,updated_at)
  VALUES (2,2,2,'Cotton scarf','cotton-scarf','Soft cotton scarf, made in Hawassa.',500,10,'published',4.5,2,5,'2026-11-20 10:00:00');
INSERT INTO product_images (id,product_id,path,sort_order) VALUES (1,2,'/EtelGebeya/public/uploads/products/scarf.jpg',1);
INSERT INTO products (id,seller_id,category_id,name_en,slug,price,stock_qty,status) VALUES (3,1,3,'Hidden draft','hidden-draft',10,1,'draft');
";
list($proc, $port) = eg_start($seed);
$B = 'http://127.0.0.1:' . $port;

function eg_jsonld($html) {
    preg_match_all('#<script type="application/ld\+json">(.*?)</script>#s', $html, $m);
    $out = array();
    foreach ($m[1] as $j) { $d = json_decode($j, true); if (is_array($d)) $out[$d['@type'] ?? '?'] = $d; }
    return $out;
}
function eg_meta($html, $attr, $name) {
    if (preg_match('#<meta ' . $attr . '="' . preg_quote($name, '#') . '" content="([^"]*)"#', $html, $m)) return html_entity_decode($m[1], ENT_QUOTES);
    return null;
}
function eg_canon($html) {
    return preg_match('#<link rel="canonical" href="([^"]+)"#', $html, $m) ? $m[1] : null;
}

echo "Sitemap\n";
list($st, $xml, $h) = eg_get($port, '/sitemap.xml');
eg_ok($st === 200, '/sitemap.xml opens (200)');
eg_ok((bool)preg_grep('#^Content-Type: application/xml#i', $h), 'it is served as XML');
$sx = @simplexml_load_string($xml);
eg_ok($sx !== false, 'it is valid XML');
$locs = array();
if ($sx) foreach ($sx->url as $u) $locs[] = (string)$u->loc;
foreach (array('/', '/help', '/terms', '/returns', '/category/electronics', '/category/fashion', '/product/iphone-x', '/product/cotton-scarf', '/vendor/etelgebeya', '/vendor/rated-shop') as $p) {
    eg_ok(in_array($B . $p, $locs, true), "lists $p");
}
eg_ok(!in_array($B . '/category/books', $locs, true), 'does not list an empty category');
eg_ok(!in_array($B . '/product/hidden-draft', $locs, true), 'does not list a draft product');
eg_ok(strpos($xml, '<lastmod>2026-11-20</lastmod>') !== false, 'gives lastmod dates');

echo "Home page\n";
list($st, $html) = eg_get($port, '/');
eg_ok(eg_canon($html) === $B . '/', 'canonical is the Market home');
eg_ok(eg_meta($html, 'name', 'robots') === 'index,follow', 'home may be indexed');
eg_ok(eg_meta($html, 'property', 'og:title') !== null && eg_meta($html, 'property', 'og:image') !== null, 'has og:title and og:image');
eg_ok(substr_count($html, '<meta name="description"') === 1, 'exactly one meta description');
$j = eg_jsonld($html);
eg_ok(isset($j['WebSite']['potentialAction']['target']) && strpos($j['WebSite']['potentialAction']['target'], $B . '/search?q=') === 0, 'WebSite data with a search box');

echo "Product without picture or reviews\n";
list($st, $html) = eg_get($port, '/product/iphone-x?ref=abc');
eg_ok(eg_canon($html) === $B . '/product/iphone-x', 'canonical drops the query');
eg_ok(eg_meta($html, 'property', 'og:type') === 'product', 'og:type is product');
eg_ok(stripos((string)eg_meta($html, 'property', 'og:image'), 'no-image') === false, 'share card never uses the placeholder picture');
$j = eg_jsonld($html);
eg_ok(isset($j['Product']), 'has Product data');
$pr = $j['Product'] ?? array();
eg_ok(($pr['offers']['price'] ?? '') === '20000.00' && ($pr['offers']['priceCurrency'] ?? '') === 'ETB', 'Offer: price 20000.00 ETB');
eg_ok(($pr['offers']['availability'] ?? '') === 'https://schema.org/InStock', 'Offer: in stock');
eg_ok(!isset($pr['image']), 'no image in the data when the product has no real picture');
eg_ok(!isset($pr['aggregateRating']), 'no rating in the data without reviews');
eg_ok(($pr['offers']['seller']['name'] ?? '') === 'EtelGebeya', 'Offer names the seller');
$crumbs = $j['BreadcrumbList']['itemListElement'] ?? array();
eg_ok(count($crumbs) === 3 && ($crumbs[1]['name'] ?? '') === 'Electronics' && ($crumbs[1]['item'] ?? '') === $B . '/category/electronics', 'breadcrumb Home > Electronics > product');

echo "Product with picture and reviews\n";
list($st, $html) = eg_get($port, '/product/cotton-scarf');
$j = eg_jsonld($html);
$pr = $j['Product'] ?? array();
eg_ok(isset($pr['image'][0]) && substr($pr['image'][0], -9) === 'scarf.jpg' && strpos($pr['image'][0], 'http') === 0, 'real picture as a full address');
eg_ok(substr((string)eg_meta($html, 'property', 'og:image'), -9) === 'scarf.jpg', 'share card uses the real picture');
eg_ok(($pr['aggregateRating']['reviewCount'] ?? 0) === 2, 'real rating in the data');
eg_ok(eg_meta($html, 'name', 'description') === 'Soft cotton scarf, made in Hawassa.', 'description is the product description');

echo "Private and thin pages\n";
foreach (array('/cart', '/login', '/register', '/search?q=phone', '/category/books', '/category/electronics?sort=price_asc') as $p) {
    list($st, $html) = eg_get($port, $p);
    eg_ok(eg_meta($html, 'name', 'robots') === 'noindex,follow' && eg_canon($html) === null, "$p says noindex (no canonical)");
}
list($st, $html) = eg_get($port, '/search');
eg_ok(eg_meta($html, 'name', 'robots') === 'index,follow', 'plain "all products" list may be indexed');

echo "Titles\n";
list($st, $html) = eg_get($port, '/category/electronics');
eg_ok(preg_match('#<title>Electronics -- Etel Gebeya</title>#', $html) === 1, 'category title says the site name once');
list($st, $html) = eg_get($port, '/terms');
eg_ok(preg_match('#<title>Market terms -- Etel Gebeya</title>#', $html) === 1, 'rules page title says the site name once');
eg_ok(strpos((string)eg_meta($html, 'name', 'description'), 'rules for buying and selling') !== false, 'rules page description from its own text');

echo "robots.txt\n";
$robots = file_get_contents(dirname(eg_root()) . '/robots.txt');
eg_ok(strpos($robots, "Sitemap: https://ethelmarket.com/EtelGebeya/sitemap.xml\n") !== false, 'robots.txt points at the Market sitemap');
eg_ok(strpos($robots, "Sitemap: https://etel.et/sitemap.xml\n") !== false, 'robots.txt keeps the etel.et sitemap');

eg_done();
