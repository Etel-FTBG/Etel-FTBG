<?php
/**
 * Etel-ID - Apply for your Etel-ID (Premium v2). Standalone page: Quick Register (name + phone) or Full Registration (4 steps).
 * Same look as Sign in (etelid-auth.css) plus etelid-apply.css. The page code lives in public/js/apply-core.js, apply-photos.js
 * and apply-flow.js (moved out of this file, not rewritten); settings reach it through data attributes on #eid-apply.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

/* Came to register for ETEL work (apply.html, ?next=delivery): after the Etel-ID, straight back there signed in (EtelID_SSO "delivery-join"). */
$join = '';
if ( isset( $_GET['next'], $_GET['state'], $_GET['return'] ) && 'delivery' === $_GET['next'] && class_exists( 'EtelID_SSO' ) ) {
    $j_state  = (string) wp_unslash( $_GET['state'] );
    $j_return = (string) wp_unslash( $_GET['return'] );
    $j_apps   = EtelID_SSO::apps();
    if ( preg_match( '/^[A-Za-z0-9_-]{16,64}$/', $j_state ) && in_array( $j_return, $j_apps['delivery-join']['returns'], true ) ) {
        $j_start = rest_url( 'etelid/v1/sso/start' );
        $join    = $j_start . ( strpos( $j_start, '?' ) === false ? '?' : '&' ) . 'app=delivery-join&state=' . $j_state . '&return=' . rawurlencode( $j_return );
    }
}
if ( class_exists( 'EtelID_Auth' ) && EtelID_Auth::is_logged_in() ) {
    wp_redirect( $join !== '' ? $join : home_url( '/portal/' ) ); exit;
}

$regions         = EtelID_Generator::regions();
$blood           = EtelID_Generator::blood_types();
$zones_by_region = EtelID_Generator::zones_by_region();
$org_name   = get_option( 'etelid_org_name', 'Etel Group' );
$org_site   = EtelID_Labels::site( get_option( 'etelid_org_website', 'etel.et' ) );
$nonce      = wp_create_nonce( 'etelid_public' );  /* checked by check_ajax_referer('etelid_public') in class-etelid-ajax.php (duplicate checks) */
$nonce_auth = wp_create_nonce( 'etelid_auth' );    /* checked by class-etelid-auth-ajax.php register() (quick and full registration) */
$ajax       = admin_url( 'admin-ajax.php' );
$js = function ( $f ) { return esc_url( ETELID_URL . 'public/js/' . $f . '.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/' . $f . '.js' ) ); };
$css = function ( $f ) { return esc_url( ETELID_URL . 'public/css/' . $f . '.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/' . $f . '.css' ) ); };
?><!DOCTYPE html>
<html lang="en">
<head>
<link rel="icon" type="image/png" href="<?php echo esc_url( etelid_sites_root() ); ?>/EtelGroup/icons/tab-icon-96.png?v=1">
<link rel="apple-touch-icon" href="<?php echo esc_url( ETELID_URL . 'public/images/etelid-apple-touch-icon.png?v=3' ); ?>">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Apply for your Etel-ID &middot; <?php echo esc_html( $org_name ); ?></title>
<link rel="stylesheet" href="<?php echo $css( 'etelid-fonts' ); ?>">
<?php echo EtelID_Labels::base_css_tag(); ?>
<link rel="stylesheet" href="<?php echo $css( 'etelid-theme' ); ?>">
<link rel="stylesheet" href="<?php echo $css( 'etelid-auth' ); ?>">
<link rel="stylesheet" href="<?php echo $css( 'etelid-apply' ); ?>">
<link rel="stylesheet" href="<?php echo $css( 'etelid-webcam' ); ?>">
<script src="<?php echo $js( 'etelid-theme' ); ?>" data-default="light"></script>
</head>
<body>
<div class="eid-auth-page eid-apply" id="eid-apply" data-ajax="<?php echo esc_url( $ajax ); ?>" data-nonce="<?php echo esc_attr( $nonce ); ?>" data-nonce-auth="<?php echo esc_attr( $nonce_auth ); ?>" data-portal="<?php echo esc_url( home_url( '/portal/' ) ); ?>" data-faceapi="<?php echo esc_url( ETELID_URL . 'public/vendor/face-api.min.js' ); ?>" data-facemodels="<?php echo esc_url( ETELID_URL . 'public/vendor/face-models' ); ?>" data-zones="<?php echo esc_attr( wp_json_encode( $zones_by_region ) ); ?>"<?php if ( $join !== '' ) : ?> data-join="1"<?php endif; ?>>

  <header class="eid-auth-hero eid-ap-hero">
    <img src="<?php echo esc_attr( ETELID_URL . 'public/images/etel-master-coin-512.webp' ); ?>" alt="" class="eid-ap-coin" width="88" height="88">
    <h1 class="eid-auth-title"><?php echo $join !== '' ? 'Step 1: your Etel-ID' : 'Apply for your Etel-ID'; ?></h1>
    <p class="eid-auth-subtitle"><?php echo $join !== '' ? 'Then you choose Driver, Courier or Business' : 'One account for every ETEL service'; ?></p>
  </header>

  <main class="eid-auth-card">

    <!-- Mode choice -->
    <div id="af-mode-choice">
      <h2 class="eid-ap-h">How would you like to register?</h2>
      <p class="eid-ap-hint">Pick one - you can always finish the rest later either way</p>
      <button type="button" class="eid-ap-mode" onclick="etelIDChooseMode('quick')">
        <span class="eid-ap-mode-ic"><?php echo EtelID_UI::icon( 'bolt' ); ?></span>
        <span class="eid-ap-mode-tx"><b>Quick Register</b><span>Just your name and phone number - about 30 seconds. Ride works right away; add your photo and Fayda ID later to unlock everything else.</span></span>
        <?php echo EtelID_UI::icon( 'right', 'eid-ap-mode-go' ); ?>
      </button>
      <button type="button" class="eid-ap-mode" onclick="etelIDChooseMode('full')">
        <span class="eid-ap-mode-ic"><?php echo EtelID_UI::icon( 'idcard' ); ?></span>
        <span class="eid-ap-mode-tx"><b>Full Registration</b><span>Personal details, address, and ID verification in one go - about 4 minutes.</span></span>
        <?php echo EtelID_UI::icon( 'right', 'eid-ap-mode-go' ); ?>
      </button>
    </div>

    <!-- Quick Register -->
    <div id="af-mode-quick" class="af-off">
      <div class="eid-auth-notice eid-auth-notice-err af-error" id="qr-form-error" role="alert"><?php echo EtelID_UI::icon( 'alert' ); ?><span id="qr-error-text">Please fill in all required fields.</span></div>
      <h2 class="eid-ap-h">Quick Register</h2>
      <p class="eid-ap-hint">Just your name and phone - add your photo and Fayda ID later</p>
      <div class="af-grid">
        <div class="eid-af-field af-full">
          <label class="eid-af-label" for="q-full_name">Full Name <span class="req">*</span></label>
          <input type="text" class="eid-af-input no-icon" id="q-full_name" placeholder="e.g. Dagmawi Bekele" autocomplete="name">
        </div>
        <div class="eid-af-field">
          <label class="eid-af-label" for="q-phone">Phone Number <span class="req">*</span></label>
          <input type="tel" class="eid-af-input no-icon" id="q-phone" placeholder="+251 9XX XXX XXX" autocomplete="tel" inputmode="tel">
        </div>
        <div class="eid-af-field">
          <label class="eid-af-label" for="q-email">Email Address</label>
          <input type="email" class="eid-af-input no-icon" id="q-email" placeholder="you@example.com (optional)" autocomplete="email">
        </div>
      </div>
      <p class="eid-ap-terms">By submitting, you confirm all information is accurate. Your Etel-ID will be issued immediately with a temporary password - you'll be asked to set your own right after. <strong>Ride works right away.</strong> To use every other Etel service (Delivery, Market, Pay and more) you will need to add your profile photo and both sides of your Fayda ID from your portal - until then your account is limited to Ride.</p>
      <div class="eid-step-nav">
        <button type="button" class="eid-step-back" onclick="etelIDChooseMode(null)"><?php echo EtelID_UI::icon( 'left' ); ?><span class="eid-step-back-txt">Back</span></button>
        <button type="button" class="eid-step-next" id="qr-submit-btn" onclick="etelIDQuickSubmit()"><?php echo EtelID_UI::icon( 'bolt' ); ?><span id="qr-btn-label">Continue</span></button>
      </div>
    </div>

    <!-- Quick Register: review -->
    <div id="qr-review-state" class="af-off">
      <h2 class="eid-ap-h">Review &amp; Confirm</h2>
      <p class="eid-ap-hint">Confirm your details before issuing your Etel-ID</p>
      <div id="qr-review-summary" class="af-review-grid"></div>
      <p class="eid-ap-terms">By confirming, you confirm all information is accurate. Your Etel-ID will be issued immediately with a temporary password - you'll be asked to set your own right after.</p>
      <div class="eid-step-nav">
        <button type="button" class="eid-step-back" onclick="qrBackToEdit()"><?php echo EtelID_UI::icon( 'left' ); ?><span class="eid-step-back-txt">Edit</span></button>
        <button type="button" class="eid-step-next" id="qr-confirm-btn" onclick="qrDoSubmit()"><?php echo EtelID_UI::icon( 'bolt' ); ?><span id="qr-confirm-lbl">Confirm &amp; Register</span></button>
      </div>
    </div>

    <!-- Quick Register: success -->
    <div id="qr-success-state" class="af-off">
      <div class="eid-ap-done">
        <span class="eid-ap-done-ic"><?php echo EtelID_UI::icon( 'check' ); ?></span>
        <b>Your Etel-ID Has Been Issued!</b>
        <span>Save your temporary password below - you'll need it to sign in and set a real one.</span>
        <span class="eid-ap-gift"><strong>Keep your Etel-ID.</strong> Bigger things, gifts and benefits are coming.</span>
      </div>
      <div class="af-id-card"><span class="af-id-lbl">Etel-ID</span><span class="af-id-val" id="qr-res-etel-id">-</span></div>
      <div class="af-id-card"><span class="af-id-lbl">Temporary Password</span>
        <div class="af-pw-box"><input type="text" class="eid-af-input no-icon af-pw-input" id="qr-res-temp-password" value="-" readonly><button type="button" class="af-pw-copy" onclick="apfCopyPassword('qr-res-temp-password', this)">Copy</button></div>
      </div>
      <p class="eid-ap-terms">Your name and phone are saved and you can <strong>book a Ride right now</strong>. To unlock Delivery, Market, Pay and every other Etel service, add your profile photo and both sides of your Fayda ID from Edit Profile in your portal - the portal will remind you until it is done.</p>
      <a id="qr-res-portal-link" href="<?php echo esc_url( home_url( '/portal/' ) ); ?>" class="eid-step-next af-linkbtn"><?php echo EtelID_UI::icon( 'home' ); ?> Go to My Portal</a>
    </div>

    <!-- Full Registration -->
    <div id="af-mode-full" class="af-off">
      <div class="af-steps" id="af-steps-bar" aria-hidden="true">
        <div class="af-step active" id="step-dot-1"><i></i><span>Personal</span></div>
        <div class="af-step" id="step-dot-2"><i></i><span>Address</span></div>
        <div class="af-step" id="step-dot-3"><i></i><span>Photo &amp; ID</span></div>
        <div class="af-step" id="step-dot-4"><i></i><span>Review</span></div>
      </div>
      <div class="eid-auth-notice eid-auth-notice-err af-error" id="eid-form-error" role="alert"><?php echo EtelID_UI::icon( 'alert' ); ?><span id="eid-error-text">Please fill in all required fields.</span></div>

      <div id="eid-step-1">
        <h2 class="eid-ap-h">Personal Information</h2>
        <p class="eid-ap-hint">Your full name, date of birth, and contact details</p>
        <div class="af-grid">
          <div class="eid-af-field"><label class="eid-af-label" for="f-full_name">Full Name (Latin) <span class="req">*</span></label>
            <input type="text" class="eid-af-input no-icon" id="f-full_name" name="full_name" placeholder="e.g. Dagmawi Bekele" autocomplete="name"></div>
          <div class="eid-af-field"><label class="eid-af-label" for="f-full_name_am">Full Name (Amharic)</label>
            <input type="text" class="eid-af-input no-icon" id="f-full_name_am" name="full_name_am" placeholder="&#x1219;&#x1209; &#x1235;&#x121D;"></div>
          <div class="eid-af-field"><label class="eid-af-label" for="f-dob">Date of Birth <span class="req">*</span></label>
            <input type="date" class="eid-af-input no-icon" id="f-dob" name="dob" oninput="apfUpdateAgeHint()">
            <span class="eid-af-help" id="f-age-hint">Gregorian calendar</span></div>
          <div class="eid-af-field"><label class="eid-af-label" for="f-sex">Sex</label>
            <select class="eid-af-select no-icon" id="f-sex" name="sex"><option value="Male">Male | &#x12C8;&#x1295;&#x12F5;</option><option value="Female">Female | &#x1234;&#x1275;</option><option value="Other">Other</option></select></div>
          <div class="eid-af-field"><label class="eid-af-label" for="f-blood_type">Blood Type</label>
            <select class="eid-af-select no-icon" id="f-blood_type" name="blood_type"><option value="">- Optional -</option>
<?php foreach ( $blood as $bt ) : ?>
              <option value="<?php echo esc_attr( $bt ); ?>"><?php echo esc_html( $bt ); ?></option>
<?php endforeach; ?>
            </select></div>
          <div class="eid-af-field"><label class="eid-af-label" for="f-nationality">Nationality</label>
            <input type="text" class="eid-af-input no-icon" id="f-nationality" name="nationality" value="Ethiopian"></div>
          <div class="eid-af-field"><label class="eid-af-label" for="f-phone">Phone Number <span class="req">*</span></label>
            <input type="tel" class="eid-af-input no-icon" id="f-phone" name="phone" placeholder="+251 9XX XXX XXX" autocomplete="tel" inputmode="tel"></div>
          <div class="eid-af-field"><label class="eid-af-label" for="f-email">Email Address</label>
            <input type="email" class="eid-af-input no-icon" id="f-email" name="email" placeholder="you@example.com" autocomplete="email">
            <span class="eid-af-help">We'll send your Etel-ID confirmation here</span></div>
        </div>
        <div class="eid-step-nav"><span class="af-step-of">Step 1 of 4</span>
          <button type="button" class="eid-step-next" onclick="etelIDNext(1)">Next <?php echo EtelID_UI::icon( 'right' ); ?></button></div>
      </div>

      <div id="eid-step-2" class="af-off">
        <h2 class="eid-ap-h">Address Information</h2>
        <p class="eid-ap-hint">Your location within Ethiopia</p>
        <div class="af-grid">
          <div class="eid-af-field"><label class="eid-af-label" for="f-region">Region</label>
            <select class="eid-af-select no-icon" id="f-region" name="region" onchange="apfPopulateZones()"><option value="">- Select Region -</option>
<?php foreach ( $regions as $r ) : ?>
              <option value="<?php echo esc_attr( $r ); ?>"><?php echo esc_html( $r ); ?></option>
<?php endforeach; ?>
            </select></div>
          <div class="eid-af-field"><label class="eid-af-label" for="f-zone">Zone / City</label>
            <select class="eid-af-select no-icon" id="f-zone" name="zone" disabled><option value="">- Select a region first -</option></select></div>
          <div class="eid-af-field af-full"><label class="eid-af-label" for="f-woreda">Woreda / Sub-city</label>
            <input type="text" class="eid-af-input no-icon" id="f-woreda" name="woreda" placeholder="e.g. Bole"></div>
        </div>
        <div class="eid-step-nav"><span class="af-step-of">Step 2 of 4</span>
          <button type="button" class="eid-step-back" onclick="etelIDBack(2)"><?php echo EtelID_UI::icon( 'left' ); ?><span class="eid-step-back-txt">Back</span></button>
          <button type="button" class="eid-step-next" onclick="etelIDNext(2)">Next <?php echo EtelID_UI::icon( 'right' ); ?></button></div>
      </div>

      <div id="eid-step-3" class="af-off">
        <h2 class="eid-ap-h">Photo &amp; ID Verification</h2>
        <p class="eid-ap-hint">Optional now - can also be added later from your portal</p>
        <div class="eid-af-field">
          <span class="eid-af-label">Profile Photo</span>
          <div class="af-photo-picker"><div class="af-photo-prev" id="eid-photo-preview"><?php echo EtelID_UI::icon( 'user' ); ?></div>
            <div><b>No photo yet</b><span>Use the camera directly, or choose one from your gallery</span></div></div>
          <div class="af-picks">
            <label class="eid-cam-btn-ghost af-pick"><input type="file" class="af-file" id="eid-photo-front" accept="image/*" capture="user" data-webcam="user" onchange="etelIDPhotoFile(this)"><?php echo EtelID_UI::icon( 'camera' ); ?> Take Selfie (Front Camera)</label>
            <label class="eid-cam-btn-ghost af-pick"><input type="file" class="af-file" id="eid-photo-back" accept="image/*" capture="environment" data-webcam="user" onchange="etelIDPhotoFile(this)"><?php echo EtelID_UI::icon( 'camera' ); ?> Take Photo (Back Camera)</label>
            <label class="eid-cam-btn-ghost af-pick"><input type="file" class="af-file" id="eid-photo-gallery" accept="image/*" onchange="etelIDPhotoFile(this)"><?php echo EtelID_UI::icon( 'upload' ); ?> Choose from Gallery</label>
          </div>
          <span class="eid-af-help">JPG, PNG or WebP &middot; The camera buttons will ask for permission the first time - allow it to take the photo.</span>
        </div>
        <div class="eid-af-field">
          <span class="eid-af-label">Fayda National ID (optional now)</span>
          <span class="eid-af-help">Add both sides now to speed up verification, or skip and add them later from your portal.</span>
          <p class="af-side">Front of Fayda ID</p>
          <div class="af-picks">
            <label class="eid-cam-btn-ghost af-pick"><input type="file" class="af-file" accept="image/*" capture="environment" data-webcam="environment" id="eid-fayda-front-cam" onchange="etelIDFaydaFile('front', this)"><?php echo EtelID_UI::icon( 'camera' ); ?> Take Photo</label>
            <label class="eid-cam-btn-ghost af-pick"><input type="file" class="af-file" accept="image/*" id="eid-fayda-front-gallery" onchange="etelIDFaydaFile('front', this)"><?php echo EtelID_UI::icon( 'upload' ); ?> Choose from Gallery</label>
          </div>
          <p class="af-side">Back of Fayda ID</p>
          <div class="af-picks">
            <label class="eid-cam-btn-ghost af-pick"><input type="file" class="af-file" accept="image/*" capture="environment" data-webcam="environment" id="eid-fayda-back-cam" onchange="etelIDFaydaFile('back', this)"><?php echo EtelID_UI::icon( 'camera' ); ?> Take Photo</label>
            <label class="eid-cam-btn-ghost af-pick"><input type="file" class="af-file" accept="image/*" id="eid-fayda-back-gallery" onchange="etelIDFaydaFile('back', this)"><?php echo EtelID_UI::icon( 'upload' ); ?> Choose from Gallery</label>
          </div>
          <div class="af-fayda-prev" id="eid-fayda-preview"></div>
        </div>
        <div class="eid-step-nav"><span class="af-step-of">Step 3 of 4</span>
          <button type="button" class="eid-step-back" onclick="etelIDBack(3)"><?php echo EtelID_UI::icon( 'left' ); ?><span class="eid-step-back-txt">Back</span></button>
          <button type="button" class="eid-step-next" onclick="etelIDNext(3)">Continue <?php echo EtelID_UI::icon( 'right' ); ?></button></div>
      </div>

      <div id="eid-step-4" class="af-off">
        <h2 class="eid-ap-h">Review &amp; Submit</h2>
        <p class="eid-ap-hint">Confirm your details before issuing your Etel-ID</p>
        <div id="eid-review-summary" class="af-review-grid"></div>
        <p class="eid-ap-terms">By submitting, you confirm all information is accurate. Your Etel-ID will be issued immediately with a temporary password - you'll be asked to set your own right after you sign in. Company assignment will be set up by an administrator afterward. This card is the property of <?php echo esc_html( $org_name ); ?>.</p>
        <div class="eid-step-nav"><span class="af-step-of">Step 4 of 4</span>
          <button type="button" class="eid-step-back" onclick="etelIDBack(4)"><?php echo EtelID_UI::icon( 'left' ); ?><span class="eid-step-back-txt">Back</span></button>
          <button type="button" class="eid-step-next" id="eid-submit-btn" onclick="etelIDSubmit()"><?php echo EtelID_UI::icon( 'idcard' ); ?><span id="eid-btn-label">Issue My Etel-ID</span></button></div>
      </div>

      <div id="eid-success-state" class="af-off">
        <div class="eid-ap-done">
          <span class="eid-ap-done-ic"><?php echo EtelID_UI::icon( 'check' ); ?></span>
          <b>Your Etel-ID Has Been Issued!</b>
          <span>Save your temporary password below - you'll need it to sign in and set a real one.</span>
        <span class="eid-ap-gift"><strong>Keep your Etel-ID.</strong> Bigger things, gifts and benefits are coming.</span>
        </div>
        <div class="af-id-card"><span class="af-id-lbl">Etel-ID</span><span class="af-id-val" id="res-etel-id">-</span></div>
        <div class="af-id-card"><span class="af-id-lbl">FIN Number</span><span class="af-id-val" id="res-fin">-</span></div>
        <div class="af-id-card"><span class="af-id-lbl">Temporary Password</span>
          <div class="af-pw-box"><input type="text" class="eid-af-input no-icon af-pw-input" id="res-temp-password" value="-" readonly><button type="button" class="af-pw-copy" onclick="apfCopyPassword('res-temp-password', this)">Copy</button></div>
        </div>
        <?php if ( $join !== '' ) : ?>
        <p class="eid-ap-terms"><strong>Save that password first.</strong> You need it to sign in later.</p>
        <a id="eid-join-next" href="<?php echo esc_url( $join ); ?>" class="eid-step-next af-linkbtn"><?php echo EtelID_UI::icon( 'right' ); ?> Continue: choose your work</a>
        <?php endif; ?>
        <a id="res-verify-link" href="#" class="eid-step-next af-linkbtn<?php if ( $join !== '' ) echo ' af-off'; ?>"><?php echo EtelID_UI::icon( 'idcard' ); ?> View My Card</a>
        <a href="<?php echo esc_url( home_url( '/login/' ) ); ?>" class="eid-step-back af-linkbtn<?php if ( $join !== '' ) echo ' af-off'; ?>"><?php echo EtelID_UI::icon( 'lock' ); ?> Sign In to Portal</a>
      </div>
    </div>
  </main>

  <p class="eid-auth-switch">Already have an account? <a href="<?php echo esc_url( home_url( '/login/' ) ); ?>">Sign in</a></p>
  <p class="eid-auth-trust"><?php echo EtelID_UI::icon( 'shield-check' ); ?> <span>Secure Etel-ID</span></p>
  <?php echo EtelID_Labels::help_html(); ?>
  <p class="eid-auth-card-footer"><?php echo esc_html( $org_name ); ?> &middot; <?php echo esc_html( $org_site ); ?></p>
</div>
<script src="<?php echo $js( 'apply-core' ); ?>"></script>
<script src="<?php echo $js( 'etel-webcam' ); ?>"></script>
<script src="<?php echo $js( 'apply-photos' ); ?>"></script>
<script src="<?php echo $js( 'apply-flow' ); ?>"></script>
<?php etelid_langs_script(); ?>
</body>
</html>
