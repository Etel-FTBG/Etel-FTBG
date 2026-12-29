<?php
/**
 * Etel-ID admin Diagnostics dialog (Premium v2, A2): checks that the portal, database, SSO, Telegram link, barcode and REST work. Admin only.
 * Partial of templates/portal.php. The code is public/js/portal-diag.js (same checks and the same server calls as before).
 * The values the checks need are handed over as data attributes (nothing secret: the service key is NOT in the browser).
 */
if ( ! defined( 'ABSPATH' ) ) exit;
if ( empty( $is_admin ) ) return;
?>
<div id="eid-diag-modal" class="eap-modal"
  data-nonce="<?php echo esc_attr( $nonce ); ?>" data-ajax="<?php echo esc_url( $ajax ); ?>"
  data-rest="<?php echo esc_url( rest_url( 'etelid/v1' ) ); ?>" data-wp-rest="<?php echo esc_url( rest_url( 'wp/v2' ) ); ?>"
  data-tg="<?php echo ! empty( $member->tg_chat_id ) ? '1' : '0'; ?>" data-tg-user="<?php echo esc_attr( isset( $member->tg_username ) ? $member->tg_username : '' ); ?>"
  data-phone="<?php echo esc_attr( $member->phone ); ?>" data-barcode="<?php echo class_exists( 'EtelID_Barcode' ) ? '1' : '0'; ?>"
  data-ver="<?php echo esc_attr( ETELID_VERSION ); ?>" data-who="<?php echo esc_attr( $member->full_name . ' - ' . $member->etel_id ); ?>">
  <div class="eap-box eap-w-md">
    <div class="eap-head">
      <div><div class="eap-title">Diagnostics</div><div class="eap-sub" id="eid-diag-sub">Etel-ID <span id="eid-diag-ver"></span> - checking...</div></div>
      <button type="button" class="eap-close" onclick="closeEidDiag()">&#10005;</button>
    </div>
    <div class="eap-body">
      <div class="eap-stats">
        <div class="eid-dstat" id="eds-api"><b class="eid-dstat-n">-</b><span class="eid-dstat-l">API</span></div>
        <div class="eid-dstat" id="eds-db"><b class="eid-dstat-n">-</b><span class="eid-dstat-l">DB</span></div>
        <div class="eid-dstat" id="eds-sso"><b class="eid-dstat-n">-</b><span class="eid-dstat-l">SSO</span></div>
        <div class="eid-dstat" id="eds-tg"><b class="eid-dstat-n">-</b><span class="eid-dstat-l">Telegram</span></div>
        <div class="eid-dstat" id="eds-ms"><b class="eid-dstat-n">-</b><span class="eid-dstat-l">Latency</span></div>
      </div>
      <div class="eap-actions">
        <button type="button" class="eap-btn-gold" onclick="eidDiagAll()">Run all</button>
        <button type="button" class="eap-btn-ghost" onclick="eidDiagPing()">Ping</button>
        <button type="button" class="eap-btn-ghost" onclick="eidDiagDB()">DB</button>
        <button type="button" class="eap-btn-ghost" onclick="eidDiagSSO()">SSO</button>
        <button type="button" class="eap-btn-ghost" onclick="eidDiagTG()">Telegram</button>
        <button type="button" class="eap-btn-ghost" onclick="eidDiagBarcode()">Barcode</button>
        <button type="button" class="eap-btn-ghost" onclick="eidDiagREST()">REST API</button>
        <button type="button" class="eap-btn-danger" onclick="eidDiagClear()">Clear</button>
      </div>
      <div class="eap-console" id="eid-diag-con" role="log" aria-live="polite"></div>
    </div>
  </div>
</div>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/portal-diag.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/portal-diag.js' ) ); ?>" defer></script>
