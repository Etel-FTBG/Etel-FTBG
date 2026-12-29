<?php
/**
 * Etel-ID Lost card (Premium v2). Partial of templates/portal.php, shown with #lost.
 * One tap blocks the NFC card (it is frozen: every NFC check already needs an active card, so the card stops
 * working at once). Then: say what happened, order a new card. The Etel-ID and the apps keep working on the phone.
 * Only the signed-in owner, only their own cards (class-etelid-card-block.php).
 */
if ( ! defined( 'ABSPATH' ) ) exit;

$l_st = EtelID_Card_Block::state( $member );
$l_state = ! $l_st['has_card'] ? 'none' : ( $l_st['blocked'] ? 'blocked' : 'active' );
?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-lost.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-lost.css' ) ); ?>">
<section class="eid-lost-view" id="eid-lost-view" data-state="<?php echo esc_attr( $l_state ); ?>" data-ordered="<?php echo $l_st['ordered'] ? '1' : '0'; ?>" data-reason="<?php echo esc_attr( $l_st['reason'] ); ?>" data-ajax="<?php echo esc_url( $ajax ); ?>" data-nonce="<?php echo esc_attr( $nonce ); ?>">

  <header class="eid-mc-hd">
    <button type="button" class="eid-mc-back" onclick="return eidView('card')" aria-label="Back"><?php echo EtelID_UI::icon( 'left' ); ?></button>
    <div><b>Lost card</b><span>Block your NFC card, order a new one</span></div>
  </header>

  <div class="eid-lost-panel" data-for="none">
    <div class="eid-lost-box"><span class="eid-sec-ic"><?php echo EtelID_UI::icon( 'idcard' ); ?></span><div><b>No NFC card linked yet</b><span>When you get an NFC card, you can block it here in one tap.</span></div></div>
  </div>

  <div class="eid-lost-panel" data-for="active">
    <div class="eid-lost-box"><span class="eid-sec-ic eid-lost-ic"><?php echo EtelID_UI::icon( 'lock' ); ?></span><div><b>Block your card in one tap</b><span>Block it now if it is lost, stolen or broken. Nobody can use it after that: no tap, no pay, no emergency info.</span></div></div>
    <p class="eid-lost-keep"><?php echo EtelID_UI::icon( 'shield-check' ); ?><span>Your Etel-ID and your apps keep working on your phone. To switch the card on again, open My NFC card and type your password.</span></p>
    <button type="button" class="eid-lost-block" id="eid-lost-block" onclick="eidCardBlock(this)">Block my card</button>
  </div>

  <div class="eid-lost-panel" data-for="blocked">
    <div class="eid-lost-box eid-lost-done"><span class="eid-sec-ic"><?php echo EtelID_UI::icon( 'lock' ); ?></span><div><b>Your card is blocked</b><span>It no longer works for taps, payments or emergency info.</span></div></div>
    <p class="eid-lost-keep"><?php echo EtelID_UI::icon( 'shield-check' ); ?><span>Your Etel-ID and your apps keep working on your phone.</span></p>

    <h3 class="eid-lost-h">Tell us what happened</h3>
    <div class="eid-lost-reasons" role="radiogroup" aria-label="Tell us what happened">
      <?php foreach ( EtelID_Card_Block::reasons() as $l_k => $l_v ) : ?>
      <button type="button" class="eid-lost-chip<?php echo $l_k === $l_st['reason'] ? ' on' : ''; ?>" role="radio" aria-checked="<?php echo $l_k === $l_st['reason'] ? 'true' : 'false'; ?>" data-reason="<?php echo esc_attr( $l_k ); ?>" onclick="eidCardReason(this)"><?php echo esc_html( $l_v ); ?></button>
      <?php endforeach; ?>
    </div>

    <h3 class="eid-lost-h">Need a new card?</h3>
    <button type="button" class="eid-sec-go" id="eid-lost-order" onclick="eidCardOrder(this)">Order a new card</button>
    <p class="eid-lost-ok" id="eid-lost-ordered"><?php echo EtelID_UI::icon( 'check' ); ?><span>We got your request. Our team will contact you.</span></p>
  </div>

  <p class="eid-em-msg" id="eid-lost-msg" role="status"></p>
</section>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/portal-lost.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/portal-lost.js' ) ); ?>" defer></script>
