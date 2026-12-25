<?php
use App\Core\View;
require __DIR__.'/_layout.php';
$earned    = $earned ?? 0.0;
$available = $available ?? 0.0;
$history   = $history ?? [];
ob_start();
?>
<div class="y-page">
  <h1><?= e(t('vendor.payouts.title')) ?></h1>
  <p><?= e(t('vendor.payouts.subtitle')) ?></p>
  <?php if (!empty($flash)): ?><p class="y-flash <?= $flash['type'] === 'error' ? 'bad' : '' ?>" role="status"><?= e($flash['msg']) ?></p><?php endif; ?>

  <div class="y-money main"><span><?= e(t('vendor.payouts.available')) ?></span><b>ETB <?= number_format($available, 2) ?></b><span><?= e(t('vendor.payouts.after_pending')) ?></span></div>
  <div class="y-money"><span><?= e(t('vendor.payouts.total_earned')) ?></span><b>ETB <?= number_format($earned, 2) ?></b><span><?= e(t('vendor.payouts.from_delivered')) ?></span></div>

  <form method="POST" action="<?= View::url('/vendor-panel/payouts/request') ?>" class="y-card">
    <?= csrf() ?>
    <h2><?= e(t('vendor.payouts.request_title')) ?></h2>
    <label><?= e(t('vendor.payouts.amount_etb')) ?><input type="number" name="amount" min="1" step="0.01" max="<?= $available ?>" placeholder="500" required></label>
    <p><?= e(t('vendor.payouts.paid_via')) ?> <b><?= e($seller['phone'] ?? t('vendor.payouts.no_phone')) ?></b>
      <?php if (empty($seller['phone'])): ?><a href="<?= View::url('/vendor-panel/settings') ?>"><?= e(t('vendor.payouts.add_phone_link')) ?></a><?php endif; ?></p>
    <button type="submit" class="y-btn"<?= ($available <= 0 || empty($seller['phone'])) ? ' disabled' : '' ?>><?= e(t('vendor.payouts.request_button')) ?></button>
  </form>

  <div class="y-card">
    <h2><?= e(t('vendor.payouts.history_title')) ?></h2>
    <?php if (empty($history)): ?><p><?= e(t('vendor.payouts.no_history')) ?></p><?php endif; ?>
    <?php foreach ($history as $h): ?>
      <div class="y-line">
        <span><?= e(date('j M Y', strtotime($h['requested_at']))) ?><?= !empty($h['txn_ref']) ? ' &middot; ' . e($h['txn_ref']) : '' ?></span>
        <span class="y-pill <?= e($h['status']) ?>"><?= e(t('status.' . $h['status'])) ?></span>
        <b>ETB <?= number_format((float)$h['amount'], 2) ?></b>
      </div>
    <?php endforeach; ?>
  </div>
</div>
<?php
$__content = ob_get_clean();
echo View::capture('_layouts/dark', array_merge(get_defined_vars(), ['__content'=>$__content,'navItems'=>$navItems,'role'=>'vendor','pageTitle'=>$pageTitle]));
