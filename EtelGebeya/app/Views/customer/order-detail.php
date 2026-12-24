<?php
/** One order: tracking (E7, G7). Variables: $order, $items, $flash, $hasDispute, $canConfirm, $locale. ASCII only. */
use App\Core\View;
use App\Models\OrderView;

require_once __DIR__ . '/../_layouts/_etel_more.php';
$locale = $locale ?? 'en';
$o      = $order ?? [];
$code   = (string)($o['code'] ?? '');
$status = (string)($o['status'] ?? 'new');
$step   = OrderView::step($status);
$group  = OrderView::group($status);
$plain  = function ($v): string { return html_entity_decode((string)$v, ENT_QUOTES | ENT_HTML5, 'UTF-8'); };
$money  = function ($v): string { $v = (float)$v; return 'ETB ' . number_format($v, floor($v) == $v ? 0 : 2); };
$cash   = ($o['payment_method'] ?? '') === 'cash';
$wallet = ($o['payment_method'] ?? '') === 'etel_pay';
$report = !empty($hasDispute) || OrderView::hasReport((int)($o['id'] ?? 0));
$from   = OrderView::refundFrom($o);
$pay    = ['cash' => t('storefront.footer.cash_on_delivery'), 'telebirr' => 'Telebirr', 'cbe_birr' => 'CBE Birr', 'etel_pay' => 'ETEL Pay', 'bank_transfer' => 'Chapa'];
$base   = '/account/orders/' . $code;
ob_start();
?>
<link rel="stylesheet" href="<?= View::asset('css/market-e7.css') ?>?v=1">
<div class="o-page">
  <div class="o-head">
    <a class="o-back" href="<?= View::url('/account/orders') ?>" aria-label="<?= e(t('customer.nav.my_orders')) ?>"><?= eg_more_icon('left') ?></a>
    <div><h1><?= e(OrderView::label($status)) ?></h1><p><?= e($code) ?> &middot; <?= e(date('j M Y, H:i', strtotime((string)($o['created_at'] ?? 'now')))) ?></p></div>
  </div>

  <?php if (!empty($flash)): ?><p class="o-flash <?= e($flash['type'] ?? 'success') ?>" role="status"><?= e($flash['msg'] ?? '') ?></p><?php endif; ?>

  <?php if ($step >= 0): ?>
  <ol class="o-steps">
    <?php foreach (['o.step_ordered', 'o.step_packed', 'o.on_way', 'o.step_door'] as $i => $label): ?>
      <li class="o-step<?= $i < $step || $step === 3 ? ' done' : ($i === $step ? ' now' : '') ?>"><i></i><span><?= e(t($label)) ?></span></li>
    <?php endforeach; ?>
  </ol>
  <?php endif; ?>

  <?php if ($report): ?><div class="o-card o-note"><b><?= e(t('customer.order_detail.under_review')) ?></b><span><?= e(t('o.sent')) ?></span></div><?php endif; ?>
  <?php if ($cash && $group === 'active'): ?><div class="o-card o-note gold"><?= eg_more_icon('shield') ?><span><?= e(t('o.at_door', ['sum' => $money($o['total'] ?? 0)])) ?></span></div><?php endif; ?>
  <?php if ($from !== ''): ?><div class="o-card o-note"><?= eg_more_icon('calendar') ?><span><?= e(t('o.refund_from', ['date' => $from])) ?></span></div><?php endif; ?>

  <?php if (!empty($o['delivery_job_code'])): $ds = (string)($o['delivery_status'] ?? 'pending'); ?>
  <div class="o-card">
    <h2><?= eg_more_icon('bike') ?><?= e(t('delivery.courier_title')) ?></h2>
    <p><b><?= e(t('delivery.status.' . $ds)) ?></b> &middot; <?= e(t('delivery.job')) ?>: <?= e($o['delivery_job_code']) ?></p>
    <?php if ($ds === 'cancelled'): ?><p><?= e(t('delivery.cancelled_hint')) ?></p><?php endif; ?>
    <?php if ($ds !== 'delivered' && $ds !== 'cancelled' && !empty($o['delivery_drop_pin'])): ?>
      <p><?= e(t('delivery.drop_pin')) ?>: <span class="o-pin"><?= e($o['delivery_drop_pin']) ?></span></p><p class="o-small"><?= e(t('delivery.drop_pin_hint')) ?></p>
    <?php endif; ?>
  </div>
  <?php endif; ?>

  <?php if ($wallet): ?>
  <div class="o-card">
    <h2><?= eg_more_icon('shield') ?><?= e(t('customer.order_detail.payment_protection')) ?></h2>
    <?php if (($o['payment_status'] ?? '') === 'refunded'): ?><p><?= e(t('customer.order_detail.refunded')) ?>: <?= e(t('customer.order_detail.refunded_desc')) ?></p>
    <?php elseif (!empty($canConfirm)): ?>
      <p><?= e(t('customer.order_detail.held_desc')) ?></p>
      <form method="post" action="<?= View::url($base . '/confirm') ?>" onsubmit="return confirm('<?= e(addslashes(t('customer.order_detail.confirm_receipt_confirm'))) ?>');">
        <?= csrf() ?><button type="submit" class="o-act gold wide"><?= e(t('customer.order_detail.i_received_order')) ?></button></form>
    <?php else: ?><p><?= e(t($report ? 'customer.order_detail.under_review_desc' : 'customer.order_detail.escrow_desc')) ?></p><?php endif; ?>
  </div>
  <?php endif; ?>

  <?php foreach ($items as $it): $name = $plain($locale === 'am' && !empty($it['name_am']) ? $it['name_am'] : $it['name_en']); ?>
  <div class="o-card o-main">
    <span class="o-pic"><?php if (!empty($it['thumb'])): ?><img src="<?= e(OrderView::thumb((string)$it['thumb'])) ?>" alt="" width="56" height="56" loading="lazy"><?php else: echo eg_more_icon('package'); endif; ?></span>
    <span class="o-text"><a class="o-link" href="<?= View::url('/product/' . ($it['slug'] ?? '')) ?>"><?= e($name) ?></a>
      <span><?= e(t('storefront.checkout.qty_label', ['n' => (int)($it['qty'] ?? $it['quantity'] ?? 1)])) ?> &middot; <?= e($money($it['subtotal'] ?? 0)) ?></span>
      <?php if (!empty($it['courier_name'])): ?><span><?= e($it['courier_name']) ?><?php if (!empty($it['courier_phone'])): ?> &middot; <a class="o-link" href="tel:<?= e(preg_replace('/[^0-9+]/', '', (string)$it['courier_phone'])) ?>"><?= e($it['courier_phone']) ?></a><?php endif; ?></span><?php endif; ?>
      <?php if (!empty($it['tracking_number'])): ?><span><?= e(t('customer.order_detail.tracking')) ?>: <?= e($it['tracking_number']) ?></span><?php endif; ?>
    </span>
  </div>
  <?php endforeach; ?>

  <div class="o-card">
    <div class="o-sum"><span><?= e(t('storefront.checkout.subtotal')) ?></span><span><?= e($money($o['subtotal'] ?? $o['total'] ?? 0)) ?></span></div>
    <?php if (!empty($o['shipping_fee'])): ?><div class="o-sum"><span><?= e(t('storefront.cart.shipping')) ?></span><span><?= e($money($o['shipping_fee'])) ?></span></div><?php endif; ?>
    <?php if (!empty($o['discount_amount']) && (float)$o['discount_amount'] > 0): ?><div class="o-sum"><span><?= e(t('storefront.checkout.discount')) ?></span><span>-<?= e($money($o['discount_amount'])) ?></span></div><?php endif; ?>
    <div class="o-sum total"><span><?= e(t('storefront.cart.total')) ?></span><span><?= e($money($o['total'] ?? 0)) ?></span></div>
    <p class="o-small"><?= e($pay[$o['payment_method'] ?? ''] ?? '') ?><?= !empty($o['shipping_address']) ? ' &middot; ' . e($o['shipping_address']) : '' ?></p>
  </div>

  <?php if ($status !== 'cancelled' && !$report): ?>
    <a class="o-act wide" href="<?= View::url($base . '/return') ?>"><?= e(t('customer.order_detail.report_problem')) ?></a>
  <?php endif; ?>
  <?php if (in_array($status, ['new', 'confirmed'], true)): ?>
    <form method="post" action="<?= View::url($base . '/cancel') ?>" onsubmit="return confirm('<?= e(addslashes(t('customer.order_detail.cancel_confirm'))) ?>');">
      <?= csrf() ?><button type="submit" class="o-act wide danger"><?= e(t('customer.order_detail.cancel_order')) ?></button></form>
  <?php endif; ?>
</div>
<?php
echo View::capture('_layouts/public', ['__content' => ob_get_clean(), 'pageTitle' => t('customer.order_detail.order_prefix') . ' ' . $code . ' -- Etel Gebeya', 'locale' => $locale]);
