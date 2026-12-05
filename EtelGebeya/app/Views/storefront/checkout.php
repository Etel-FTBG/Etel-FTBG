<?php
declare(strict_types=1);
use App\Core\View;
use App\Core\Auth;

$locale    = $locale ?? ($GLOBALS['__i18n']->locale());
$user      = $user ?? Auth::getInstance()->user() ?? [];
$cart      = $cart ?? [];
$total     = $total ?? 0.0;
$shipping  = $shipping ?? 30.0;
$grand     = $total + $shipping;
$flash     = $flash ?? null;
$token     = $csrfToken ?? Auth::getInstance()->csrfToken();
$addresses = $addresses ?? [];
$payments  = $GLOBALS['__config']['payments'] ?? [];
// A method is offered only when it can really work: server switch on,
// old admin row not '0', real details (no sandbox placeholders). See
// App\Core\PaymentMethods -- the server checks the same on submit.
foreach (\App\Core\PaymentMethods::status() as $pm => $pmStatus) {
    $payments[$pm]['enabled'] = $pmStatus['on'];
}
ob_start();
?>
<style>
.checkout-page { padding: 2rem 0 4rem; }
.checkout-heading {
  font-size: 1.6rem; font-weight: 900; margin-bottom: 1.75rem;
  background: linear-gradient(135deg,#FFE066,#D4AF37);
  -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text;
}
.checkout-grid { display: grid; grid-template-columns: 1fr 360px; gap: 2rem; align-items: start; }
@media(max-width:960px){ .checkout-grid { grid-template-columns: 1fr; } }

.checkout-section {
  background: linear-gradient(145deg,#1c1208,#130d05);
  border: 1px solid rgba(212,175,55,.18);
  border-radius: 16px; padding: 1.5rem 1.75rem; margin-bottom: 1.25rem;
}
.section-head {
  display: flex; align-items: center; gap: .65rem;
  font-size: 1rem; font-weight: 800; color: #D4AF37; margin-bottom: 1.25rem;
  padding-bottom: .75rem; border-bottom: 1px solid rgba(212,175,55,.12);
}
.section-head i { font-size: 1.1rem; }

.form-row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: .75rem; }
@media(max-width:520px){ .form-row-2 { grid-template-columns: 1fr; } }

.form-group { margin-bottom: 1rem; }
.form-label {
  display: block; font-size: .78rem; font-weight: 700; color: #C9B88A;
  margin-bottom: .4rem; text-transform: uppercase; letter-spacing: .05em;
}
.form-label span { color: #EF4444; }
.input-wrap { position: relative; }
.input-wrap i.icon {
  position: absolute; left: .85rem; top: 50%; transform: translateY(-50%);
  color: #7A6840; font-size: .9rem; pointer-events: none;
}
.form-input, .form-select {
  width: 100%; padding: .65rem .9rem .65rem 2.4rem;
  background: rgba(255,255,255,.04);
  border: 1px solid rgba(212,175,55,.18); border-radius: 12px;
  color: #F7EFD9; font-size: .9rem; font-family: inherit; outline: none;
  transition: border-color .2s, box-shadow .2s;
}
.form-select { padding-left: .9rem; appearance: none; }
.form-input::placeholder { color: #5C4209; }
.form-input:focus, .form-select:focus {
  border-color: #D4AF37; box-shadow: 0 0 0 3px rgba(212,175,55,.12);
}
.form-input.no-icon { padding-left: .9rem; }
textarea.form-input { min-height: 80px; resize: vertical; padding-top: .65rem; }

/* Payment methods */
.payment-grid { display: grid; grid-template-columns: 1fr 1fr; gap: .65rem; }
@media(max-width:520px){ .payment-grid { grid-template-columns: 1fr; } }
.payment-opt { position: relative; }
.payment-opt input { position: absolute; opacity: 0; pointer-events: none; }
.payment-label {
  display: flex; align-items: center; gap: .75rem; padding: .9rem 1rem;
  background: rgba(255,255,255,.03); border: 1.5px solid rgba(212,175,55,.15);
  border-radius: 12px; cursor: pointer; transition: all .2s;
}
.payment-label:hover { border-color: rgba(212,175,55,.4); background: rgba(212,175,55,.05); }
.payment-opt input:checked + .payment-label {
  border-color: #D4AF37; background: rgba(212,175,55,.1);
  box-shadow: 0 0 0 3px rgba(212,175,55,.1);
}
.payment-icon { font-size: 1.5rem; line-height: 1; }
.payment-name { font-weight: 700; font-size: .88rem; color: #F7EFD9; }
.payment-sub  { font-size: .72rem; color: #7A6840; }
.payment-disabled { opacity: .4; pointer-events: none; }

/* Order summary sidebar */
.order-box {
  background: linear-gradient(145deg,#1c1208,#130d05);
  border: 1px solid rgba(212,175,55,.22); border-radius: 16px;
  padding: 1.5rem; position: sticky; top: 80px;
}
.order-box h3 { font-size:1rem; font-weight:800; color:#D4AF37; margin-bottom:1.25rem; }
.order-item {
  display: flex; gap: .75rem; align-items: center;
  padding: .6rem 0; border-bottom: 1px solid rgba(212,175,55,.07);
}
.order-item:last-of-type { border-bottom: none; }
.order-item-img {
  width: 48px; height: 48px; border-radius: 8px; overflow: hidden;
  background: #1a1208; flex-shrink: 0;
}
.order-item-img img { width:100%; height:100%; object-fit:cover; }
.order-item-name { font-size: .85rem; font-weight: 600; color: #C9B88A; line-height: 1.3; }
.order-item-meta { font-size: .75rem; color: #7A6840; margin-top: .1rem; }
.order-item-price { margin-left: auto; font-weight: 700; color: #D4AF37; font-size: .88rem; white-space: nowrap; }

.sum-row {
  display: flex; justify-content: space-between; align-items: center;
  font-size: .88rem; color: #C9B88A; padding: .45rem 0;
}
.sum-row.total {
  font-size: 1.05rem; font-weight: 900; color: #F7EFD9;
  border-top: 1px solid rgba(212,175,55,.2); margin-top: .5rem; padding-top: .9rem;
}
.sum-row.total span:last-child { color: #FFE066; }

.place-btn {
  width: 100%; padding: .9rem; margin-top: 1.25rem;
  background: linear-gradient(135deg,#FFE066,#D4AF37,#B8902E);
  color: #080604; font-weight: 800; font-size: 1rem;
  border: none; border-radius: 12px; cursor: pointer;
  transition: opacity .2s, transform .15s, box-shadow .2s;
  display: flex; align-items: center; justify-content: center; gap: .5rem;
}
.place-btn:hover { opacity:.92; transform:translateY(-1px); box-shadow:0 8px 28px rgba(212,175,55,.35); }
.place-btn:disabled { opacity:.5; cursor:not-allowed; transform:none; }

.secure-note {
  display: flex; align-items: center; gap: .4rem; justify-content: center;
  font-size: .75rem; color: #5C4209; margin-top: .75rem;
}

.flash-msg {
  display: flex; align-items: flex-start; gap: .6rem;
  padding: .8rem 1rem; border-radius: 10px; font-size: .88rem; margin-bottom: 1.25rem;
  border: 1px solid transparent;
}
.flash-error { background: rgba(239,68,68,.1); border-color: rgba(239,68,68,.3); color: #FCA5A5; }

/* Address picker */
.ap-wrap { position: relative; margin-bottom: .75rem; }
.ap-search-row { display: flex; gap: .5rem; }
.ap-results {
  display: none; position: absolute; z-index: 500; top: 100%; left: 0; right: 0;
  background: #1c1208; border: 1px solid rgba(212,175,55,.25); border-radius: 10px;
  margin-top: .3rem; max-height: 220px; overflow-y: auto; box-shadow: 0 10px 30px rgba(0,0,0,.5);
}
.ap-result { padding: .6rem .85rem; font-size: .83rem; color: #F7EFD9; cursor: pointer; border-bottom: 1px solid rgba(212,175,55,.08); }
.ap-result:last-child { border-bottom: none; }
.ap-result:hover { background: rgba(212,175,55,.1); }
.ap-result-empty { padding: .6rem .85rem; font-size: .8rem; color: #7A6840; }
.ap-locate-btn {
  flex-shrink: 0; display: flex; align-items: center; gap: .4rem; white-space: nowrap;
  background: rgba(212,175,55,.1); border: 1.5px solid rgba(212,175,55,.25); color: #D4AF37;
  border-radius: 12px; padding: 0 1rem; font-size: .83rem; font-weight: 700; cursor: pointer;
}
.ap-locate-btn:hover { background: rgba(212,175,55,.18); }
.ap-locate-btn:disabled { opacity: .6; cursor: default; }
.ap-map { height: 240px; border-radius: 12px; margin-top: .6rem; border: 1px solid rgba(212,175,55,.18); }
.ap-hint { font-size: .72rem; color: #7A6840; margin-top: .4rem; }
</style>

<script>
window.EG_BASE_URL = <?= json_encode(rtrim($GLOBALS['__config']['app']['url'] ?? '', '/')) ?>;
window.EG_GOOGLE_MAPS_KEY = <?= json_encode($GLOBALS['__config']['maps']['google_api_key'] ?? '') ?>;
const EG_BASE_URL = window.EG_BASE_URL;
</script>
<script src="<?= View::asset('js/address-picker.js') ?>"></script>

<div class="container checkout-page">
  <h1 class="checkout-heading"><i class="bi bi-bag-check"></i> <?= e(t('storefront.checkout.heading')) ?></h1>

  <?php if ($flash && $flash['type'] === 'error'): ?>
    <div class="flash-msg flash-error">
      <i class="bi bi-exclamation-circle"></i> <?= e($flash['msg']) ?>
    </div>
  <?php endif; ?>

  <form method="POST" action="<?= View::url('/checkout/place') ?>" id="checkout-form">
    <?= csrf() ?>

    <div class="checkout-grid">
      <!-- Left: forms -->
      <div>

        <!-- Shipping Address -->
        <div class="checkout-section">
          <div class="section-head" style="display:flex;align-items:center;justify-content:space-between">
            <span><i class="bi bi-geo-alt"></i> <?= e(t('storefront.checkout.shipping_address')) ?></span>
            <?php if (!empty($addresses)): ?>
              <select onchange="autofillAddress(this)" style="background:rgba(212,175,55,.06);border:1.5px solid rgba(212,175,55,.2);border-radius:10px;padding:.3rem .75rem;color:var(--text-dim,#C9B88A);font-size:.78rem;font-family:inherit;outline:none">
                <option value=""><?= e(t('storefront.checkout.use_saved_address')) ?></option>
                <?php foreach ($addresses as $i => $a): ?>
                  <option value="<?= $i ?>"><?= e($a['label'].' -- '.$a['city']) ?></option>
                <?php endforeach; ?>
              </select>
            <?php endif; ?>
          </div>
          <?php if (!empty($addresses)): ?>
          <script>
          const __savedAddrs = <?= json_encode(array_values($addresses)) ?>;
          function autofillAddress(sel){
            const a=__savedAddrs[sel.value]; if(!a)return;
            document.getElementById('full_name').value=a.full_name||'';
            document.getElementById('phone').value=a.phone||'';
            const city=document.getElementById('city');
            [...city.options].forEach(o=>{o.selected=o.value===a.city});
            document.getElementById('address').value=[a.sub_city,a.wereda?'Wereda '+a.wereda:'',a.address_detail].filter(Boolean).join(', ');
          }
          </script>
          <?php endif; ?>
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label" for="full_name"><?= e(t('auth.full_name')) ?> <span>*</span></label>
              <div class="input-wrap">
                <i class="bi bi-person icon"></i>
                <input type="text" id="full_name" name="full_name" class="form-input" required
                       value="<?= e($user['full_name'] ?? '') ?>" placeholder="Abebe Kebede">
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="phone"><?= e(t('storefront.checkout.phone_label')) ?> <span>*</span></label>
              <div class="input-wrap">
                <i class="bi bi-phone icon"></i>
                <input type="tel" id="phone" name="phone" class="form-input" required
                       value="<?= e($user['phone'] ?? '') ?>" placeholder="+251 9X XXX XXXX">
              </div>
            </div>
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label class="form-label" for="city"><?= e(t('storefront.checkout.city_label')) ?> <span>*</span></label>
              <div class="input-wrap">
                <i class="bi bi-building icon"></i>
                <select id="city" name="city" class="form-input no-icon" style="padding-left:.9rem" required>
                  <option value=""><?= e(t('storefront.checkout.select_city')) ?></option>
                  <?php
                  $cities = ['Addis Ababa','Dire Dawa','Mekelle','Gondar','Bahir Dar','Hawassa','Adama','Jimma','Dessie','Jijiga'];
                  foreach ($cities as $c):
                  ?><option value="<?= e($c) ?>"><?= e($c) ?></option><?php endforeach; ?>
                </select>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="address"><?= e(t('storefront.checkout.specific_address_label')) ?> <span>*</span></label>
              <div class="input-wrap">
                <i class="bi bi-map icon"></i>
                <input type="text" id="address" name="address" class="form-input" required placeholder="<?= e(t('storefront.checkout.address_placeholder')) ?>">
              </div>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label"><i class="bi bi-geo-alt-fill"></i> <?= e(t('storefront.checkout.pin_location_label')) ?> <span style="color:#7A6840;text-transform:none;font-weight:400"><?= e(t('storefront.checkout.pin_location_hint')) ?></span></label>
            <div class="ap-wrap">
              <div class="ap-search-row">
                <input type="text" id="addr-search" class="form-input no-icon" placeholder="<?= e(t('storefront.checkout.search_address_placeholder')) ?>">
                <button type="button" id="addr-locate" class="ap-locate-btn"><i class="bi bi-crosshair"></i> <?= e(t('storefront.checkout.use_my_location')) ?></button>
              </div>
              <div id="addr-results" class="ap-results"></div>
            </div>
            <div id="addr-map" class="ap-map"></div>
            <div class="ap-hint"><?= e(t('storefront.checkout.map_hint')) ?></div>
            <input type="hidden" name="delivery_lat" id="delivery_lat">
            <input type="hidden" name="delivery_lng" id="delivery_lng">
          </div>

          <div class="form-group">
            <label class="form-label" for="notes"><?= e(t('storefront.checkout.order_notes_label')) ?></label>
            <textarea id="notes" name="notes" class="form-input no-icon" placeholder="<?= e(t('storefront.checkout.order_notes_placeholder')) ?>"></textarea>
          </div>
        </div>

        <!-- Payment Method -->
        <div class="checkout-section">
          <div class="section-head"><i class="bi bi-credit-card"></i> <?= e(t('storefront.checkout.payment_method')) ?></div>
          <div class="payment-grid">

            <!-- ኢE Pay wallet (real, verified transfer) -->
            <label class="payment-opt <?= empty($etelPayMerchantPhone) ? 'payment-disabled' : '' ?>">
              <input type="radio" name="payment" id="pay-etelpay" value="etel_pay"
                     <?= !empty($etelPayMerchantPhone) ? 'checked' : '' ?>
                     <?= empty($etelPayMerchantPhone) ? 'disabled' : '' ?>>
              <span class="payment-label">
                <span class="payment-icon">🅴</span>
                <span>
                  <div class="payment-name">ኢE Pay Wallet</div>
                  <div class="payment-sub"><?= e(t('storefront.checkout.etelpay_sub')) ?> <a href="<?= View::url('/protection-policy') ?>" target="_blank" style="color:var(--eg-gold,#D4AF37);text-decoration:underline"><?= e(t('storefront.checkout.buyer_protection_link')) ?></a></div>
                </span>
              </span>
            </label>

            <!-- Chapa (credit/debit cards) -->
            <label class="payment-opt <?= !($payments['chapa']['enabled'] ?? false) ? 'payment-disabled' : '' ?>">
              <input type="radio" name="payment" value="chapa"
                     <?= (($payments['chapa']['enabled'] ?? false) && empty($etelPayMerchantPhone)) ? 'checked' : '' ?>
                     <?= !($payments['chapa']['enabled'] ?? false) ? 'disabled' : '' ?>>
              <span class="payment-label">
                <span class="payment-icon">💳</span>
                <span>
                  <div class="payment-name">Chapa</div>
                  <div class="payment-sub"><?= e(t('storefront.checkout.chapa_sub')) ?></div>
                </span>
              </span>
            </label>

            <!-- Telebirr -->
            <label class="payment-opt <?= !($payments['telebirr']['enabled'] ?? false) ? 'payment-disabled' : '' ?>">
              <input type="radio" name="payment" value="telebirr"
                     <?= !($payments['telebirr']['enabled'] ?? false) ? 'disabled' : '' ?>>
              <span class="payment-label">
                <span class="payment-icon">📱</span>
                <span>
                  <div class="payment-name">Telebirr</div>
                  <div class="payment-sub"><?= e(t('storefront.checkout.manual_wallet_sub')) ?></div>
                </span>
              </span>
            </label>

            <!-- CBE Birr -->
            <label class="payment-opt <?= !($payments['cbe']['enabled'] ?? false) ? 'payment-disabled' : '' ?>">
              <input type="radio" name="payment" value="cbe"
                     <?= !($payments['cbe']['enabled'] ?? false) ? 'disabled' : '' ?>>
              <span class="payment-label">
                <span class="payment-icon">🏦</span>
                <span>
                  <div class="payment-name">CBE Birr</div>
                  <div class="payment-sub"><?= e(t('storefront.checkout.manual_wallet_sub')) ?></div>
                </span>
              </span>
            </label>

            <!-- Cash on Delivery -->
            <label class="payment-opt <?= !($payments['cod']['enabled'] ?? false) ? 'payment-disabled' : '' ?>">
              <input type="radio" name="payment" value="cod"
                     <?= (($payments['cod']['enabled'] ?? false) && !($payments['chapa']['enabled'] ?? false) && empty($etelPayMerchantPhone)) ? 'checked' : '' ?>
                     <?= !($payments['cod']['enabled'] ?? false) ? 'disabled' : '' ?>>
              <span class="payment-label">
                <span class="payment-icon">💵</span>
                <span>
                  <div class="payment-name"><?= e(t('storefront.footer.cash_on_delivery')) ?></div>
                  <div class="payment-sub"><?= e(t('storefront.checkout.cod_sub')) ?></div>
                </span>
              </span>
            </label>

          </div>
        </div>

      </div>

      <!-- Right: order summary -->
      <div class="order-box">
        <h3><i class="bi bi-receipt"></i> <?= e(t('storefront.checkout.your_order')) ?></h3>

        <?php foreach ($cart as $item): ?>
          <div class="order-item">
            <div class="order-item-img">
              <?php if ($item['image']): ?>
                <img src="<?= e($item['image']) ?>" alt="<?= e($item['name_en']) ?>">
              <?php else: ?>
                <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:#5C4209;font-size:1.4rem">📦</div>
              <?php endif; ?>
            </div>
            <div style="flex:1">
              <div class="order-item-name"><?= e($locale === 'am' && $item['name_am'] ? $item['name_am'] : $item['name_en']) ?></div>
              <div class="order-item-meta"><?= e(t('storefront.checkout.qty_label', ['n' => (int)$item['qty']])) ?> · Br <?= number_format($item['price'], 2) ?></div>
            </div>
            <div class="order-item-price">Br <?= number_format($item['price'] * $item['qty'], 2) ?></div>
          </div>
        <?php endforeach; ?>

        <div style="display:flex;gap:8px;margin:1rem 0 .75rem">
          <input type="text" id="coupon-code" name="coupon_code" class="form-input" style="flex:1;text-transform:uppercase" placeholder="<?= e(t('storefront.checkout.promo_code_placeholder')) ?>">
          <button type="button" class="btn-outline" id="coupon-apply-btn" onclick="applyCoupon()" style="padding:0 1rem;white-space:nowrap"><?= e(t('storefront.checkout.apply')) ?></button>
        </div>
        <div id="coupon-msg" style="font-size:.78rem;margin-bottom:.5rem;min-height:1rem"></div>
        <input type="hidden" name="coupon_discount" id="coupon-discount-input" value="0">

        <div style="margin-top:1rem;padding-top:.75rem;border-top:1px solid rgba(212,175,55,.1)">
          <div class="sum-row"><span><?= e(t('storefront.checkout.subtotal')) ?></span><span>Br <?= number_format($total, 2) ?></span></div>
          <div class="sum-row"><span><?= e(t('storefront.cart.shipping')) ?></span><span id="shipping-fee-display">Br <?= number_format($shipping, 2) ?></span></div>
          <div class="ap-hint" id="shipping-fee-note" style="margin:-.3rem 0 .3rem"></div>
          <div class="sum-row" id="coupon-discount-row" style="display:none;color:#6ee7a0"><span><?= e(t('storefront.checkout.discount')) ?></span><span id="coupon-discount-amt">-Br 0.00</span></div>
          <div class="sum-row total"><span><?= e(t('storefront.cart.total')) ?></span><span id="order-total-display">Br <?= number_format($grand, 2) ?></span></div>
        </div>

        <input type="hidden" name="wallet_escrow_refs" id="wallet-escrow-refs" value="">
        <input type="hidden" name="wallet_shipping_tx_ref" id="wallet-shipping-tx-ref" value="">
        <div id="etelpay-status" style="font-size:.8rem;margin-bottom:.5rem;min-height:1.1rem"></div>
        <button type="submit" class="place-btn" id="place-btn">
          <i class="bi bi-lock-fill"></i> <?= e(t('storefront.checkout.place_order_prefix')) ?> -- Br <?= number_format($grand, 2) ?>
        </button>
        <div class="secure-note"><i class="bi bi-shield-check"></i> <?= e(t('storefront.checkout.secure_note')) ?></div>
        <?php require_once __DIR__ . '/_policy_links.php'; echo eg_policy_links('policy.links.checkout_lead', ['terms', 'delivery', 'returns', 'protection-policy']); ?>
      </div>

    </div><!-- .checkout-grid -->
  </form>
</div>

<script>
// Etel Pay wallet's own live API -- the customer's PIN goes straight from
// this browser to Etel Pay, never through EtelGebeya's backend. Only the
// resulting tx_ref is sent here, and the backend independently verifies
// it with Etel Pay before ever marking the order paid.
const CHECKOUT_I18N = <?= json_encode([
    'place_order_prefix' => t('storefront.checkout.place_order_prefix'),
    'placing_order'       => t('storefront.checkout.placing_order'),
    'enter_code'          => t('storefront.checkout.enter_code'),
    'checking'            => t('storefront.checkout.checking'),
    'invalid_coupon'      => t('storefront.checkout.invalid_coupon'),
    'coupon_applied'      => t('storefront.checkout.coupon_applied'),
    'free_shipping_suffix'=> t('storefront.checkout.free_shipping_suffix'),
    'network_error'       => t('storefront.checkout.network_error'),
    'no_phone_on_file'    => t('storefront.checkout.no_phone_on_file'),
    'empty_cart'          => t('storefront.checkout.empty_cart'),
    'enter_pin_prefix'    => t('storefront.checkout.enter_pin_prefix'),
    'signing_in'          => t('storefront.checkout.signing_in'),
    'signin_failed'       => t('storefront.checkout.signin_failed'),
    'holding_payment'     => t('storefront.checkout.holding_payment'),
    'hold_failed'         => t('storefront.checkout.hold_failed'),
    'sending_shipping'    => t('storefront.checkout.sending_shipping'),
    'transfer_failed'     => t('storefront.checkout.transfer_failed'),
    'payment_held'        => t('storefront.checkout.payment_held'),
    'payment_failed'      => t('storefront.checkout.payment_failed'),
]) ?>;
// Same-origin path (works on ethelmarket.com and on shop.etel.et: all names share one web folder; Market's CSP only allows 'self').
const ETEL_PAY_API = '/Etel.Pay/wallet/api/v2_verify.php';
const ETELPAY_MERCHANT_PHONE = <?= json_encode($etelPayMerchantPhone ?? '') ?>;
const ETELGEBEYA_USER_PHONE  = <?= json_encode($user['phone'] ?? '') ?>;
const CHECKOUT_SUBTOTAL = <?= json_encode($total) ?>;
let CHECKOUT_SHIPPING = <?= json_encode($shipping) ?>;
let CHECKOUT_GRAND_TOTAL   = <?= json_encode($grand) ?>;
let CHECKOUT_DISCOUNT = 0;
let CHECKOUT_FREE_SHIPPING = false;
// Per-seller subtotal + destination phone, in the SAME deterministic
// order (seller_id ascending) the server uses to re-derive amounts --
// see CheckoutController::sellerBreakdown()/splitDiscount(). The wallet
// escrow send debits the customer and holds a "Pending" line for each
// seller directly, rather than paying one combined merchant total.
const CHECKOUT_SELLERS = <?= json_encode($sellerBreakdown ?? []) ?>;

function splitDiscountPerSeller(sellers, totalSubtotal, discount) {
  const out = {};
  if (totalSubtotal <= 0 || discount <= 0) {
    sellers.forEach(s => out[s.seller_id] = Math.round(s.subtotal * 100) / 100);
    return out;
  }
  let remaining = discount;
  sellers.forEach((s, i) => {
    let share;
    if (i === sellers.length - 1) { share = remaining; }
    else { share = Math.round(discount * s.subtotal / totalSubtotal * 100) / 100; remaining -= share; }
    out[s.seller_id] = Math.round((s.subtotal - share) * 100) / 100;
  });
  return out;
}

function recomputeTotals() {
  const shipping = CHECKOUT_FREE_SHIPPING ? 0 : CHECKOUT_SHIPPING;
  CHECKOUT_GRAND_TOTAL = Math.max(0, CHECKOUT_SUBTOTAL + shipping - CHECKOUT_DISCOUNT);
  document.getElementById('shipping-fee-display').textContent = 'Br ' + shipping.toFixed(2);
  document.getElementById('order-total-display').textContent = 'Br ' + CHECKOUT_GRAND_TOTAL.toFixed(2);
  document.getElementById('place-btn').innerHTML = '<i class="bi bi-lock-fill"></i> ' + CHECKOUT_I18N.place_order_prefix + ' -- Br ' + CHECKOUT_GRAND_TOTAL.toFixed(2);
}

// Delivery fee is distance-based (Br 50 flat within 2km of the seller,
// +Br 15/km beyond that) -- re-quoted from the server every time the
// customer moves the map pin, since it depends on the seller's pickup
// point which only the backend knows for certain.
let shippingQuoteTimer = null;
function quoteShipping(lat, lng) {
  clearTimeout(shippingQuoteTimer);
  shippingQuoteTimer = setTimeout(function () {
    fetch(EG_BASE_URL + '/checkout/quote-shipping', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'lat=' + encodeURIComponent(lat) + '&lng=' + encodeURIComponent(lng),
    }).then(r => r.json()).then(res => {
      if (!res.ok) return;
      CHECKOUT_SHIPPING = res.shipping;
      const noteEl = document.getElementById('shipping-fee-note');
      noteEl.textContent = res.note || '';
      recomputeTotals();
    }).catch(() => {});
  }, 300);
}

document.addEventListener('DOMContentLoaded', function () {
  EGAddressPicker({
    mapEl: 'addr-map', searchInput: 'addr-search', resultsEl: 'addr-results',
    latField: 'delivery_lat', lngField: 'delivery_lng', addressField: 'address',
    locateBtn: 'addr-locate',
    onChange: function (lat, lng) { quoteShipping(lat, lng); },
  });
});

async function applyCoupon() {
  const codeEl = document.getElementById('coupon-code');
  const msgEl = document.getElementById('coupon-msg');
  const btn = document.getElementById('coupon-apply-btn');
  const code = codeEl.value.trim();
  if (!code) { msgEl.style.color = '#ef4444'; msgEl.textContent = CHECKOUT_I18N.enter_code; return; }

  btn.disabled = true;
  msgEl.style.color = '#999'; msgEl.textContent = CHECKOUT_I18N.checking;

  try {
    const res = await fetch('<?= View::url('/checkout/apply-coupon') ?>', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'code=' + encodeURIComponent(code),
    }).then(r => r.json());

    if (!res.ok) {
      msgEl.style.color = '#ef4444'; msgEl.textContent = res.message || CHECKOUT_I18N.invalid_coupon;
      document.getElementById('coupon-discount-row').style.display = 'none';
      document.getElementById('coupon-discount-input').value = '0';
      CHECKOUT_DISCOUNT = 0;
      CHECKOUT_FREE_SHIPPING = false;
    } else {
      msgEl.style.color = '#6ee7a0'; msgEl.textContent = res.message || CHECKOUT_I18N.coupon_applied;
      CHECKOUT_DISCOUNT = res.discount;
      CHECKOUT_FREE_SHIPPING = !!res.free_shipping;
      document.getElementById('coupon-discount-input').value = res.discount;
      document.getElementById('coupon-discount-row').style.display = 'flex';
      document.getElementById('coupon-discount-amt').textContent = '-Br ' + res.discount.toFixed(2) + (res.free_shipping ? ' ' + CHECKOUT_I18N.free_shipping_suffix : '');
    }
    recomputeTotals();
  } catch (e) {
    msgEl.style.color = '#ef4444'; msgEl.textContent = CHECKOUT_I18N.network_error;
  } finally {
    btn.disabled = false;
  }
}

document.getElementById('checkout-form').addEventListener('submit', function(e) {
  const payment = document.querySelector('input[name=payment]:checked')?.value;
  const btn = document.getElementById('place-btn');
  const statusEl = document.getElementById('etelpay-status');

  if (payment === 'etel_pay' && !document.getElementById('wallet-escrow-refs').value) {
    e.preventDefault();
    payWithEtelPay(btn, statusEl);
    return;
  }

  btn.disabled = true;
  btn.innerHTML = '<i class="bi bi-hourglass-split"></i> ' + CHECKOUT_I18N.placing_order;
});

async function payWithEtelPay(btn, statusEl) {
  if (!ETELGEBEYA_USER_PHONE) { statusEl.textContent = CHECKOUT_I18N.no_phone_on_file; statusEl.style.color = '#ef4444'; return; }
  if (!CHECKOUT_SELLERS.length) { statusEl.textContent = CHECKOUT_I18N.empty_cart; statusEl.style.color = '#ef4444'; return; }
  const pin = prompt(CHECKOUT_I18N.enter_pin_prefix + ' Br ' + CHECKOUT_GRAND_TOTAL.toFixed(2));
  if (!pin) return;

  btn.disabled = true;
  statusEl.style.color = '';
  try {
    statusEl.textContent = CHECKOUT_I18N.signing_in;
    // Uses the shared EtelID password (not a separate Etel Pay PIN) --
    // most shoppers never set up a dedicated Etel Pay wallet PIN, only
    // their one EtelID, and this endpoint auto-provisions/uses their
    // wallet via that same identity (same pattern as ETEL Delivery).
    const loginRes = await fetch(ETEL_PAY_API, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'ep_login_etelid', phone: ETELGEBEYA_USER_PHONE, pin: pin }),
    }).then(r => r.json());
    if (!loginRes.success || !loginRes.data || !loginRes.data.token) {
      throw new Error((loginRes.data && loginRes.data.message) || CHECKOUT_I18N.signin_failed);
    }
    const authHeader = { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + loginRes.data.token };

    // One escrow hold per seller in the cart -- each is debited from the
    // customer now and shows "Pending" in both wallets until the seller's
    // items are confirmed delivered. This is what actually makes the
    // payment a real hold instead of an instant transfer.
    const perSellerAmounts = splitDiscountPerSeller(CHECKOUT_SELLERS, CHECKOUT_SUBTOTAL, CHECKOUT_DISCOUNT);
    const escrowRefs = [];
    for (const s of CHECKOUT_SELLERS) {
      const amount = perSellerAmounts[s.seller_id] || 0;
      if (amount <= 0) continue;
      statusEl.textContent = CHECKOUT_I18N.holding_payment + ' ' + amount.toFixed(2) + ' ETB…';
      const holdRes = await fetch(ETEL_PAY_API, {
        method: 'POST', headers: authHeader,
        body: JSON.stringify({ action: 'ep_escrow_send', receiver: s.phone, amount: amount, note: 'Etel Gebeya order' }),
      }).then(r => r.json());
      if (!holdRes.success || !holdRes.data || !holdRes.data.tx_ref) {
        throw new Error((holdRes.data && holdRes.data.message) || CHECKOUT_I18N.hold_failed);
      }
      escrowRefs.push({ seller_id: s.seller_id, tx_ref: holdRes.data.tx_ref });
    }
    document.getElementById('wallet-escrow-refs').value = JSON.stringify(escrowRefs);

    // Shipping isn't owed to any one seller, so it's still a normal
    // completed transfer to the platform's own wallet (unless a coupon
    // made it free).
    const shippingDue = CHECKOUT_GRAND_TOTAL - Object.values(perSellerAmounts).reduce((a,b) => a+b, 0);
    if (shippingDue > 0.009) {
      statusEl.textContent = CHECKOUT_I18N.sending_shipping;
      const sendRes = await fetch(ETEL_PAY_API, {
        method: 'POST', headers: authHeader,
        body: JSON.stringify({ action: 'ep_send', receiver: ETELPAY_MERCHANT_PHONE, amount: Math.round(shippingDue*100)/100, currency: 'ETB', note: 'Etel Gebeya order shipping' }),
      }).then(r => r.json());
      if (!sendRes.success || !sendRes.data || !sendRes.data.tx_ref) {
        throw new Error((sendRes.data && sendRes.data.message) || CHECKOUT_I18N.transfer_failed);
      }
      document.getElementById('wallet-shipping-tx-ref').value = sendRes.data.tx_ref;
    }

    statusEl.style.color = '#10b981';
    statusEl.textContent = CHECKOUT_I18N.payment_held;
    document.getElementById('checkout-form').submit();
  } catch (err) {
    statusEl.style.color = '#ef4444';
    statusEl.textContent = err.message || CHECKOUT_I18N.payment_failed;
    btn.disabled = false;
  }
}
</script>
<?php
$__content = ob_get_clean();
echo View::capture('_layouts/public', [
    '__content' => $__content,
    'pageTitle'  => $pageTitle ?? t('storefront.checkout.heading') . ' -- Etel Gebeya',
    'locale'     => $locale,
]);
