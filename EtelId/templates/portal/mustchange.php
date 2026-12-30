<?php
/**
 * Etel-ID - "Set a new password" (shown until a temporary password is replaced). Partial of templates/portal.php.
 * Same server call as before; the code is in public/js/portal-mustchange.js. etelid-firstrun.css also restyles the first-visit banners.
 */
if ( ! defined( 'ABSPATH' ) ) exit;
$mc_v = function ( $f ) { return esc_url( ETELID_URL . $f . '?v=' . (int) @filemtime( ETELID_PATH . $f ) ); };
?>
<link rel="stylesheet" href="<?php echo $mc_v( 'public/css/etelid-sheet.css' ); ?>">
<link rel="stylesheet" href="<?php echo $mc_v( 'public/css/etelid-firstrun.css' ); ?>">
<?php if ( $etelid_must_change ) : ?>
<div class="eid-sheet eid-mc" id="etelid-mcp-overlay" role="dialog" aria-modal="true" aria-labelledby="mcp-title" data-ajax="<?php echo esc_url( $ajax ); ?>" data-nonce="<?php echo esc_attr( $nonce ); ?>" data-login="<?php echo esc_url( home_url( '/login/' ) ); ?>">
  <div class="eid-sheet-bk"></div>
  <form class="eid-sheet-box" id="mcp-form" novalidate>
    <header class="eid-mc-hd">
      <span class="eid-mc-badge"><?php echo EtelID_UI::icon( 'lock' ); ?></span>
      <h2 id="mcp-title">Set a new password</h2>
      <p>Your account was created with a temporary password. Please set your own password to continue.</p>
    </header>
    <?php foreach ( array(
        'mcp-old'     => array( 'Temporary password', 'current-password' ),
        'mcp-new'     => array( 'New password', 'new-password' ),
        'mcp-confirm' => array( 'Confirm new password', 'new-password' ),
    ) as $mc_id => $mc_f ) : ?>
    <div class="eid-sh-f">
      <label for="<?php echo esc_attr( $mc_id ); ?>"><?php echo esc_html( $mc_f[0] ); ?></label>
      <div class="eid-sh-in eid-sh-pw"><input type="password" id="<?php echo esc_attr( $mc_id ); ?>" autocomplete="<?php echo esc_attr( $mc_f[1] ); ?>" autocapitalize="none" autocorrect="off" spellcheck="false"><button type="button" class="eid-sh-eye" data-eye="<?php echo esc_attr( $mc_id ); ?>" aria-label="Show or hide password" aria-pressed="false"><?php echo EtelID_UI::icon( 'eye' ); ?></button></div>
      <?php if ( 'mcp-new' === $mc_id ) : ?>
      <ul class="eid-mc-rules">
        <li data-rule="len"><i></i><span>At least 8 characters</span></li>
      </ul>
      <p class="eid-mc-tip">To make it stronger (not required):</p>
      <ul class="eid-mc-rules eid-mc-extra">
        <li data-rule="case"><i></i><span>Capital and small letters</span></li>
        <li data-rule="num"><i></i><span>A number</span></li>
        <li data-rule="sym"><i></i><span>A symbol such as ! @ #</span></li>
      </ul>
      <?php endif; ?>
    </div>
    <?php endforeach; ?>
    <p class="eid-sh-msg" id="mcp-msg" role="status"></p>
    <button type="submit" class="eid-sheet-go" id="mcp-submit"><?php echo EtelID_UI::icon( 'check' ); ?><span id="mcp-submit-lbl">Save new password</span></button>
    <button type="button" class="eid-mc-out" id="mcp-signout">Sign out</button>
  </form>
</div>
<script src="<?php echo $mc_v( 'public/js/portal-mustchange.js' ); ?>"></script>
<?php endif; ?>
