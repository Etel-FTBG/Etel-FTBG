<?php
/**
 * Etel-ID Profile (Premium v2): your details and, for each one, WHO CAN SEE IT TODAY.
 * Partial of templates/portal.php, shown with #profile. READ ONLY: it saves nothing and changes nothing about
 * what the public page, the NFC pages or the ETEL apps show (the table is EtelID_Privacy, checked by a test).
 * Phone, email and FIN are shown partly hidden; the member's own birth date is shown in full.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

$p_lvl   = isset( $member->kyc_level ) ? max( 0, min( 2, (int) $member->kyc_level ) ) : 0;
$p_emg   = class_exists( 'EtelID_NFC_Emergency' ) && EtelID_NFC_Emergency::public_view( (int) $member->id ) !== null;
$p_dob   = ! empty( $member->dob ) ? date( 'd M Y', strtotime( $member->dob ) ) : '';
if ( $p_dob !== '' && ! empty( $member->dob_eth ) ) $p_dob .= ' / ' . $member->dob_eth . ' E.C.';
$p_place = trim( ( isset( $member->region ) ? $member->region : '' ) . ( ! empty( $member->zone ) ? ', ' . $member->zone : '' ), ', ' );
$p_co    = EtelID_Labels::company( '', isset( $member->primary_company ) ? $member->primary_company : '' );
$p_role  = ! empty( $member->role ) ? EtelID_Labels::role( $member->role ) : '';
$p_vals  = array(
    'name'        => $member->full_name . ( ! empty( $member->full_name_am ) ? ' / ' . $member->full_name_am : '' ),
    'photo'       => ! empty( $member->photo_url ) ? 'On file' : 'Not set',
    'etel_id'     => $member->etel_id,
    'phone'       => ! empty( $member->phone ) ? EtelID_Labels::mask_phone( $member->phone ) : 'Not set',
    'email'       => ! empty( $member->email ) ? EtelID_Privacy::mask_email( $member->email ) : 'Not set',
    'dob'         => $p_dob !== '' ? $p_dob : 'Not set',
    'sex'         => ! empty( $member->sex ) ? $member->sex : 'Not set',
    'nationality' => ! empty( $member->nationality ) ? $member->nationality : 'Not set',
    'region'      => $p_place !== '' ? $p_place : 'Not set',
    'fin'         => ! empty( $member->fin ) ? EtelID_Privacy::mask_tail( $member->fin, 4 ) : 'Not set',
    'blood'       => ! empty( $member->blood_type ) ? $member->blood_type : 'Not set',
    'company'     => trim( $p_co . ( $p_role !== '' ? ' - ' . $p_role : '' ) ) !== '' ? trim( $p_co . ( $p_role !== '' ? ' - ' . $p_role : '' ) ) : 'Not set',
    'emergency'   => $p_emg ? 'On' : 'Off',
);
$p_icons = array( 'name' => 'user', 'photo' => 'camera', 'etel_id' => 'idcard', 'phone' => 'phone', 'email' => 'mail', 'dob' => 'calendar', 'sex' => 'user', 'nationality' => 'globe', 'region' => 'pin', 'fin' => 'idcard', 'blood' => 'sos', 'company' => 'store', 'emergency' => 'sos' );
?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-profile.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-profile.css' ) ); ?>">
<section class="eid-profile-view" id="eid-profile-view">

  <header class="eid-pf-hd">
    <span class="eid-home-av eid-pf-av"><?php if ( ! empty( $member->photo_url ) ) : ?><img src="<?php echo esc_url( $member->photo_url ); ?>" alt=""><?php else : echo esc_html( $init ); endif; ?></span>
    <b data-no-i18n="1"><?php echo esc_html( $member->full_name ); ?></b>
    <?php if ( ! empty( $member->full_name_am ) ) : ?><span class="eid-pf-am" data-no-i18n="1"><?php echo esc_html( $member->full_name_am ); ?></span><?php endif; ?>
    <span class="eid-pf-id"><span data-no-i18n="1"><?php echo esc_html( $member->etel_id ); ?></span> &middot; <span>Verify level <?php echo (int) $p_lvl; ?> of 2</span></span>
    <span class="eid-pf-bar"><i style="width:<?php echo (int) ( $p_lvl * 50 ); ?>%"></i></span>
  </header>

  <?php if ( $p_lvl < 2 ) : ?>
  <div class="eid-pf-next">
    <span class="eid-pf-next-ic"><?php echo EtelID_UI::icon( 'idcard' ); ?></span>
    <div><b>Finish your verification</b><span>Face photo and a few details unlock ETEL Pay.</span></div>
    <a class="eid-btn-gold" href="<?php echo esc_url( home_url( '/verify-pass2/' ) ); ?>">Verify now</a>
  </div>
  <?php endif; ?>

  <div class="eid-pf-card">
    <?php foreach ( EtelID_Privacy::rows() as $r ) : ?>
    <div class="eid-pf-row" data-key="<?php echo esc_attr( $r['key'] ); ?>">
      <div class="eid-pf-main">
        <span class="eid-sec-ic eid-pf-ic"><?php echo EtelID_UI::icon( isset( $p_icons[ $r['key'] ] ) ? $p_icons[ $r['key'] ] : 'user' ); ?></span>
        <span class="eid-pf-txt"><span class="eid-pf-lbl"><?php echo esc_html( $r['label'] ); ?></span>
        <b<?php echo $r['key'] === 'emergency' ? '' : ' data-no-i18n="1"'; ?>><?php echo esc_html( $p_vals[ $r['key'] ] ); ?></b></span>
      </div>
      <div class="eid-pf-seen">
        <?php foreach ( EtelID_Privacy::chips( $r ) as $c ) : ?><span class="eid-chip eid-chip-<?php echo esc_attr( $c[0] ); ?>"><?php echo esc_html( $c[1] ); ?></span><?php endforeach; ?>
      </div>
      <?php if ( $r['key'] === 'emergency' ) : ?><button type="button" class="eid-pf-edit" onclick="return eidView('emergency')">Manage</button><?php endif; ?>
    </div>
    <?php endforeach; ?>
  </div>

  <details class="eid-pf-legend">
    <summary>Who can see what?</summary>
    <p><b>Public page</b> <span>Anyone who scans your QR or opens your verify link.</span></p>
    <p><b>ETEL apps</b> <span>ETEL Pay, Delivery, Ride and the other ETEL apps, through the secure service.</span></p>
    <p><b>NFC tap</b> <span>A signed-in Etel-ID member who taps your NFC card and types their own password.</span></p>
    <p><b>Emergency only</b> <span>Shown only if you switch emergency info on.</span></p>
    <p><b>Only you</b> <span>Not shown anywhere else.</span></p>
  </details>

  <section class="eid-a2">
    <h3>Add to Home Screen</h3>
    <div id="p-a2hs-body" data-icon192="<?php echo esc_url( ETELID_URL . 'public/images/etelid-icon-192.png?v=3' ); ?>" data-icon512="<?php echo esc_url( ETELID_URL . 'public/images/etelid-icon-512.png?v=3' ); ?>"><p>Loading...</p></div>
  </section>

  <div class="eid-tg" id="eid-tg">
    <div class="eid-tg-top">
      <span class="eid-sec-ic"><?php echo EtelID_UI::icon( 'message' ); ?></span>
      <div class="eid-sec-tx"><b>Telegram</b><span id="eid-tg-state"><?php echo empty( $member->tg_chat_id ) ? 'Not linked. Link it to get alerts in Telegram.' : 'Linked'; ?></span></div>
    </div>
    <button type="button" class="eid-tg-btn" id="eid-tg-btn" data-linked="<?php echo empty( $member->tg_chat_id ) ? '0' : '1'; ?>"><?php echo empty( $member->tg_chat_id ) ? 'Link Telegram' : 'Link again'; ?></button>
    <p class="eid-tg-msg" id="eid-tg-msg" role="status"></p>
  </div>

  <a class="eid-sec-go" href="<?php echo esc_url( home_url( '/profile/' ) ); ?>">Edit my details</a>

</section>
