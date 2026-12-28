<?php
/**
 * Etel-ID - Inline Verify / Lookup Widget (Premium v2)
 *
 * @package    Etel-ID Premium
 * @version    2.0.0
 * @author     Etel Group
 * @since      2.0.0
 *
 * Inline ID lookup widget used by [etelid_verify] shortcode.
 * Accepts Etel-ID or 16-digit card number via GET param eid_q (never the National ID / FIN).
 * Shows member summary + link to full verify page on match.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

$query  = isset($_GET['eid_q']) ? sanitize_text_field(wp_unslash($_GET['eid_q'])) : '';
$member = null;
if ($query) {
    $member = EtelID_DB::get_by_etel_id($query);
    if (!$member) $member = EtelID_DB::get_by_card($query);
    if ($member) {
        EtelID_DB::increment_scan($member->id);
        EtelID_DB::log($member->id, $member->etel_id, 'verified', 'Shortcode lookup');
    }
}
?>

<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-fonts.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-fonts.css' ) ); ?>">
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-vform.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-vform.css' ) ); ?>">
<div class="eid-vf">
  <h2 class="eid-vf-h">Verify an Etel-ID</h2>
  <p class="eid-vf-p">Enter an Etel-ID number or 16-digit card number to verify its authenticity</p>
  <form method="get" action="" class="eid-vf-form">
    <label class="eid-vf-label" for="eid-vf-q">Etel-ID / Card Number</label>
    <div class="eid-vf-row">
      <input type="text" id="eid-vf-q" name="eid_q" value="<?php echo esc_attr( $query ); ?>" class="eid-vf-input" placeholder="EG-2025-00001" autocomplete="off">
      <button type="submit" class="eid-vf-btn"><?php echo EtelID_UI::icon( 'search' ); ?> Verify</button>
    </div>
  </form>

<?php if ( $query && ! $member ) : ?>
  <div class="eid-vf-note eid-vf-err" role="alert"><?php echo EtelID_UI::icon( 'x' ); ?><span>No Etel-ID found matching <strong><?php echo esc_html( $query ); ?></strong></span></div>

<?php elseif ( $member ) : ?>
<?php if ( $member->status === 'active' ) : ?>
  <div class="eid-vf-note eid-vf-ok" role="status"><?php echo EtelID_UI::icon( 'shield-check' ); ?><span>Verified &mdash; Valid Etel-ID &middot; &#x1270;&#x1228;&#x130B;&#x130D;&#x1327;&#x120D;</span></div>
<?php elseif ( $member->status === 'suspended' ) : ?>
  <div class="eid-vf-note eid-vf-warn" role="status"><?php echo EtelID_UI::icon( 'alert' ); ?><span>This ID is currently <strong>suspended</strong>.</span></div>
<?php else : ?>
  <div class="eid-vf-note eid-vf-err" role="status"><?php echo EtelID_UI::icon( 'x' ); ?><span>This ID has been <strong>revoked</strong>.</span></div>
<?php endif; ?>
  <dl class="eid-vf-grid">
<?php
    $rows = array(
      array( 'Etel-ID', $member->etel_id ),
      array( 'Name',    $member->full_name ),
      array( 'Company', $member->primary_company ),
      array( 'Expires', $member->expiry_date ),
    );
    foreach ( $rows as $r ) : ?>
    <div class="eid-vf-cell"><dt><?php echo esc_html( $r[0] ); ?></dt><dd><?php echo esc_html( $r[1] ); ?></dd></div>
<?php endforeach; ?>
  </dl>
  <a href="<?php echo esc_url( EtelID_QR::verify_url( $member->etel_id ) ); ?>" class="eid-vf-btn eid-vf-link"><?php echo EtelID_UI::icon( 'right' ); ?> Open verification page</a>
<?php endif; ?>
</div>
