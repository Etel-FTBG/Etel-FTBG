<?php
/**
 * Etel-ID Emergency info (Premium v2). Partial of templates/portal.php, shown with #emergency.
 * OFF until the member switches it on. Each field has its own switch; a field that is switched off (or left empty)
 * is never shown. Someone who taps the NFC card can press "Emergency info" WITHOUT signing in and sees only what is on here.
 * Saves through the existing ajax action etelid_nfc_emerg_save (signed-in owner + nonce).
 */
if ( ! defined( 'ABSPATH' ) ) exit;

$e_v = EtelID_NFC_Emergency::get( (int) $member->id );
$e_sw = function ( $id, $on, $label ) {
    return '<label class="eid-sw"><input type="checkbox" id="' . esc_attr( $id ) . '"' . ( $on ? ' checked' : '' ) . ' role="switch" aria-label="' . esc_attr( $label ) . '"><span aria-hidden="true"></span></label>';
};
?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-emerg.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-emerg.css' ) ); ?>">
<section class="eid-emerg-view" id="eid-emerg-view" data-ajax="<?php echo esc_url( $ajax ); ?>" data-nonce="<?php echo esc_attr( $nonce ); ?>">

  <header class="eid-mc-hd">
    <button type="button" class="eid-mc-back" onclick="return eidView('profile')" aria-label="Back"><?php echo EtelID_UI::icon( 'left' ); ?></button>
    <div><b>Emergency info</b><span>Shown when someone taps your card</span></div>
  </header>

  <p class="eid-em-note"><?php echo EtelID_UI::icon( 'alert' ); ?><span>If you are hurt, a first responder can tap your NFC card and see only what you switch on here. It is off until you turn it on.</span></p>

  <div class="eid-em-card">
    <div class="eid-em-row">
      <span class="eid-sec-ic"><?php echo EtelID_UI::icon( 'sos' ); ?></span>
      <span class="eid-sec-tx"><b>Show emergency info</b><span>On the NFC tap page, no sign-in needed</span></span>
      <?php echo $e_sw( 'em-on', ! empty( $e_v['on'] ), 'Show emergency info' ); ?>
    </div>
    <div class="eid-em-row eid-em-col">
      <div class="eid-em-head"><span class="eid-sec-tx"><b>Blood type</b></span><?php echo $e_sw( 'em-show-blood', ! empty( $e_v['show_blood'] ), 'Show blood type' ); ?></div>
      <select id="em-blood" class="eid-em-in"><option value="">Not set</option><?php foreach ( EtelID_NFC_Emergency::blood_types() as $bt ) : ?><option value="<?php echo esc_attr( $bt ); ?>"<?php echo $e_v['blood'] === $bt ? ' selected' : ''; ?>><?php echo esc_html( $bt ); ?></option><?php endforeach; ?></select>
    </div>
    <div class="eid-em-row eid-em-col">
      <div class="eid-em-head"><span class="eid-sec-tx"><b>Allergies and conditions</b></span><?php echo $e_sw( 'em-show-notes', ! empty( $e_v['show_notes'] ), 'Show allergies and conditions' ); ?></div>
      <textarea id="em-notes" class="eid-em-in" maxlength="200" rows="2" placeholder="For example: allergic to penicillin"><?php echo esc_html( $e_v['notes'] ); ?></textarea>
    </div>
    <div class="eid-em-row eid-em-col">
      <div class="eid-em-head"><span class="eid-sec-tx"><b>Emergency contact</b></span><?php echo $e_sw( 'em-show-contact', ! empty( $e_v['show_contact'] ), 'Show emergency contact' ); ?></div>
      <input type="text" id="em-cname" class="eid-em-in" maxlength="60" placeholder="Name (for example Abel, father)" value="<?php echo esc_attr( $e_v['c_name'] ); ?>">
      <input type="tel" id="em-cphone" class="eid-em-in" maxlength="20" placeholder="Phone" value="<?php echo esc_attr( $e_v['c_phone'] ); ?>">
    </div>
  </div>

  <p class="eid-em-msg" id="em-msg" role="status"></p>
  <button type="button" class="eid-sec-go" id="em-save" onclick="eidEmergSave(this)">Save</button>
</section>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/portal-emerg.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/portal-emerg.js' ) ); ?>" defer></script>
