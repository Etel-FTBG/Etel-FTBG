<?php
/**
 * Etel-ID Home (Premium v2): greeting, the premium card, 4 actions, security score with the next step,
 * your ETEL apps, NFC status, bottom tabs. Partial of templates/portal.php (uses its variables).
 * Shows only what the member already sees on their own portal. Reads no phone, email or birth date here.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

$h_parts = explode( ' ', trim( $member->full_name ) );
$h_first = $h_parts[0];
$h_hour  = (int) gmdate( 'G', time() + 3 * 3600 );
$h_greet = $h_hour < 12 ? 'Good morning' : ( $h_hour < 18 ? 'Good afternoon' : 'Good evening' );
$h_place = ! empty( $member->zone ) ? $member->zone : '';
$h_score = EtelID_Score::compute( EtelID_Score::states( $member ) );
$h_pct   = (int) $h_score['score'];
$h_next  = array(
    'phone'   => array( 'Verify your phone number', 'Verify now', 'href' ),
    'twofa'   => array( 'Turn on two-step sign-in', 'Turn on', 'openTwoFaModal(event)' ),
    'passkey' => array( 'Sign in with Face or fingerprint', 'Set up', 'openBioRegisterModal(event)' ),
    'password' => array( 'Change your password', 'Change', 'eidChangePw()' ),
);
$h_nfc   = class_exists( 'EtelID_NFC_Owner' ) ? EtelID_NFC_Owner::cards_for( $member->id ) : array();
$h_card  = ( is_array( $h_nfc ) && count( $h_nfc ) ) ? $h_nfc[0] : null;
$h_soon  = array_filter( array_map( 'trim', explode( ',', (string) get_option( 'etelid_apps_soon', '' ) ) ) );
$h_img   = ETELID_URL . 'public/images/';
$h_apps  = array(
    array( 'ride',     'Ride',      $h_img . 'logo-ride.webp',            $rider_app_url ),
    array( 'delivery', 'Delivery',  $h_img . 'etel-delivery-coin.webp',   $customer_app_url ),
    array( 'driver',   'Driver',    $h_img . 'logo-driver.webp',          $driver_app_url ),
);
/* Apps by role (Courier, Service Giver, Agent, Equb, Investor): only for a member who holds that role; an admin sees all (includes/class-etelid-role-apps.php). */
if ( class_exists( 'EtelID_Role_Apps' ) ) { foreach ( EtelID_Role_Apps::for_member( $member, ! empty( $is_admin ) ) as $h_ra ) $h_apps[] = $h_ra; }
foreach ( $more_apps as $h_ma ) {
    $h_apps[] = array( strtolower( preg_replace( '/^Etel/i', '', $h_ma[0] ) ), preg_replace( '/^Etel/i', 'Etel ', $h_ma[0] ), $h_img . $h_ma[1], etelid_sibling_url( get_option( $h_ma[2], '' ) ? get_option( $h_ma[2], '' ) : $h_ma[3] ) );
}
?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-desktop.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-desktop.css' ) ); ?>">
<section class="eid-home" id="eid-home">

  <header class="eid-home-hd">
    <span class="eid-home-av"><?php if ( ! empty( $member->photo_url ) ) : ?><img src="<?php echo esc_url( $member->photo_url ); ?>" alt=""><?php else : echo esc_html( $init ); endif; ?></span>
    <div class="eid-home-who">
      <b>Hello, <?php echo esc_html( $h_first ); ?></b>
      <span><span><?php echo esc_html( $h_greet ); ?></span><?php if ( $h_place !== '' ) : ?> &middot; <span data-no-i18n="1"><?php echo esc_html( $h_place ); ?></span><?php endif; ?></span>
    </div>
  </header>

  <div class="eid-home-l">
  <div class="eid-home-card" id="eid-card"><?php echo EtelID_Card::render( $member, 'front', 'owner' ); ?></div>

  <div class="eid-home-actions">
    <button type="button" class="eid-act eid-act-main" onclick="eidQrOpen()"><?php echo EtelID_UI::icon( 'columns' ); ?><span>Show my QR</span></button>
    <a class="eid-act" href="<?php echo esc_url( $print_url ); ?>" target="_blank" rel="noopener"><?php echo EtelID_UI::icon( 'file' ); ?><span>Print card</span></a>
    <button type="button" class="eid-act" onclick="eidSaveCard()"><?php echo EtelID_UI::icon( 'download' ); ?><span>Save to phone</span></button>
    <button type="button" class="eid-act" onclick="eidShare()" data-url="<?php echo esc_url( $verify_url ); ?>" id="eid-share"><?php echo EtelID_UI::icon( 'share' ); ?><span>Share link</span></button>
  </div>
  </div>

  <div class="eid-home-r">

  <?php if ( $expiry_warn ) : ?>
  <div class="eid-home-warn" role="status"><?php echo EtelID_UI::icon( 'alert' ); ?><span>Your Etel-ID expires in <?php echo (int) $days_left; ?> days. Contact admin to renew.</span></div>
  <?php endif; ?>

  <section class="eid-home-score" id="eid-security">
    <span class="eid-home-score-ic"><?php echo EtelID_UI::icon( 'shield' ); ?></span>
    <a class="eid-home-score-tx" href="#security" onclick="return eidView('security')">
      <?php if ( $h_score['next'] !== '' ) : $n = $h_next[ $h_score['next'] ]; ?>
      <b>Your account is <?php echo $h_pct; ?>% safe</b>
      <span><?php echo esc_html( $n[0] ); ?></span>
      <?php else : ?>
      <b>Your account is fully protected</b>
      <span>Password, phone, two-step and passkey are on.</span>
      <?php endif; ?>
    </a>
    <?php if ( $h_score['next'] !== '' ) : ?>
      <?php if ( $n[2] === 'href' ) : ?>
      <a class="eid-btn-gold" href="<?php echo esc_url( home_url( '/profile/' ) ); ?>"><?php echo esc_html( $n[1] ); ?></a>
      <?php else : ?>
      <button type="button" class="eid-btn-gold" onclick="<?php echo esc_attr( $n[2] ); ?>"><?php echo esc_html( $n[1] ); ?></button>
      <?php endif; ?>
    <?php endif; ?>
  </section>

  <section class="eid-home-apps" id="eid-apps">
    <div class="eid-home-sec"><b>Your ETEL apps</b><a href="#apps" onclick="return eidView('apps')">Connected apps</a></div>
    <div class="eid-home-apps-row">
      <?php foreach ( $h_apps as $a ) : $soon = in_array( $a[0], $h_soon, true ); ?>
      <a class="eid-app<?php echo $soon ? ' eid-app-soon' : ''; ?>" href="<?php echo $soon ? '#eid-apps' : esc_url( $a[3] ); ?>"<?php echo $soon ? ' aria-disabled="true"' : ' target="_blank" rel="noopener"'; ?>>
        <img src="<?php echo esc_url( $a[2] ); ?>" alt=""><span><?php echo esc_html( $a[1] ); ?></span><?php if ( $soon ) : ?><small class="eid-app-tag">Soon</small><?php endif; ?>
      </a>
      <?php endforeach; ?>
    </div>
  </section>

  <?php if ( $is_admin || EtelID_Staff::console_access( $member ) ) : ?>
  <a class="eid-mc-acc" href="#admin" onclick="return eidView('admin')"><span class="eid-sec-ic"><?php echo EtelID_UI::icon( 'sliders' ); ?></span><span class="eid-sec-tx"><b>Admin tools</b><span><?php echo $is_admin ? 'Members, NFC, pages, updater and more' : 'Etel-ID Console'; ?></span></span><?php echo EtelID_UI::icon( 'right' ); ?></a>
  <?php endif; ?>

  <section class="eid-home-nfc" id="eid-nfc">
    <span class="eid-home-nfc-ic"><?php echo EtelID_UI::icon( 'idcard' ); ?></span>
    <div class="eid-home-nfc-tx">
      <?php if ( $h_card ) : ?>
      <b>NFC card</b>
      <span><span>Tapped <?php echo (int) $h_card->tap_count; ?> times</span><?php if ( ! empty( $h_card->last_tapped_at ) ) : ?> &middot; <span>Last tap <?php echo esc_html( date( 'd M, H:i', strtotime( $h_card->last_tapped_at ) ) ); ?></span><?php endif; ?></span>
      <?php else : ?>
      <b>NFC card</b>
      <span>No NFC card linked yet</span>
      <?php endif; ?>
    </div>
    <?php if ( $h_card ) : ?><span class="eid-pill <?php echo $h_card->status === 'active' ? 'eid-pill-on' : 'eid-pill-off'; ?>"><?php echo $h_card->status === 'active' ? 'Active' : 'Frozen'; ?></span><?php endif; ?>
  </section>
  </div>

</section>

<nav class="eid-home-tabs" aria-label="Etel-ID">
  <a class="on" data-view="home" href="#eid-home" onclick="return eidView('home')"><?php echo EtelID_UI::icon( 'home' ); ?><span>Home</span></a>
  <a data-view="card" href="#card" onclick="return eidView('card')"><?php echo EtelID_UI::icon( 'idcard' ); ?><span>Card</span></a>
  <a data-view="apps" href="#apps" onclick="return eidView('apps')"><?php echo EtelID_UI::icon( 'grid' ); ?><span>Apps</span></a>
  <a data-view="security" href="#security" onclick="return eidView('security')"><?php echo EtelID_UI::icon( 'shield' ); ?><span>Security</span></a>
  <a data-view="profile" href="#profile" onclick="return eidView('profile')"><?php echo EtelID_UI::icon( 'user' ); ?><span>Profile</span></a>
</nav>

<?php $h_cd = EtelID_Card::data( $member, 'owner' ); ?>
<div class="eid-qr-ov" id="eid-qr-ov" hidden role="dialog" aria-modal="true" aria-label="My QR">
  <button type="button" class="eid-qr-x" onclick="eidQrClose()" aria-label="Close"><?php echo EtelID_UI::icon( 'x' ); ?></button>
  <div class="eid-qr-box">
    <span class="eid-home-av eid-qr-av"><?php if ( ! empty( $member->photo_url ) ) : ?><img src="<?php echo esc_url( $member->photo_url ); ?>" alt=""><?php else : echo esc_html( $init ); endif; ?></span>
    <b data-no-i18n="1"><?php echo esc_html( $member->full_name ); ?></b>
    <img class="eid-qr-img" src="<?php echo esc_url( EtelID_QR::src( $member->etel_id, 480, '061230', 'ffffff', 2 ) ); ?>" alt="QR">
    <span class="eid-qr-id" data-no-i18n="1"><?php echo esc_html( $member->etel_id ); ?></span>
    <span class="eid-qr-ok"><?php if ( $h_cd['verified'] ) : ?><span class="eid-qr-v"><?php echo EtelID_UI::icon( 'check' ); ?>Verified</span><?php endif; ?><?php if ( $h_cd['valid_to'] !== '' ) : ?><span>Valid to <span data-no-i18n="1"><?php echo esc_html( $h_cd['valid_to'] ); ?></span></span><?php endif; ?></span>
  </div>
  <div class="eid-qr-bar">
    <button type="button" class="eid-qr-btn" onclick="eidQrClose();eidView('card')"><?php echo EtelID_UI::icon( 'idcard' ); ?><span>Show my card</span></button>
    <button type="button" class="eid-qr-btn" onclick="eidShare()"><?php echo EtelID_UI::icon( 'share' ); ?><span>Share link</span></button>
  </div>
</div>
