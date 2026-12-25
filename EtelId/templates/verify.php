<?php
/**
 * Etel-ID public verify page (Premium v2). Anyone with an Etel-ID or its QR can open this page, so it shows
 * ONLY: name, photo, Etel-ID, status, tier and valid-to. Never a birth date, phone, email, FIN, blood type,
 * address, card number, company, role or scan count. A card that is not valid shows no name and no photo.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

/* Anti-harvesting: at most 60 verify-page lookups per IP per 15 minutes. */
if ( get_query_var( 'etelid_verify' ) && ! EtelID_Security::rate_limit( 'verify_page_' . EtelID_Security::get_ip(), 60, 900 ) ) {
    status_header( 429 );
    wp_die( 'Too many verification requests. Please try again in a few minutes.', 'Too many requests', array( 'response' => 429 ) );
}

/* Clean the ID from the URL (it may hold Ethiopic letters). */
$raw_id  = get_query_var( 'etelid_verify' );
$etel_id = $raw_id ? strtoupper( sanitize_text_field( rawurldecode( $raw_id ) ) ) : '';
$member  = $etel_id ? EtelID_DB::get_by_etel_id( $etel_id ) : null;
if ( ! $member && $etel_id ) {
    $etel_id_orig = sanitize_text_field( rawurldecode( $raw_id ) );
    $member = EtelID_DB::get_by_etel_id( $etel_id_orig );
    if ( $member ) $etel_id = $etel_id_orig;
}
if ( $member && $member->status === 'active' ) {
    EtelID_DB::increment_scan( $member->id );
    EtelID_DB::log( $member->id, $member->etel_id, 'verified', 'QR scan' );
}

$org_name  = get_option( 'etelid_org_name', 'Etel Group' );
$org_site  = EtelID_Labels::site( get_option( 'etelid_org_website', 'etel.et' ) );
$org_email = get_option( 'etelid_org_email', 'info@ethelmarket.com' );
$coin      = ETELID_URL . 'public/images/etel-master-coin-128.webp';
$exp_ts    = ( $member && ! empty( $member->expiry_date ) ) ? strtotime( $member->expiry_date ) : 0;
$state     = 'none';
$reason    = '';
if ( $member ) {
    if ( $member->status === 'suspended' )    { $state = 'bad'; $reason = 'This Etel-ID is suspended.'; }
    elseif ( $member->status === 'revoked' )  { $state = 'bad'; $reason = 'This Etel-ID has been cancelled.'; }
    elseif ( $member->status !== 'active' )   { $state = 'bad'; $reason = 'This Etel-ID is not active.'; }
    elseif ( $exp_ts && $exp_ts < time() )    { $state = 'bad'; $reason = 'This Etel-ID has expired.'; }
    else $state = 'ok';
}
$checked = gmdate( 'd M Y, H:i', time() + 3 * 3600 );
?><!DOCTYPE html>
<html lang="en">
<head>
<link rel="icon" type="image/png" href="<?php echo esc_url( etelid_sites_root() ); ?>/EtelGroup/icons/tab-icon-96.png?v=1">
<link rel="apple-touch-icon" href="<?php echo esc_url( ETELID_URL . 'public/images/etelid-apple-touch-icon.png?v=3' ); ?>">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<meta name="robots" content="noindex,nofollow">
<title>Verify Etel-ID<?php echo $member ? ' - ' . esc_html( $member->etel_id ) : ''; ?></title>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-fonts.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-fonts.css' ) ); ?>">
<?php echo EtelID_Labels::base_css_tag(); ?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-verify2.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-verify2.css' ) ); ?>">
</head>
<body class="ev">
<main class="ev-main ev-<?php echo $state === 'ok' ? 'ok' : ( $state === 'bad' ? 'bad' : 'none' ); ?>">

<?php if ( $state === 'ok' ) : ?>
  <header class="ev-hero">
    <svg class="ev-tick" width="150" height="150" viewBox="0 0 150 150" aria-hidden="true">
      <circle class="ev-r1" cx="75" cy="75" r="72" fill="none" stroke="#fff" stroke-opacity=".12"/>
      <circle class="ev-r2" cx="75" cy="75" r="58" fill="none" stroke="#fff" stroke-opacity=".2"/>
      <circle cx="75" cy="75" r="44" fill="#fff" fill-opacity=".16"/>
      <path class="ev-check" d="M56 76 L69 89 L95 61" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
    <h1>Verified Etel-ID</h1>
    <p>Checked now &middot; <span data-no-i18n="1"><?php echo esc_html( $checked ); ?></span></p>
  </header>
  <section class="ev-card">
    <?php if ( ! empty( $member->photo_url ) ) : ?><img class="ev-photo" src="<?php echo esc_url( $member->photo_url ); ?>" alt=""><?php endif; ?>
    <h2 data-no-i18n="1"><?php echo esc_html( $member->full_name ); ?></h2>
    <?php if ( ! empty( $member->full_name_am ) ) : ?><span class="ev-am" data-no-i18n="1"><?php echo esc_html( $member->full_name_am ); ?></span><?php endif; ?>
    <div class="ev-id" data-no-i18n="1"><?php echo esc_html( $member->etel_id ); ?></div>
    <div class="ev-chips">
      <span class="ev-chip ev-chip-ok">Active</span>
      <span class="ev-chip"><?php echo esc_html( EtelID_Card::tier_label( isset( $member->tier ) ? $member->tier : '' ) ); ?></span>
      <?php if ( $exp_ts ) : ?><span class="ev-chip">Valid to <span data-no-i18n="1"><?php echo esc_html( date( 'm/Y', $exp_ts ) ); ?></span></span><?php endif; ?>
    </div>
  </section>

<?php elseif ( $state === 'bad' ) : ?>
  <header class="ev-hero">
    <svg class="ev-tick" width="150" height="150" viewBox="0 0 150 150" aria-hidden="true">
      <circle cx="75" cy="75" r="72" fill="none" stroke="#fff" stroke-opacity=".12"/>
      <circle cx="75" cy="75" r="58" fill="none" stroke="#fff" stroke-opacity=".2"/>
      <circle cx="75" cy="75" r="44" fill="#fff" fill-opacity=".16"/>
      <path d="M60 60 L90 90 M90 60 L60 90" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/>
    </svg>
    <h1>Not valid</h1>
    <p><?php echo esc_html( $reason ); ?></p>
  </header>
  <section class="ev-card">
    <div class="ev-id" data-no-i18n="1"><?php echo esc_html( $member->etel_id ); ?></div>
    <p class="ev-todo"><b>What to do:</b> do not accept this ID. Ask the person for another ID, or contact <span data-no-i18n="1"><?php echo esc_html( $org_email ); ?></span>.</p>
  </section>

<?php else : ?>
  <header class="ev-hero ev-hero-none">
    <h1><?php echo $etel_id ? 'ID not found' : 'Verify an Etel-ID'; ?></h1>
    <p><?php echo $etel_id ? 'We have no Etel-ID with that number.' : 'Type the Etel-ID number from the card.'; ?></p>
  </header>
  <section class="ev-card">
    <?php if ( $etel_id ) : ?><div class="ev-id" data-no-i18n="1"><?php echo esc_html( $etel_id ); ?></div><?php endif; ?>
    <label class="ev-lbl" for="v-lookup-input">Etel-ID</label>
    <input type="text" class="ev-input" id="v-lookup-input" placeholder="EG-2026-00001" value="<?php echo esc_attr( $etel_id ); ?>" autocomplete="off" autocapitalize="characters">
    <button type="button" class="ev-btn" id="v-lookup-btn">Verify</button>
  </section>
<?php endif; ?>

  <p class="ev-by"><img src="<?php echo esc_url( $coin ); ?>" alt=""><span>Issued by <?php echo esc_html( $org_name ); ?>, Hawassa &middot; <span data-no-i18n="1"><?php echo esc_html( $org_site ); ?></span></span></p>
  <p class="ev-lock"><?php echo EtelID_UI::icon( 'lock' ); ?><span>Private details are never shown here.</span></p>
</main>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/verify-lookup.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/verify-lookup.js' ) ); ?>"></script>
<?php etelid_langs_script(); ?>
</body>
</html>
