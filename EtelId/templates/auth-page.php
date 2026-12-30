<?php
/**
 * Etel-ID Premium - Auth Page (Login / Sign Up)
 *
 * @package    Etel-ID Premium
 * @version    2.1.0
 * @author     Etel Group
 * @since      2.1.0
 *
 * Loaded at /login/  and  /signup/
 * Standalone - no WP theme header/footer.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

/* Check if coming from wp-admin */
$redirect_to = isset( $_GET['redirect'] ) ? sanitize_text_field( $_GET['redirect'] ) : '';
$is_wpadmin_redirect = ( $redirect_to === 'wpadmin' );

/* Redirect if already logged in */
if ( EtelID_Auth::is_logged_in() ) {
    wp_redirect( home_url( '/portal/' ) );
    exit;
}

$regions         = EtelID_Generator::regions();
$zones_by_region = EtelID_Generator::zones_by_region();
$blood           = EtelID_Generator::blood_types();
$org_name  = get_option( 'etelid_org_name', 'Etel Group' );
$org_site  = EtelID_Labels::site( get_option( 'etelid_org_website', 'etel.et' ) );
$init_tab  = ( get_query_var('etelid_page') === 'signup' ) ? 'signup' : 'login';

/* Minimal standalone HTML */
?><!DOCTYPE html>
<html lang="en">
<head>
<link rel="icon" type="image/png" href="<?php echo esc_url( etelid_sites_root() ); ?>/EtelGroup/icons/tab-icon-96.png?v=1">
<link rel="apple-touch-icon" href="<?php echo esc_url( ETELID_URL . 'public/images/etelid-apple-touch-icon.png?v=3' ); ?>">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Etel-ID &mdash; <?php echo $init_tab === 'signup' ? 'Create Account' : 'Sign In'; ?> &middot; <?php echo esc_html($org_name); ?></title>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-fonts.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-fonts.css' ) ); ?>">
<?php echo EtelID_Labels::base_css_tag(); ?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-theme.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-theme.css' ) ); ?>">
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-auth.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-auth.css' ) ); ?>">
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-webcam.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-webcam.css' ) ); ?>">
<script src="<?php echo esc_url( ETELID_URL . 'public/js/etelid-theme.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/etelid-theme.js' ) ); ?>" data-default="light"></script>
</head>
<body>
<?php $signup = ( $init_tab === 'signup' ); ?>
<div class="eid-auth-page" id="eid-auth-page" data-mode="<?php echo $signup ? 'signup' : 'login'; ?>">

  <header class="eid-auth-hero">
    <img src="<?php echo esc_attr( ETELID_URL . 'public/images/etel-master-coin-512.webp' ); ?>" alt="Etel Family Technology and Business Group" class="eid-auth-coin" width="132" height="132">
    <h1 class="eid-auth-title" id="auth-title" data-no-i18n="1"><span id="auth-title-a"><?php echo $signup ? 'Create your' : 'Your'; ?></span> <span class="eid-gold">Etel-ID</span></h1>
    <p class="eid-auth-subtitle" id="auth-subtitle" data-no-i18n="1"><?php echo $signup ? 'Three short steps to your account' : 'One account for every ETEL service'; ?></p>
    <p class="eid-auth-subtitle eid-auth-sub-am" id="auth-sub-am" data-no-i18n="1"><?php echo $signup ? '&#x1260;3 &#x1240;&#x120B;&#x120D; &#x12F0;&#x1228;&#x1303;&#x12CE;&#x127D; &#x1218;&#x1208;&#x12EB;&#x12CE;&#x1295; &#x12ED;&#x134D;&#x1320;&#x1229;' : '&#x1208;&#x1201;&#x1209;&#x121D; &#x12E8;ETEL &#x12A0;&#x1308;&#x120D;&#x130D;&#x120E;&#x1276;&#x127D; &#x12A0;&#x1295;&#x12F5; &#x1218;&#x1208;&#x12EB;'; ?></p>
  </header>

  <main class="eid-auth-card">
    <?php if ( $is_wpadmin_redirect ) : ?>
    <div class="eid-auth-admin"><?php echo EtelID_UI::icon( 'shield' ); ?>
      <div><b>Admin Access Required</b><span>Sign in with your admin Etel-ID to access WP Admin.</span></div>
    </div>
    <?php endif; ?>

    <div class="eid-auth-notice eid-auth-notice-err" id="auth-notice-err" role="alert">
      <?php echo EtelID_UI::icon( 'alert' ); ?>
      <span id="auth-notice-err-text"></span>
    </div>
    <div class="eid-auth-notice eid-auth-notice-ok" id="auth-notice-ok" role="status">
      <?php echo EtelID_UI::icon( 'check' ); ?>
      <span id="auth-notice-ok-text"></span>
    </div>

<?php include ETELID_PATH . 'templates/auth/login.php'; ?>

    <div id="panel-signup"<?php echo ! $signup ? ' style="display:none"' : ''; ?>>
      <div class="eid-reg-dots" aria-hidden="true">
        <div class="eid-reg-dot active" id="dot-1" data-step="1"><i></i><span>Phone</span></div>
        <div class="eid-reg-dot" id="dot-2" data-step="2"><i></i><span>About you</span></div>
        <div class="eid-reg-dot" id="dot-3" data-step="3"><i></i><span>Photo and ID</span></div>
      </div>
<?php include ETELID_PATH . 'templates/auth/signup-1.php'; ?>
<?php include ETELID_PATH . 'templates/auth/signup-2.php'; ?>
<?php include ETELID_PATH . 'templates/auth/signup-3.php'; ?>
    </div>
  </main>

  <p class="eid-auth-switch" id="switch-to-signup"<?php echo $signup ? ' style="display:none"' : ''; ?>>Don't have an account? <button type="button" onclick="switchTab('signup')">Create one &rarr;</button></p>
  <p class="eid-auth-switch" id="switch-to-login"<?php echo ! $signup ? ' style="display:none"' : ''; ?>>Already have an account? <button type="button" onclick="switchTab('login')">Sign in &rarr;</button></p>
  <p class="eid-auth-trust"><?php echo EtelID_UI::icon( 'shield-check' ); ?> <span>Secure Etel-ID</span></p>
  <?php echo EtelID_Labels::help_html(); ?>
  <p class="eid-auth-card-footer"><?php echo esc_html( $org_name ); ?> &middot; <?php echo esc_html( $org_site ); ?></p>
</div>

<script>
var _NONCE   = '<?php echo esc_js( wp_create_nonce( "etelid_auth" ) ); ?>';
var _AJAX    = '<?php echo esc_js( admin_url( "admin-ajax.php" ) ); ?>';
var _PORTAL  = '<?php echo esc_js( home_url( "/portal/" ) ); ?>';
var _SPRITE  = '<?php echo esc_js( EtelID_UI::sprite_url() ); ?>';
var _ZONES_BY_REGION = <?php echo wp_json_encode( $zones_by_region ); ?>;
</script>
<?php foreach ( array( 'auth-core', 'auth-passkey', 'auth-signup', 'auth-camera', 'etel-webcam' ) as $_j ) : ?>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/' . $_j . '.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/' . $_j . '.js' ) ); ?>"></script>
<?php endforeach; ?>
<?php etelid_langs_script(); ?>
</body>
</html>
