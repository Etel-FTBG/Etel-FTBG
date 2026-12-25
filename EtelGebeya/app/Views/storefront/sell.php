<?php
/**
 * Seller sign-up (/sell). Market phase 4 (4 Dec 2026): real labels tied to
 * each box, autofill hints, a "what you need to know" box (review, fee,
 * payout, papers), a required rules checkbox (also checked on the server),
 * a form security token, and an error message that screen readers announce.
 */
use App\Core\View;

$locale = $GLOBALS['__i18n']->locale();
$old    = isset($old) && is_array($old) ? $old : [];
$csrf   = \App\Core\Auth::getInstance()->csrfToken();
require_once __DIR__ . '/_policy_links.php';
require_once __DIR__ . '/../_layouts/_etel_more.php';
ob_start();
?>
<link rel="stylesheet" href="<?= View::asset('css/market-e9.css') ?>?v=1">
<div class="w-page">
  <div class="w-hero">
    <span><?= e(t('w.kicker')) ?></span>
    <h1><?= e(t('w.title')) ?></h1>
    <p><?= e(t('w.lead')) ?></p>
  </div>

  <ul class="w-why">
    <?php foreach ([['store', 'w.free'], ['bike', 'w.deliver'], ['wallet', 'w.paid']] as [$icon, $key]): ?>
      <li><?= eg_more_icon($icon) ?><b><?= e(t($key)) ?></b></li>
    <?php endforeach; ?>
  </ul>

  <ol class="w-card w-steps">
    <?php foreach ([1, 2, 3] as $n): ?>
      <li class="w-step"><i><?= $n ?></i><div><b><?= e(t('w.s' . $n)) ?></b><span><?= e(t('w.s' . $n . '_text')) ?></span></div></li>
    <?php endforeach; ?>
  </ol>

  <p class="w-fee"><?= eg_more_icon('help') ?><?= e(t('w.fee')) ?></p>
  <a class="w-open" href="#open-shop"><?= eg_more_icon('store') ?><?= e(t('w.open')) ?></a>
  <p class="w-have"><?= e(t('w.already')) ?> <a href="<?= View::url('/login') ?>"><?= e(t('w.signin')) ?></a></p>

  <div id="open-shop">
    <?php if (!empty($flash)): ?>
      <div class="sell-msg <?= $flash['type'] === 'error' ? 'bad' : 'ok' ?>" role="alert"><?= e($flash['msg']) ?></div>
    <?php endif; ?>

    <div class="w-card sell-know">
      <h2><?= e(t('sell.know.title')) ?></h2>
      <ul>
        <li><?= e(t('sell.know.review')) ?></li>
        <li><?= e(t('sell.know.papers')) ?></li>
        <li><?= e(t('sell.know.fee')) ?></li>
        <li><?= e(t('sell.know.payout')) ?></li>
        <li><?= e(t('sell.know.account')) ?></li>
      </ul>
    </div>

    <form method="POST" action="<?= View::url('/sell') ?>" class="sell-form">
      <input type="hidden" name="_token" value="<?= e($csrf) ?>">

      <div class="sell-field">
        <label for="sell-name"><?= e(t('auth.full_name')) ?> <span aria-hidden="true">*</span></label>
        <input type="text" id="sell-name" name="name" required autocomplete="name" value="<?= e($old['name'] ?? '') ?>">
      </div>
      <div class="sell-field">
        <label for="sell-email"><?= e(t('auth.email')) ?> <span aria-hidden="true">*</span></label>
        <input type="email" id="sell-email" name="email" required autocomplete="email" inputmode="email" value="<?= e($old['email'] ?? '') ?>">
      </div>
      <div class="sell-field">
        <label for="sell-phone"><?= e(t('storefront.checkout.phone_label')) ?></label>
        <input type="tel" id="sell-phone" name="phone" autocomplete="tel" inputmode="tel" aria-describedby="sell-phone-hint" value="<?= e($old['phone'] ?? '') ?>">
        <span class="sell-hint" id="sell-phone-hint"><?= e(t('sell.hint.phone')) ?></span>
      </div>
      <div class="sell-field">
        <label for="sell-store"><?= e(t('storefront.sell.store_name')) ?> <span aria-hidden="true">*</span></label>
        <input type="text" id="sell-store" name="store_name" required autocomplete="organization" value="<?= e($old['store_name'] ?? '') ?>">
      </div>
      <div class="sell-field">
        <label for="sell-password"><?= e(t('auth.password')) ?> <span aria-hidden="true">*</span></label>
        <input type="password" id="sell-password" name="password" required minlength="8" autocomplete="new-password" aria-describedby="sell-password-hint">
        <span class="sell-hint" id="sell-password-hint"><?= e(t('sell.hint.password')) ?></span>
      </div>

      <label class="sell-agree" for="sell-agree">
        <input type="checkbox" id="sell-agree" name="accept_terms" value="1" required>
        <span><?= e(t('sell.agree.prefix')) ?>
          <a href="<?= View::url('/seller-rules') ?>" target="_blank" rel="noopener"><?= e(t('policy.nav.seller_rules')) ?></a>
          &middot; <a href="<?= View::url('/terms') ?>" target="_blank" rel="noopener"><?= e(t('policy.nav.terms')) ?></a>
          &middot; <a href="<?= View::url('/privacy') ?>" target="_blank" rel="noopener"><?= e(t('policy.nav.privacy')) ?></a></span>
      </label>

      <button type="submit" class="sell-submit">
        <?= e(t('storefront.sell.create_my_store')) ?>
      </button>

      <p class="w-have">
        <?= e(t('auth.have_account')) ?> <a href="<?= View::url('/login') ?>"><?= e(t('storefront.product.log_in')) ?></a>
      </p>
    </form>
  </div>
</div>
<?php
$__content = ob_get_clean();
echo View::capture('_layouts/public', [
    '__content' => $__content,
    'pageTitle'  => t('w.title'),
    'locale'     => $locale,
]);
