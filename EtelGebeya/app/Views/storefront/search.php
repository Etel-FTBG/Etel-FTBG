<?php
/**
 * Search results (E3 look).
 * Variables: $q, $f, $products, $sellers, $shops, $total, $shopCount, $page, $pages, $locale
 */
declare(strict_types=1);
use App\Core\View;

require_once __DIR__ . '/_listing.php';

$title = $q !== '' ? $q : t('storefront.search.browse_products');
echo View::capture('_layouts/public', [
    '__content' => eg_listing([
        'path' => '/search', 'title' => $title, 'f' => $f, 'locale' => $locale, 'products' => $products,
        'sellers' => $sellers, 'shops' => $shops, 'total' => $total, 'shopCount' => $shopCount,
        'page' => $page, 'pages' => $pages, 'chips' => [],
    ]),
    'pageTitle' => $q !== '' ? t('storefront.search.search_title_prefix') . ": $q" : t('storefront.search.browse_products'),
    'locale'    => $locale,
]);
