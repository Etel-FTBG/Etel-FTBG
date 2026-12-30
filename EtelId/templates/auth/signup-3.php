<?php if ( ! defined( 'ABSPATH' ) ) exit; /* Etel-ID create account, step 3: photo and Fayda ID (partial of auth-page.php) */ ?>
        <!-- -- Step 3: Profile photo + Fayda ID (front/back) -- -->
        <div id="reg-step-3" style="display:none">
          <div class="eid-cam-field">
            <label class="eid-af-label">Profile Photo <span class="req">*</span></label>
            <div class="eid-cam-box round" id="cam-box-photo"></div>
            <input type="file" id="cam-file-cam-photo" accept="image/*" capture="user" data-webcam="user" style="display:none" onchange="camFileChange('photo', this)">
            <input type="file" id="cam-file-photo" accept="image/*" style="display:none" onchange="camFileChange('photo', this)">
            <div class="eid-cam-btns" id="cam-btns-photo">
              <button type="button" class="eid-cam-btn" onclick="document.getElementById('cam-file-cam-photo').click()"><?php echo EtelID_UI::icon('camera'); ?> Open Camera</button>
            </div>
            <button type="button" class="eid-cam-btn-ghost" id="cam-retake-photo" style="display:none" onclick="camRetake('photo')"><?php echo EtelID_UI::icon('refresh'); ?> Retake</button>
            <button type="button" class="eid-cam-btn-ghost" onclick="document.getElementById('cam-file-photo').click()"><?php echo EtelID_UI::icon('upload'); ?> Or upload a photo</button>
            <div class="eid-af-err" id="err-reg-photo"></div>
          </div>

          <div class="eid-cam-field">
            <label class="eid-af-label">Fayda ID - Front Side <span class="req">*</span></label>
            <div class="eid-cam-box" id="cam-box-fayda-front"><div class="eid-cam-guide"></div></div>
            <input type="file" id="cam-file-cam-fayda-front" accept="image/*" capture="environment" data-webcam="environment" style="display:none" onchange="camFileChange('fayda-front', this)">
            <input type="file" id="cam-file-fayda-front" accept="image/*" style="display:none" onchange="camFileChange('fayda-front', this)">
            <div class="eid-cam-btns" id="cam-btns-fayda-front">
              <button type="button" class="eid-cam-btn" onclick="document.getElementById('cam-file-cam-fayda-front').click()"><?php echo EtelID_UI::icon('camera'); ?> Open Camera</button>
            </div>
            <button type="button" class="eid-cam-btn-ghost" id="cam-retake-fayda-front" style="display:none" onclick="camRetake('fayda-front')"><?php echo EtelID_UI::icon('refresh'); ?> Retake</button>
            <button type="button" class="eid-cam-btn-ghost" onclick="document.getElementById('cam-file-fayda-front').click()"><?php echo EtelID_UI::icon('upload'); ?> Or upload a photo</button>
            <div class="eid-af-err" id="err-reg-fayda-front"></div>
          </div>

          <div class="eid-cam-field">
            <label class="eid-af-label">Fayda ID - Back Side <span class="req">*</span></label>
            <div class="eid-cam-box" id="cam-box-fayda-back"><div class="eid-cam-guide"></div></div>
            <input type="file" id="cam-file-cam-fayda-back" accept="image/*" capture="environment" data-webcam="environment" style="display:none" onchange="camFileChange('fayda-back', this)">
            <input type="file" id="cam-file-fayda-back" accept="image/*" style="display:none" onchange="camFileChange('fayda-back', this)">
            <div class="eid-cam-btns" id="cam-btns-fayda-back">
              <button type="button" class="eid-cam-btn" onclick="document.getElementById('cam-file-cam-fayda-back').click()"><?php echo EtelID_UI::icon('camera'); ?> Open Camera</button>
            </div>
            <button type="button" class="eid-cam-btn-ghost" id="cam-retake-fayda-back" style="display:none" onclick="camRetake('fayda-back')"><?php echo EtelID_UI::icon('refresh'); ?> Retake</button>
            <button type="button" class="eid-cam-btn-ghost" onclick="document.getElementById('cam-file-fayda-back').click()"><?php echo EtelID_UI::icon('upload'); ?> Or upload a photo</button>
            <div class="eid-af-err" id="err-reg-fayda-back"></div>
          </div>

          <div class="eid-step-nav">
            <button class="eid-step-back" onclick="regBack(3)"><?php echo EtelID_UI::icon('left'); ?><span class="eid-step-back-txt">Back</span></button>
            <button class="eid-auth-submit" id="reg-submit-btn" onclick="regNext(3)">
              <?php echo EtelID_UI::icon('idcard'); ?>
              <span id="reg-submit-lbl">Create My Etel-ID</span>
            </button>
          </div>
        </div>

