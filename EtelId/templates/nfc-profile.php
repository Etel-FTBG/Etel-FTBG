<?php
/**
 * Public NFC profile template.
 * Rendered by Etelid_Nfc::maybe_render_profile() - $member and $card are
 * already in scope (may be null if the token was invalid/revoked).
 */

if (!defined('ABSPATH')) {
    exit;
}

/* The tapped card's own photo/name/Etel-ID/tier are deliberately NOT
   echoed anywhere below - a bare tap alone must not reveal anyone's
   personal info. $has_member only tells us whether the token itself
   is valid; the actual member fields are fetched by ajax_reveal()
   only after the scanning person proves their own EtelID login. */
$has_member = !empty($member);
$nfc_token = (!empty($card) && isset($card->token)) ? esc_attr($card->token) : '';
$nfc_ajax_url = esc_url(admin_url('admin-ajax.php'));
$nfc_nonce = wp_create_nonce('etelid_public');

/* Cross-company brand medallions - each service row below wears the
   real logo of the Etel Group product it actually hands the request
   to, not a generic icon, so the card reads as one federated system
   rather than a single-app menu. Etel Madeya's public path is
   '/Etel-Madeya' (hyphenated) on the live site even though this repo
   folder is 'EtelMadeya' - same base URL class-etelid-nfc.php's own
   madeya_service_call() already calls out to. */
$site_root  = etelid_sites_root();
$logo_group    = defined('ETELID_URL') ? ETELID_URL . 'public/images/etel-group-badge.webp?v=4' : '';
$logo_delivery = defined('ETELID_URL') ? ETELID_URL . 'public/images/etel-delivery-coin.webp?v=3' : '';
$logo_ride     = defined('ETELID_URL') ? ETELID_URL . 'public/images/logo-ride.webp?v=3' : '';
$logo_driver   = defined('ETELID_URL') ? ETELID_URL . 'public/images/logo-driver.webp?v=3' : '';
$logo_etelpay  = defined('ETELID_URL') ? ETELID_URL . 'public/images/etel-pay-badge.webp?v=4' : '';
$logo_madeya   = defined('ETELID_URL') ? ETELID_URL . 'public/images/etel-madeya-badge.webp?v=4' : '';
$logo_gebeya   = defined('ETELID_URL') ? ETELID_URL . 'public/images/etel-gebeya-badge.webp?v=4' : '';
?>
<!DOCTYPE html>
<html lang="en">
<head>
<link rel="icon" type="image/png" href="<?php echo esc_url( etelid_sites_root() ); ?>/EtelGroup/icons/tab-icon-96.png?v=1">
<link rel="apple-touch-icon" href="<?php echo esc_url( ETELID_URL . 'public/images/etelid-apple-touch-icon.png?v=3' ); ?>">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>EtelID</title>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-fonts.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-fonts.css' ) ); ?>">
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-card2.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-card2.css' ) ); ?>">
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/nfc-premium.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/nfc-premium.css' ) ); ?>">
<script src="<?php echo esc_url( ETELID_URL . 'public/js/etelid-theme.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/etelid-theme.js' ) ); ?>" data-default="light"></script>
</head>
<body class="eid-nfc" data-ajax="<?php echo $nfc_ajax_url; ?>" data-token="<?php echo $nfc_token; ?>" data-nonce="<?php echo esc_attr( $nfc_nonce ); ?>" data-fonts="<?php echo esc_url( ETELID_URL . 'public/css/etelid-fonts.css' ); ?>">
  <div class="brand-hero">
    <div class="brand-hero-logo-wrap">
      <img class="brand-hero-logo" src="<?php echo esc_url($logo_group); ?>" alt="Etel Group" loading="eager">
    </div>
    <div class="brand-hero-word">ETEL<span> GROUP</span></div>
    <div class="brand-hero-tag">Digital Identity &middot; One Card, Every Etel Service</div>
  </div>

  <div class="card">
   <div class="card-inner">
    <div class="card-kicker">EtelID &middot; Verified Digital Card</div>

    <?php if ($has_member) : ?>
      <div id="nfc-step-gate" class="nfc-step active">
        <p class="nfc-role-label">Sign in with your own EtelID to view this card</p>
        <div class="nfc-field">
          <label>Your Phone or Etel-ID</label>
          <input type="text" id="nfc-gate-ident" placeholder="09... or EG-2026-00001" autocomplete="username">
        </div>
        <div class="nfc-field">
          <label>Your EtelID Password</label>
          <input type="password" id="nfc-gate-pass" placeholder="Password" autocomplete="current-password">
        </div>
        <button type="button" class="nfc-btn primary" id="nfc-gate-submit">View Card</button>
        <div id="nfc-gate-msg" class="nfc-msg"></div>
      </div>

      <div id="nfc-revealed" class="nfc-off">
        <div class="nfc-card-scene" id="nfc-card-scene">
          <div class="nfc-card-wrap" id="nfc-card-3d">
            <div class="nfc-card-face" id="nfc-card-front"><div class="nfc-card-loading">LOADING CARD...</div></div>
            <div class="nfc-card-face nfc-card-face-back" id="nfc-card-back"></div>
          </div>
        </div>
        <div class="nfc-card-controls">
          <span class="nfc-card-side" id="nfc-card-side-lbl">FRONT SIDE</span>
          <button type="button" class="nfc-flip-btn" id="nfc-flip-btn">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/></svg>
            Flip Card
          </button>
        </div>

        <div class="badge nfc-verified">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
          Verified Member
        </div>

        <div class="nfc-links nfc-off" id="nfc-links-section">
          <h3>Connect &amp; Pay</h3>
          <div class="nfc-links-grid" id="nfc-links-grid"></div>
        </div>

        <div class="nfc-services">
          <h2>Card Services</h2>

          <div id="nfc-step-menu" class="nfc-step active">
            <p id="nfc-menu-empty" class="nfc-msg nfc-off">No card services are enabled for your EtelID account yet.</p>
            <button type="button" class="nfc-btn primary nfc-svc-row" data-stage="pickup">
              <span class="nfc-svc-icon"><img src="<?php echo esc_url($logo_delivery); ?>" alt="" loading="lazy"></span>
              <span class="nfc-svc-text"><span class="nfc-svc-role">Service Giver</span><span class="nfc-svc-title">Confirm Pickup</span></span>
              <svg class="nfc-svc-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>
            </button>
            <button type="button" class="nfc-btn primary nfc-svc-row" data-stage="delivery">
              <span class="nfc-svc-icon"><img src="<?php echo esc_url($logo_delivery); ?>" alt="" loading="lazy"></span>
              <span class="nfc-svc-text"><span class="nfc-svc-role">Customer</span><span class="nfc-svc-title">Confirm Delivery Complete</span></span>
              <svg class="nfc-svc-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>
            </button>
            <button type="button" class="nfc-btn primary nfc-svc-row" data-stage="ride_start">
              <span class="nfc-svc-icon"><img src="<?php echo esc_url($logo_ride); ?>" alt="" loading="lazy"></span>
              <span class="nfc-svc-text"><span class="nfc-svc-role">Driver</span><span class="nfc-svc-title">Confirm Rider &amp; Start Trip</span></span>
              <svg class="nfc-svc-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>
            </button>
            <button type="button" class="nfc-btn primary nfc-svc-row" data-stage="driver_status">
              <span class="nfc-svc-icon"><img src="<?php echo esc_url($logo_driver); ?>" alt="" loading="lazy"></span>
              <span class="nfc-svc-text"><span class="nfc-svc-role">Traffic Officer</span><span class="nfc-svc-title">Driver Info</span></span>
              <svg class="nfc-svc-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>
            </button>
            <button type="button" class="nfc-btn primary nfc-svc-row" data-stage="etelpay_payout">
              <span class="nfc-svc-icon"><img src="<?php echo esc_url($logo_etelpay); ?>" alt="" loading="lazy"></span>
              <span class="nfc-svc-text"><span class="nfc-svc-role">Pay Driver / Cardholder / Collect Payment</span><span class="nfc-svc-title">Pay Out via EtelPay</span></span>
              <svg class="nfc-svc-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>
            </button>
            <button type="button" class="nfc-btn primary nfc-svc-row" data-stage="etelpay_cardholder_pay">
              <span class="nfc-svc-icon"><img src="<?php echo esc_url($logo_etelpay); ?>" alt="" loading="lazy"></span>
              <span class="nfc-svc-text"><span class="nfc-svc-role">Cardholder Pays (tap to pay)</span><span class="nfc-svc-title">Cardholder Pays via EtelPay</span></span>
              <svg class="nfc-svc-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>
            </button>
            <button type="button" class="nfc-btn primary nfc-svc-row" data-stage="etelmadeya_register">
              <span class="nfc-svc-icon"><img src="<?php echo esc_url($logo_madeya); ?>" alt="" loading="lazy"></span>
              <span class="nfc-svc-text"><span class="nfc-svc-role">Station Controller</span><span class="nfc-svc-title">Register in Queue</span></span>
              <svg class="nfc-svc-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>
            </button>
            <button type="button" class="nfc-btn primary nfc-svc-row" data-stage="gebeya_delivery">
              <span class="nfc-svc-icon"><img src="<?php echo esc_url($logo_gebeya); ?>" alt="" loading="lazy"></span>
              <span class="nfc-svc-text"><span class="nfc-svc-role">Etel Gebeya Courier</span><span class="nfc-svc-title">Confirm Gebeya Order</span></span>
              <svg class="nfc-svc-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>
            </button>
          </div>

          <div id="nfc-step-charge-amount" class="nfc-step">
            <div class="nfc-field">
              <label>Amount (ETB)</label>
              <input type="number" id="nfc-charge-amount" placeholder="0.00" min="0.01" step="0.01" inputmode="decimal">
            </div>
            <div class="nfc-field">
              <label>Note (optional)</label>
              <input type="text" id="nfc-charge-note" placeholder="What is this for?">
            </div>
            <div class="nfc-field nfc-off" id="nfc-charge-pin-wrap">
              <label>Your EtelPay wallet PIN</label>
              <input type="password" id="nfc-charge-pin" placeholder="PIN" inputmode="numeric" maxlength="6" autocomplete="off">
            </div>
            <button type="button" class="nfc-btn primary" id="nfc-charge-amount-next">Continue</button>
            <span class="nfc-back" data-back="menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>Cancel</span>
            <div id="nfc-charge-amount-msg" class="nfc-msg"></div>
          </div>

          <div id="nfc-step-cardholder-pay-pin" class="nfc-step">
          <p id="nfc-cardholder-pay-pin-hint" class="nfc-msg"></p>
          <div class="nfc-field">
            <label>Cardholder: Your Phone or Etel-ID</label>
            <input type="text" id="nfc-cardholder-pay-ident" placeholder="09... or EG-2026-00001" autocomplete="username">
          </div>
          <div class="nfc-field">
            <label>Cardholder: Your EtelID Password</label>
            <input type="password" id="nfc-cardholder-pay-pass" placeholder="Password" autocomplete="current-password">
          </div>
          <div class="nfc-field">
            <label>Cardholder: Your EtelPay wallet PIN</label>
            <input type="password" id="nfc-cardholder-pay-walletpin" placeholder="PIN" inputmode="numeric" maxlength="6" autocomplete="off">
          </div>
          <button type="button" class="nfc-btn primary" id="nfc-cardholder-pay-submit">Approve Payment</button>
          <span class="nfc-back" data-back="menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>Cancel</span>
          <div id="nfc-cardholder-pay-msg" class="nfc-msg"></div>
        </div>

        <div id="nfc-step-madeya-station" class="nfc-step">
          <p id="nfc-madeya-station-hint" class="nfc-msg"></p>
          <div id="nfc-madeya-station-list"></div>
          <span class="nfc-back" data-back="menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>Cancel</span>
          <div id="nfc-madeya-station-msg" class="nfc-msg"></div>
        </div>

        <div id="nfc-step-orders" class="nfc-step">
          <div id="nfc-order-list"></div>
          <span class="nfc-back" data-back="menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>Cancel</span>
        </div>

        <div id="nfc-step-done" class="nfc-step">
          <div id="nfc-done-msg" class="nfc-msg"></div>
          <span class="nfc-back" data-back="menu"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>Back</span>
        </div>
        </div>
      </div>
    <?php else : ?>
      <p class="invalid"><?php echo (!empty($card) && isset($card->status) && 'frozen' === $card->status) ? 'This card is frozen by its owner.' : 'This card is not active.'; ?></p>
    <?php endif; ?>

    <div class="footer">ethelmarket.com &middot; EtelId</div>
   </div>
  </div>
  <div class="nfc-toast" id="nfc-toast"></div>
<?php if ( $has_member ) : ?>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/nfc-tap.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/nfc-tap.js' ) ); ?>"></script>
<?php endif; ?>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/nfc-owner-tap.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/nfc-owner-tap.js' ) ); ?>"></script>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/nfc-emergency.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/nfc-emergency.js' ) ); ?>"></script>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/nfc-premium.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/nfc-premium.js' ) ); ?>"></script>
<?php etelid_langs_script(); ?>
</body>
</html>
