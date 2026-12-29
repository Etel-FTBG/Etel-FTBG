<?php
/**
 * Etel-ID admin Updater dialog (Premium v2, A2): upload a plugin ZIP or single files to deploy. Admin only.
 * Partial of templates/portal.php (included after admin.php). The code is public/js/portal-updater.js: same server calls as before
 * (etelid_portal_patch, etelid_portal_patch_multi) with the same upload nonce. Opened from the Admin tools page (openUpdaterModal).
 */
if ( ! defined( 'ABSPATH' ) ) exit;
if ( empty( $is_admin ) ) return;
?>
<div id="eid-updater-modal" class="eap-modal" data-nonce="<?php echo esc_attr( wp_create_nonce( 'etelid_patch_upload' ) ); ?>" data-ajax="<?php echo esc_url( admin_url( 'admin-ajax.php' ) ); ?>">
  <div class="eap-box eap-w-md">
    <div class="eap-head">
      <div><div class="eap-title">Updater</div><div class="eap-sub">Drop any ZIP. A manifest is optional and all files are found automatically.</div></div>
      <button type="button" class="eap-close" onclick="closeUpdaterModal()">&#10005;</button>
    </div>
    <div class="eap-body">

      <div class="eap-tabs" role="tablist">
        <button type="button" class="eap-tab active" id="upd-tab-zip" role="tab" onclick="updSwitchTab('zip')">ZIP patch</button>
        <button type="button" class="eap-tab" id="upd-tab-multi" role="tab" onclick="updSwitchTab('multi')">Multiple files</button>
      </div>

      <div id="upd-mode-zip">
        <div class="eap-drop" id="upd-drop" tabindex="0" role="button" onclick="document.getElementById('upd-file-input').click()" ondragover="event.preventDefault();this.classList.add('drag')" ondragleave="this.classList.remove('drag')" ondrop="updHandleDrop(event)">
          <div class="eap-drop-t">Drop the ZIP patch here, or tap to choose</div>
          <div class="eap-drop-s">Any ZIP. No manifest needed. All .php .css .js files are deployed.</div>
          <div class="eap-drop-f" id="upd-fname" hidden></div>
        </div>
        <input type="file" id="upd-file-input" accept=".zip" hidden onchange="updFileSelected(this)">

        <div class="eap-item eap-pad" id="upd-preview" hidden>
          <div class="eap-lbl">Files in ZIP</div>
          <div class="eap-mono eap-m" id="upd-preview-list"></div>
        </div>

        <div id="upd-progress" hidden>
          <div class="eap-prog-row"><span class="eap-m" id="upd-prog-lbl">Deploying...</span><span class="eap-m" id="upd-prog-pct">0%</span></div>
          <div class="eap-prog"><i id="upd-prog-bar"></i></div>
        </div>

        <div class="eap-msg" id="upd-result" role="status" hidden></div>
        <div class="eap-files" id="upd-files" hidden><div id="upd-files-list"></div></div>

        <div class="eap-actions">
          <button type="button" class="eap-btn-gold eap-grow" id="upd-apply-btn" onclick="updApply()" disabled>Deploy ZIP</button>
          <button type="button" class="eap-btn-ghost" onclick="updClear()">Clear</button>
        </div>
      </div>

      <div id="upd-mode-multi" hidden>
        <div class="eap-drop" id="updm-drop" tabindex="0" role="button" onclick="document.getElementById('updm-file-input').click()" ondragover="event.preventDefault();this.classList.add('drag')" ondragleave="this.classList.remove('drag')" ondrop="updmHandleDrop(event)">
          <div class="eap-drop-t">Drop one or more files, or tap to choose</div>
          <div class="eap-drop-s">No zipping needed. Set the destination path for each file below.</div>
        </div>
        <input type="file" id="updm-file-input" multiple hidden onchange="updmFilesSelected(this.files)">
        <div class="eap-list" id="updm-list"></div>
        <div class="eap-msg" id="updm-result" role="status" hidden></div>
        <div class="eap-actions">
          <button type="button" class="eap-btn-gold eap-grow" id="updm-apply-btn" onclick="updmApply()" disabled>Deploy files</button>
          <button type="button" class="eap-btn-ghost" onclick="updmClear()">Clear</button>
        </div>
      </div>

      <div class="eap-foot eap-bt">
        <span class="eap-m">Original files are backed up before they are replaced</span>
        <a class="eap-link" href="<?php echo esc_url( admin_url( 'admin.php?page=etel-id-updater' ) ); ?>" target="_blank" rel="noopener">Full history</a>
      </div>
    </div>
  </div>
</div>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/portal-updater.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/portal-updater.js' ) ); ?>" defer></script>
