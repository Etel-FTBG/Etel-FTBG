<?php
/**
 * Product detail page (E4 look).
 * Variables: $product (Product), $locale (string)
 */
declare(strict_types=1);
use App\Core\View;
require_once __DIR__ . '/_product_card.php';
require_once __DIR__ . '/_pcard.php';
require_once __DIR__ . '/_policy_links.php';

$db     = $GLOBALS['__db']   ?? null;
$auth   = $GLOBALS['__auth'] ?? null;
$locale = $locale ?? 'en';
$name   = e(html_entity_decode($product->name($locale), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
$desc   = $locale === 'am' ? ($product->descriptionAm ?: $product->descriptionEn) : ($product->descriptionEn ?: $product->descriptionAm);
$user   = $auth ? $auth->user() : null;
$token  = $auth ? $auth->csrfToken() : '';

$vendor = null;
$related = [];
$images = [];
if ($db && $db->isConnected()) {
    try { $vendor = $db->fetch('SELECT * FROM sellers WHERE id = ?', [$product->vendorId]); $vendor = $vendor ? (array)$vendor : null; } catch (\Throwable $_) {}
    try {
        foreach ($db->fetchAll('SELECT path FROM product_images WHERE product_id = ? ORDER BY sort_order', [$product->id]) as $r) {
            $path = (string)((array)$r)['path'];
            $images[] = ($path !== '' && ($path[0] === '/' || strpos($path, 'http') === 0)) ? $path : '/EtelGebeya/public/uploads/products/' . $path;
        }
    } catch (\Throwable $_) {}
    if ($product->categoryId) {
        try {
            foreach ($db->fetchAll("SELECT * FROM products WHERE status IN ('active','published','publish') AND category_id = ? AND id != ? ORDER BY sales_count DESC, id DESC LIMIT 4", [$product->categoryId, $product->id]) as $r) {
                $related[] = \App\Models\Product::fromData((array)$r);
            }
        } catch (\Throwable $_) {}
    }
}
$shopName = trim((string)($vendor['store_name'] ?? ''));
if ($vendor) $vendor['shop_name'] = $shopName;
$shopCity = trim((string)($vendor['city'] ?? ''));
$shopUrl  = View::url('/vendor/' . (string)($vendor['store_slug'] ?? ''));
$inStock  = $product->inStock();
$deal     = \App\Models\Deal::for((int)$product->id);
$nowPrice = $deal ? $deal['price'] : (float)$product->price;
$wasPrice = $deal ? $deal['normal'] : ($product->hasDiscount() ? (float)$product->comparePrice : 0.0);
$price    = 'ETB ' . eg_etb($nowPrice);
$min      = (int)$product->dropshipLeadDaysMin;
$max      = max($min, (int)$product->dropshipLeadDaysMax);
$cod      = \App\Core\PaymentMethods::enabled('cod');

$talk      = \App\Models\ProductTalk::reviews($product->id);
$questions = \App\Models\ProductTalk::questions($product->id, (int)($user['id'] ?? 0));

ob_start();
?>
<link rel="stylesheet" href="<?= View::asset('css/market-e2.css') ?>?v=1">
<link rel="stylesheet" href="<?= View::asset('css/market-e4.css') ?>?v=2">
<div class="p-page h-page">
  <div class="p-top">
    <a class="p-round" href="<?= View::url('/') ?>" aria-label="<?= e(t('storefront.catnav.home')) ?>"><?= eg_more_icon('left') ?></a>
    <span></span>
    <button type="button" class="p-round" data-p-share aria-label="<?= e(t('p.share')) ?>"><?= eg_more_icon('share') ?></button>
    <button type="button" class="p-round p-fav" onclick="egToggleWishlist(<?= (int)$product->id ?>,this)" aria-label="<?= e(t('home.save_item')) ?>"><?= eg_more_icon('star') ?></button>
  </div>

  <div class="p-cols">
    <div class="p-gallery">
      <div class="p-slides">
        <?php if ($images): foreach ($images as $i => $src): ?>
          <div class="p-slide"><img src="<?= e($src) ?>" alt="<?= $i === 0 ? $name : '' ?>" width="600" height="600"<?= $i ? ' loading="lazy"' : '' ?>></div>
        <?php endforeach; else: ?>
          <div class="p-none"><?= eg_more_icon('package') ?></div>
        <?php endif; ?>
      </div>
      <?php if (count($images) > 1): ?><div class="p-dots" aria-hidden="true"><?php foreach ($images as $i => $_): ?><i<?= $i ? '' : ' class="on"' ?>></i><?php endforeach; ?></div><?php endif; ?>
    </div>

    <div class="p-info">
      <?php if ($product->isDropship): ?><span class="p-sup"><?= eg_more_icon('globe') ?><?= e(t('home.supplier')) ?></span>
      <?php elseif ($shopName !== ''): ?><a class="p-shopline" href="<?= e($shopUrl) ?>"><?= e($shopName) ?></a><?php endif; ?>
      <h1><?= $name ?></h1>
      <div class="p-price"><b><?= e($price) ?></b>
        <?php if ($wasPrice > $nowPrice): ?><s><?= eg_etb($wasPrice) ?></s><span><?= e(t('storefront.product.save_etb', ['amount' => eg_etb($wasPrice - $nowPrice)])) ?></span><?php endif; ?></div>
      <?php if ($deal): ?><p class="p-deal"><?= e(t('d.deal_ends', ['time' => date('D H:i', strtotime((string)$deal['ends_at']))])) ?> &middot; <?= e(t('d.sold', ['n' => $deal['sold'], 'm' => (int)$deal['qty']])) ?></p><?php endif; ?>
      <div class="p-meta">
        <?php if ((int)$product->ratingCount > 0): ?><a href="#reviews" data-p-reviews><?= eg_more_icon('star') ?><?= number_format($product->ratingAvg, 1) ?> (<?= e(t('storefront.product.n_reviews', ['n' => $product->ratingCount])) ?>)</a>
        <?php else: ?><span><?= e(t('storefront.product.no_reviews_short')) ?></span><?php endif; ?>
        <?php if ((int)$product->soldCount > 0): ?><span><?= e(t('storefront.product.n_sold', ['n' => number_format($product->soldCount)])) ?></span><?php endif; ?>
        <?php if (!$inStock): ?><span class="bad"><?= e(t('product.out_of_stock')) ?></span>
        <?php elseif ($product->lowStock()): ?><span class="warn"><?= e(t('product.low_stock', ['count' => $product->stockQty])) ?></span>
        <?php else: ?><span class="ok"><?= e(t('product.in_stock')) ?></span><?php endif; ?>
      </div>

      <?php if ($vendor && $shopName !== ''): ?>
      <div class="p-card p-shop">
        <span class="h-logo p-logo"><?= e(mb_strtoupper(mb_substr($shopName, 0, 2, 'UTF-8'), 'UTF-8')) ?></span>
        <span class="p-shoptext"><b><?= e($shopName) ?><?php if (!empty($vendor['verified_at'])): ?> <span class="h-tick"><?= eg_more_icon('check') ?></span><?php endif; ?></b>
          <span><?php
            $bits = [];
            if (!empty($vendor['verified_at'])) $bits[] = t('home.verified');
            if ((int)($vendor['review_count'] ?? 0) > 0) $bits[] = number_format((float)$vendor['avg_rating'], 1) . " \u{00B7} " . t('storefront.product.n_reviews', ['n' => (int)$vendor['review_count']]);
            else $bits[] = t('storefront.product.new_seller');
            if ($shopCity !== '') $bits[] = $shopCity;
            echo e(implode(" \u{00B7} ", $bits));
          ?></span></span>
        <a href="<?= e($shopUrl) ?>"><?= e(t('storefront.product.visit_shop')) ?></a>
      </div>
      <?php endif; ?>

      <ul class="p-card p-promise">
        <?php if ($product->isDropship): ?>
          <li class="sup"><?= eg_more_icon('calendar') ?><div><b><?= e($min > 0 ? t('home.arrives', ['days' => $max > $min ? $min . '-' . $max : (string)$min]) : t('home.supplier')) ?></b><span><?= e(t('p.supplier_send')) ?></span></div></li>
          <li><?= eg_more_icon('receipt') ?><div><b><?= e(t('p.track')) ?></b><span><?= e(t('p.track_text')) ?></span></div></li>
          <?php if ($max > 0): ?><li><?= eg_more_icon('shield') ?><div><b><?= e(t('p.refund')) ?></b><span><?= e(t('p.refund_text', ['days' => $max + 7])) ?></span></div></li><?php endif; ?>
        <?php elseif (eg_is_hawassa($shopCity) && $inStock): ?>
          <li><?= eg_more_icon('bike') ?><div><b><?= e(t('home.today')) ?></b><span><?= e(t('p.courier')) ?></span></div></li>
        <?php endif; ?>
        <li><?= eg_more_icon('wallet') ?><div><b><?= e(t($cod ? 'p.check_first' : 'p.pay_safe')) ?></b><span><?= e(implode(', ', array_map(function ($m) { return $m[0]; }, array_slice(eg_payment_methods(), 1)))) ?></span></div></li>
      </ul>
      <?= eg_policy_links('policy.links.product_lead', ['delivery', 'returns', 'protection-policy']) ?>
    </div>
  </div>

  <?php require __DIR__ . '/_reviews.php'; ?>

  <?php if ($related): ?>
  <section class="p-related"><div class="h-sec"><h2><?= e(t('storefront.product.you_might_also_like')) ?></h2></div>
    <div class="h-grid"><?php $sellers = \App\Models\Listing::sellersOf($related); foreach ($related as $rp) echo eg_pcard($rp, $sellers[$rp->vendorId] ?? [], $locale); ?></div>
  </section>
  <?php endif; ?>

  <div class="p-bar">
    <div class="p-qty">
      <button type="button" data-p-step="-1" aria-label="<?= e(t('a11y.decrease_qty')) ?>">&minus;</button>
      <input type="number" class="qty-input" id="qty" value="1" min="1" max="<?= (int)($product->stockQty ?: 1) ?>" aria-label="<?= e(t('a11y.quantity')) ?>" inputmode="numeric">
      <button type="button" data-p-step="1" aria-label="<?= e(t('a11y.increase_qty')) ?>">+</button>
    </div>
    <button type="button" class="p-add" data-p-add aria-label="<?= e(t('product.add_to_cart')) ?>"<?= $inStock ? '' : ' disabled' ?>><?= eg_more_icon('cart') ?></button>
    <button type="button" class="p-buy" data-p-buy<?= $inStock ? '' : ' disabled' ?>><?= e($inStock ? t('p.buy', ['price' => $price]) : t('product.out_of_stock')) ?></button>
  </div>
  <p class="p-said" role="status" hidden></p>
</div>
<script src="<?= View::asset('js/market-e4.js') ?>?v=1" data-id="<?= (int)$product->id ?>" data-add="<?= View::url('/cart/add') ?>" data-checkout="<?= View::url('/checkout') ?>" data-token="<?= e($token) ?>" data-added="<?= e(t('storefront.product.added_to_cart')) ?>" data-error="<?= e(t('storefront.product.error')) ?>" data-copied="<?= e(t('p.copied')) ?>" defer></script>
<?php
$__content = ob_get_clean();

// Search and share data (Market phase 3). Product data only from real fields:
// no picture when the product has only the placeholder, no rating without reviews.
require_once __DIR__ . '/../_layouts/_seo_head.php';
$seoName  = $product->name($locale ?? 'en');
$seoImg   = $product->primaryImage();
$seoReal  = stripos($seoImg, 'no-image') === false;
$seoDesc  = trim((string)$desc) !== ''
    ? (string)$desc
    : t('seo.product_desc', ['name' => $seoName, 'price' => number_format($product->price, 2)]);
$seoCrumbs = [[t('nav.home'), '/']];
if ($db && $db->isConnected() && $product->categoryId) {
    try {
        $seoCat = $db->fetch('SELECT name_en, name_am, slug FROM categories WHERE id = ?', [$product->categoryId]);
        if ($seoCat && !empty($seoCat['slug'])) {
            $seoCatName = (($locale ?? 'en') === 'am' && !empty($seoCat['name_am'])) ? $seoCat['name_am'] : $seoCat['name_en'];
            $seoCrumbs[] = [html_entity_decode((string)$seoCatName, ENT_QUOTES | ENT_HTML5, 'UTF-8'), '/category/' . $seoCat['slug']];
        }
    } catch (\Throwable $_) {}
}
$seoCrumbs[] = [$seoName, '/product/' . $product->slug];
$seoOffer = [
    '@type'         => 'Offer',
    'url'           => eg_abs_url('/product/' . $product->slug),
    'price'         => number_format($product->price, 2, '.', ''),
    'priceCurrency' => 'ETB',
    'availability'  => $product->inStock() ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
];
if ($vendor && !empty($vendor['shop_name'])) {
    $seoOffer['seller'] = ['@type' => 'Organization', 'name' => (string)$vendor['shop_name']];
}
$seoProduct = [
    '@context'    => 'https://schema.org',
    '@type'       => 'Product',
    'name'        => $seoName,
    'url'         => eg_abs_url('/product/' . $product->slug),
    'description' => mb_substr(strip_tags($seoDesc), 0, 500),
    'offers'      => $seoOffer,
];
if ($seoReal)       { $seoProduct['image'] = [eg_abs_url($seoImg)]; }
if ($product->sku)  { $seoProduct['sku'] = (string)$product->sku; }
if ((int)$product->ratingCount > 0) {
    $seoProduct['aggregateRating'] = ['@type' => 'AggregateRating', 'ratingValue' => round($product->ratingAvg, 1), 'reviewCount' => (int)$product->ratingCount];
}

echo \App\Core\View::capture('_layouts/public', [
    '__content' => $__content,
    'pageTitle'  => $seoName,
    'locale'     => $locale ?? 'en',
    'seo'        => [
        'description' => $seoDesc,
        'canonical'   => '/product/' . $product->slug,
        'type'        => 'product',
        'image'       => $seoReal ? $seoImg : '',
        'jsonld'      => [$seoProduct, eg_seo_breadcrumb($seoCrumbs)],
    ],
]);
