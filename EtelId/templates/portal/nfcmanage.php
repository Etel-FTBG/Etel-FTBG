<?php
/**
 * Etel-ID "My NFC card" manager (Premium v2, M2 part 2): status, today, daily tap-to-pay limit, freeze / unfreeze, recent activity.
 * Partial of templates/portal.php, shown with #nfc. Same server calls as the old gold "My NFC Card" panel
 * (etelid_nfc_owner_state / _limit / _freeze). The page is filled by public/js/portal-nfcmanage.js (text only, no HTML from the server).
 */
if ( ! defined( 'ABSPATH' ) ) exit;
?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-nfcmanage.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-nfcmanage.css' ) ); ?>">
<section class="eid-nfcm-view" id="eid-nfcm-view">

  <header class="eid-mc-hd">
    <button type="button" class="eid-mc-back" onclick="return eidView('card')" aria-label="Back"><?php echo EtelID_UI::icon( 'left' ); ?></button>
    <div><b>My NFC card</b><span>Freeze it, set a limit, see what happened</span></div>
  </header>

  <p class="eid-nm-state" id="eid-nm-state" role="status">Loading...</p>

  <div id="eid-nm-body" hidden>
    <div class="eid-nm-card">
      <div class="eid-nm-top"><span class="eid-pill" id="eid-nm-pill">Active</span><span class="eid-nm-taps" id="eid-nm-taps"></span></div>
      <p class="eid-nm-hint" id="eid-nm-hint"></p>
      <div class="eid-nm-pw" id="eid-nm-pwrow" hidden>
        <label class="eid-nm-lbl" for="eid-nm-pw">Your password, to unfreeze the card</label>
        <input type="password" id="eid-nm-pw" autocomplete="current-password">
      </div>
      <button type="button" class="eid-nm-freeze" id="p-nfc-freeze">Freeze my card</button>
      <p class="eid-nm-msg" id="eid-nm-msg" role="status"></p>
    </div>

    <div class="eid-sec-h"><b>Today</b></div>
    <div class="eid-nm-tiles">
      <div><b id="eid-nm-t-taps">0</b><span>Taps</span></div>
      <div><b id="eid-nm-t-serv">0</b><span>Services</span></div>
      <div><b id="eid-nm-t-recv">0</b><span>Received (ETB)</span></div>
      <div><b id="eid-nm-t-paid">0</b><span>Paid (ETB)</span></div>
    </div>

    <div class="eid-sec-h"><b>Daily tap-to-pay limit</b></div>
    <div class="eid-nm-card">
      <p class="eid-nm-hint" id="eid-nm-lim-txt"></p>
      <label class="eid-nm-lbl" for="p-nfc-limit">ETB per day (0 = no limit)</label>
      <div class="eid-nm-limrow">
        <input type="number" id="p-nfc-limit" min="0" step="1" inputmode="decimal">
        <button type="button" class="eid-nm-save" id="p-nfc-limit-save">Save</button>
      </div>
      <p class="eid-nm-msg" id="eid-nm-lim-msg" role="status"></p>
    </div>

    <div class="eid-sec-h"><b>Recent activity</b></div>
    <div class="eid-nm-card" id="eid-nm-events"></div>
    <p class="eid-nm-hint eid-nm-none" id="eid-nm-none" hidden>Nothing yet. Taps and payments on your card will show here.</p>
  </div>

  <div class="eid-nm-icons" id="eid-nm-icons" hidden>
    <span data-k="tap"><?php echo EtelID_UI::icon( 'idcard' ); ?></span>
    <span data-k="service"><?php echo EtelID_UI::icon( 'check' ); ?></span>
    <span data-k="received"><?php echo EtelID_UI::icon( 'download' ); ?></span>
    <span data-k="paid"><?php echo EtelID_UI::icon( 'upload' ); ?></span>
    <span data-k="blocked"><?php echo EtelID_UI::icon( 'alert' ); ?></span>
    <span data-k="freeze"><?php echo EtelID_UI::icon( 'lock' ); ?></span>
    <span data-k="limit"><?php echo EtelID_UI::icon( 'clock' ); ?></span>
    <span data-k="emergency"><?php echo EtelID_UI::icon( 'sos' ); ?></span>
    <span data-k="other"><?php echo EtelID_UI::icon( 'dot' ); ?></span>
  </div>

</section>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/portal-nfcmanage.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/portal-nfcmanage.js' ) ); ?>" defer></script>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/portal-a2hs.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/portal-a2hs.js' ) ); ?>" defer></script>
