<?php if ( ! defined( 'ABSPATH' ) ) exit; /* Etel-ID create account, step 2: about you (partial of auth-page.php) */ ?>
        <!-- -- Step 2: Personal info -- -->
        <div id="reg-step-2" style="display:none">
          <div class="eid-af-row">
            <div class="eid-af-field">
              <label class="eid-af-label">Full Name <span class="req">*</span></label>
              <div class="eid-af-input-wrap">
                <?php echo EtelID_UI::icon('user', 'eid-af-input-icon'); ?>
                <input type="text" id="reg-full-name" class="eid-af-input" placeholder="Latin name" oninput="document.getElementById('warn-reg-full-name').style.display='none'">
              </div>
              <div class="eid-af-err" id="err-reg-full-name"></div>
              <div class="eid-af-warn" id="warn-reg-full-name" style="display:none"></div>
            </div>
            <div class="eid-af-field">
              <label class="eid-af-label">Amharic Name</label>
              <input type="text" id="reg-full-name-am" class="eid-af-input no-icon" placeholder="&#x1219;&#x1209; &#x1235;&#x121D;">
              <div class="eid-af-err" id="err-reg-full-name-am"></div>
            </div>
          </div>
          <div class="eid-af-row">
            <div class="eid-af-field">
              <label class="eid-af-label">Date of Birth <span class="req">*</span></label>
              <input type="date" id="reg-dob" class="eid-af-input no-icon" oninput="updateAgeHint(); document.getElementById('warn-reg-full-name').style.display='none';">
              <div class="eid-af-age-hint" id="reg-age-hint"></div>
              <div class="eid-af-err" id="err-reg-dob"></div>
            </div>
            <div class="eid-af-field">
              <label class="eid-af-label">Sex</label>
              <select id="reg-sex" class="eid-af-select no-icon">
                <option value="Male">Male | &#x12C8;&#x1295;&#x12F5;</option>
                <option value="Female">Female | &#x1234;&#x1275;</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
          <div class="eid-af-row">
            <div class="eid-af-field">
              <label class="eid-af-label">Blood Type</label>
              <select id="reg-blood" class="eid-af-select no-icon">
                <option value="">&mdash; Optional &mdash;</option>
                <?php foreach ($blood as $bt): ?>
                <option value="<?php echo esc_attr($bt); ?>"><?php echo esc_html($bt); ?></option>
                <?php endforeach; ?>
              </select>
            </div>
            <div class="eid-af-field">
              <label class="eid-af-label">Email</label>
              <div class="eid-af-input-wrap">
                <?php echo EtelID_UI::icon('mail', 'eid-af-input-icon'); ?>
                <input type="email" id="reg-email" class="eid-af-input" placeholder="Optional">
              </div>
              <div class="eid-af-err" id="err-reg-email"></div>
            </div>
          </div>
          <div class="eid-af-row">
            <div class="eid-af-field">
              <label class="eid-af-label">Region <span class="req">*</span></label>
              <select id="reg-region" class="eid-af-select no-icon" onchange="populateZones()">
                <option value="">&mdash; Select &mdash;</option>
                <?php foreach ($regions as $r): ?>
                <option value="<?php echo esc_attr($r); ?>"><?php echo esc_html($r); ?></option>
                <?php endforeach; ?>
              </select>
              <div class="eid-af-err" id="err-reg-region"></div>
            </div>
            <div class="eid-af-field">
              <label class="eid-af-label">Zone / City <span class="req">*</span></label>
              <select id="reg-zone" class="eid-af-select no-icon" disabled>
                <option value="">&mdash; Select a region first &mdash;</option>
              </select>
              <div class="eid-af-err" id="err-reg-zone"></div>
            </div>
          </div>
          <div class="eid-step-nav">
            <button class="eid-step-back" onclick="regBack(2)"><?php echo EtelID_UI::icon('left'); ?><span class="eid-step-back-txt">Back</span></button>
            <button class="eid-step-next" onclick="regNext(2)">
              Continue <?php echo EtelID_UI::icon('right'); ?>
            </button>
          </div>
        </div>

