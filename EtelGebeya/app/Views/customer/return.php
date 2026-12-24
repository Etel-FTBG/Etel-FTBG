<?php
/** Report a problem / return (E7, G16). Variables: $order, $items, $daysLeft, $reported, $locale. ASCII only. */
use App\Core\View;
use App\Models\OrderView;

require_once __DIR__ . '/../_layouts/_etel_more.php';
$code = (string)$order['order_ref'];
$delivered = OrderView::group((string)$order['status']) === 'delivered';
$closed = $delivered && $daysLeft === 0;
$reasons = $delivered
    ? ['wrong_item' => 'o.r_wrong', 'defective' => 'o.r_damaged', 'not_as_described' => 'o.r_not_shown', 'not_delivered' => 'o.r_missing', 'other' => 'o.r_other']
    : ['not_delivered' => 'o.r_missing', 'other' => 'o.r_other'];
ob_start();
?>
<link rel="stylesheet" href="<?= View::asset('css/market-e7.css') ?>?v=1">
<div class="o-page">
  <div class="o-head">
    <a class="o-back" href="<?= View::url('/account/orders/' . $code) ?>" aria-label="<?= e(t('menu.close')) ?>"><?= eg_more_icon('x') ?></a>
    <div><h1><?= e(t('o.problem')) ?></h1><p><?= e($code) ?></p></div>
  </div>
  <?php if ($reported): ?>
    <div class="o-card o-note"><b><?= e(t('customer.order_detail.under_review')) ?></b><span><?= e(t('o.sent')) ?></span></div>
  <?php elseif ($closed): ?>
    <div class="o-card o-note"><span><?= e(t('o.passed', ['days' => OrderView::RETURN_DAYS])) ?></span></div>
    <a class="o-act wide" href="<?= View::url('/help') ?>"><?= e(t('policy.nav.help')) ?></a>
  <?php else: ?>
    <?php if ($daysLeft !== null): ?><div class="o-card o-note gold"><?= eg_more_icon('clock') ?><span><?= e(t('o.days_left', ['n' => $daysLeft])) ?></span></div><?php endif; ?>
    <form method="post" enctype="multipart/form-data" action="<?= View::url('/account/orders/' . $code . '/dispute') ?>" class="o-card o-form">
      <?= csrf() ?>
      <fieldset><legend><?= e(t('o.reason')) ?></legend>
        <?php $first = true; foreach ($reasons as $v => $label): ?>
          <label class="o-opt"><input type="radio" name="issue_type" value="<?= $v ?>"<?= $first ? ' checked' : '' ?>> <?= e(t($label)) ?></label>
        <?php $first = false; endforeach; ?>
      </fieldset>
      <label><?= e(t('customer.order_detail.details')) ?><textarea name="description" rows="3" required maxlength="1500" placeholder="<?= e(t('customer.order_detail.what_went_wrong')) ?>"></textarea></label>
      <label><?= e(t('o.photos')) ?><input type="file" name="photos[]" accept="image/jpeg,image/png,image/webp" multiple></label>
      <label><?= e(t('o.money_back')) ?><input type="text" name="refund_to" maxlength="80" placeholder="<?= e(t('o.money_hint')) ?>"></label>
      <p class="o-small"><?= e(t('o.what_next')) ?></p>
      <button type="submit" class="o-act gold wide"><?= e(t('customer.order_detail.submit_report')) ?></button>
    </form>
  <?php endif; ?>
</div>
<?php
echo View::capture('_layouts/public', ['__content' => ob_get_clean(), 'pageTitle' => t('o.problem') . ' -- Etel Gebeya', 'locale' => $locale]);
