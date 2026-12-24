<?php
/** Saved, recently viewed, For you (E8, G17). Variables: $items, $was, $seen, $forYou, $sellers, $locale, $flash. ASCII only. */
use App\Core\View;

require_once __DIR__ . '/../storefront/_pcard.php';
$locale = $locale ?? 'en';
$plain = function ($v): string { return html_entity_decode((string)$v, ENT_QUOTES | ENT_HTML5, 'UTF-8'); };
ob_start();
?>
<link rel="stylesheet" href="<?= View::asset('css/market-e2.css') ?>?v=1">
<link rel="stylesheet" href="<?= View::asset('css/market-e8.css') ?>?v=1">
<div class="v-page h-page">
  <h1><?= e(t('v.saved')) ?></h1>
  <p class="v-sub"><?= e(t('customer.wishlist.n_saved', ['n' => count($items)])) ?></p>
  <?php if (!empty($flash)): ?><p role="status"><?= e($flash['msg'] ?? '') ?></p><?php endif; ?>

  <?php if (!$items): ?>
    <p class="v-none"><?= e(t('customer.wishlist.empty_title')) ?> <?= e(t('customer.wishlist.empty_sub')) ?></p>
  <?php endif; ?>
  <?php foreach ($items as $it):
    $d = \App\Models\Deal::for((int)$it['product_id']);
    $price = $d ? $d['price'] : (float)$it['price'];
    $drop = isset($was[(int)$it['product_id']]) ? $was[(int)$it['product_id']] - $price : 0;
    $name = $plain($locale === 'am' && !empty($it['name_am']) ? $it['name_am'] : $it['name_en']);
    $thumb = (string)($it['thumb'] ?? '');
  ?>
    <div class="v-item" data-id="<?= (int)$it['product_id'] ?>">
      <a href="<?= View::url('/product/' . $it['slug']) ?>" class="v-main">
        <span class="v-pic"><?php if ($thumb !== ''): ?><img src="<?= e($thumb[0] === '/' || strpos($thumb, 'http') === 0 ? $thumb : '/EtelGebeya/public/uploads/products/' . $thumb) ?>" alt="" width="64" height="64" loading="lazy"><?php else: echo eg_more_icon('package'); endif; ?></span>
        <span class="v-text"><b><?= e($name) ?></b><span class="v-price">ETB <?= eg_etb($price) ?></span>
          <?php if ($drop >= 1): ?><span class="v-drop"><?= eg_more_icon('down') ?><?= e(t('v.dropped', ['amount' => eg_etb($drop)])) ?></span><?php endif; ?></span>
      </a>
      <button type="button" class="v-cart" aria-label="<?= e(t('product.add_to_cart')) ?>" onclick="egAddToCart(<?= (int)$it['product_id'] ?>,1,this)"<?= (int)$it['stock_qty'] > 0 ? '' : ' disabled' ?>><?= eg_more_icon('cart') ?></button>
      <form method="post" action="<?= View::url('/account/wishlist/remove') ?>"><?= csrf() ?><input type="hidden" name="product_id" value="<?= (int)$it['product_id'] ?>"><button type="submit" class="v-x" aria-label="<?= e(t('storefront.cart.remove')) ?>"><?= eg_more_icon('x') ?></button></form>
    </div>
  <?php endforeach; ?>

  <?php if ($seen): ?>
  <section class="v-seen">
    <div class="h-sec"><h2><?= e(t('v.seen')) ?></h2>
      <form method="post" action="<?= View::url('/account/wishlist/clear-seen') ?>"><?= csrf() ?><button type="submit" class="v-link"><?= e(t('v.clear')) ?></button></form></div>
    <div class="v-strip">
      <?php foreach ($seen as $p): $img = $p->primaryImage(); ?>
        <a href="<?= View::url('/product/' . $p->slug) ?>" aria-label="<?= e($plain($p->name($locale))) ?>"><?php if (substr($img, -12) === 'no-image.svg'): ?><span><?= e($plain($p->name($locale))) ?></span><?php else: ?><img src="<?= e($img) ?>" alt="" width="72" height="72" loading="lazy"><?php endif; ?></a>
      <?php endforeach; ?>
    </div>
  </section>
  <?php endif; ?>

  <?php if ($forYou): ?>
  <section class="v-foryou"><div class="h-sec"><h2><?= e(t('v.foryou')) ?></h2></div>
    <div class="h-grid"><?php foreach ($forYou as $p) echo eg_pcard($p, $sellers[$p->vendorId] ?? [], $locale); ?></div>
  </section>
  <?php endif; ?>
</div>
<?php
echo View::capture('_layouts/public', ['__content' => ob_get_clean(), 'pageTitle' => t('v.saved') . ' -- Etel Gebeya', 'locale' => $locale]);
