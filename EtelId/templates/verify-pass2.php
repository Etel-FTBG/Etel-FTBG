<?php
/**
 * Etel-ID - Second verification (Premium v2). Face photo + a few details; completing it sets kyc_level=2 and unlocks Etel Pay.
 * Standalone page (no WP theme), same look as sign in and create account (etelid-auth.css) plus etelid-pass2.css.
 * Look and feel only: the page still posts the same action and fields (etelid_pass2_submit) from public/js/pass2.js.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

$member = EtelID_Auth::get_current_member();
if ( ! $member ) { wp_redirect( home_url( '/login/' ) ); exit; }

$org_name     = get_option( 'etelid_org_name', 'Etel Group' );
$org_site     = EtelID_Labels::site( get_option( 'etelid_org_website', 'etel.et' ) );
$nonce        = wp_create_nonce( 'etelid_auth' );
$ajax         = admin_url( 'admin-ajax.php' );
$kyc_level    = isset( $member->kyc_level ) ? (int) $member->kyc_level : 0;
$already_done = $kyc_level >= 2;
$portal       = home_url( '/portal/' );
$p2_d         = "\xE2\x80\x93"; /* the en dash the stored values have always used */
$p2_incomes   = array( 'Under 3,000 ETB', '3,000' . $p2_d . '10,000 ETB', '10,000' . $p2_d . '30,000 ETB', '30,000' . $p2_d . '80,000 ETB', 'Over 80,000 ETB' );
$p2_sources   = array( 'Salary / Employment', 'Business income', 'Trade / Sales', 'Remittance from family', 'Savings', 'Other' );
?><!DOCTYPE html>
<html lang="en">
<head>
<link rel="icon" type="image/png" href="<?php echo esc_url( etelid_sites_root() ); ?>/EtelGroup/icons/tab-icon-96.png?v=1">
<link rel="apple-touch-icon" href="<?php echo esc_url( ETELID_URL . 'public/images/etelid-apple-touch-icon.png?v=3' ); ?>">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Verify your identity &middot; Etel Pay &middot; <?php echo esc_html( $org_name ); ?></title>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-fonts.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-fonts.css' ) ); ?>">
<?php echo EtelID_Labels::base_css_tag(); ?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-theme.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-theme.css' ) ); ?>">
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-auth.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-auth.css' ) ); ?>">
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-pass2.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-pass2.css' ) ); ?>">
<script src="<?php echo esc_url( ETELID_URL . 'public/js/etelid-theme.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/etelid-theme.js' ) ); ?>" data-default="light"></script>
</head>
<body>
<div class="eid-auth-page eid-p2" id="eid-p2" data-state="<?php echo $already_done ? 'done' : 'form'; ?>" data-ajax="<?php echo esc_url( $ajax ); ?>" data-nonce="<?php echo esc_attr( $nonce ); ?>" data-portal="<?php echo esc_url( $portal ); ?>">

  <header class="eid-auth-hero eid-p2-hero">
    <img src="<?php echo esc_attr( ETELID_URL . 'public/images/etel-master-coin-512.webp' ); ?>" alt="" class="eid-p2-coin" width="88" height="88">
    <h1 class="eid-auth-title"><?php echo $already_done ? 'You are verified' : 'Verify your identity'; ?></h1>
    <p class="eid-auth-subtitle"><?php echo $already_done ? 'Etel Pay is unlocked' : 'Second check, needed to unlock Etel Pay'; ?></p>
  </header>

  <main class="eid-auth-card">
<?php if ( $already_done ) : ?>
    <div class="eid-p2-done">
      <span class="eid-p2-done-ic"><?php echo EtelID_UI::icon( 'shield-check' ); ?></span>
      <b>Verification complete</b>
      <span>Etel Pay is unlocked for <span data-no-i18n="1"><?php echo esc_html( $member->full_name ); ?></span>.</span>
      <a class="eid-step-next" href="<?php echo esc_url( $portal ); ?>">Back to my portal</a>
    </div>
<?php else : ?>
    <div class="eid-auth-notice eid-auth-notice-err" id="p2-err" role="alert"><?php echo EtelID_UI::icon( 'alert' ); ?><span id="p2-err-text"></span></div>
    <div class="eid-auth-notice eid-auth-notice-ok" id="p2-ok" role="status"><?php echo EtelID_UI::icon( 'check' ); ?><span id="p2-ok-text"></span></div>

    <div class="eid-reg-dots" aria-hidden="true">
      <div class="eid-reg-dot active" id="p2-dot-1"><i></i><span>Face photo</span></div>
      <div class="eid-reg-dot" id="p2-dot-2"><i></i><span>A few details</span></div>
    </div>

    <section id="p2-step-1">
      <h2 class="eid-p2-h">Take a clear photo of your face</h2>
      <p class="eid-p2-hint">Look at the camera in good light. This confirms the person holding the account matches the Etel-ID on file.</p>
      <div class="eid-cam-box round" id="p2-cam-box"><video id="p2-video" autoplay playsinline muted hidden></video></div>
      <canvas id="p2-canvas" hidden></canvas>
      <input type="file" id="p2-file" accept="image/*" capture="user" hidden>
      <div class="eid-cam-btns">
        <button type="button" class="eid-cam-btn" id="p2-start"><?php echo EtelID_UI::icon( 'camera' ); ?> Open camera</button>
        <button type="button" class="eid-cam-btn" id="p2-capture" hidden><?php echo EtelID_UI::icon( 'camera' ); ?> Take photo</button>
      </div>
      <button type="button" class="eid-cam-btn-ghost" id="p2-retake" hidden><?php echo EtelID_UI::icon( 'refresh' ); ?> Retake</button>
      <button type="button" class="eid-cam-btn-ghost" id="p2-upload"><?php echo EtelID_UI::icon( 'upload' ); ?> No camera? Upload a selfie instead</button>
      <div class="eid-af-err" id="p2-err-face"></div>
      <div class="eid-step-nav">
        <a class="eid-step-back" href="<?php echo esc_url( $portal ); ?>"><?php echo EtelID_UI::icon( 'left' ); ?><span class="eid-step-back-txt">Later</span></a>
        <button type="button" class="eid-step-next" id="p2-next">Continue <?php echo EtelID_UI::icon( 'right' ); ?></button>
      </div>
    </section>

    <section id="p2-step-2" hidden>
      <h2 class="eid-p2-h">A few details</h2>
      <p class="eid-p2-hint">Basic information Etel Pay needs before money can move on this account.</p>
      <div class="eid-af-field">
        <label class="eid-af-label" for="occupation">Occupation <span class="req">*</span></label>
        <input type="text" id="occupation" class="eid-af-input no-icon" placeholder="Shop owner, driver, student" autocomplete="organization-title">
        <div class="eid-af-err" id="p2-err-occupation"></div>
      </div>
      <div class="eid-af-field">
        <label class="eid-af-label" for="income_range">Monthly income range <span class="req">*</span></label>
        <select id="income_range" class="eid-af-select no-icon">
          <option value="">Select</option>
<?php foreach ( $p2_incomes as $v ) : ?>
          <option value="<?php echo esc_attr( $v ); ?>"><?php echo esc_html( $v ); ?></option>
<?php endforeach; ?>
        </select>
        <div class="eid-af-err" id="p2-err-income_range"></div>
      </div>
      <div class="eid-af-field">
        <label class="eid-af-label" for="source_of_funds">Main source of funds <span class="req">*</span></label>
        <select id="source_of_funds" class="eid-af-select no-icon">
          <option value="">Select</option>
<?php foreach ( $p2_sources as $v ) : ?>
          <option value="<?php echo esc_attr( $v ); ?>"><?php echo esc_html( $v ); ?></option>
<?php endforeach; ?>
        </select>
        <div class="eid-af-err" id="p2-err-source_of_funds"></div>
      </div>
      <div class="eid-af-row">
        <div class="eid-af-field">
          <label class="eid-af-label" for="next_of_kin_name">Next of kin, full name <span class="req">*</span></label>
          <input type="text" id="next_of_kin_name" class="eid-af-input no-icon" placeholder="Full name" autocomplete="off">
          <div class="eid-af-err" id="p2-err-next_of_kin_name"></div>
        </div>
        <div class="eid-af-field">
          <label class="eid-af-label" for="next_of_kin_phone">Next of kin, phone <span class="req">*</span></label>
          <input type="tel" id="next_of_kin_phone" class="eid-af-input no-icon" placeholder="09xx xxx xxx" inputmode="tel" autocomplete="off">
          <div class="eid-af-err" id="p2-err-next_of_kin_phone"></div>
        </div>
      </div>
      <div class="eid-step-nav">
        <button type="button" class="eid-step-back" id="p2-back"><?php echo EtelID_UI::icon( 'left' ); ?><span class="eid-step-back-txt">Back</span></button>
        <button type="button" class="eid-step-next" id="p2-submit"><?php echo EtelID_UI::icon( 'shield-check' ); ?><span id="p2-submit-txt">Complete verification</span></button>
      </div>
    </section>
<?php endif; ?>
  </main>

  <p class="eid-auth-trust"><?php echo EtelID_UI::icon( 'shield-check' ); ?> <span>Secure Etel-ID</span></p>
  <?php echo EtelID_Labels::help_html(); ?>
  <p class="eid-auth-card-footer"><?php echo esc_html( $org_name ); ?> &middot; <?php echo esc_html( $org_site ); ?></p>
</div>
<?php if ( ! $already_done ) : ?>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/pass2.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/pass2.js' ) ); ?>"></script>
<?php endif; ?>
<?php etelid_langs_script(); ?>
</body>
</html>
