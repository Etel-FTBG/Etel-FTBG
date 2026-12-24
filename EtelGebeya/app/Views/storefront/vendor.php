<?php
/**
 * Shop page (E5 look).
 * Variables: $vendor (array), $seller, $products (Product[]), $locale
 *
 * Honest profile: "Verified" only when the team checked the shop; no rating
 * without reviews; the payout phone and email are private. Call and Map show
 * only when the shop chose it (shop_profile).
 */
declare(strict_types=1);
use App\Core\View;
use App\Models\ShopProfile;

require_once __DIR__ . '/_pcard.php';

$locale = $locale ?? 'en';
$db     = $GLOBALS['__db'];
$sid    = (int)$vendor['id'];
$plain  = function ($v): string { return html_entity_decode((string)$v, ENT_QUOTES | ENT_HTML5, 'UTF-8'); };
$shop   = $plain($locale === 'am' && !empty($vendor['store_name_am']) ? $vendor['store_name_am'] : $vendor['shop_name']);
$shopName   = e($shop);
$isVerified = !empty($vendor['verified_at']);
$joined     = $vendor['created_at'] ?? ($vendor['verified_at'] ?? null);
$city       = trim((string)($vendor['city'] ?? ''));
$path       = '/vendor/' . $vendor['shop_slug'];

$live = "status IN ('published','publish','active')";
$count = (int)$db->fetchColumn("SELECT COUNT(*) FROM products WHERE seller_id=? AND $live", [$sid]);
$sold  = 0;
foreach (['sales_count', 'sold_count'] as $col) {
    try { $sold = max($sold, (int)$db->fetchColumn("SELECT COALESCE(SUM($col),0) FROM products WHERE seller_id=? AND $live", [$sid])); } catch (\Throwable $_) {}
}
$rv = (array)$db->fetch("SELECT COUNT(*) AS cnt, COALESCE(AVG(r.rating),0) AS avg FROM reviews r JOIN products p ON p.id=r.product_id WHERE p.seller_id=? AND r.status='approved'", [$sid]);
$nReviews = (int)($rv['cnt'] ?? 0);
$rating   = round((float)($rv['avg'] ?? 0), 1);
$reviews = $db->fetchAll(
    "SELECT r.rating, r.body, u.full_name AS reviewer, p.name_en AS product_name FROM reviews r
     JOIN users u ON u.id=r.user_id JOIN products p ON p.id=r.product_id
     WHERE p.seller_id=? AND r.status='approved' ORDER BY r.created_at DESC LIMIT 10", [$sid]);

$cats = [];
try {
    $cats = $db->fetchAll("SELECT c.id, c.name_en, c.name_am FROM categories c WHERE c.id IN (SELECT category_id FROM products WHERE seller_id=? AND $live) ORDER BY c.sort_order", [$sid]);
} catch (\Throwable $_) {}
$cat = is_string($_GET['cat'] ?? null) ? (int)$_GET['cat'] : 0;
if ($cat > 0) $products = \App\Models\Listing::products(['shop' => $sid, 'category' => $cat], 48, 0);
$sellers = [$sid => ['store_name' => $shop, 'city' => $city]];

$profile = ShopProfile::get($sid) ?: [];
$phone   = preg_replace('/[^0-9+]/', '', (string)($profile['public_phone'] ?? ''));
$hours   = ShopProfile::hours($profile);
$map     = !empty($profile['show_map']) && !empty($vendor['pickup_lat']) && !empty($vendor['pickup_lng'])
    ? 'https://www.google.com/maps/search/?api=1&query=' . rawurlencode((float)$vendor['pickup_lat'] . ',' . (float)$vendor['pickup_lng']) : '';
$about = strip_tags($plain($locale === 'am' && !empty($vendor['description_am']) ? $vendor['description_am'] : ($vendor['description_en'] ?? '')));

ob_start();
?>
<link rel="stylesheet" href="<?= View::asset('css/market-e2.css') ?>?v=1">
<link rel="stylesheet" href="<?= View::asset('css/market-e5.css') ?>?v=1">
<div class="s-page h-page">
  <div class="s-cover">
    <?php if (!empty($vendor['banner_url'])): ?><img src="<?= e((string)$vendor['banner_url']) ?>" alt="" width="1200" height="320"><?php endif; ?>
    <a class="s-back" href="<?= View::url('/') ?>" aria-label="<?= e(t('storefront.catnav.home')) ?>"><?= eg_more_icon('left') ?></a>
  </div>
  <span class="h-logo s-logo" aria-hidden="true"><?php if (!empty($vendor['logo_url'])): ?><img src="<?= e((string)$vendor['logo_url']) ?>" alt="" width="64" height="64"><?php else: ?><?= e(mb_strtoupper(mb_substr($shop, 0, 2, 'UTF-8'), 'UTF-8')) ?><?php endif; ?></span>
  <h1><?= $shopName ?></h1>
  <div class="s-line">
    <?php if ($nReviews > 0): ?><span><?= eg_more_icon('star') ?><?= number_format($rating, 1) ?> / 5 &middot; <?= e(t('storefront.vendor.n_reviews', ['n' => number_format($nReviews)])) ?></span>
    <?php else: ?><span><?= e(t('storefront.product.new_seller')) ?></span><?php endif; ?>
    <?php if ($city !== ''): ?><span><?= e($plain($city)) ?></span><?php endif; ?>
    <?php if ($hours): ?><span class="<?= $hours['open'] ? 'ok' : 'bad' ?>"><?= e(t($hours['open'] ? 'shop.open_until' : 'shop.closed', ['time' => $hours['time']])) ?></span><?php endif; ?>
  </div>
  <?php if ($isVerified): ?>
    <a class="s-verified" href="<?= View::url('/seller-rules') ?>#verified"><?= eg_more_icon('check') ?><?= e(t('storefront.vendor.verified_seller')) ?></a>
  <?php endif; ?>
  <?php if ($phone !== '' || $map !== ''): ?>
  <div class="s-actions">
    <?php if ($phone !== ''): ?><a href="tel:<?= e($phone) ?>"><?= eg_more_icon('phone') ?><?= e(t('shop.call')) ?></a><?php endif; ?>
    <?php if ($map !== ''): ?><a href="<?= e($map) ?>" target="_blank" rel="noopener"><?= eg_more_icon('pin') ?><?= e(t('shop.map')) ?></a><?php endif; ?>
  </div>
  <?php endif; ?>

  <div class="s-tabs" role="tablist">
    <button type="button" role="tab" id="s-t-products" aria-controls="s-products" aria-selected="true"><?= e(t('shop.products', ['n' => number_format($count)])) ?></button>
    <button type="button" role="tab" id="s-t-about" aria-controls="s-about" aria-selected="false"><?= e(t('shop.about')) ?></button>
    <button type="button" role="tab" id="s-t-reviews" aria-controls="s-reviews" aria-selected="false"><?= e(t('shop.reviews')) ?></button>
  </div>

  <div id="s-products" role="tabpanel" aria-labelledby="s-t-products">
    <?php if (count($cats) > 1): ?>
    <div class="s-chips">
      <a class="<?= $cat ? '' : 'on' ?>" href="<?= View::url($path) ?>"><?= e(t('shop.all')) ?></a>
      <?php foreach ($cats as $c): $c = (array)$c; ?>
        <a class="<?= $cat === (int)$c['id'] ? 'on' : '' ?>" href="<?= View::url($path) . '?cat=' . (int)$c['id'] ?>"><?= e($plain($locale === 'am' && !empty($c['name_am']) ? $c['name_am'] : $c['name_en'])) ?></a>
      <?php endforeach; ?>
    </div>
    <?php endif; ?>
    <?php if (empty($products)): ?><p><?= e(t('storefront.vendor.no_products_yet')) ?></p>
    <?php else: ?><div class="h-grid"><?php foreach ($products as $p) echo eg_pcard($p, $sellers[$sid], $locale); ?></div><?php endif; ?>
  </div>

  <div id="s-about" role="tabpanel" aria-labelledby="s-t-about" hidden>
    <div class="s-card">
      <p><?= $about !== '' ? nl2br(e($about)) : e(t('storefront.vendor.no_description_provided')) ?></p>
    </div>
    <div class="s-stats">
      <div><div class="vendor-stat-num"><?= number_format($count) ?></div><div class="vendor-stat-lbl"><?= e(t('admin.nav.products')) ?></div></div>
      <div><div class="vendor-stat-num"><?= number_format($sold) ?></div><div class="vendor-stat-lbl"><?= e(t('storefront.vendor.items_sold')) ?></div></div>
    </div>
    <div class="s-card vendor-contact">
      <?php if ($joined && strtotime($joined)): ?><p><?= e(t('storefront.vendor.member_since')) ?> <?= date('M Y', strtotime($joined)) ?></p><?php endif; ?>
      <p><?= e(t($isVerified ? 'storefront.vendor.checked_yes' : 'storefront.vendor.checked_no')) ?></p>
      <p><?= e(t('storefront.vendor.contact_help')) ?> <a href="<?= View::url('/help') ?>"><?= e(t('policy.nav.help')) ?></a></p>
    </div>
  </div>

  <div id="s-reviews" role="tabpanel" aria-labelledby="s-t-reviews" hidden>
    <?php if (!$reviews): ?><p><?= e(t('storefront.product.no_reviews_yet')) ?></p><?php endif; ?>
    <?php foreach ($reviews as $r): $r = (array)$r; ?>
      <div class="s-card"><b><?= e(\App\Models\ProductTalk::shortName($plain($r['reviewer']))) ?></b> <span class="s-stars"><?= str_repeat('&#9733;', max(0, min(5, (int)$r['rating']))) ?></span>
        <p><?= e($plain($r['body'])) ?></p><small><?= e($plain($r['product_name'])) ?></small></div>
    <?php endforeach; ?>
  </div>

  <?php /* What the badge means: what was checked and when, and that it is not a product guarantee. */ ?>
  <?php if ($isVerified && strtotime($vendor['verified_at'])): ?>
    <p class="s-note"><?= e(t('storefront.vendor.verified_note', ['date' => date('M Y', strtotime($vendor['verified_at']))])) ?> <a href="<?= View::url('/seller-rules') ?>#verified"><?= e(t('storefront.vendor.verified_more')) ?></a></p>
  <?php elseif (!$isVerified): ?>
    <p class="s-note"><?= e(t('storefront.vendor.not_verified_note')) ?></p>
  <?php endif; ?>
</div>
<script>
(function () {
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.s-tabs [role=tab]'));
  function show(tab) {
    tabs.forEach(function (t) {
      t.setAttribute('aria-selected', String(t === tab));
      t.tabIndex = t === tab ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = t !== tab;
    });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { show(t); });
    t.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      show(n); n.focus();
    });
  });
})();
</script>
<?php
$__content = ob_get_clean();
echo View::capture('_layouts/public', [
    '__content' => $__content,
    'pageTitle'  => $shop,
    'locale'     => $locale,
    'seo'        => ['description' => t('seo.vendor_desc', ['shop' => $shop])],
]);
