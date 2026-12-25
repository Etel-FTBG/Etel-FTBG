<?php
/** E10 (G20): the shop's order items as cards. Same forms and rules as before. */
use App\Core\View;
require __DIR__.'/_layout.php';
$items = $items ?? [];
$show = in_array($_GET['show'] ?? '', ['sent', 'done'], true) ? $_GET['show'] : '';
$groups = ['' => ['pending', 'confirmed'], 'sent' => ['shipped'], 'done' => ['delivered', 'cancelled', 'returned']];
$count = [];
foreach ($groups as $k => $st) $count[$k] = count(array_filter($items, function ($i) use ($st) { return in_array($i['item_status'], $st, true); }));
$list = array_values(array_filter($items, function ($i) use ($groups, $show) { return in_array($i['item_status'], $groups[$show], true); }));
$nextStatus = ['pending' => 'confirmed', 'confirmed' => 'shipped', 'shipped' => 'delivered'];
$nextLabel  = ['confirmed' => e(t('vendor.orders.action_confirm')), 'shipped' => e(t('vendor.orders.action_mark_shipped')), 'delivered' => e(t('vendor.orders.action_mark_delivered'))];
ob_start();
?>
<div class="k-page">
  <h1><?= e(t('vendor.orders.title')) ?></h1>
  <?php if (!empty($flash)): ?><p class="k-flash <?= $flash['type'] === 'error' ? 'bad' : '' ?>" role="status"><?= e($flash['msg']) ?></p><?php endif; ?>
  <nav class="k-chips">
    <?php foreach (['' => 'k.to_pack', 'sent' => 'k.sent', 'done' => 'k.done'] as $k => $label): ?>
      <a class="<?= $show === $k ? 'on' : '' ?>" href="<?= View::url('/vendor-panel/orders') . ($k !== '' ? '?show=' . $k : '') ?>"><?= e(t($label)) ?> (<?= $count[$k] ?>)</a>
    <?php endforeach; ?>
  </nav>
  <?php if (!$list): ?><p class="k-empty"><?= e(t($items ? 'k.no_orders' : 'vendor.orders.empty_body')) ?></p><?php endif; ?>

  <?php foreach ($list as $it): ?>
  <article class="k-card">
    <div class="k-top"><b><?= e($it['product_name']) ?></b><b>ETB <?= number_format((float)$it['total_price'], 2) ?></b></div>
    <p><?= e($it['code']) ?> &middot; <?= e(t('storefront.checkout.qty_label', ['n' => (int)$it['quantity']])) ?> &middot; <?= e(date('j M, H:i', strtotime($it['created_at']))) ?></p>
    <p><?= e($it['customer_name']) ?> <?php if ((string)$it['customer_phone'] !== ''): ?>&middot; <a href="tel:<?= e(preg_replace('/[^0-9+]/', '', (string)$it['customer_phone'])) ?>"><?= e($it['customer_phone']) ?></a><?php endif; ?><?= !empty($it['city']) ? ' &middot; ' . e($it['city']) : '' ?></p>
    <span class="k-pill <?= e($it['item_status']) ?>"><?= e(t('status.' . $it['item_status'])) ?></span>
    <?php if (!empty($it['is_dropship'])): ?>
      <div class="k-drop">
            <?php if (empty($it['is_dropship'])): ?>
              <span class="orders-inhouse"><?= e(t('vendor.orders.in_house')) ?></span>
            <?php else: ?>
              <span class="badge-status badge-dropship"><i class="bi bi-truck"></i> <?= e(t('vendor.orders.dropship')) ?></span>
              <?php if (!empty($it['supplier_name'])): ?>
                <div class="orders-supplier"><?= e($it['supplier_name']) ?></div>
              <?php endif; ?>
              <?php if (!empty($it['forwarded_at'])): ?>
                <div class="orders-forwarded"><i class="bi bi-check2"></i> <?= e(t('vendor.orders.forwarded')) ?> <?= e($it['forward_method'] === 'email' ? t('vendor.orders.forwarded_emailed') : '') ?> <?= date('M j', strtotime($it['forwarded_at'])) ?></div>
              <?php else: ?>
                <div class="orders-forward-actions">
                  <form method="POST" action="<?= View::url('/vendor-panel/orders/mark-forwarded') ?>">
                    <?= csrf() ?>
                    <input type="hidden" name="item_id" value="<?= (int)$it['item_id'] ?>">
                    <button type="submit" class="orders-btn-ghost" title="I forwarded this to my supplier myself"><?= e(t('vendor.orders.mark_forwarded')) ?></button>
                  </form>
                  <?php if (!empty($it['supplier_email'])): ?>
                    <form method="POST" action="<?= View::url('/vendor-panel/orders/email-supplier') ?>" onsubmit="return confirm('<?= e(addslashes(t('vendor.orders.email_supplier_confirm', ['supplier' => $it['supplier_name'] ?? t('vendor.orders.this_supplier')]))) ?>')">
                      <?= csrf() ?>
                      <input type="hidden" name="item_id" value="<?= (int)$it['item_id'] ?>">
                      <button type="submit" class="orders-btn-ghost"><i class="bi bi-envelope"></i> <?= e(t('vendor.orders.email_supplier')) ?></button>
                    </form>
                  <?php endif; ?>
                </div>
              <?php endif; ?>
            <?php endif; ?>
      </div>
    <?php endif; ?>
    <div class="k-actions">
            <?php if (!empty($it['tracking_number']) || !empty($it['courier_name'])): ?>
              <div class="orders-tracking">
                <?php if (!empty($it['courier_name'])): ?><span><i class="bi bi-truck"></i> <?= e($it['courier_name']) ?></span><?php endif; ?>
                <?php if (!empty($it['tracking_number'])): ?><span class="orders-tracking-num"><?= e($it['tracking_number']) ?></span><?php endif; ?>
              </div>
            <?php endif; ?>
            <?php $__cx = (($it['delivery_status'] ?? '') === 'cancelled'); ?>
            <?php if (!empty($it['delivery_job_code']) && !$__cx): ?>
              <div class="orders-tracking"><span><i class="bi bi-truck"></i> <?= e(t('vendor.orders.courier_job')) ?></span><span class="orders-tracking-num"><?= e($it['delivery_job_code']) ?></span>
                <span><?= e(t('delivery.status.' . ((string)($it['delivery_status'] ?? '') !== '' ? $it['delivery_status'] : 'pending'))) ?></span>
                <?php if (!empty($it['delivery_pickup_pin']) && !in_array($it['delivery_status'] ?? '', ['picked_up', 'delivered', 'cancelled'], true)): ?>
                  <span class="k-code"><?= e(t('delivery.pickup_pin')) ?>: <strong class="orders-tracking-num"><?= e($it['delivery_pickup_pin']) ?></strong></span>
                  <span><?= e(t('delivery.pickup_pin_hint')) ?></span>
                <?php endif; ?>
              </div>
            <?php elseif (!empty($jobsOn) && $it['item_status'] === 'confirmed' && empty($it['is_dropship'])): ?>
              <?php if ($__cx): ?><div class="orders-tracking"><span><i class="bi bi-exclamation-triangle"></i> <?= e(t('vendor.orders.courier_cancelled')) ?></span></div><?php endif; ?>
              <form method="POST" action="<?= View::url('/vendor-panel/orders/request-courier') ?>" class="orders-status-form">
                <?= csrf() ?>
                <input type="hidden" name="order_id" value="<?= (int)$it['order_id'] ?>">
                <button type="submit" class="orders-btn-ghost"><i class="bi bi-truck"></i> <?= e(t('vendor.orders.ask_courier')) ?></button>
              </form>
            <?php endif; ?>
            <?php if (isset($nextStatus[$it['item_status']])): $ns = $nextStatus[$it['item_status']]; ?>
              <form method="POST" action="<?= View::url('/vendor-panel/orders/item-status') ?>" class="orders-status-form">
                <?= csrf() ?>
                <input type="hidden" name="item_id" value="<?= (int)$it['item_id'] ?>">
                <input type="hidden" name="status" value="<?= e($ns) ?>">
                <?php if ($ns === 'shipped'): ?>
                  <div class="orders-ship-fields">
                    <input type="text" name="tracking_number" placeholder="<?= e(t('vendor.orders.tracking_placeholder')) ?>" class="orders-input">
                    <?php if (!empty($couriers)): ?>
                      <select name="courier_id" class="orders-input">
                        <option value=""><?= e(t('vendor.orders.courier_placeholder')) ?></option>
                        <?php foreach ($couriers as $c): ?>
                          <option value="<?= (int)$c['id'] ?>"><?= e($c['name']) ?></option>
                        <?php endforeach; ?>
                      </select>
                    <?php endif; ?>
                  </div>
                <?php endif; ?>
                <button type="submit" class="orders-btn-primary"><?= $nextLabel[$ns] ?></button>
              </form>
            <?php elseif (!in_array($it['item_status'], ['delivered','cancelled'], true)): ?>
              <span class="orders-dash">—</span>
            <?php endif; ?>
    </div>
  </article>
  <?php endforeach; ?>
</div>
<?php
$__content = ob_get_clean();
echo View::capture('_layouts/dark', array_merge(get_defined_vars(), ['__content'=>$__content,'navItems'=>$navItems,'role'=>'vendor','pageTitle'=>$pageTitle]));
