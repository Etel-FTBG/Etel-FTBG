<?php if ( ! defined( 'ABSPATH' ) ) exit; /* Etel-ID create account, step 1: phone and password (partial of auth-page.php) */ ?>
        <!-- -- Step 1: Phone + Password -- -->
        <div id="reg-step-1">
          <div class="eid-af-row-1">
            <div class="eid-af-field">
              <label class="eid-af-label">Phone Number <span class="req">*</span></label>
              <div class="eid-af-input-wrap">
                <?php echo EtelID_UI::icon('phone', 'eid-af-input-icon'); ?>
                <input type="tel" id="reg-phone" class="eid-af-input" placeholder="+251 9XX XXX XXX" autocomplete="tel">
              </div>
              <div class="eid-af-err" id="err-reg-phone"></div>
            </div>
          </div>
          <div class="eid-af-row-1">
            <div class="eid-af-field">
              <label class="eid-af-label">Password <span class="req">*</span></label>
              <div class="eid-af-input-wrap">
                <?php echo EtelID_UI::icon('lock', 'eid-af-input-icon'); ?>
                <input type="password" id="reg-password" class="eid-af-input" placeholder="Min 8 characters">
                <button type="button" class="eid-pw-toggle" onclick="togglePw('reg-password',this)" aria-label="Toggle">
                  <?php echo EtelID_UI::icon('eye'); ?>
                </button>
              </div>
              <!-- Strength meter -->
              <div class="eid-pw-strength" id="pw-strength-wrap" style="display:none">
                <div class="eid-pw-strength-bar">
                  <div class="eid-pw-strength-fill" id="pw-strength-fill"></div>
                </div>
                <span class="eid-pw-strength-lbl" id="pw-strength-lbl"></span>
              </div>
              <!-- Live requirements checklist -->
              <div class="eid-pw-checklist" id="pw-checklist" style="display:none">
                <div id="pwc-len" data-label="At least 8 characters">[ ] At least 8 characters</div>
                <div id="pwc-upper" data-label="One uppercase letter (A-Z)">[ ] One uppercase letter (A-Z)</div>
                <div id="pwc-lower" data-label="One lowercase letter (a-z)">[ ] One lowercase letter (a-z)</div>
                <div id="pwc-num" data-label="One number (0-9)">[ ] One number (0-9)</div>
                <div id="pwc-special" data-label="One special character (!@#$%...)">[ ] One special character (!@#$%...)</div>
              </div>
              <div class="eid-af-err" id="err-reg-password"></div>
            </div>
          </div>
          <div class="eid-af-row-1">
            <div class="eid-af-field">
              <label class="eid-af-label">Confirm Password <span class="req">*</span></label>
              <div class="eid-af-input-wrap">
                <?php echo EtelID_UI::icon('lock', 'eid-af-input-icon'); ?>
                <input type="password" id="reg-password-confirm" class="eid-af-input" placeholder="Repeat password">
              </div>
              <div class="eid-af-err" id="err-reg-password-confirm"></div>
            </div>
          </div>
          <div class="eid-step-nav">
            <button type="button" class="eid-step-back" onclick="switchTab('login')" aria-label="Back to sign in"><?php echo EtelID_UI::icon('left'); ?><span class="eid-step-back-txt">Back</span></button>
            <button class="eid-step-next" onclick="regNext(1)">
              Continue <?php echo EtelID_UI::icon('right'); ?>
            </button>
          </div>
        </div>

