<?php
/**
 * Etel-ID admin "Amharic words" editor: the Super Admin (a native speaker) corrects any Amharic word of Etel-ID, with no developer.
 * Partial of templates/portal.php. The code is public/js/portal-amharic.js; the server side is includes/class-etelid-am-fix.php.
 * A correction is saved as one setting and loaded after the built dictionary on every page, so it wins at once.
 */
if ( ! defined( 'ABSPATH' ) ) exit;
if ( empty( $is_admin ) ) return;
?>
<div id="eid-am-modal" class="eap-modal">
  <div class="eap-box eap-w-lg">
    <div class="eap-head">
      <div><div class="eap-title">Amharic words</div><div class="eap-sub">Fix any Amharic word. The change shows for every member as soon as the page is opened again.</div></div>
      <button type="button" class="eap-close" onclick="closeAmharicModal()">&#10005;</button>
    </div>
    <div class="eap-body">
      <details class="eap-amhelp">
        <summary>How to use this</summary>
        <ol>
          <li>Type part of a word in Search (English or Amharic).</li>
          <li>Change the Amharic in the box, then tap Save. The row says "Corrected by you".</li>
          <li>Open the page in Amharic. The new word shows for every member.</li>
          <li>"Back to the built word" removes your correction.</li>
        </ol>
        <p>Keep marks like {n} or {t} exactly as in the English. Plain text only. If a word does not change on the page, reload it. Tap "Copy my corrections" now and then and send them to the developer, so the fixes are also kept in the code.</p>
      </details>
      <div class="eap-amtools">
        <div class="eap-field"><label for="eid-am-q">Search (English or Amharic)</label><input type="search" id="eid-am-q" class="eap-input" autocomplete="off"></div>
        <div class="eap-field"><label for="eid-am-group">Which words</label>
          <select id="eid-am-group" class="eap-input"><option value="etelid">Etel-ID words</option><option value="all">All words (also Delivery words)</option></select></div>
        <div class="eap-field"><label for="eid-am-show">Show</label>
          <select id="eid-am-show" class="eap-input"><option value="all">All</option><option value="edited">Only my corrections</option></select></div>
      </div>
      <p class="eap-m" id="eid-am-count" role="status"></p>
      <div class="eap-amrows" id="eid-am-rows"></div>
      <div class="eap-actions" id="eid-am-pager" hidden>
        <button type="button" class="eap-btn-ghost" id="eid-am-prev">Previous</button>
        <span class="eap-m" id="eid-am-pg"></span>
        <button type="button" class="eap-btn-ghost" id="eid-am-next">Next</button>
      </div>
      <div class="eap-foot eap-bt">
        <span class="eap-m">Corrections are kept safely. A developer can add them to the built list later.</span>
        <button type="button" class="eap-btn-ghost" id="eid-am-export">Copy my corrections</button>
      </div>
      <p class="eap-msg" id="eid-am-msg" role="status" hidden></p>
    </div>
  </div>
</div>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/portal-amharic.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/portal-amharic.js' ) ); ?>" defer></script>
