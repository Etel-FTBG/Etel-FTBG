<?php
/**
 * Etel-ID member security sheets (Premium v2, M1): change password, two-step sign-in, Face / fingerprint.
 * Partial of templates/portal.php. Opened from the Security and Home pages (eidChangePw, openTwoFaModal, openBioRegisterModal).
 * Same server calls as the old gold modals; the code is in public/js/portal-secflows.js.
 */
if ( ! defined( 'ABSPATH' ) ) exit;
?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-sheet.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-sheet.css' ) ); ?>">
<div id="eid-sheets" data-ajax="<?php echo esc_url( $ajax ); ?>" data-nonce="<?php echo esc_attr( $nonce ); ?>">

  <div class="eid-sheet" id="eid-sh-pw" role="dialog" aria-modal="true" aria-labelledby="eid-sh-pw-t" hidden>
    <div class="eid-sheet-bk" data-close></div>
    <div class="eid-sheet-box">
      <header class="eid-sheet-hd"><div><h2 id="eid-sh-pw-t">Change password</h2><p>Use at least 6 characters</p></div><button type="button" class="eid-sheet-x" aria-label="Close" data-close><?php echo EtelID_UI::icon( 'x' ); ?></button></header>
      <div class="eid-sh-f"><label for="pw-old">Current password</label><div class="eid-sh-in eid-sh-pw"><input type="password" id="pw-old" autocomplete="current-password"><button type="button" class="eid-sh-eye" data-eye="pw-old" aria-label="Show or hide password"><?php echo EtelID_UI::icon( 'eye' ); ?></button></div></div>
      <div class="eid-sh-f"><label for="pw-new">New password</label><div class="eid-sh-in eid-sh-pw"><input type="password" id="pw-new" autocomplete="new-password"><button type="button" class="eid-sh-eye" data-eye="pw-new" aria-label="Show or hide password"><?php echo EtelID_UI::icon( 'eye' ); ?></button></div></div>
      <div class="eid-sh-f"><label for="pw-cfm">Repeat new password</label><div class="eid-sh-in eid-sh-pw"><input type="password" id="pw-cfm" autocomplete="new-password"><button type="button" class="eid-sh-eye" data-eye="pw-cfm" aria-label="Show or hide password"><?php echo EtelID_UI::icon( 'eye' ); ?></button></div></div>
      <p class="eid-sh-msg" id="eid-sh-pw-msg" role="status"></p>
      <button type="button" class="eid-sheet-go" id="eid-sh-pw-go"><?php echo EtelID_UI::icon( 'lock' ); ?><span id="eid-sh-pw-lbl">Update password</span></button>
    </div>
  </div>

  <div class="eid-sheet" id="eid-sh-2fa" role="dialog" aria-modal="true" aria-labelledby="eid-sh-2fa-t" hidden>
    <div class="eid-sheet-bk" data-close></div>
    <div class="eid-sheet-box">
      <header class="eid-sheet-hd"><div><h2 id="eid-sh-2fa-t">Two-step sign-in</h2><p>A code from your phone, on top of your password</p></div><button type="button" class="eid-sheet-x" aria-label="Close" data-close><?php echo EtelID_UI::icon( 'x' ); ?></button></header>
      <p class="eid-sh-msg" id="eid-sh-2fa-msg" role="status"></p>

      <div class="eid-sh-panel" id="sh-2fa-off" hidden>
        <p class="eid-sh-p">Turn this on and signing in needs your password AND a 6-digit code from an authenticator app (Google Authenticator, Microsoft Authenticator, Authy). Even if someone learns your password, they cannot get in.</p>
        <div class="eid-sh-f"><label for="sh-2fa-pw">Your current password</label><div class="eid-sh-in eid-sh-pw"><input type="password" id="sh-2fa-pw" autocomplete="current-password"><button type="button" class="eid-sh-eye" data-eye="sh-2fa-pw" aria-label="Show or hide password"><?php echo EtelID_UI::icon( 'eye' ); ?></button></div></div>
        <button type="button" class="eid-sheet-go" id="sh-2fa-begin">Start set-up</button>
      </div>

      <div class="eid-sh-panel" id="sh-2fa-setup" hidden>
        <p class="eid-sh-p"><strong>1.</strong> Open your authenticator app and scan this code (or type the key). <strong>2.</strong> Type the 6-digit code it shows.</p>
        <div class="eid-sh-qr" id="sh-2fa-qr"></div>
        <p class="eid-sh-small">Or type this key in the app:</p>
        <div class="eid-sh-key" id="sh-2fa-secret"></div>
        <div class="eid-sh-f eid-sh-code"><label for="sh-2fa-code">6-digit code</label><div class="eid-sh-in"><input type="text" id="sh-2fa-code" inputmode="numeric" autocomplete="one-time-code" maxlength="8"></div></div>
        <button type="button" class="eid-sheet-go" id="sh-2fa-enable">Turn on</button>
      </div>

      <div class="eid-sh-panel" id="sh-2fa-codes" hidden>
        <p class="eid-sh-p"><strong>Save these 8 backup codes now.</strong> Each works once if you lose your phone. They are shown only this one time.</p>
        <pre class="eid-sh-codes" id="sh-2fa-codes-list"></pre>
        <button type="button" class="eid-sheet-ghost" id="sh-2fa-copy">Copy codes</button>
        <button type="button" class="eid-sheet-go" id="sh-2fa-saved">I saved them</button>
      </div>

      <div class="eid-sh-panel" id="sh-2fa-on" hidden>
        <p class="eid-sh-state"><?php echo EtelID_UI::icon( 'shield-check' ); ?> Two-step sign-in is ON.</p>
        <p class="eid-sh-p" id="sh-2fa-left"></p>
        <div class="eid-sh-f eid-sh-code"><label for="sh-2fa-manage-code">A code from your app (or a backup code), to change anything below</label><div class="eid-sh-in"><input type="text" id="sh-2fa-manage-code" inputmode="numeric" autocomplete="one-time-code" maxlength="12"></div></div>
        <button type="button" class="eid-sheet-ghost" id="sh-2fa-newcodes">Get new backup codes</button>
        <button type="button" class="eid-sheet-danger" id="sh-2fa-disable">Turn off</button>
      </div>
    </div>
  </div>

  <div class="eid-sheet" id="eid-sh-bio" role="dialog" aria-modal="true" aria-labelledby="eid-sh-bio-t" hidden>
    <div class="eid-sheet-bk" data-close></div>
    <div class="eid-sheet-box">
      <header class="eid-sheet-hd"><div><h2 id="eid-sh-bio-t">Face / Fingerprint</h2><p>Sign in with this device's own Face ID, Touch ID or fingerprint</p></div><button type="button" class="eid-sheet-x" aria-label="Close" data-close><?php echo EtelID_UI::icon( 'x' ); ?></button></header>
      <p class="eid-sh-p">This uses your device's own built-in biometric sensor. Your face or fingerprint never leaves your device and is never sent to or stored on our servers. Only a secure cryptographic key is saved.</p>
      <div class="eid-sh-devs" id="sh-bio-devices"></div>
      <p class="eid-sh-msg" id="eid-sh-bio-msg" role="status"></p>
      <button type="button" class="eid-sheet-go" id="sh-bio-register-btn"><?php echo EtelID_UI::icon( 'fingerprint' ); ?> Register this device</button>
    </div>
  </div>

  <div class="eid-sheet" id="eid-sh-link" role="dialog" aria-modal="true" aria-labelledby="eid-sh-link-t" hidden>
    <div class="eid-sheet-bk" data-close></div>
    <div class="eid-sheet-box">
      <header class="eid-sheet-hd"><div><h2 id="eid-sh-link-t">Add account</h2><p>Shown on your NFC card for a signed-in scanner</p></div><button type="button" class="eid-sheet-x" aria-label="Close" data-close><?php echo EtelID_UI::icon( 'x' ); ?></button></header>
      <div class="eid-sh-seg" role="group" aria-label="Account type">
        <button type="button" id="eid-lk-social" aria-pressed="true">Social</button>
        <button type="button" id="eid-lk-bank" aria-pressed="false">Bank</button>
      </div>
      <div class="eid-sh-f"><label for="p-link-platform">Platform</label><div class="eid-sh-in"><select id="p-link-platform"></select></div></div>
      <div class="eid-sh-f" id="eid-lk-name-row" hidden><label for="p-link-account-name">Account holder name</label><div class="eid-sh-in"><input type="text" id="p-link-account-name" autocomplete="off"></div></div>
      <div class="eid-sh-f"><label for="p-link-value" id="eid-lk-value-lbl">Handle or profile link</label><div class="eid-sh-in"><input type="text" id="p-link-value" autocomplete="off" autocapitalize="none"></div></div>
      <p class="eid-sh-msg" id="eid-sh-link-msg" role="status"></p>
      <button type="button" class="eid-sheet-go" id="eid-lk-save">Save account</button>
      <button type="button" class="eid-sheet-danger" id="eid-lk-del" hidden>Remove this account</button>
    </div>
  </div>

</div>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/portal-secflows.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/portal-secflows.js' ) ); ?>" defer></script>
