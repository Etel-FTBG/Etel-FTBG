<?php
/**
 * Etel-ID Connected apps (Premium v2): which ETEL apps asked for your details, and who looked at them.
 * Partial of templates/portal.php, shown with #apps. READ ONLY, YOUR OWN log only (EtelID_Access).
 * No IP address and no staff Etel-ID is ever shown.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

$a_groups = EtelID_Access::recent( (int) $member->id, 12 );
$a_apps   = EtelID_Access::apps( $a_groups );
?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-apps.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-apps.css' ) ); ?>">
<section class="eid-apps-view" id="eid-apps-view">

  <header class="eid-mc-hd">
    <button type="button" class="eid-mc-back" onclick="return eidView('home')" aria-label="Back"><?php echo EtelID_UI::icon( 'left' ); ?></button>
    <div><b>Connected apps</b><span>Apps that use your Etel-ID</span></div>
  </header>

  <div class="eid-ap-card">
    <?php foreach ( $a_apps as $a ) : ?>
    <div class="eid-ap-row">
      <span class="eid-sec-ic"><?php echo EtelID_UI::icon( 'grid' ); ?></span>
      <span class="eid-sec-tx"><b data-no-i18n="1"><?php echo esc_html( $a['who'] ); ?></b><span><?php echo esc_html( ucfirst( $a['what'] ) ); ?></span><span><span>Last <span data-no-i18n="1"><?php echo esc_html( $a['when'] ); ?></span></span></span></span>
    </div>
    <?php endforeach; ?>
    <?php if ( ! $a_apps ) : ?><p class="eid-ap-empty">No ETEL app has asked for your details in the last 90 days.</p><?php endif; ?>
  </div>

  <div class="eid-sec-h eid-ap-h"><b>Who looked at your details</b></div>
  <div class="eid-ap-card">
    <?php foreach ( $a_groups as $g ) : ?>
    <div class="eid-ap-row">
      <span class="eid-sec-ic"><?php echo EtelID_UI::icon( $g['kind'] === 'self' ? 'user' : 'eye' ); ?></span>
      <span class="eid-sec-tx"><b><span data-no-i18n="1"><?php echo esc_html( $g['who'] ); ?></span> <?php echo esc_html( $g['what'] ); ?></b><span><span data-no-i18n="1"><?php echo esc_html( $g['when'] ); ?></span><?php if ( $g['count'] > 1 ) : ?> &middot; <span data-no-i18n="1"><?php echo (int) $g['count']; ?></span> times<?php endif; ?></span></span>
    </div>
    <?php endforeach; ?>
    <?php if ( ! $a_groups ) : ?><p class="eid-ap-empty">Nobody has looked at your details in the last 90 days.</p><?php endif; ?>
  </div>

  <p class="eid-ap-note"><?php echo EtelID_UI::icon( 'lock' ); ?><span>Apps never receive your password. This list shows the last 90 days.</span></p>
  <a class="eid-sec-go" href="#eid-apps" onclick="return eidView('home','eid-apps')">Open your ETEL apps</a>

</section>
