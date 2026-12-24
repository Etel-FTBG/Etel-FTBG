<?php
declare(strict_types=1);
use App\Core\View;
require_once __DIR__ . '/_cart_lines.php';
require_once __DIR__ . '/../_layouts/_etel_more.php';

$locale = $locale ?? ($GLOBALS['__i18n']->locale());
$cart   = $cart ?? [];
$total  = $total ?? 0.0;
$cfg    = $GLOBALS['__config']['courier'] ?? [];
$ship   = (float)($cfg['fee_flat_etb'] ?? 30);
$grand  = $total + ($total > 0 ? $ship : 0);
ob_start();
?>
<link rel="stylesheet" href="<?= View::asset('css/market-e6.css') ?>?v=1">
<div class="c-page">
  <?php if (empty($cart)): ?>
    <div class="c-empty">
      <span class="c-empty-ico"><?= eg_more_icon('cart') ?></span>
      <h2><?= e(t('storefront.cart.empty_title')) ?></h2>
      <p><?= e(t('storefront.cart.empty_sub')) ?></p>
      <a class="c-main" href="<?= View::url('/') ?>"><?= e(t('storefront.cart.start_shopping')) ?></a>
    </div>
  <?php else: ?>
    <?php if (!empty($_SESSION['deal_ended'])): unset($_SESSION['deal_ended']); ?><p class="flash-msg" role="status"><?= e(t('d.ended')) ?></p><?php endif; ?>
    <div class="c-head">
      <h1><?= e(t('storefront.cart.heading')) ?></h1>
      <button type="button" class="c-link" onclick="clearCart()"><?= e(t('storefront.cart.clear_all')) ?></button>
    </div>
    <div class="c-cols">
      <div id="cart-items">
        <?php foreach (eg_cart_shops($cart) as $shop): ?>
        <section class="c-shop">
          <h2><?= eg_more_icon('store') ?><?= e($shop['name'] !== '' ? $shop['name'] : 'ETEL Gebeya') ?></h2>
          <?php foreach ($shop['items'] as $id => $item): $nm = $locale === 'am' && $item['name_am'] ? $item['name_am'] : $item['name_en']; ?>
          <div class="c-row cart-row" id="row-<?= $id ?>">
            <span class="c-pic"><?php if ($item['image']): ?><img src="<?= e($item['image']) ?>" alt="" width="64" height="64" loading="lazy"><?php else: echo eg_more_icon('package'); endif; ?></span>
            <div class="c-info">
              <a class="c-name" href="<?= View::url('/product/' . $item['slug']) ?>"><?= e(html_entity_decode((string)$nm, ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?></a>
              <span class="c-unit">ETB <?= number_format($item['price'], 2) ?></span>
              <?php if ($item['note'] !== ''): ?><span class="c-note"><?= e($item['note']) ?></span><?php endif; ?>
            </div>
            <b class="c-sub" id="sub-<?= $id ?>">ETB <?= number_format($item['price'] * $item['qty'], 2) ?></b>
            <div class="c-ctrl">
              <div class="c-qty">
                <button type="button" onclick="updateQty(<?= $id ?>, -1)" aria-label="<?= e(t('a11y.decrease_qty')) ?>">&minus;</button>
                <input type="number" id="qty-<?= $id ?>" value="<?= (int)$item['qty'] ?>" min="1" max="<?= (int)$item['stock'] ?>" onchange="setQty(<?= $id ?>, this.value)" aria-label="<?= e(t('a11y.quantity')) ?>">
                <button type="button" onclick="updateQty(<?= $id ?>, 1)" aria-label="<?= e(t('a11y.increase_qty')) ?>">+</button>
              </div>
              <button type="button" class="c-link" onclick="removeItem(<?= $id ?>)"><?= e(t('storefront.cart.remove')) ?></button>
            </div>
          </div>
          <?php endforeach; ?>
        </section>
        <?php endforeach; ?>
      </div>
      <aside class="c-card">
        <h2><?= e(t('storefront.cart.order_summary')) ?></h2>
        <div class="c-sum"><span><?= e(t('storefront.cart.items_count', ['n' => array_sum(array_column($cart, 'qty'))])) ?></span><span id="sum-subtotal">ETB <?= number_format($total, 2) ?></span></div>
        <div class="c-sum"><span><?= e(t('cart.delivery_estimate')) ?></span><span>ETB <?= number_format($ship, 2) ?></span></div>
        <div class="c-sum total"><span><?= e(t('storefront.cart.total')) ?></span><span id="sum-total">ETB <?= number_format($grand, 2) ?></span></div>
        <a class="c-main" href="<?= View::url('/checkout') ?>"><?= e(t('storefront.cart.proceed_to_checkout')) ?></a>
        <?php require_once __DIR__ . '/_policy_links.php'; echo eg_policy_links('policy.links.product_lead', ['delivery', 'returns', 'protection-policy']); ?>
        <?php if ((new \App\Core\ChapaClient())->isConfigured()): ?><p class="c-note"><?= e(t('storefront.cart.pay_online_chapa')) ?></p><?php endif; ?>
        <a class="c-link" href="<?= View::url('/') ?>"><?= e(t('storefront.cart.continue_shopping')) ?></a>
      </aside>
    </div>
  <?php endif; ?>
</div>

<script>
const BASE = '<?= rtrim($GLOBALS['__config']['app']['url'] ?? '', '/') ?>';
const SHIP = <?= $ship ?>;

async function updateQty(id, delta) {
  const inp = document.getElementById('qty-' + id);
  const newQty = Math.max(1, parseInt(inp.value) + delta);
  await setQty(id, newQty);
}

async function setQty(id, qty) {
  qty = Math.max(1, parseInt(qty));
  const inp = document.getElementById('qty-' + id);
  inp.value = qty;

  const fd = new FormData();
  fd.append('product_id', id);
  fd.append('qty', qty);

  const r = await fetch(BASE + '/cart/update', { method: 'POST', body: fd });
  const d = await r.json();
  if (d.ok) {
    document.getElementById('sub-' + id).textContent = 'ETB ' + fmtMoney(d.subtotal || 0);
    updateTotals(d.total);
  }
}

async function removeItem(id) {
  const fd = new FormData();
  fd.append('product_id', id);
  const r = await fetch(BASE + '/cart/remove', { method: 'POST', body: fd });
  const d = await r.json();
  if (d.ok) {
    const row = document.getElementById('row-' + id);
    if (row) { row.style.opacity = '0'; row.style.transform = 'translateX(-20px)'; setTimeout(() => row.remove(), 300); }
    updateTotals(d.total);
    if (d.count === 0) setTimeout(() => location.reload(), 400);
  }
}

async function clearCart() {
  const items = document.querySelectorAll('.cart-row');
  for (const item of items) {
    const id = item.id.replace('row-', '');
    const fd = new FormData(); fd.append('product_id', id);
    await fetch(BASE + '/cart/remove', { method: 'POST', body: fd });
  }
  location.reload();
}

function updateTotals(subtotal) {
  document.getElementById('sum-subtotal').textContent = 'ETB ' + fmtMoney(subtotal);
  document.getElementById('sum-total').textContent    = 'ETB ' + fmtMoney(subtotal > 0 ? subtotal + SHIP : 0);
}

function fmtMoney(n) {
  return parseFloat(n).toLocaleString('en-ET', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
</script>
<?php
$__content = ob_get_clean();
echo View::capture('_layouts/public', [
    '__content' => $__content,
    'pageTitle'  => $pageTitle ?? t('storefront.cart.heading') . ' -- Etel Gebeya',
    'locale'     => $locale,
]);
