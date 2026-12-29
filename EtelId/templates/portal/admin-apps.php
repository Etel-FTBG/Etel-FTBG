<?php
/**
 * Etel-ID admin "Apps coming soon" dialog: the admin ticks the ETEL apps that should look "coming soon" on the members' Home page.
 * Partial of templates/portal.php. Super Admin only (the actions are not in the staff capability map). The code is
 * public/js/portal-apps-soon.js; it saves the option etelid_apps_soon, which templates/portal/home.php already reads.
 */
if ( ! defined( 'ABSPATH' ) ) exit;
if ( empty( $is_admin ) ) return;
?>
<div id="eid-apps-modal" class="eap-modal">
  <div class="eap-box eap-w-sm">
    <div class="eap-head">
      <div><div class="eap-title">Apps coming soon</div><div class="eap-sub">Tick the apps that are not ready yet. Members see them dimmed with "Soon" and cannot open them.</div></div>
      <button type="button" class="eap-close" onclick="closeAppsSoonModal()">&#10005;</button>
    </div>
    <div class="eap-body">
      <div class="eap-checks" id="eid-apps-list" role="group" aria-label="Apps shown as coming soon"><p class="eap-m">Loading...</p></div>
      <div class="eap-msg" id="eid-apps-msg" role="status" hidden></div>
      <div class="eap-actions">
        <button type="button" class="eap-btn-gold eap-grow" id="eid-apps-save" onclick="saveAppsSoon()">Save</button>
        <button type="button" class="eap-btn-ghost" onclick="closeAppsSoonModal()">Close</button>
      </div>
    </div>
  </div>
</div>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/portal-apps-soon.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/portal-apps-soon.js' ) ); ?>" defer></script>
