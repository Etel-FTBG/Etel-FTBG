<?php
/**
 * Etel-ID - Reset password (Premium v2). Standalone page, same look as Sign in (etelid-auth.css) plus etelid-reset.css.
 * Look and feel only: it calls the same two actions as before (etelid_forgot_password, etelid_reset_password) from public/js/reset.js.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

if ( class_exists( 'EtelID_Auth' ) && EtelID_Auth::is_logged_in() ) {
    wp_redirect( home_url( '/portal/' ) ); exit;
}

$org_name = get_option( 'etelid_org_name', 'Etel Group' );
$org_site = EtelID_Labels::site( get_option( 'etelid_org_website', 'etel.et' ) );
$nonce    = wp_create_nonce( 'etelid_public' );
$ajax     = admin_url( 'admin-ajax.php' );
$login    = home_url( '/login/' );
/* the ways the owner switched on (console > Password reset) */
$rp_on = function ( $way ) { return ! class_exists( 'EtelID_Reset_Office' ) || EtelID_Reset_Office::is_on( $way ); };
$rp_sms_on = $rp_on( 'sms' ) && class_exists( 'EtelID_Phone_Verify' ) && in_array( 'sms', EtelID_Phone_Verify::channels(), true );
?><!DOCTYPE html>
<html lang="en">
<head>
<link rel="icon" type="image/png" href="<?php echo esc_url( etelid_sites_root() ); ?>/EtelGroup/icons/tab-icon-96.png?v=1">
<link rel="apple-touch-icon" href="<?php echo esc_url( ETELID_URL . 'public/images/etelid-apple-touch-icon.png?v=3' ); ?>">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Reset your password &middot; <?php echo esc_html( $org_name ); ?></title>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-fonts.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-fonts.css' ) ); ?>">
<?php echo EtelID_Labels::base_css_tag(); ?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-theme.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-theme.css' ) ); ?>">
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-auth.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-auth.css' ) ); ?>">
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-reset.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-reset.css' ) ); ?>">
<script src="<?php echo esc_url( ETELID_URL . 'public/js/etelid-theme.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/etelid-theme.js' ) ); ?>" data-default="light"></script>
</head>
<body>
<div class="eid-auth-page eid-rp" id="eid-rp" data-ajax="<?php echo esc_url( $ajax ); ?>" data-nonce="<?php echo esc_attr( $nonce ); ?>" data-login="<?php echo esc_url( $login ); ?>">

  <header class="eid-auth-hero eid-rp-hero">
    <img src="<?php echo esc_attr( ETELID_URL . 'public/images/etel-master-coin-512.webp' ); ?>" alt="" class="eid-rp-coin" width="88" height="88">
    <h1 class="eid-auth-title">Reset your password</h1>
    <p class="eid-auth-subtitle">Get a code, then choose a new password</p>
  </header>

  <main class="eid-auth-card">
    <div class="eid-auth-notice eid-auth-notice-err" id="rp-err" role="alert"><?php echo EtelID_UI::icon( 'alert' ); ?><span id="rp-err-text"></span></div>

    <div class="eid-reg-dots" aria-hidden="true">
      <div class="eid-reg-dot active" id="rp-dot-1"><i></i><span>Verify it is you</span></div>
      <div class="eid-reg-dot" id="rp-dot-2"><i></i><span>New password</span></div>
    </div>

    <section id="rp-step-1">
      <h2 class="eid-rp-h">Verify it is you</h2>
      <p class="eid-rp-hint">We send a 6-digit code to your email or Telegram if you linked either. <?php echo $rp_sms_on ? 'Otherwise we send it to your phone by SMS.' : 'If you linked neither, choose the ETEL office.'; ?></p>
      <div class="eid-af-field">
        <label class="eid-af-label" for="rp-identifier">Phone or Etel-ID <span class="req">*</span></label>
        <input type="text" class="eid-af-input no-icon" id="rp-identifier" placeholder="+251 9XX XXX XXX or EG-2026-00001" autocomplete="username">
      </div>
      <fieldset class="eid-rp-channels" id="rp-channels">
        <legend class="eid-af-label">Send my code by</legend>
        <label class="eid-rp-ch on"><input type="radio" name="rp-channel" value="auto" checked><?php echo EtelID_UI::icon( 'check' ); ?><span>Any available</span></label>
        <label class="eid-rp-ch<?php echo $rp_on( 'email' ) ? '' : ' off'; ?>"><input type="radio" name="rp-channel" value="email"<?php echo $rp_on( 'email' ) ? '' : ' disabled'; ?>><?php echo EtelID_UI::icon( 'mail' ); ?><span>Email</span><?php echo $rp_on( 'email' ) ? '' : '<em>Off for now</em>'; ?></label>
        <label class="eid-rp-ch<?php echo $rp_on( 'telegram' ) ? '' : ' off'; ?>"><input type="radio" name="rp-channel" value="telegram"<?php echo $rp_on( 'telegram' ) ? '' : ' disabled'; ?>><?php echo EtelID_UI::icon( 'message' ); ?><span>Telegram</span><?php echo $rp_on( 'telegram' ) ? '' : '<em>Off for now</em>'; ?></label>
        <label class="eid-rp-ch off"><input type="radio" name="rp-channel" value="whatsapp" disabled><?php echo EtelID_UI::icon( 'phone' ); ?><span>WhatsApp</span><em>Coming soon</em></label>
        <label class="eid-rp-ch wide<?php echo $rp_sms_on ? '' : ' off'; ?>"><input type="radio" name="rp-channel" value="sms"<?php echo $rp_sms_on ? '' : ' disabled'; ?>><?php echo EtelID_UI::icon( 'phone' ); ?><span>SMS to my phone</span><?php echo $rp_sms_on ? '' : '<em>Coming soon</em>'; ?></label>
        <label class="eid-rp-ch wide<?php echo $rp_on( 'office' ) ? '' : ' off'; ?>"><input type="radio" name="rp-channel" value="office"<?php echo $rp_on( 'office' ) ? '' : ' disabled'; ?>><?php echo EtelID_UI::icon( 'phone' ); ?><span>ETEL office calls me with the code</span></label>
        <p class="eid-af-help">"Any available" tries <?php echo $rp_sms_on ? 'email first, then Telegram, then SMS to your phone' : 'email first, then Telegram'; ?>. Pick one if you prefer it.</p>
      </fieldset>
      <button type="button" class="eid-auth-submit" id="rp-send-btn"><?php echo EtelID_UI::icon( 'right' ); ?><span id="rp-send-txt">Send reset code</span></button>
      <p class="eid-auth-switch"><button type="button" class="eid-rp-resend" id="rp-have-btn">I already have a code</button></p>
      <p class="eid-auth-switch eid-rp-back"><a href="<?php echo esc_url( $login ); ?>">Back to sign in</a></p>
    </section>

    <section id="rp-step-2" hidden>
      <h2 class="eid-rp-h">Create a new password</h2>
      <p class="eid-rp-hint" id="rp-step2-sub">Enter the code we sent you, and choose a new password</p>
      <div class="eid-af-field">
        <label class="eid-af-label" for="rp-code">6-digit code <span class="req">*</span></label>
        <input type="text" class="eid-af-input no-icon eid-rp-code" id="rp-code" placeholder="000000" maxlength="6" inputmode="numeric" autocomplete="one-time-code">
        <button type="button" class="eid-rp-resend" id="rp-resend-btn" disabled><span id="rp-resend-lbl">Resend code in</span> <span id="rp-resend-timer">60</span><span id="rp-resend-s">s</span></button>
      </div>
      <div class="eid-af-field">
        <label class="eid-af-label" for="rp-new-password">New password <span class="req">*</span></label>
        <div class="eid-af-input-wrap">
          <input type="password" class="eid-af-input no-icon" id="rp-new-password" placeholder="At least 8 characters" autocomplete="new-password">
          <button type="button" class="eid-pw-toggle" data-for="rp-new-password" aria-label="Show or hide password"><?php echo EtelID_UI::icon( 'eye' ); ?></button>
        </div>
        <div class="eid-pw-strength" id="rp-strength"><div class="eid-pw-strength-bar"><div class="eid-pw-strength-fill" id="rp-strength-fill"></div></div><span class="eid-pw-strength-lbl" id="rp-strength-lbl"></span></div>
      </div>
      <div class="eid-af-field">
        <label class="eid-af-label" for="rp-confirm-password">Confirm new password <span class="req">*</span></label>
        <div class="eid-af-input-wrap">
          <input type="password" class="eid-af-input no-icon" id="rp-confirm-password" placeholder="Re-enter your new password" autocomplete="new-password">
          <button type="button" class="eid-pw-toggle" data-for="rp-confirm-password" aria-label="Show or hide password"><?php echo EtelID_UI::icon( 'eye' ); ?></button>
        </div>
      </div>
      <button type="button" class="eid-auth-submit" id="rp-reset-btn"><?php echo EtelID_UI::icon( 'shield-check' ); ?><span id="rp-reset-txt">Set new password</span></button>
    </section>

    <section id="rp-done" hidden>
      <div class="eid-rp-done">
        <span class="eid-rp-done-ic"><?php echo EtelID_UI::icon( 'check' ); ?></span>
        <b>Password updated</b>
        <span>Your new password is active. You can sign in now.</span>
        <a class="eid-step-next" href="<?php echo esc_url( $login ); ?>">Sign in to portal</a>
      </div>
    </section>
  </main>

  <p class="eid-auth-trust"><?php echo EtelID_UI::icon( 'shield-check' ); ?> <span>Secure Etel-ID</span></p>
  <?php echo EtelID_Labels::help_html(); ?>
  <p class="eid-auth-card-footer"><?php echo esc_html( $org_name ); ?> &middot; <?php echo esc_html( $org_site ); ?></p>
</div>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/reset.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/reset.js' ) ); ?>"></script>
<?php etelid_langs_script(); ?>
</body>
</html>
