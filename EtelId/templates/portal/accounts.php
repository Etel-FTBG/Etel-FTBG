<?php
/**
 * Etel-ID Connect & Pay accounts (Premium v2, M2): the social and bank accounts shown on the member's NFC card.
 * Partial of templates/portal.php, shown with #accounts. Same server calls as the old "Social & Bank Accounts" card
 * (etelid_links_list / save / delete); the add/edit form is the sheet #eid-sh-link in secflows.php.
 * The Telegram row is part of the Profile page (profile.php); its code is in portal-accounts.js too.
 */
if ( ! defined( 'ABSPATH' ) ) exit;
?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-accounts.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-accounts.css' ) ); ?>">
<section class="eid-accounts-view" id="eid-accounts-view">

  <header class="eid-mc-hd">
    <button type="button" class="eid-mc-back" onclick="return eidView('card')" aria-label="Back"><?php echo EtelID_UI::icon( 'left' ); ?></button>
    <div><b>Connect &amp; Pay accounts</b><span>Shown on your NFC card</span></div>
  </header>

  <p class="eid-ac-note"><?php echo EtelID_UI::icon( 'lock' ); ?><span>A signed-in Etel-ID member who taps your NFC card can follow you or pay you without typing. Only add accounts you want them to see.</span></p>

  <div class="eid-ac-card" id="eid-ac-list" aria-live="polite">
    <p class="eid-ac-empty" id="eid-ac-state">Loading...</p>
  </div>

  <button type="button" class="eid-sec-go" id="eid-ac-add">Add an account</button>
  <button type="button" class="eid-ac-logos" id="p-logos-admin-btn" onclick="openPlatformLogosModal()" hidden>Platform logos (admin)</button>

</section>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/portal-accounts.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/portal-accounts.js' ) ); ?>" defer></script>
