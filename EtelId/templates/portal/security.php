<?php
/**
 * Etel-ID Security center (Premium v2). Partial of templates/portal.php, shown with #security.
 * Score from real states, one row per protection, the member's OWN signed-in devices (no IP, no token),
 * recent activity, and the next best step as the one gold button.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

$s_state = EtelID_Score::states( $member );
$s_res   = EtelID_Score::compute( $s_state );
$s_pct   = (int) $s_res['score'];
$s_days  = $s_state['password'] ? EtelID_Score::password_days( $member ) : -1;
$s_raw   = isset( $_COOKIE[ EtelID_Auth::SESSION_COOKIE ] ) ? sanitize_text_field( wp_unslash( $_COOKIE[ EtelID_Auth::SESSION_COOKIE ] ) ) : '';
$s_dev   = EtelID_Devices::list_for( $member->id, $s_raw );
$s_others = 0; foreach ( $s_dev as $d ) { if ( ! $d['current'] ) $s_others++; }
$s_pw    = class_exists( 'EtelID_Webauthn' ) ? EtelID_Webauthn::devices_for_member( (int) $member->id ) : array();
$s_pk    = is_array( $s_pw ) ? count( $s_pw ) : 0;
$s_on    = count( $s_res['done'] );
$s_off   = 176 - (int) round( 176 * $s_pct / 100 );
$s_head  = $s_pct >= 90 ? 'Well protected' : ( $s_pct >= 50 ? 'Almost there' : 'Let us protect your account' );
$s_log   = EtelID_DB::get_log( $member->id, 5 );
$s_names = array( 'login' => 'Signed in', 'logout' => 'Signed out', 'password_reset' => 'Password reset', 'device_signout' => 'Device signed out', 'updated' => 'Details updated', 'phone_verified' => 'Phone verified' );
$s_next  = array(
    'phone'    => array( 'Verify your phone number', 'href' ),
    'twofa'    => array( 'Turn on two-step sign-in', 'openTwoFaModal(event)' ),
    'passkey'  => array( 'Set up Face or fingerprint', 'openBioRegisterModal(event)' ),
    'password' => array( 'Change your password', 'eidChangePw()' ),
);
?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-security.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-security.css' ) ); ?>">
<section class="eid-security-view" id="eid-security-view" data-ajax="<?php echo esc_url( $ajax ); ?>" data-nonce="<?php echo esc_attr( $nonce ); ?>">

  <header class="eid-mc-hd">
    <button type="button" class="eid-mc-back" onclick="return eidView('home')" aria-label="Back"><?php echo EtelID_UI::icon( 'left' ); ?></button>
    <div><b>Security</b><span>Keep your Etel-ID safe</span></div>
  </header>

  <div class="eid-sec-shield">
    <svg width="120" height="132" viewBox="0 0 120 132" role="img" aria-label="<?php echo (int) $s_pct; ?> percent">
      <path d="M60 6 L108 24 V62 C108 94 86 116 60 126 C34 116 12 94 12 62 V24 Z" fill="#061230" stroke="#F6C22B" stroke-width="3"/>
      <circle cx="60" cy="64" r="28" fill="none" stroke="#2A3A66" stroke-width="7"/>
      <circle class="eid-sec-ring" cx="60" cy="64" r="28" fill="none" stroke="#F6C22B" stroke-width="7" stroke-dasharray="176" stroke-dashoffset="<?php echo (int) $s_off; ?>" stroke-linecap="round" transform="rotate(-90 60 64)" style="--eid-off:<?php echo (int) $s_off; ?>"/>
      <text x="60" y="70" text-anchor="middle" font-family="Outfit,sans-serif" font-weight="700" font-size="18" fill="#fff"><?php echo (int) $s_pct; ?>%</text>
    </svg>
    <div>
      <b><?php echo esc_html( $s_head ); ?></b>
      <?php if ( $s_res['next'] !== '' ) : ?>
      <span><?php echo (int) $s_on; ?> of 4 protections are on.</span>
      <span><?php echo esc_html( $s_next[ $s_res['next'] ][0] ); ?></span>
      <span>This brings you to <?php echo (int) EtelID_Score::after( $s_res ); ?>%.</span>
      <?php else : ?>
      <span>All 4 protections are on.</span>
      <?php endif; ?>
    </div>
  </div>

  <div class="eid-sec-rows" id="eid-sec-rows">
    <button type="button" class="eid-sec-row" onclick="eidChangePw()">
      <span class="eid-sec-ic"><?php echo EtelID_UI::icon( 'lock' ); ?></span>
      <span class="eid-sec-tx"><b>Password</b><span><?php echo $s_days >= 0 ? 'Changed ' . (int) $s_days . ' days ago' : 'Password is set'; ?></span></span>
      <span class="eid-pill <?php echo ! empty( $s_state['password_old'] ) ? 'eid-pill-off' : 'eid-pill-on'; ?>"><?php echo ! empty( $s_state['password_old'] ) ? 'Old' : 'Good'; ?></span>
    </button>
    <?php if ( $s_state['phone'] ) : ?>
    <div class="eid-sec-row">
    <?php else : ?>
    <a class="eid-sec-row" href="<?php echo esc_url( home_url( '/profile/' ) ); ?>">
    <?php endif; ?>
      <span class="eid-sec-ic"><?php echo EtelID_UI::icon( 'phone' ); ?></span>
      <span class="eid-sec-tx"><b>Phone verified</b><span data-no-i18n="1"><?php echo esc_html( EtelID_Labels::mask_phone( $member->phone ) ); ?></span></span>
      <span class="eid-pill <?php echo $s_state['phone'] ? 'eid-pill-on' : 'eid-pill-off'; ?>"><?php echo $s_state['phone'] ? 'On' : 'Off'; ?></span>
    <?php echo $s_state['phone'] ? '</div>' : '</a>'; ?>
    <button type="button" class="eid-sec-row" onclick="openTwoFaModal(event)">
      <span class="eid-sec-ic"><?php echo EtelID_UI::icon( 'shield' ); ?></span>
      <span class="eid-sec-tx"><b>Two-step sign-in</b><span>A code from your phone app</span></span>
      <span class="eid-pill <?php echo $s_state['twofa'] ? 'eid-pill-on' : 'eid-pill-off'; ?>"><?php echo $s_state['twofa'] ? 'On' : 'Off'; ?></span>
    </button>
    <button type="button" class="eid-sec-row" onclick="openBioRegisterModal(event)">
      <span class="eid-sec-ic"><?php echo EtelID_UI::icon( 'fingerprint' ); ?></span>
      <span class="eid-sec-tx"><b>Fingerprint / passkey</b><span>Sign in with one touch</span></span>
      <span class="eid-pill <?php echo $s_state['passkey'] ? 'eid-pill-on' : 'eid-pill-wait'; ?>"><?php echo $s_state['passkey'] ? 'On' : 'Not set'; ?></span>
    </button>
  </div>

  <div class="eid-sec-devices" id="eid-sec-devices">
    <div class="eid-sec-h"><b>Devices signed in</b></div>
    <?php foreach ( $s_dev as $d ) : ?>
    <div class="eid-sec-dev" data-id="<?php echo (int) $d['id']; ?>"<?php echo $d['current'] ? ' data-current="1"' : ''; ?>>
      <span class="eid-sec-ic"><?php echo EtelID_UI::icon( 'columns' ); ?></span>
      <span class="eid-sec-tx"><b data-no-i18n="1"><?php echo esc_html( $d['device'] ); ?></b><span>Signed in <span data-no-i18n="1"><?php echo esc_html( $d['signed_in'] ); ?></span></span></span>
      <?php if ( $d['current'] ) : ?>
      <span class="eid-pill eid-pill-on">This device</span>
      <?php else : ?>
      <button type="button" class="eid-sec-out" onclick="eidDeviceOut(<?php echo (int) $d['id']; ?>,this)">Sign out</button>
      <?php endif; ?>
    </div>
    <?php endforeach; ?>
    <?php if ( ! $s_dev ) : ?><p class="eid-sec-empty">No other devices are signed in.</p><?php endif; ?>
    <button type="button" class="eid-sec-all" id="eid-sec-all" onclick="eidDevicesOthers(this)"<?php echo $s_others > 0 ? '' : ' style="display:none"'; ?>>Sign out all other devices</button>
    <p class="eid-sec-msg" id="eid-sec-msg" role="status"></p>
  </div>

  <?php if ( is_array( $s_log ) && $s_log ) : ?>
  <div class="eid-sec-activity" id="eid-sec-activity">
    <div class="eid-sec-h"><b>Recent activity</b></div>
    <?php foreach ( $s_log as $e ) : $lab = isset( $s_names[ $e->event ] ) ? $s_names[ $e->event ] : ucfirst( str_replace( '_', ' ', $e->event ) ); ?>
    <div class="eid-sec-act"><span><?php echo esc_html( $lab ); ?></span><span data-no-i18n="1"><?php echo esc_html( date( 'd M, H:i', strtotime( $e->created_at ) ) ); ?></span></div>
    <?php endforeach; ?>
  </div>
  <?php endif; ?>

  <?php if ( $s_res['next'] !== '' ) : $n = $s_next[ $s_res['next'] ]; ?>
    <?php if ( $n[1] === 'href' ) : ?>
    <a class="eid-sec-go" href="<?php echo esc_url( home_url( '/profile/' ) ); ?>"><?php echo esc_html( $n[0] ); ?></a>
    <?php else : ?>
    <button type="button" class="eid-sec-go" onclick="<?php echo esc_attr( $n[1] ); ?>"><?php echo esc_html( $n[0] ); ?></button>
    <?php endif; ?>
  <?php endif; ?>

</section>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/portal-security.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/portal-security.js' ) ); ?>" defer></script>
