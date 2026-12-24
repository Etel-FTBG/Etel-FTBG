<?php
/** My orders (E7, G15). Variables: $orders, $total, $page, $per, $show, $locale. ASCII only. */
use App\Core\View;
use App\Models\OrderView;

require_once __DIR__ . '/../_layouts/_etel_more.php';
$locale = $locale ?? 'en';
$pages  = max(1, (int)ceil($total / $per));
$plain  = function ($v): string { return html_entity_decode((string)$v, ENT_QUOTES | ENT_HTML5, 'UTF-8'); };
ob_start();
?>
<link rel="stylesheet" href="<?= View::asset('css/market-e7.css') ?>?v=1">
<div class="o-page">
  <h1><?= e(t('customer.nav.my_orders')) ?></h1>
  <nav class="o-chips">
    <?php foreach (['' => 'o.all', 'active' => 'o.on_way', 'delivered' => 'o.delivered', 'returns' => 'o.returns'] as $k => $label): ?>
      <a href="<?= View::url('/account/orders') . ($k !== '' ? '?show=' . $k : '') ?>"<?= $show === $k ? ' class="on" aria-current="page"' : '' ?>><?= e(t($label)) ?></a>
    <?php endforeach; ?>
  </nav>

  <?php if (!$orders): ?>
    <div class="o-empty"><?= eg_more_icon('receipt') ?><p><?= e(t('customer.dashboard.no_orders_yet')) ?></p>
      <a class="o-act gold" href="<?= View::url('/') ?>"><?= e(t('customer.dashboard.shop_now')) ?></a></div>
  <?php endif; ?>

  <?php foreach ($orders as $o):
    $first = $o['items'][0] ?? [];
    $group = OrderView::group((string)$o['status']);
    $link  = View::url('/account/orders/' . $o['order_ref']);
    $name  = $plain($locale === 'am' && !empty($first['name_am']) ? $first['name_am'] : ($first['name_en'] ?? $o['order_ref']));
  ?>
  <article class="o-card" data-ref="<?= e($o['order_ref']) ?>">
    <a class="o-main" href="<?= e($link) ?>">
      <span class="o-pic"><?php if (!empty($first['thumb'])): ?><img src="<?= e(OrderView::thumb((string)$first['thumb'])) ?>" alt="" width="56" height="56" loading="lazy"><?php else: echo eg_more_icon('package'); endif; ?></span>
      <span class="o-text"><b><?= e($name) ?><?= count($o['items']) > 1 ? ' +' . (count($o['items']) - 1) : '' ?></b>
        <span><?= e(trim($plain($first['store_name'] ?? '') . ' ' . $o['order_ref'])) ?></span>
        <span class="o-pill <?= e($group) ?>"><?= e(OrderView::label((string)$o['status'])) ?></span></span>
    </a>
    <div class="o-foot">
      <span><?= e(date('j M Y', strtotime((string)$o['created_at']))) ?> &middot; <b>ETB <?= number_format((float)$o['total_amount']) ?></b></span>
      <?php if ($group === 'active'): ?><a class="o-act gold" href="<?= e($link) ?>"><?= e(t('o.track')) ?></a>
      <?php elseif ($group === 'delivered' && !empty($first['slug'])): ?><a class="o-act" href="<?= View::url('/product/' . $first['slug']) ?>"><?= e(t('o.buy_again')) ?></a>
      <?php else: ?><a class="o-act" href="<?= e($link) ?>"><?= e(t('o.details')) ?></a><?php endif; ?>
    </div>
  </article>
  <?php endforeach; ?>

  <?php if ($pages > 1): ?><nav class="o-chips">
    <?php for ($i = 1; $i <= $pages; $i++): ?><a href="<?= View::url('/account/orders') . '?' . http_build_query(array_filter(['show' => $show, 'page' => $i])) ?>"<?= $i === $page ? ' class="on"' : '' ?>><?= $i ?></a><?php endfor; ?>
  </nav><?php endif; ?>
</div>
<?php
echo View::capture('_layouts/public', ['__content' => ob_get_clean(), 'pageTitle' => t('customer.nav.my_orders') . ' -- Etel Gebeya', 'locale' => $locale]);
