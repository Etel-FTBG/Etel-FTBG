<?php
use App\Core\View;
require __DIR__.'/_layout.php';
require_once __DIR__ . '/../_layouts/_etel_more.php';
ob_start();
?>
<?php if (($seller['status'] ?? 'active') === 'pending'): ?>
<div class="vd-banner" style="display:flex;align-items:center;gap:.65rem;background:rgba(212,175,55,.1);border:1.5px solid rgba(212,175,55,.3);border-radius:14px;padding:.85rem 1.1rem;margin-bottom:1.25rem;font-size:.83rem;color:#fff">
  <i class="bi bi-hourglass-split" style="color:var(--gold);font-size:1.1rem"></i>
  <div><strong><?= e(t('vendor.dashboard.pending_title')) ?></strong> <?= e(t('vendor.dashboard.pending_body')) ?></div>
</div>
<?php endif; ?>

<?php if (empty($seller['pickup_lat']) || empty($seller['pickup_lng'])): ?>
<div class="vd-banner vd-banner-info" style="display:flex;align-items:center;gap:.65rem;flex-wrap:wrap;background:rgba(96,180,255,.08);border:1.5px solid rgba(96,180,255,.3);border-radius:14px;padding:.85rem 1.1rem;margin-bottom:1.25rem;font-size:.83rem;color:#fff">
  <i class="bi bi-geo-alt" style="color:#60b4ff;font-size:1.1rem" aria-hidden="true"></i>
  <div style="flex:1;min-width:200px"><strong><?= e(t('vendor.dashboard.pickup_title')) ?></strong> <?= e(t('vendor.dashboard.pickup_body')) ?></div>
  <a href="<?= View::url('/vendor-panel/settings#pickup') ?>" class="vd-card-link"><?= e(t('vendor.dashboard.pickup_cta')) ?> &rarr;</a>
</div>
<?php endif; ?>

<?php
$dates = array_keys($week);
$today = $week[$dates[6]];
$yest  = $week[$dates[5]];
$top   = max(1, max(array_column($week, 'total')));
$etb   = function ($v): string { return 'ETB ' . number_format((float)$v, floor((float)$v) == (float)$v ? 0 : 2); };
?>
<div class="t-page">
  <section class="t-head">
    <p class="t-shop"><?= e($seller['store_name'] ?? '') ?><?= !empty($seller['verified_at']) ? ' &middot; ' . e(t('home.verified')) : '' ?></p>
    <h1><?= e(t('k.sales_today')) ?></h1>
    <p class="t-today"><?= e($etb($today['total'])) ?></p>
    <p><?= e(t('k.yesterday', ['n' => $today['orders'], 'sum' => number_format($yest['total'])])) ?></p>
    <div class="t-chart" aria-hidden="true">
      <?php foreach ($week as $d => $w): ?><span><i class="t-bar<?= $d === $dates[6] ? ' now' : '' ?>" style="height:<?= max(4, (int)round(56 * $w['total'] / $top)) ?>px"></i><?= e(date('D', strtotime($d))) ?></span><?php endforeach; ?>
    </div>
  </section>

  <div class="t-row">
    <a class="t-card<?= $toPack ? ' act' : '' ?>" href="<?= View::url('/vendor-panel/orders') ?>"><b class="t-num"><?= (int)$toPack ?></b> <span><?= e(t('k.to_pack')) ?></span></a>
    <a class="t-card" href="<?= View::url('/vendor-panel/products') ?>"><b class="t-num"><?= (int)$lowStock ?></b> <span><?= e(t('k.low')) ?></span></a>
  </div>

  <a class="t-card t-money" href="<?= View::url('/vendor-panel/payouts') ?>">
    <?= eg_more_icon('wallet') ?><span><b><?= e(t('k.ready')) ?>: <?= e($etb($ready)) ?></b><span><?= e(t('k.ready_sub')) ?></span></span><?= eg_more_icon('right') ?></a>

  <div class="t-row">
    <?php foreach ([['/vendor-panel/products/new', 'plus', 'k.add'], ['/vendor-panel/catalog', 'download', 'k.supplier'], ['/vendor-panel/deals', 'gift', 'k.deal']] as [$to, $icon, $key]): ?>
      <a class="t-card t-quick" href="<?= View::url($to) ?>"><?= eg_more_icon($icon) ?><span><?= e(t($key)) ?></span></a>
    <?php endforeach; ?>
  </div>

  <section class="t-card">
    <div class="t-title"><h2><?= e(t('vendor.dashboard.recent_orders')) ?></h2><a href="<?= View::url('/vendor-panel/orders') ?>"><?= e(t('common.view_all')) ?></a></div>
    <?php if (empty($recentOrders)): ?><p><?= e(t('vendor.dashboard.no_orders_yet')) ?></p><?php endif; ?>
    <?php foreach ($recentOrders as $o): ?>
      <div class="t-line"><span><b><?= e($o['code']) ?></b> <?= e(date('j M', strtotime($o['created_at']))) ?></span><span><?= e(t('status.' . $o['status'])) ?></span><b><?= e($etb($o['total'])) ?></b></div>
    <?php endforeach; ?>
  </section>

  <section class="t-card">
    <div class="t-title"><h2><?= e(t('vendor.dashboard.recent_products')) ?></h2><a href="<?= View::url('/vendor-panel/products') ?>"><?= e(t('common.view_all')) ?></a></div>
    <?php if (empty($recentProducts)): ?><p><?= e(t('vendor.dashboard.no_products_yet')) ?></p><?php endif; ?>
    <?php foreach ($recentProducts as $pr): ?>
      <a class="t-line" href="<?= View::url('/vendor-panel/products/' . $pr['id'] . '/edit') ?>"><span><?= e(html_entity_decode((string)$pr['name_en'], ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?></span><span><?= e(t('vendor.dashboard.qty', ['count' => (int)$pr['stock_qty']])) ?></span><b><?= e($etb($pr['price'])) ?></b></a>
    <?php endforeach; ?>
  </section>
</div>
<?php
$__content = ob_get_clean();
echo View::capture('_layouts/dark', array_merge(get_defined_vars(), [
    '__content' => $__content,
    'navItems'  => $navItems,
    'role'      => 'vendor',
    'pageTitle' => $pageTitle,
]));
