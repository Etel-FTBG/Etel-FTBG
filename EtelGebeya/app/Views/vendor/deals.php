<?php
/** E8: the shop's deals. Variables: $rows, $products, $seller, $flash. ASCII only. */
use App\Core\View;
require __DIR__ . '/_layout.php';
$pageTitle = t('vendor.nav.deals');
$field = 'width:100%;min-height:44px;font:inherit;font-size:16px;padding:8px;border-radius:10px;margin:4px 0 12px';
ob_start();
?>
<h1 style="font-size:20px;margin:0 0 6px"><?= e(t('vendor.nav.deals')) ?></h1>
<?php if (!empty($flash)): ?><p role="status" style="font-size:14px;font-weight:700"><?= e($flash['msg'] ?? '') ?></p><?php endif; ?>
<?php if ($rows === null): ?><p><?= e(t('p.ask_failed')) ?></p>
<?php elseif (empty($seller['verified_at'])): ?><p style="font-size:14px"><?= e(t('d.err_verified')) ?></p>
<?php else: ?>
  <p style="font-size:14px;max-width:560px"><?= e(t('d.seller_hint')) ?></p>
  <form method="post" action="<?= View::url('/vendor-panel/deals') ?>" style="max-width:560px;font-size:14px">
    <?= csrf() ?>
    <label style="display:block"><?= e(t('d.product')) ?><select name="product_id" required style="<?= $field ?>">
      <?php foreach ($products as $p): ?><option value="<?= (int)$p['id'] ?>"><?= e(html_entity_decode((string)$p['name_en'], ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?> (ETB <?= number_format((float)$p['price'], 2) ?>)</option><?php endforeach; ?></select></label>
    <label style="display:block"><?= e(t('d.price')) ?><input type="number" name="price" step="0.01" min="1" required style="<?= $field ?>"></label>
    <label style="display:block"><?= e(t('d.qty')) ?><input type="number" name="qty" min="1" required style="<?= $field ?>"></label>
    <label style="display:block"><?= e(t('d.until')) ?><input type="datetime-local" name="ends_at" required style="<?= $field ?>"></label>
    <button type="submit" style="min-height:48px;padding:0 22px;border:0;border-radius:12px;background:#F6C22B;color:#061230;font-weight:700;cursor:pointer"><?= e(t('d.make')) ?></button>
  </form>
<?php endif; ?>
<?php foreach ((array)$rows as $r): $on = empty($r['ended_at']) && $r['ends_at'] > \App\Models\Deal::now(); ?>
  <div style="border:1px solid var(--dark-border);border-radius:14px;padding:12px;margin-top:12px;font-size:14px;max-width:560px">
    <b><?= e(html_entity_decode((string)$r['name_en'], ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?></b><br>
    ETB <?= number_format((float)$r['price'], 2) ?> (ETB <?= number_format((float)$r['old_price'], 2) ?>) &middot; <?= (int)$r['qty'] ?> &middot; <?= e(substr((string)$r['ends_at'], 0, 16)) ?>
    <?php if ($on): ?><form method="post" action="<?= View::url('/vendor-panel/deals') ?>" style="margin-top:6px"><?= csrf() ?><input type="hidden" name="stop" value="<?= (int)$r['id'] ?>"><button type="submit" style="min-height:44px;padding:0 16px;border-radius:12px;cursor:pointer"><?= e(t('d.stop')) ?></button></form><?php endif; ?>
  </div>
<?php endforeach; ?>
<?php
$__content = ob_get_clean();
echo View::capture('_layouts/dark', array_merge(get_defined_vars(), ['__content' => $__content, 'navItems' => $navItems, 'role' => 'vendor', 'pageTitle' => $pageTitle]));
