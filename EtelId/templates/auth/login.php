<?php if ( ! defined( 'ABSPATH' ) ) exit; /* Etel-ID sign in panel (partial of auth-page.php) */ ?>
      <div id="panel-login"<?php echo $init_tab !== 'login' ? ' style="display:none"' : ''; ?>>
        <div class="eid-af-field">
          <label class="eid-af-label" for="login-phone">Phone Number or Etel Code <span class="req">*</span></label>
          <div class="eid-af-input-wrap">
            <?php echo EtelID_UI::icon( 'phone', 'eid-af-input-icon' ); ?>
            <input type="text" id="login-phone" class="eid-af-input" placeholder="+251 9XX XXX XXX  or  E1616" autocomplete="username" autocapitalize="characters" spellcheck="false">
          </div>
        </div>
        <div class="eid-af-field">
          <label class="eid-af-label" for="login-password">Password <span class="req">*</span></label>
          <div class="eid-af-input-wrap">
            <?php echo EtelID_UI::icon( 'lock', 'eid-af-input-icon' ); ?>
            <input type="password" id="login-password" class="eid-af-input" placeholder="Your password" autocomplete="current-password">
            <button type="button" class="eid-pw-toggle" onclick="togglePw('login-password',this)" aria-label="Show or hide password"><?php echo EtelID_UI::icon( 'eye' ); ?></button>
          </div>
        </div>
        <!-- Two-step sign-in code: shown only when the account has it on -->
        <div class="eid-af-field" id="login-2fa-row" style="display:none;">
          <label class="eid-af-label" for="login-totp">Verification code <span class="req">*</span></label>
          <div class="eid-af-input-wrap">
            <?php echo EtelID_UI::icon( 'shield', 'eid-af-input-icon' ); ?>
            <input type="text" id="login-totp" class="eid-af-input" inputmode="numeric" autocomplete="one-time-code" maxlength="12" placeholder="6-digit code">
          </div>
          <div class="eid-af-help">From your authenticator app. Lost your phone? Type one of your backup codes.</div>
        </div>
        <div class="eid-auth-opts">
          <label class="eid-auth-check" for="login-remember"><input type="checkbox" id="login-remember"> <span>Keep me signed in for 30 days</span></label>
          <a class="eid-auth-forgot" href="<?php echo esc_url( home_url( '/reset-password/' ) ); ?>">Forgot password?</a>
        </div>
        <button type="button" class="eid-auth-submit" id="login-btn" onclick="doLogin()">Sign In</button>
        <!-- Shown by auth-passkey.js only when this device knows a passkey -->
        <button type="button" class="eid-auth-line" id="bio-login-btn" onclick="doBioLogin()" style="display:none"><?php echo EtelID_UI::icon( 'fingerprint' ); ?> <span>Sign in with Face / Fingerprint</span></button>
      </div>
