<?php
/**
 * Etel-ID admin Fayda Quick Register dialog (Premium v2, A2): photograph the Fayda ID, review the fields, create the Etel-ID. Admin only.
 * Partial of templates/portal.php. The code is public/js/portal-fayda.js: same server calls and fields as before. The text is read
 * from the photos in the browser (Tesseract, our own copy); nothing is uploaded while scanning.
 */
if ( ! defined( 'ABSPATH' ) ) exit;
if ( empty( $is_admin ) ) return;
?>
<div id="eid-fayda-modal" class="eap-modal" data-nonce="<?php echo esc_attr( $fayda_nonce ); ?>" data-ajax="<?php echo esc_url( $ajax ); ?>" data-ocr="<?php echo esc_url( ETELID_URL . 'public/vendor/tesseract.min.js' ); ?>">
  <div class="eap-box eap-w-md">
    <div class="eap-head">
      <div><div class="eap-title">Fayda Quick Register</div><div class="eap-sub">Photograph the Fayda ID, review, send credentials. All from here.</div></div>
      <button type="button" class="eap-close" onclick="closeFaydaModal()">&#10005;</button>
    </div>
    <div class="eap-body">

      <p class="eap-msg">Reads text from the photos in your browser only. Nothing is uploaded during scanning. This is fast admin-assisted intake, not a government verification. Check the fields before submitting.</p>

      <div id="pf-step1">
        <div class="eap-step">1. Capture the Fayda ID</div>
        <div class="eap-grid2">
          <div class="eap-field">
            <label>Front of card</label>
            <button type="button" class="fayda-shot-box" id="pf-front-box" data-side="front"><span>Tap to capture or upload the front</span></button>
            <input type="file" id="pf-front-file" accept="image/*" capture="environment" hidden>
          </div>
          <div class="eap-field">
            <label>Back of card</label>
            <button type="button" class="fayda-shot-box" id="pf-back-box" data-side="back"><span>Tap to capture or upload the back (FIN &amp; address side)</span></button>
            <input type="file" id="pf-back-file" accept="image/*" capture="environment" hidden>
          </div>
        </div>
        <div class="eap-actions">
          <button type="button" class="eap-btn-ghost" id="pf-extract-btn" disabled>Extract info from photos</button>
          <span class="eap-g" id="pf-extract-status" role="status"></span>
        </div>
      </div>

      <form id="pf-form" class="eap-formgap">
        <input type="hidden" id="pf_fayda_front_image">
        <input type="hidden" id="pf_fayda_back_image">
        <input type="hidden" id="pf_fayda_ocr_raw">

        <div class="eap-step">2. Review &amp; Confirm</div>
        <div class="eap-grid2">

          <div class="pf-section">Detected Identity</div>
          <div class="pf-field"><label>Full Name (Latin) *</label><input type="text" id="pf_full_name" required placeholder="Auto-filled from photo"></div>
          <div class="pf-field"><label>Full Name (Amharic)</label><input type="text" id="pf_full_name_am" placeholder="ሙሉ ስም"></div>
          <div class="pf-field"><label>Date of Birth *</label><input type="date" id="pf_dob" required></div>
          <div class="pf-field"><label>Sex</label>
            <select id="pf_sex"><option value="Male">Male | ወንድ</option><option value="Female">Female | ሴት</option><option value="Other">Other</option></select>
          </div>
          <div class="pf-field"><label>Nationality</label><input type="text" id="pf_nationality" value="Ethiopian"></div>
          <div class="pf-field"><label>Fayda FIN</label><input type="text" id="pf_fayda_fin" placeholder="12-digit number from card / QR"></div>

          <div class="pf-section">Address</div>
          <div class="pf-field"><label>Region</label>
            <select id="pf_region"><option value="">— Select Region —</option>
              <?php foreach ($fayda_regions as $r): ?><option value="<?php echo esc_attr($r); ?>"><?php echo esc_html($r); ?></option><?php endforeach; ?>
            </select>
          </div>
          <div class="pf-field"><label>Zone / City</label><input type="text" id="pf_zone"></div>
          <div class="pf-field"><label>Woreda / Sub-city</label><input type="text" id="pf_woreda"></div>

          <div class="pf-section">Contact &amp; Company</div>
          <div class="pf-field"><label>Phone *</label><input type="tel" id="pf_phone" required placeholder="09xx xxx xxx"></div>
          <div class="pf-field"><label>Email</label><input type="email" id="pf_email"></div>
          <div class="pf-field"><label>Primary Company</label>
            <select id="pf_primary_company_slug">
              <?php foreach ($fayda_companies as $slug => $co): ?><option value="<?php echo esc_attr($slug); ?>"<?php selected($slug,'etel-pay'); ?>><?php echo esc_html($co['name']); ?> (<?php echo esc_html($co['code']); ?>)</option><?php endforeach; ?>
            </select>
          </div>
          <div class="pf-field"><label>Role</label><input type="text" id="pf_role" value="Member"></div>

          <div class="pf-section">Deliver Credentials Via</div>
          <div class="pf-radios">
            <label><input type="radio" name="pf_notify_channel" value="auto" checked> Auto</label>
            <label><input type="radio" name="pf_notify_channel" value="whatsapp"> WhatsApp only</label>
            <label><input type="radio" name="pf_notify_channel" value="telegram"> Telegram only</label>
          </div>
        </div>

        <button type="submit" class="eap-btn-gold eap-wfull" id="pf-submit-btn">Create Etel-ID &amp; Send Password</button>
      </form>

      <div class="eap-msg" id="pf-result" role="status" hidden></div>
    </div>
  </div>
</div>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/portal-fayda.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/portal-fayda.js' ) ); ?>" defer></script>
