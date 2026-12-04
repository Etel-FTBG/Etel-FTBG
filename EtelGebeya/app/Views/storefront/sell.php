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
ob_start();
?>
<style>
.sell-wrap{min-height:80vh;display:flex;align-items:center;justify-content:center;padding:2rem 1rem}
.sell-box{width:100%;max-width:500px}
.sell-form{background:var(--card);border:1.5px solid var(--border);border-radius:20px;padding:2rem}
.sell-field{margin-bottom:1rem}
.sell-field label{display:block;font-size:.85rem;color:var(--text);margin-bottom:.35rem;font-weight:700}
.sell-field .sell-hint{display:block;font-size:.78rem;color:var(--text3);margin-top:.3rem}
.sell-field input{width:100%;padding:.7rem 1rem;background:var(--bg2,transparent);border:1.5px solid var(--border);border-radius:12px;color:var(--text);font-size:.95rem;box-sizing:border-box}
.sell-field input:focus{outline:2px solid var(--g2);outline-offset:1px}
.sell-know{border:1px dashed var(--border);border-radius:14px;padding:1rem 1.1rem;margin-bottom:1.2rem}
.sell-know h2{font-size:.95rem;margin:0 0 .5rem;color:var(--text)}
.sell-know ul{margin:0;padding-left:1.1rem}
.sell-know li{font-size:.84rem;line-height:1.6;color:var(--text2);margin:.2rem 0}
.sell-agree{display:flex;gap:.6rem;align-items:flex-start;font-size:.85rem;color:var(--text2);margin:1rem 0 1.3rem;line-height:1.5}
.sell-agree input{width:20px;height:20px;margin-top:.1rem;flex:none}
.sell-agree a{color:var(--g2);text-decoration:underline}
.sell-submit{width:100%;min-height:48px;padding:.85rem;background:linear-gradient(135deg,#FFE066,#D4AF37,#B8902E);color:#080604;font-weight:900;font-size:1rem;border:none;border-radius:12px;cursor:pointer}
.sell-msg{padding:.8rem 1.2rem;border-radius:10px;margin-bottom:1.2rem;border:1px solid currentColor;font-size:.9rem}
</style>
<section class="sell-wrap">
  <div class="sell-box">
    <div style="text-align:center;margin-bottom:1.5rem">
      <div style="font-size:2.5rem;margin-bottom:.5rem" aria-hidden="true"><i class="bi bi-shop"></i></div>
      <h1 style="font-size:1.8rem;font-weight:900;background:linear-gradient(135deg,#FFE066,#D4AF37);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text"><?= e(t('storefront.footer.become_vendor')) ?></h1>
      <p style="color:var(--text2);margin-top:.5rem"><?= e(t('storefront.sell.subtitle')) ?></p>
    </div>

    <?php if (!empty($flash)): ?>
      <div class="sell-msg" role="alert" style="background:<?= $flash['type']==='error'?'rgba(239,68,68,.12)':'rgba(16,185,129,.12)' ?>;color:<?= $flash['type']==='error'?'#b91c1c':'#047857' ?>">
        <?= e($flash['msg']) ?>
      </div>
    <?php endif; ?>

    <div class="sell-know">
      <h2><i class="bi bi-info-circle" aria-hidden="true"></i> <?= e(t('sell.know.title')) ?></h2>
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
          <a href="<?= View::url('/seller-rules') ?>" target="_blank" rel="noopener"><?= e(t('policy.nav.seller_rules')) ?></a>,
          <a href="<?= View::url('/terms') ?>" target="_blank" rel="noopener"><?= e(t('policy.nav.terms')) ?></a>
          <?= e(t('auth.and')) ?>
          <a href="<?= View::url('/privacy') ?>" target="_blank" rel="noopener"><?= e(t('policy.nav.privacy')) ?></a>.</span>
      </label>

      <button type="submit" class="sell-submit">
        <i class="bi bi-shop" aria-hidden="true"></i> <?= e(t('storefront.sell.create_my_store')) ?>
      </button>

      <p style="text-align:center;margin-top:1.2rem;font-size:.85rem;color:var(--text2)">
        <?= e(t('auth.have_account')) ?> <a href="<?= View::url('/login') ?>" style="color:var(--g2)"><?= e(t('storefront.product.log_in')) ?></a>
      </p>
    </form>

    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:1rem;margin-top:2rem;text-align:center">
      <?php foreach ([['bi-check-circle',t('storefront.sell.free_to_join')],['bi-box-seam',t('storefront.sell.list_unlimited')],['bi-wallet2',t('storefront.sell.get_paid_fast')]] as [$icon,$text]): ?>
        <div style="background:var(--card);border:1px solid var(--border);border-radius:12px;padding:1rem .75rem">
          <div style="font-size:1.5rem;margin-bottom:.4rem" aria-hidden="true"><i class="bi <?= $icon ?>"></i></div>
          <div style="font-size:.8rem;color:var(--text2)"><?= e($text) ?></div>
        </div>
      <?php endforeach; ?>
    </div>
  </div>
</section>
<?php
$__content = ob_get_clean();
echo View::capture('_layouts/public', [
    '__content' => $__content,
    'pageTitle'  => t('storefront.footer.become_vendor'),
    'locale'     => $locale,
]);
