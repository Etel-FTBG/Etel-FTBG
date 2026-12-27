<?php
/**
 * Etel-ID - Edit profile (Premium v2). Standalone page, same look as Sign in (etelid-auth.css) plus etelid-pfedit.css.
 * The page code lives in public/js/pfedit.js (moved out of this file); settings reach it through data attributes on #eid-pf.
 * Same form, same fields and the same two server actions as before (etelid_profile_update, etelid_fayda_id_submit).
 */
if ( ! defined( 'ABSPATH' ) ) exit;

$member = EtelID_Auth::get_current_member();
if ( ! $member ) { wp_redirect( home_url( '/login/' ) ); exit; }

$org_name   = get_option( 'etelid_org_name', 'Etel Group' );
$org_site   = EtelID_Labels::site( get_option( 'etelid_org_website', 'etel.et' ) );
$companies  = EtelID_Generator::companies();
$regions    = EtelID_Generator::regions();
$blood      = EtelID_Generator::blood_types();
$nonce      = wp_create_nonce( 'etelid_profile_update' );
$auth_nonce = wp_create_nonce( 'etelid_auth' );
$ajax       = admin_url( 'admin-ajax.php' );
$portal     = home_url( '/portal/' );

$init = '';
foreach ( explode( ' ', trim( $member->full_name ) ) as $p ) { if ( $p ) $init .= strtoupper( substr( $p, 0, 1 ) ); }
$init = substr( $init, 0, 2 );
$js  = function ( $f ) { return esc_url( ETELID_URL . 'public/js/' . $f . '.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/' . $f . '.js' ) ); };
$css = function ( $f ) { return esc_url( ETELID_URL . 'public/css/' . $f . '.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/' . $f . '.css' ) ); };

/* Limited (Ride-only) account created by Quick Register: show exactly which items still unlock every other Etel service. */
$lim_on      = ! empty( $member->profile_limited );
$lim_missing = $lim_on ? EtelID_DB::missing_profile_items( $member ) : array();
$fid_kyc     = isset( $member->kyc_level ) ? (int) $member->kyc_level : 0;
$fid_status  = isset( $member->pass2_status ) ? $member->pass2_status : '';
$fid_note    = isset( $member->pass2_review_note ) ? $member->pass2_review_note : '';
?><!DOCTYPE html>
<html lang="en">
<head>
<link rel="icon" type="image/png" href="<?php echo esc_url( etelid_sites_root() ); ?>/EtelGroup/icons/tab-icon-96.png?v=1">
<link rel="apple-touch-icon" href="<?php echo esc_url( ETELID_URL . 'public/images/etelid-apple-touch-icon.png?v=3' ); ?>">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Edit profile &middot; <?php echo esc_html( $member->full_name ); ?></title>
<link rel="stylesheet" href="<?php echo $css( 'etelid-fonts' ); ?>">
<?php echo EtelID_Labels::base_css_tag(); ?>
<link rel="stylesheet" href="<?php echo $css( 'etelid-theme' ); ?>">
<link rel="stylesheet" href="<?php echo $css( 'etelid-auth' ); ?>">
<link rel="stylesheet" href="<?php echo $css( 'etelid-pfedit' ); ?>">
<script src="<?php echo $js( 'etelid-theme' ); ?>" data-default="light"></script>
</head>
<body>
<div class="eid-auth-page eid-pf" id="eid-pf" data-ajax="<?php echo esc_url( $ajax ); ?>" data-nonce="<?php echo esc_attr( $nonce ); ?>" data-auth-nonce="<?php echo esc_attr( $auth_nonce ); ?>" data-portal="<?php echo esc_url( $portal ); ?>">

  <header class="eid-auth-hero eid-pf-hero">
    <img src="<?php echo esc_attr( ETELID_URL . 'public/images/etel-master-coin-512.webp' ); ?>" alt="" class="eid-pf-coin" width="88" height="88">
    <h1 class="eid-auth-title">Edit profile</h1>
    <p class="eid-auth-subtitle">Member information</p>
  </header>

  <main class="eid-auth-card eid-pf-card">

    <div class="eid-pf-strip">
      <div class="eid-pf-av" id="pf-av-display"><?php if ( ! empty( $member->photo_url ) ) : ?><img src="<?php echo esc_url( $member->photo_url ); ?>" alt="" id="pf-av-img"><?php else : ?><span id="pf-av-init"><?php echo esc_html( $init ); ?></span><?php endif; ?></div>
      <div class="eid-pf-who"><b id="pf-display-name" data-no-i18n="1"><?php echo esc_html( $member->full_name ); ?></b><span><span data-no-i18n="1"><?php echo esc_html( $member->etel_id ); ?></span> &middot; <span><?php echo esc_html( ucfirst( $member->tier ? $member->tier : 'Standard' ) ); ?></span></span><span><span>Issued</span> <span data-no-i18n="1"><?php echo esc_html( $member->issue_date ); ?></span> &middot; <span>Expires</span> <span data-no-i18n="1"><?php echo esc_html( $member->expiry_date ); ?></span></span></div>
    </div>

<?php if ( $lim_on ) : ?>
    <div class="eid-pf-note eid-pf-lim" id="limited-card">
      <b>Your Etel-ID is limited to Ride</b>
      <span>Add the items below to unlock Delivery, Market, Pay and every other Etel service. Ride keeps working in the meantime.</span>
<?php
      $lim_items = array(
        'photo'       => 'Profile photo (Upload Photo, further down this page)',
        'fayda_front' => 'Fayda ID - front side (Add Fayda ID below)',
        'fayda_back'  => 'Fayda ID - back side (Add Fayda ID below)',
      );
      foreach ( $lim_items as $lim_key => $lim_label ) :
        $lim_done = ! in_array( $lim_key, $lim_missing, true );
?>
      <div class="eid-lim-row<?php echo $lim_done ? ' eid-lim-done' : ''; ?>"><?php echo EtelID_UI::icon( $lim_done ? 'check' : 'dot' ); ?><span><?php echo esc_html( $lim_label ); ?></span></div>
<?php endforeach; ?>
    </div>
<?php endif; ?>

<?php if ( $fid_kyc < 2 ) : ?>
    <div class="eid-pf-note eid-pf-fid" id="fid-banner">
<?php if ( $fid_status === 'pending' ) : ?>
      <div class="eid-pf-fid-row"><?php echo EtelID_UI::icon( 'clock' ); ?><span>Your Fayda ID photos are submitted and waiting for admin review. We'll unlock Etel Pay as soon as they're approved.</span></div>
<?php else : ?>
      <button type="button" class="eid-pf-fid-row eid-pf-fid-toggle" id="fid-toggle"><?php echo EtelID_UI::icon( 'alert' ); ?><span>Add your Fayda ID to pass verification 2 and unlock Etel Pay.</span><u>Add Fayda ID</u></button>
<?php if ( $fid_status === 'rejected' && $fid_note ) : ?>
      <p class="eid-pf-rej">Last submission was rejected: <?php echo esc_html( $fid_note ); ?> - please retake the photos.</p>
<?php endif; ?>
      <div id="fid-upload" class="eid-pf-fid-box" hidden>
        <div class="eid-pf-picks">
          <label class="eid-cam-btn-ghost eid-pf-pick"><input type="file" class="eid-pf-file" accept="image/*" id="fid-front"><?php echo EtelID_UI::icon( 'camera' ); ?> Front of Fayda ID</label>
          <label class="eid-cam-btn-ghost eid-pf-pick"><input type="file" class="eid-pf-file" accept="image/*" id="fid-back"><?php echo EtelID_UI::icon( 'camera' ); ?> Back of Fayda ID</label>
        </div>
        <div class="eid-pf-fprev" id="fid-preview"></div>
        <button type="button" class="eid-step-next" id="fid-submit" disabled><span id="fid-submit-lbl">Submit for Review</span></button>
        <p class="eid-pf-fmsg" id="fid-msg" role="status"></p>
      </div>
<?php endif; ?>
    </div>
<?php endif; ?>

    <form id="pf-form" autocomplete="off">

      <section class="eid-pf-sec">
        <h2 class="eid-pf-h"><?php echo EtelID_UI::icon( 'camera' ); ?> Profile Photo</h2>
        <input type="hidden" name="photo_url" id="pf-photo-url" value="<?php echo esc_attr( $member->photo_url ); ?>">
        <button type="button" class="eid-pf-photo" id="pf-photo-btn">
          <span class="eid-pf-photo-prev" id="pf-photo-preview"><?php if ( ! empty( $member->photo_url ) ) : ?><img src="<?php echo esc_url( $member->photo_url ); ?>" alt=""><?php else : echo esc_html( $init ); endif; ?></span>
          <span class="eid-pf-photo-tx"><b>Upload Photo</b><span>JPG, PNG or WebP &middot; Max 2MB. Will appear on your ID card.</span></span>
        </button>
        <input type="file" class="eid-pf-file" id="pf-photo-file" accept="image/*">
        <p class="eid-af-err" id="pf-photo-err" role="alert"></p>
      </section>

      <section class="eid-pf-sec">
        <h2 class="eid-pf-h"><?php echo EtelID_UI::icon( 'user' ); ?> Personal Information</h2>
        <div class="eid-pf-grid">
          <div class="eid-af-field"><label class="eid-af-label" for="pf-full_name">Full Name (Latin) <span class="req">*</span></label>
            <input type="text" class="eid-af-input no-icon" id="pf-full_name" name="full_name" value="<?php echo esc_attr( $member->full_name ); ?>" required></div>
          <div class="eid-af-field"><label class="eid-af-label" for="pf-full_name_am">Full Name (Amharic)</label>
            <input type="text" class="eid-af-input no-icon" id="pf-full_name_am" name="full_name_am" value="<?php echo esc_attr( $member->full_name_am ); ?>" placeholder="&#x1219;&#x1209; &#x1235;&#x121D;"></div>
          <div class="eid-af-field"><label class="eid-af-label" for="pf-dob">Date of Birth</label>
            <input type="date" class="eid-af-input no-icon" id="pf-dob" name="dob" value="<?php echo esc_attr( $member->dob ); ?>"></div>
          <div class="eid-af-field"><label class="eid-af-label" for="pf-sex">Sex</label>
            <select class="eid-af-select no-icon" id="pf-sex" name="sex">
              <option value="Male"<?php selected( $member->sex, 'Male' ); ?>>Male | &#x12C8;&#x1295;&#x12F5;</option>
              <option value="Female"<?php selected( $member->sex, 'Female' ); ?>>Female | &#x1234;&#x1275;</option>
              <option value="Other"<?php selected( $member->sex, 'Other' ); ?>>Other</option>
            </select></div>
          <div class="eid-af-field"><label class="eid-af-label" for="pf-blood">Blood Type</label>
            <select class="eid-af-select no-icon" id="pf-blood" name="blood_type"><option value="">- Optional -</option>
<?php foreach ( $blood as $bt ) : ?>
              <option value="<?php echo esc_attr( $bt ); ?>"<?php selected( $member->blood_type, $bt ); ?>><?php echo esc_html( $bt ); ?></option>
<?php endforeach; ?>
            </select></div>
          <div class="eid-af-field"><label class="eid-af-label" for="pf-nat">Nationality</label>
            <input type="text" class="eid-af-input no-icon" id="pf-nat" name="nationality" value="<?php echo esc_attr( $member->nationality ? $member->nationality : 'Ethiopian' ); ?>"></div>
        </div>
      </section>

      <section class="eid-pf-sec">
        <h2 class="eid-pf-h"><?php echo EtelID_UI::icon( 'phone' ); ?> Contact Information</h2>
        <div class="eid-pf-grid">
          <div class="eid-af-field"><label class="eid-af-label" for="pf-phone">Phone <span class="req">*</span></label>
            <input type="tel" class="eid-af-input no-icon" id="pf-phone" name="phone" readonly value="<?php echo esc_attr( $member->phone ); ?>" placeholder="+251 9XX XXX XXX" required>
            <span class="eid-af-help">Your phone number identifies you in every Etel service, so it can only be changed by Etel support after they check it is really you.</span></div>
          <div class="eid-af-field"><label class="eid-af-label" for="pf-email">Email</label>
            <input type="email" class="eid-af-input no-icon" id="pf-email" name="email" value="<?php echo esc_attr( $member->email ); ?>" placeholder="you@example.com"></div>
          <div class="eid-af-field eid-pf-full" id="pf-curpw-wrap" hidden><label class="eid-af-label" for="pf-curpw">Current password (needed to change your email)</label>
            <input type="password" class="eid-af-input no-icon" id="pf-curpw" name="current_password" autocomplete="current-password"></div>
        </div>
      </section>

      <section class="eid-pf-sec">
        <h2 class="eid-pf-h"><?php echo EtelID_UI::icon( 'pin' ); ?> Address</h2>
        <div class="eid-pf-grid">
          <div class="eid-af-field"><label class="eid-af-label" for="pf-region">Region</label>
            <select class="eid-af-select no-icon" id="pf-region" name="region"><option value="">- Select Region -</option>
<?php foreach ( $regions as $r ) : ?>
              <option value="<?php echo esc_attr( $r ); ?>"<?php selected( $member->region, $r ); ?>><?php echo esc_html( $r ); ?></option>
<?php endforeach; ?>
            </select></div>
          <div class="eid-af-field"><label class="eid-af-label" for="pf-zone">Zone / City</label>
            <input type="text" class="eid-af-input no-icon" id="pf-zone" name="zone" value="<?php echo esc_attr( $member->zone ); ?>" placeholder="e.g. Hawassa"></div>
          <div class="eid-af-field eid-pf-full"><label class="eid-af-label" for="pf-woreda">Woreda / Sub-city</label>
            <input type="text" class="eid-af-input no-icon" id="pf-woreda" name="woreda" value="<?php echo esc_attr( isset( $member->woreda ) ? $member->woreda : '' ); ?>" placeholder="e.g. Bole"></div>
        </div>
      </section>

      <section class="eid-pf-sec">
        <h2 class="eid-pf-h"><?php echo EtelID_UI::icon( 'store' ); ?> Company &amp; Role</h2>
        <div class="eid-pf-grid">
          <div class="eid-af-field"><label class="eid-af-label" for="pf-company">Primary Company</label>
            <select class="eid-af-select no-icon" id="pf-company" name="primary_company_slug">
<?php foreach ( $companies as $slug => $co ) : ?>
              <option value="<?php echo esc_attr( $slug ); ?>"<?php selected( strtolower( str_replace( ' ', '-', $member->primary_company ) ), $slug ); ?>><?php echo esc_html( $co['name'] ); ?></option>
<?php endforeach; ?>
            </select></div>
          <div class="eid-af-field"><label class="eid-af-label" for="pf-role">Role / Position</label>
            <input type="text" class="eid-af-input no-icon" id="pf-role" name="role" value="<?php echo esc_attr( $member->role ); ?>" placeholder="e.g. Staff, Customer"></div>
          <div class="eid-af-field"><label class="eid-af-label" for="pf-dept">Department</label>
            <input type="text" class="eid-af-input no-icon" id="pf-dept" name="department" value="<?php echo esc_attr( isset( $member->department ) ? $member->department : '' ); ?>" placeholder="e.g. Operations"></div>
        </div>
      </section>

      <section class="eid-pf-sec">
        <h2 class="eid-pf-h"><?php echo EtelID_UI::icon( 'idcard' ); ?> Identity Numbers <em>Read-only</em></h2>
        <div class="eid-pf-grid">
          <div class="eid-af-field"><label class="eid-af-label" for="pf-r-id">Etel-ID</label><input type="text" class="eid-af-input no-icon" id="pf-r-id" readonly value="<?php echo esc_attr( $member->etel_id ); ?>"></div>
          <div class="eid-af-field"><label class="eid-af-label" for="pf-r-fin">FIN Number</label><input type="text" class="eid-af-input no-icon" id="pf-r-fin" readonly value="<?php echo esc_attr( $member->fin ); ?>"></div>
          <div class="eid-af-field"><label class="eid-af-label" for="pf-r-iss">Issue Date</label><input type="text" class="eid-af-input no-icon" id="pf-r-iss" readonly value="<?php echo esc_attr( $member->issue_date ); ?>"></div>
          <div class="eid-af-field"><label class="eid-af-label" for="pf-r-exp">Expiry Date</label><input type="text" class="eid-af-input no-icon" id="pf-r-exp" readonly value="<?php echo esc_attr( $member->expiry_date ); ?>"></div>
        </div>
        <p class="eid-pf-ro"><?php echo EtelID_UI::icon( 'lock' ); ?><span>Identity numbers are assigned by Etel Group and cannot be changed here. Contact admin for corrections.</span></p>
      </section>

      <div class="eid-auth-notice eid-auth-notice-err" id="pf-err" role="alert"><?php echo EtelID_UI::icon( 'alert' ); ?><span id="pf-err-text"></span></div>
      <div class="eid-auth-notice eid-auth-notice-ok" id="pf-ok" role="status"><?php echo EtelID_UI::icon( 'check' ); ?><span id="pf-ok-text"></span></div>
      <div class="eid-step-nav">
        <a class="eid-step-back" href="<?php echo esc_url( $portal ); ?>"><?php echo EtelID_UI::icon( 'x' ); ?><span class="eid-step-back-txt">Cancel</span></a>
        <button type="submit" class="eid-step-next" id="pf-submit-btn"><?php echo EtelID_UI::icon( 'check' ); ?><span id="pf-submit-lbl">Save Profile</span></button>
      </div>
    </form>
  </main>

  <p class="eid-auth-trust"><?php echo EtelID_UI::icon( 'shield-check' ); ?> <span>Secure Etel-ID</span></p>
  <?php echo EtelID_Labels::help_html(); ?>
  <p class="eid-auth-card-footer"><?php echo esc_html( $org_name ); ?> &middot; <?php echo esc_html( $org_site ); ?></p>
</div>
<script src="<?php echo $js( 'pfedit' ); ?>"></script>
<?php etelid_langs_script(); ?>
</body>
</html>
