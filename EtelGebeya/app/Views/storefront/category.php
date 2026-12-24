<?php
/**
 * Category listing (E3 look).
 * Variables: $category, $f, $products, $sellers, $shops, $total, $shopCount, $page, $pages, $locale
 */
declare(strict_types=1);
use App\Core\View;

require_once __DIR__ . '/_listing.php';
require_once __DIR__ . '/../_layouts/_seo_head.php';

$catName = html_entity_decode($category->name($locale), ENT_QUOTES | ENT_HTML5, 'UTF-8');
$chips = [];
foreach (\App\Models\Category::childrenOf($category->id) as $sc) {
    $chips[] = [html_entity_decode($sc->name($locale), ENT_QUOTES | ENT_HTML5, 'UTF-8'), View::url('/category/' . $sc->slug)];
}
$filtered = array_intersect_key($_GET, array_flip(['price', 'rating', 'sort', 'today', 'shop']));

echo View::capture('_layouts/public', [
    '__content' => eg_listing([
        'path' => '/category/' . $category->slug, 'title' => $catName, 'f' => $f, 'locale' => $locale,
        'products' => $products, 'sellers' => $sellers, 'shops' => $shops, 'total' => $total,
        'shopCount' => $shopCount, 'page' => $page, 'pages' => $pages, 'chips' => $chips,
    ]),
    'pageTitle' => $catName,
    'locale'    => $locale,
    'seo'       => [
        'description' => t('seo.category_desc', ['cat' => $catName]),
        // An empty category, or a filtered or sorted list, is not a search result page.
        'robots'      => ($total < 1 || $filtered) ? 'noindex,follow' : 'index,follow',
        'jsonld'      => [eg_seo_breadcrumb([[t('nav.home'), '/'], [$catName, '/category/' . $category->slug]])],
    ],
]);
