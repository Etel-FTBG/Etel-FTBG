<?php
use App\Core\View;
$locale = $locale ?? 'en';
$o      = $order ?? [];
function img_url_cust(string $p): string {
    // product_images.path is already saved as a site-absolute path
    // (see VendorController's $uploadDir) -- don't re-prefix those.
    if (str_starts_with($p,'http') || str_starts_with($p,'/')) return $p;
    return '/EtelGebeya/public/uploads/products/'.$p;
}

$statusSteps = ['pending'=>0,'processing'=>1,'shipped'=>2,'delivered'=>3,'completed'=>3];
$currentStep = $statusSteps[$o['status']??'pending'] ?? 0;
if (in_array($o['status']??'',['cancelled','refunded'])) $currentStep = -1;
ob_start();
?>
<style>
.sp{display:inline-flex;padding:.18rem .55rem;border-radius:99px;font-size:.65rem;font-weight:800;text-transform:uppercase;letter-spacing:.03em}
.sp-pending,.sp-processing{background:rgba(212,175,55,.1);color:var(--g2,#D4AF37);border:1px solid rgba(212,175,55,.2)}
.sp-completed,.sp-delivered{background:rgba(16,185,129,.1);color:#10b981;border:1px solid rgba(16,185,129,.2)}
.sp-cancelled,.sp-refunded{background:rgba(239,68,68,.1);color:#ef4444;border:1px solid rgba(239,68,68,.2)}
.sp-shipped{background:rgba(96,165,250,.1);color:#60a5fa;border:1px solid rgba(96,165,250,.2)}

.od-section{background:var(--card,#130d05);border:1.5px solid var(--border-dim,rgba(212,175,55,.08));border-radius:18px;overflow:hidden;margin-bottom:1.1rem}
.od-section-head{display:flex;align-items:center;gap:.6rem;padding:.85rem 1.25rem;border-bottom:1px solid rgba(212,175,55,.07);font-weight:800;font-size:.88rem;color:var(--text,#F7EFD9);background:rgba(212,175,55,.03)}
.od-body{padding:1.1rem 1.25rem}

/* Progress tracker */
.progress-track{display:flex;align-items:flex-start;gap:0;padding:1.25rem 1.5rem;overflow-x:auto}
.pt-step{display:flex;flex-direction:column;align-items:center;flex:1;position:relative;min-width:70px}
.pt-step::before{content:'';position:absolute;top:15px;left:50%;right:-50%;height:2px;background:rgba(212,175,55,.1);z-index:0}
.pt-step:last-child::before{display:none}
.pt-step.done::before,.pt-step.active::before{background:var(--g2,#D4AF37)}
.pt-dot{width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:.85rem;border:2px solid rgba(212,175,55,.15);background:rgba(212,175,55,.05);color:var(--text-dim,#C9B88A);position:relative;z-index:1;transition:all .3s}
.pt-step.done .pt-dot{background:var(--g2,#D4AF37);border-color:var(--g2,#D4AF37);color:#1a0e00}
.pt-step.active .pt-dot{background:rgba(212,175,55,.15);border-color:var(--g2,#D4AF37);color:var(--g2,#D4AF37);box-shadow:0 0 0 5px rgba(212,175,55,.12)}
.pt-label{font-size:.67rem;font-weight:700;color:var(--text-muted,#7A6840);margin-top:.4rem;text-align:center;text-transform:uppercase;letter-spacing:.04em}
.pt-step.done .pt-label,.pt-step.active .pt-label{color:var(--g2,#D4AF37)}

/* Item row */
.item-row{display:flex;align-items:center;gap:1rem;padding:.75rem 0;border-bottom:1px solid rgba(212,175,55,.05)}
.item-row:last-child{border-bottom:none}
.item-thumb{width:54px;height:54px;border-radius:12px;object-fit:cover;border:1.5px solid rgba(212,175,55,.12);flex-shrink:0}
.item-thumb-ph{width:54px;height:54px;border-radius:12px;background:rgba(212,175,55,.06);display:flex;align-items:center;justify-content:center;color:var(--text-muted,#7A6840);font-size:1.1rem;flex-shrink:0}
.item-name{font-weight:700;font-size:.88rem;color:var(--text,#F7EFD9)}
.item-meta{font-size:.75rem;color:var(--text-muted,#7A6840);margin-top:.15rem}
.item-total{margin-left:auto;font-weight:800;font-size:.9rem;color:var(--text,#F7EFD9);white-space:nowrap}

/* Summary */
.sum-row{display:flex;justify-content:space-between;padding:.5rem 0;border-bottom:1px solid rgba(212,175,55,.05);font-size:.88rem}
.sum-row:last-child{border-bottom:none;padding-top:.8rem;font-size:1rem;font-weight:900;color:var(--text,#F7EFD9)}
.sum-label{color:var(--text-muted,#7A6840)}
.flash-box{padding:.8rem 1.1rem;border-radius:12px;margin-bottom:1.1rem;border:1.5px solid;font-size:.85rem;display:flex;align-items:center;gap:.5rem}
.flash-error{background:rgba(239,68,68,.08);border-color:rgba(239,68,68,.25);color:#ef4444}
.flash-success{background:rgba(16,185,129,.08);border-color:rgba(16,185,129,.25);color:#10b981}
</style>

<?php if (!empty($flash)): ?>
  <div class="flash-box flash-<?= $flash['type']==='error'?'error':'success' ?>">
    <i class="bi bi-<?= $flash['type']==='error'?'exclamation-circle':'check-circle' ?>"></i>
    <?= e($flash['msg']) ?>
  </div>
<?php endif; ?>

<!-- Header -->
<div style="margin-bottom:1.25rem">
  <h1 class="cp-page-title" style="margin-bottom:.25rem">
    <i class="bi bi-receipt"></i>
    <?= e(t('customer.order_detail.order_prefix')) ?> <span style="color:var(--g2,#D4AF37);font-family:monospace">#<?= e($o['code']??'') ?></span>
  </h1>
  <p style="font-size:.8rem;color:var(--text-muted,#7A6840);margin:0;display:flex;align-items:center;gap:.6rem">
    <?= e(t('customer.order_detail.placed')) ?> <?= date('F j, Y \a\t g:i A', strtotime($o['created_at']??'now')) ?>
    <span class="sp sp-<?= $o['status']??'pending' ?>"><?= $o['status']??'pending' ?></span>
  </p>
  <?php if (in_array($o['status']??'', ['new','confirmed'], true)): ?>
  <form method="post" action="<?= View::url('/account/orders/'.e($o['code']??'').'/cancel') ?>"
        onsubmit="return confirm('<?= e(addslashes(t('customer.order_detail.cancel_confirm'))) ?>');" style="margin-top:.75rem">
    <?= csrf() ?>
    <button type="submit" style="background:rgba(239,68,68,.1);color:#ef4444;border:1px solid rgba(239,68,68,.25);
      padding:.5rem 1.1rem;border-radius:10px;font-weight:700;font-size:.8rem;cursor:pointer">
      <i class="bi bi-x-circle"></i> <?= e(t('customer.order_detail.cancel_order')) ?>
    </button>
  </form>
  <?php endif; ?>
</div>

<!-- Etel Delivery courier (only when the seller asked Etel Delivery for one) -->
<?php if (!empty($o['delivery_job_code'])): $__ds = (string)($o['delivery_status'] ?? 'pending'); ?>
<div class="od-section">
  <div class="od-section-head"><i class="bi bi-truck" style="color:#3b82f6"></i> <?= e(t('delivery.courier_title')) ?></div>
  <div class="od-body" style="font-size:.85rem;color:var(--text-dim,#C9B88A);line-height:1.7">
    <div><strong><?= e(t('delivery.status.' . $__ds)) ?></strong> &middot; <?= e(t('delivery.job')) ?>: <span style="font-family:monospace"><?= e($o['delivery_job_code']) ?></span></div>
    <?php if ($__ds === 'cancelled'): ?><div style="margin-top:.5rem"><?= e(t('delivery.cancelled_hint')) ?></div><?php endif; ?>
    <?php if ($__ds !== 'delivered' && $__ds !== 'cancelled' && !empty($o['delivery_drop_pin'])): ?>
      <div style="margin-top:.5rem"><?= e(t('delivery.drop_pin')) ?>: <span style="font-family:monospace;font-size:1.3rem;font-weight:800;letter-spacing:.2em"><?= e($o['delivery_drop_pin']) ?></span></div>
      <div style="font-size:.78rem;color:var(--text-muted,#7A6840)"><?= e(t('delivery.drop_pin_hint')) ?></div>
    <?php endif; ?>
  </div>
</div>
<?php endif; ?>

<!-- Escrow / payment protection -->
<?php if (($o['payment_method'] ?? '') === 'etel_pay'): ?>
<div class="od-section">
  <div class="od-section-head"><i class="bi bi-shield-check" style="color:#10b981"></i> <?= e(t('customer.order_detail.payment_protection')) ?>
    <a href="<?= View::url('/protection-policy') ?>" target="_blank" style="margin-left:auto;font-size:.72rem;color:var(--text-muted,#7A6840);text-decoration:underline"><?= e(t('customer.order_detail.full_policy')) ?></a>
  </div>
  <div class="od-body" style="font-size:.85rem;color:var(--text-dim,#C9B88A);line-height:1.7">
    <?php if (($o['payment_status'] ?? '') === 'refunded'): ?>
      <span style="color:#10b981;font-weight:700"><i class="bi bi-arrow-counterclockwise"></i> <?= e(t('customer.order_detail.refunded')) ?></span> -- <?= e(t('customer.order_detail.refunded_desc')) ?>
    <?php elseif ($hasDispute ?? false): ?>
      <span style="color:#f59e0b;font-weight:700"><i class="bi bi-exclamation-triangle"></i> <?= e(t('customer.order_detail.under_review')) ?></span> -- <?= e(t('customer.order_detail.under_review_desc')) ?>
    <?php elseif ($canConfirm ?? false): ?>
      <?= e(t('customer.order_detail.held_desc')) ?>
      <div style="display:flex;gap:.6rem;margin-top:.9rem;flex-wrap:wrap">
        <form method="post" action="<?= View::url('/account/orders/'.e($o['code']??'').'/confirm') ?>"
              onsubmit="return confirm('<?= e(addslashes(t('customer.order_detail.confirm_receipt_confirm'))) ?>');">
          <?= csrf() ?>
          <button type="submit" style="background:var(--grad-gold,linear-gradient(135deg,#FFE066,#D4AF37,#B8902E));color:#1a0e00;
            border:none;padding:.6rem 1.2rem;border-radius:10px;font-weight:800;font-size:.8rem;cursor:pointer">
            <i class="bi bi-check-circle"></i> <?= e(t('customer.order_detail.i_received_order')) ?>
          </button>
        </form>
        <button type="button" onclick="document.getElementById('disputeForm').style.display='block'" style="background:rgba(239,68,68,.08);
          color:#ef4444;border:1px solid rgba(239,68,68,.22);padding:.6rem 1.2rem;border-radius:10px;font-weight:700;font-size:.8rem;cursor:pointer">
          <i class="bi bi-flag"></i> <?= e(t('customer.order_detail.report_problem')) ?>
        </button>
      </div>
    <?php else: ?>
      <?= e(t('customer.order_detail.escrow_desc')) ?>
      <div style="margin-top:.7rem">
        <button type="button" onclick="document.getElementById('disputeForm').style.display='block'" style="background:rgba(239,68,68,.08);
          color:#ef4444;border:1px solid rgba(239,68,68,.22);padding:.5rem 1rem;border-radius:10px;font-weight:700;font-size:.78rem;cursor:pointer">
          <i class="bi bi-flag"></i> <?= e(t('customer.order_detail.report_problem')) ?>
        </button>
      </div>
    <?php endif; ?>

    <?php if (!$hasDispute && ($o['payment_status'] ?? '') !== 'refunded'): ?>
    <form id="disputeForm" method="post" action="<?= View::url('/account/orders/'.e($o['code']??'').'/dispute') ?>"
          style="display:none;margin-top:1rem;padding-top:1rem;border-top:1px solid rgba(212,175,55,.08)">
      <?= csrf() ?>
      <div style="margin-bottom:.6rem">
        <label style="display:block;font-size:.72rem;font-weight:700;color:var(--text-muted,#7A6840);margin-bottom:.35rem;text-transform:uppercase"><?= e(t('customer.order_detail.issue')) ?></label>
        <select name="issue_type" style="width:100%;padding:.6rem .9rem;background:rgba(212,175,55,.04);border:1.5px solid rgba(212,175,55,.1);border-radius:10px;color:var(--text,#F7EFD9);font-family:inherit">
          <option value="not_delivered"><?= e(t('customer.order_detail.issue_not_delivered')) ?></option>
          <option value="not_as_described"><?= e(t('customer.order_detail.issue_not_as_described')) ?></option>
          <option value="defective"><?= e(t('customer.order_detail.issue_defective')) ?></option>
          <option value="wrong_item"><?= e(t('customer.order_detail.issue_wrong_item')) ?></option>
          <option value="other"><?= e(t('customer.order_detail.issue_other')) ?></option>
        </select>
      </div>
      <div style="margin-bottom:.6rem">
        <label style="display:block;font-size:.72rem;font-weight:700;color:var(--text-muted,#7A6840);margin-bottom:.35rem;text-transform:uppercase"><?= e(t('customer.order_detail.details')) ?></label>
        <textarea name="description" rows="3" required placeholder="<?= e(t('customer.order_detail.what_went_wrong')) ?>" style="width:100%;padding:.6rem .9rem;background:rgba(212,175,55,.04);border:1.5px solid rgba(212,175,55,.1);border-radius:10px;color:var(--text,#F7EFD9);font-family:inherit;box-sizing:border-box"></textarea>
      </div>
      <button type="submit" style="background:#ef4444;color:#fff;border:none;padding:.55rem 1.1rem;border-radius:10px;font-weight:700;font-size:.8rem;cursor:pointer"><?= e(t('customer.order_detail.submit_report')) ?></button>
    </form>
    <?php endif; ?>
  </div>
</div>
<?php endif; ?>

<!-- Progress tracker -->
<?php if ($currentStep >= 0): ?>
<div class="od-section">
  <div class="od-section-head"><i class="bi bi-truck" style="color:#60a5fa"></i> <?= e(t('customer.order_detail.order_progress')) ?></div>
  <div class="progress-track">
    <?php
    $steps = [['bi-check-circle',t('customer.order_detail.step_confirmed')],['bi-gear',t('customer.order_detail.step_processing')],['bi-truck',t('customer.order_detail.step_shipped')],['bi-house-check',t('customer.order_detail.step_delivered')]];
    foreach ($steps as $i => [$icon,$label]):
      $cls = $i < $currentStep ? 'done' : ($i === $currentStep ? 'active' : '');
    ?>
    <div class="pt-step <?= $cls ?>">
      <div class="pt-dot"><i class="bi <?= $i < $currentStep ? 'bi-check-lg' : $icon ?>"></i></div>
      <div class="pt-label"><?= e($label) ?></div>
    </div>
    <?php endforeach; ?>
  </div>
</div>
<?php endif; ?>

<!-- Items -->
<div class="od-section">
  <div class="od-section-head"><i class="bi bi-box-seam" style="color:var(--g2,#D4AF37)"></i> <?= e(t('customer.order_detail.items_count', ['n' => count($items)])) ?></div>
  <div class="od-body">
    <?php foreach ($items as $it): ?>
      <div class="item-row">
        <?php if (!empty($it['thumb'])): ?>
          <img src="<?= e(img_url_cust($it['thumb'])) ?>" class="item-thumb" alt="">
        <?php else: ?>
          <div class="item-thumb-ph"><i class="bi bi-image"></i></div>
        <?php endif; ?>
        <div style="flex:1;min-width:0">
          <div class="item-name">
            <a href="<?= View::url('/product/'.e($it['slug']??'')) ?>" style="color:inherit;text-decoration:none;transition:color .2s" onmouseover="this.style.color='var(--g2,#D4AF37)'" onmouseout="this.style.color='inherit'">
              <?= e(html_entity_decode($locale==='am'?($it['name_am']??$it['name_en']):$it['name_en'],ENT_QUOTES,'UTF-8')) ?>
            </a>
          </div>
          <div class="item-meta"><?= e(t('storefront.checkout.qty_label', ['n' => (int)($it['qty']??$it['quantity']??1)])) ?> * Br <?= number_format((float)($it['price']??$it['unit_price']??0),2) ?> <?= e(t('customer.order_detail.each')) ?></div>
          <?php if (!empty($it['tracking_number']) || !empty($it['courier_name'])): ?>
            <div class="item-meta" style="margin-top:.2rem;color:var(--g2,#D4AF37)">
              <i class="bi bi-truck"></i>
              <?php if (!empty($it['courier_name'])): ?><?= e($it['courier_name']) ?><?php if (!empty($it['courier_phone'])): ?> (<?= e($it['courier_phone']) ?>)<?php endif; ?><?php endif; ?>
              <?php if (!empty($it['tracking_number'])): ?>
                <?= !empty($it['courier_name']) ? ' &middot; ' : '' ?><?= e(t('customer.order_detail.tracking')) ?>: <span style="font-family:monospace"><?= e($it['tracking_number']) ?></span>
              <?php endif; ?>
            </div>
          <?php endif; ?>
        </div>
        <div class="item-total">Br <?= number_format((float)($it['subtotal']??((($it['qty']??1)*($it['price']??0)))),2) ?></div>
      </div>
    <?php endforeach; ?>
  </div>
</div>

<!-- Summary + Delivery -->
<div style="display:grid;grid-template-columns:1fr 1fr;gap:1rem">
  <div class="od-section" style="margin-bottom:0">
    <div class="od-section-head"><i class="bi bi-calculator" style="color:#10b981"></i> <?= e(t('customer.order_detail.summary')) ?></div>
    <div class="od-body">
      <div class="sum-row"><span class="sum-label"><?= e(t('storefront.checkout.subtotal')) ?></span><span>Br <?= number_format((float)($o['subtotal']??$o['total']??0),2) ?></span></div>
      <?php if (!empty($o['shipping_fee'])): ?>
      <div class="sum-row"><span class="sum-label"><?= e(t('storefront.cart.shipping')) ?></span><span>Br <?= number_format((float)$o['shipping_fee'],2) ?></span></div>
      <?php endif; ?>
      <?php if (!empty($o['discount'])): ?>
      <div class="sum-row"><span class="sum-label"><?= e(t('storefront.checkout.discount')) ?></span><span style="color:#10b981">-Br <?= number_format((float)$o['discount'],2) ?></span></div>
      <?php endif; ?>
      <div class="sum-row"><span><?= e(t('storefront.cart.total')) ?></span><span style="color:var(--g2,#D4AF37)">Br <?= number_format((float)($o['total']??0),2) ?></span></div>
    </div>
  </div>
  <div class="od-section" style="margin-bottom:0">
    <div class="od-section-head"><i class="bi bi-geo-alt" style="color:#a78bfa"></i> <?= e(t('customer.order_detail.delivery')) ?></div>
    <div class="od-body" style="font-size:.85rem;line-height:1.9;color:var(--text-dim,#C9B88A)">
      <?php if (!empty($o['shipping_address'])): ?>
        <?= nl2br(e($o['shipping_address'])) ?>
      <?php else: ?>
        <span style="color:var(--text-muted,#7A6840)"><?= e(t('customer.order_detail.no_address_on_record')) ?></span>
      <?php endif; ?>
      <?php if (!empty($o['payment_method'])): ?>
        <div style="margin-top:.8rem;font-size:.78rem;border-top:1px solid rgba(212,175,55,.07);padding-top:.8rem">
          <span style="color:var(--text-muted,#7A6840)"><?= e(t('customer.order_detail.payment_colon')) ?></span>
          <span style="color:var(--text,#F7EFD9);font-weight:700"> <?= e(ucfirst($o['payment_method'])) ?></span>
        </div>
      <?php endif; ?>
    </div>
  </div>
</div>

<div style="text-align:center;margin-top:1.5rem">
  <a href="<?= View::url('/') ?>" style="display:inline-flex;align-items:center;gap:.5rem;background:var(--grad-gold,linear-gradient(135deg,#FFE066,#D4AF37,#B8902E));color:#1a0e00;font-weight:800;padding:.65rem 1.6rem;border-radius:12px;text-decoration:none;box-shadow:0 6px 20px rgba(212,175,55,.3)">
    <i class="bi bi-shop"></i> <?= e(t('storefront.cart.continue_shopping')) ?>
  </a>
</div>

<?php
$__content = ob_get_clean();
ob_start();
require __DIR__ . '/_layout.php';
$__panel = ob_get_clean();
echo View::capture('_layouts/public', [
    '__content' => $__panel,
    'pageTitle'  => t('customer.order_detail.order_prefix').' #'.e($o['code']??'').' -- Etel Gebeya',
    'locale'     => $locale,
]);
