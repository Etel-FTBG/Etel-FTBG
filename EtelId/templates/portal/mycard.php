<?php
/**
 * Etel-ID "My card" view (Premium v2): the one premium card, tap to flip, 4 actions, NFC status.
 * Partial of templates/portal.php. Shown by portal-card.js when the Card tab is used (#card).
 * Owner view: the back shows birth date, issue date, card number and tier (the member's own card only).
 */
if ( ! defined( 'ABSPATH' ) ) exit;
$m_nfc  = class_exists( 'EtelID_NFC_Owner' ) ? EtelID_NFC_Owner::cards_for( $member->id ) : array();
$m_card = ( is_array( $m_nfc ) && count( $m_nfc ) ) ? $m_nfc[0] : null;
?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-mycard.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-mycard.css' ) ); ?>">
<section class="eid-mycard" id="eid-mycard">

  <header class="eid-mc-hd">
    <button type="button" class="eid-mc-back" onclick="return eidView('home')" aria-label="Back"><?php echo EtelID_UI::icon( 'left' ); ?></button>
    <div><b>My Etel-ID card</b><span>Tap the card to flip it</span></div>
  </header>

  <div class="eid-flip" id="eid-flip" data-side="front" role="button" tabindex="0" onclick="eidFlip()" aria-label="Flip the card">
    <div class="eid-flip-in">
      <div class="eid-flip-front"><?php echo EtelID_Card::render( $member, 'front', 'owner' ); ?></div>
      <div class="eid-flip-back"><?php echo EtelID_Card::render( $member, 'back', 'owner' ); ?></div>
    </div>
  </div>
  <button type="button" class="eid-mc-side" onclick="eidFlip()"><?php echo EtelID_UI::icon( 'refresh' ); ?><span id="eid-flip-lbl">Back side</span></button>

  <div class="eid-home-actions">
    <button type="button" class="eid-act eid-act-main" onclick="eidQrOpen()"><?php echo EtelID_UI::icon( 'columns' ); ?><span>Show my QR</span></button>
    <a class="eid-act" href="<?php echo esc_url( $print_url ); ?>" target="_blank" rel="noopener"><?php echo EtelID_UI::icon( 'file' ); ?><span>Print card</span></a>
    <button type="button" class="eid-act" onclick="eidSaveCard()"><?php echo EtelID_UI::icon( 'download' ); ?><span>Save to phone</span></button>
    <a class="eid-act" href="<?php echo esc_url( $verify_url ); ?>" target="_blank" rel="noopener"><?php echo EtelID_UI::icon( 'shield-check' ); ?><span>Verify page</span></a>
  </div>
  <p class="eid-mc-note" id="eid-save-msg" role="status"></p>
  <p class="eid-mc-note eid-mc-scans"><span>QR code scans:</span> <b data-no-i18n="1"><?php echo (int) $member->qr_scan_count; ?></b></p>

  <section class="eid-home-nfc eid-mycard-nfc">
    <span class="eid-home-nfc-ic"><?php echo EtelID_UI::icon( 'idcard' ); ?></span>
    <div class="eid-home-nfc-tx">
      <b>NFC card</b>
      <?php if ( $m_card ) : ?>
      <span><span>Tapped <?php echo (int) $m_card->tap_count; ?> times</span><?php if ( ! empty( $m_card->last_tapped_at ) ) : ?> &middot; <span>Last tap <?php echo esc_html( date( 'd M, H:i', strtotime( $m_card->last_tapped_at ) ) ); ?></span><?php endif; ?></span>
      <?php else : ?>
      <span>No NFC card linked yet</span>
      <?php endif; ?>
    </div>
    <?php if ( $m_card ) : ?><span class="eid-pill <?php echo $m_card->status === 'active' ? 'eid-pill-on' : 'eid-pill-off'; ?>"><?php echo $m_card->status === 'active' ? 'Active' : 'Frozen'; ?></span><?php endif; ?>
  </section>
  <a class="eid-mc-acc" href="#nfc" onclick="return eidView('nfc')"><span class="eid-sec-ic"><?php echo EtelID_UI::icon( 'shield' ); ?></span><span class="eid-sec-tx"><b>Manage my NFC card</b><span>Freeze it, set a daily limit, see activity</span></span><?php echo EtelID_UI::icon( 'right' ); ?></a>
  <a class="eid-mc-acc" href="#accounts" onclick="return eidView('accounts')"><span class="eid-sec-ic"><?php echo EtelID_UI::icon( 'grid' ); ?></span><span class="eid-sec-tx"><b>Connect &amp; Pay accounts</b><span>Social and bank accounts on your NFC card</span></span><?php echo EtelID_UI::icon( 'right' ); ?></a>
  <a class="eid-mc-lost" href="#lost" onclick="return eidView('lost')"><?php echo EtelID_UI::icon( 'lock' ); ?><span>Lost your card? Block it now</span></a>

</section>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/portal-card.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/portal-card.js' ) ); ?>" defer></script>
