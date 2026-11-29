<?php
/**
 * Etel-ID Premium — Member Profile Updater v4.0.0
 */
if ( ! defined( 'ABSPATH' ) ) exit;

$member   = EtelID_Auth::get_current_member();
if ( ! $member ) { wp_redirect( home_url('/login/') ); exit; }

$logo_src  = defined('ETELID_LOGO_B64') ? ETELID_LOGO_B64 : ETELID_URL.'public/images/etel-logo.png';
$org_name  = get_option('etelid_org_name','Etel Group');
$companies = EtelID_Generator::companies();
$regions   = EtelID_Generator::regions();
$blood     = EtelID_Generator::blood_types();
$nonce     = wp_create_nonce('etelid_profile_update');
$auth_nonce = wp_create_nonce('etelid_auth');
$ajax      = admin_url('admin-ajax.php');
$card_css  = file_get_contents(ETELID_PATH.'public/css/etelid-card.css');

$parts = explode(' ', trim($member->full_name));
$init  = '';
foreach ($parts as $p) { if ($p) $init .= strtoupper(substr($p,0,1)); }
$init  = substr($init,0,2);
?><!DOCTYPE html>
<html lang="en">
<head>
<link rel="icon" type="image/png" href="<?php echo esc_url( etelid_sites_root() ); ?>/EtelGroup/icons/tab-icon-96.png?v=1">
<link rel="apple-touch-icon" href="<?php echo esc_url( ETELID_URL . 'public/images/etelid-apple-touch-icon.png?v=3' ); ?>">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0">
<title>Edit Profile · <?php echo esc_html($member->full_name); ?></title>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-fonts.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-fonts.css' ) ); ?>">
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-icons.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-icons.css' ) ); ?>">
<style>
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
<?php echo $card_css; ?>

/* ════════════════════════════════════════
   ROOT
════════════════════════════════════════ */
:root{
  --g1:#FDF6D8;--g2:#F5E6A3;--g3:#E8C84A;--g4:#D4AF37;
  --g5:#C8922A;--g6:#A07020;--g7:#7A5518;--g8:#4A3210;--g9:#2A1A06;
  --ink:#1A0E00;--ink2:#3A2200;--ink3:#7A5520;
  --glass:rgba(20,10,0,.52);
  --glass-border:rgba(212,175,55,.28);
  --glass-head:linear-gradient(135deg,rgba(74,50,16,.95),rgba(26,14,0,.88));
}

/* ════════════════════════════════════════
   ANIMATIONS
════════════════════════════════════════ */
@keyframes holo    {0%{background-position:0 0}100%{background-position:300% 0}}
@keyframes slide-up{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:translateY(0)}}
@keyframes shimmer {0%{background-position:-400px 0}100%{background-position:400px 0}}
@keyframes orb1    {0%,100%{transform:translate(0,0)}50%{transform:translate(28px,-18px)}}
@keyframes orb2    {0%,100%{transform:translate(0,0)}50%{transform:translate(-20px,14px)}}
@keyframes check-in{0%{transform:scale(0);opacity:0}70%{transform:scale(1.1)}100%{transform:scale(1);opacity:1}}

/* ════════════════════════════════════════
   PAGE
════════════════════════════════════════ */
body{
  min-height:100vh;font-family:'Cormorant Garamond',serif;
  overflow-x:hidden;position:relative;
  background:
    radial-gradient(ellipse at 18% 8%,  rgba(255,230,80,.22) 0%,transparent 40%),
    radial-gradient(ellipse at 82% 92%, rgba(60,30,0,.32)    0%,transparent 40%),
    linear-gradient(155deg,#2A1600 0%,#5A3A08 15%,#9A6818 30%,
                    #C8922A 44%,#D4AF37 50%,#C8922A 56%,
                    #9A6818 70%,#5A3A08 85%,#2A1600 100%);
}
body::before{
  content:'';position:fixed;inset:0;pointer-events:none;z-index:0;
  background-image:
    repeating-linear-gradient(30deg, transparent 0,transparent 24px,rgba(255,255,255,.022) 24px,rgba(255,255,255,.022) 25px),
    repeating-linear-gradient(-30deg,transparent 0,transparent 24px,rgba(255,255,255,.022) 24px,rgba(255,255,255,.022) 25px);
}
.pf-orb{position:fixed;border-radius:50%;pointer-events:none;z-index:0;filter:blur(70px);}
.pf-orb-1{width:520px;height:520px;top:-150px;left:-150px;
  background:radial-gradient(circle,rgba(255,215,60,.16) 0%,transparent 70%);
  animation:orb1 14s ease-in-out infinite;}
.pf-orb-2{width:420px;height:420px;bottom:-90px;right:-90px;
  background:radial-gradient(circle,rgba(80,40,0,.2) 0%,transparent 70%);
  animation:orb2 18s ease-in-out infinite;}

/* ════════════════════════════════════════
   NAV
════════════════════════════════════════ */
.pf-nav{
  position:sticky;top:0;z-index:200;
  background:linear-gradient(135deg,var(--g9),var(--g8) 40%,var(--g9));
  border-bottom:2px solid var(--g4);height:60px;padding:0 20px;
  display:flex;align-items:center;gap:12px;
  box-shadow:0 4px 28px rgba(10,5,0,.55);
}
.pf-nav::after{
  content:'';position:absolute;bottom:-2px;left:0;right:0;height:2px;
  background:linear-gradient(90deg,transparent,var(--g5),var(--g2),var(--g1),var(--g2),var(--g5),transparent);
  background-size:300% 100%;animation:holo 4s linear infinite;
}
.pf-nav-logo{height:36px;width:auto;object-fit:contain;flex-shrink:0;
  filter:brightness(1.2) drop-shadow(0 2px 8px rgba(0,0,0,.5));}
.pf-nav-text{flex:1;}
.pf-nav-title{font-family:'Syne',sans-serif;font-size:15px;font-weight:800;color:var(--g1);}
.pf-nav-sub{font-family:'Noto Sans Ethiopic',sans-serif;font-size:9px;color:var(--g4);display:block;}
.pf-nav-back{
  display:inline-flex;align-items:center;gap:6px;padding:8px 14px;
  background:rgba(212,175,55,.1);border:1.5px solid rgba(212,175,55,.28);
  border-radius:8px;color:var(--g2);font-family:'Syne',sans-serif;
  font-size:11px;font-weight:800;text-decoration:none;flex-shrink:0;
  transition:all .15s;
}
.pf-nav-back:hover{background:rgba(212,175,55,.18);color:var(--g1);text-decoration:none;}

/* ════════════════════════════════════════
   CONTENT
════════════════════════════════════════ */
.pf-wrap{max-width:740px;margin:0 auto;padding:24px 16px 60px;position:relative;z-index:1;}

/* ════════════════════════════════════════
   MEMBER STRIP
════════════════════════════════════════ */
.pf-member-strip{
  display:flex;align-items:center;gap:14px;flex-wrap:wrap;
  padding:16px 20px;
  background:var(--glass);border:1.5px solid var(--glass-border);
  border-radius:14px;margin-bottom:22px;
  backdrop-filter:blur(12px);
  box-shadow:0 4px 20px rgba(0,0,0,.25);
  animation:slide-up .4s ease both;
}
.pf-av{
  width:58px;height:58px;border-radius:50%;
  background:linear-gradient(135deg,var(--g5),var(--g7));
  border:2.5px solid var(--g4);
  display:flex;align-items:center;justify-content:center;
  font-family:'Syne',sans-serif;font-size:20px;font-weight:800;color:var(--g1);
  overflow:hidden;flex-shrink:0;
  box-shadow:0 0 0 4px rgba(212,175,55,.15);
}
.pf-av img{width:100%;height:100%;object-fit:cover;border-radius:50%;}
.pf-member-name{font-family:'Syne',sans-serif;font-size:17px;font-weight:800;color:var(--g1);line-height:1.2;}
.pf-member-id{font-family:'JetBrains Mono',monospace;font-size:10px;color:var(--g4);letter-spacing:1.5px;margin-top:2px;display:block;}

/* ════════════════════════════════════════
   SECTION CARDS
════════════════════════════════════════ */
.pf-section{
  background:var(--glass);
  border:1.5px solid var(--glass-border);
  border-radius:18px;overflow:hidden;
  backdrop-filter:blur(14px);
  box-shadow:0 8px 36px rgba(10,5,0,.3),inset 0 1px 0 rgba(255,255,255,.07);
  margin-bottom:16px;
  animation:slide-up .4s ease both;
}
.pf-section-head{
  padding:14px 20px;
  background:var(--glass-head);
  border-bottom:1.5px solid rgba(212,175,55,.28);
  display:flex;align-items:center;gap:10px;
  position:relative;overflow:hidden;
}
.pf-section-head::after{
  content:'';position:absolute;bottom:0;left:0;right:0;height:1px;
  background:linear-gradient(90deg,transparent,var(--g4),transparent);
}
.pf-section-icon{
  width:34px;height:34px;border-radius:10px;
  background:linear-gradient(135deg,var(--g6),var(--g8));
  display:flex;align-items:center;justify-content:center;
  font-size:16px;flex-shrink:0;
  box-shadow:0 2px 8px rgba(0,0,0,.3);
}
.pf-section-head h3{
  font-family:'Syne',sans-serif;font-size:13px;font-weight:800;
  color:var(--g1);flex:1;margin:0;letter-spacing:.3px;
}
.pf-section-body{padding:20px;}

/* ════════════════════════════════════════
   FORM GRID + FIELDS
════════════════════════════════════════ */
.pf-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;}
@media(max-width:540px){.pf-grid{grid-template-columns:1fr;}}
.pf-field{display:flex;flex-direction:column;gap:5px;}
.pf-field.full{grid-column:1/-1;}
.pf-label{
  font-family:'JetBrains Mono',monospace;font-size:9.5px;font-weight:700;
  color:var(--g5);text-transform:uppercase;letter-spacing:1.8px;
  display:flex;align-items:center;gap:4px;
}
.pf-label .req{color:#f87171;}

.pf-input,.pf-select,.pf-textarea{
  width:100%;padding:12px 14px;
  background:rgba(212,175,55,.07);
  border:1.5px solid rgba(212,175,55,.22);
  border-radius:10px;
  font-size:15px;font-family:'Cormorant Garamond',serif;
  color:var(--g1);
  transition:border-color .2s,box-shadow .2s,background .2s;
  -webkit-appearance:none;appearance:none;
  box-shadow:inset 0 2px 4px rgba(0,0,0,.15);
}
.pf-input:focus,.pf-select:focus,.pf-textarea:focus{
  border-color:var(--g4);outline:none;
  background:rgba(212,175,55,.1);
  box-shadow:0 0 0 3px rgba(212,175,55,.15),inset 0 2px 4px rgba(0,0,0,.08);
}
.pf-input::placeholder{color:rgba(212,175,55,.3);}
.pf-input[readonly]{opacity:.55;cursor:default;}
.pf-select option{background:#2A1A06;color:var(--g1);}
.pf-textarea{resize:vertical;min-height:90px;line-height:1.6;}

/* ════════════════════════════════════════
   PHOTO UPLOAD
════════════════════════════════════════ */
.pf-photo-area{
  display:flex;align-items:center;gap:20px;
  padding:16px;
  background:rgba(212,175,55,.06);border:2px dashed rgba(212,175,55,.28);
  border-radius:12px;cursor:pointer;transition:all .2s;
}
.pf-photo-area:hover{background:rgba(212,175,55,.1);border-color:rgba(212,175,55,.5);}
.pf-photo-preview{
  width:80px;height:80px;border-radius:50%;flex-shrink:0;
  background:linear-gradient(135deg,var(--g7),var(--g8));
  border:2.5px solid var(--g4);overflow:hidden;
  display:flex;align-items:center;justify-content:center;
  font-family:'Syne',sans-serif;font-size:24px;font-weight:800;color:var(--g1);
  box-shadow:0 0 0 4px rgba(212,175,55,.15);
}
.pf-photo-preview img{width:100%;height:100%;object-fit:cover;border-radius:50%;}
.pf-photo-lbl{font-family:'JetBrains Mono',monospace;font-size:10px;color:var(--g4);text-transform:uppercase;letter-spacing:1.5px;margin-bottom:3px;}
.pf-photo-sub{font-size:12px;color:var(--g5);}

/* ════════════════════════════════════════
   SUBMIT + MESSAGES
════════════════════════════════════════ */
.pf-submit-wrap{display:flex;align-items:center;gap:12px;flex-wrap:wrap;}
.pf-submit-btn{
  display:inline-flex;align-items:center;gap:8px;
  padding:13px 28px;border:none;border-radius:10px;
  background:linear-gradient(135deg,var(--g9),var(--g7),var(--g5),var(--g4));
  color:var(--g1);font-family:'Syne',sans-serif;font-size:15px;font-weight:800;
  cursor:pointer;letter-spacing:.3px;
  box-shadow:0 5px 0 var(--g9),0 8px 22px rgba(80,40,0,.3);
  transition:all .15s;position:relative;overflow:hidden;
}
.pf-submit-btn::before{
  content:'';position:absolute;top:0;left:-100%;width:50%;height:100%;
  background:linear-gradient(90deg,transparent,rgba(255,255,255,.12),transparent);
  animation:shimmer 2.5s infinite;
}
.pf-submit-btn:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 6px 0 var(--g9),0 10px 26px rgba(80,40,0,.35);}
.pf-submit-btn:disabled{opacity:.7;cursor:not-allowed;transform:none;}
.pf-cancel-btn{
  display:inline-flex;align-items:center;gap:6px;
  padding:13px 20px;border-radius:10px;
  background:rgba(212,175,55,.08);border:1.5px solid rgba(212,175,55,.25);
  color:var(--g4);font-family:'Syne',sans-serif;font-size:13px;font-weight:800;
  text-decoration:none;transition:all .15s;cursor:pointer;
}
.pf-cancel-btn:hover{background:rgba(212,175,55,.15);color:var(--g2);text-decoration:none;}
.pf-msg{
  display:none;padding:12px 16px;border-radius:10px;
  font-family:'JetBrains Mono',monospace;font-size:12px;
  margin-top:14px;letter-spacing:.3px;
}
.pf-msg-ok {background:rgba(34,197,94,.1);color:#86efac;border:1px solid rgba(34,197,94,.25);}
.pf-msg-err{background:rgba(239,68,68,.1);color:#fca5a5;border:1px solid rgba(239,68,68,.25);}

/* ════════════════════════════════════════
   READONLY BADGE
════════════════════════════════════════ */
.pf-readonly-note{
  display:flex;align-items:center;gap:8px;
  padding:10px 14px;
  background:rgba(212,175,55,.06);border:1px solid rgba(212,175,55,.15);
  border-radius:8px;margin-top:10px;
  font-family:'JetBrains Mono',monospace;font-size:10px;color:var(--g5);
  letter-spacing:.5px;
}

/* ════════════════════════════════════════
   FOOTER
════════════════════════════════════════ */
.pf-footer{
  text-align:center;padding:20px 0 0;
  font-family:'JetBrains Mono',monospace;font-size:8px;
  color:rgba(212,175,55,.28);letter-spacing:2px;text-transform:uppercase;
}
</style>
</head>
<body>
<div class="pf-orb pf-orb-1"></div>
<div class="pf-orb pf-orb-2"></div>

<!-- NAV -->
<nav class="pf-nav">
  <img src="<?php echo esc_attr($logo_src); ?>" alt="" class="pf-nav-logo">
  <div class="pf-nav-text">
    <div class="pf-nav-title">Edit Profile</div>
    <span class="pf-nav-sub">ኢትኤል ቡድን · Member Information</span>
  </div>
  <a href="<?php echo esc_url(home_url('/portal/')); ?>" class="pf-nav-back">
    <i class="ti ti-arrow-left"></i> Portal
  </a>
</nav>

<div class="pf-wrap">

  <!-- Member strip -->
  <div class="pf-member-strip">
    <div class="pf-av" id="pf-av-display">
      <?php if (!empty($member->photo_url)): ?>
      <img src="<?php echo esc_url($member->photo_url); ?>" alt="" id="pf-av-img">
      <?php else: ?>
      <span id="pf-av-init"><?php echo esc_html($init); ?></span>
      <?php endif; ?>
    </div>
    <div>
      <div class="pf-member-name" id="pf-display-name"><?php echo esc_html($member->full_name); ?></div>
      <span class="pf-member-id"><?php echo esc_html($member->etel_id); ?> · <?php echo esc_html(ucfirst($member->tier ?: 'Standard')); ?></span>
    </div>
    <div style="margin-left:auto;font-family:'JetBrains Mono',monospace;font-size:9px;color:rgba(212,175,55,.4);text-align:right;">
      Issued: <?php echo esc_html($member->issue_date); ?><br>
      Expires: <?php echo esc_html($member->expiry_date); ?>
    </div>
  </div>

  <?php
    /* Limited (Ride-only) account created by the simplified Quick Register:
     * show exactly which items still unlock every other Etel service. */
    $lim_on      = ! empty( $member->profile_limited );
    $lim_missing = $lim_on ? EtelID_DB::missing_profile_items( $member ) : array();
  ?>
  <?php if ( $lim_on ) : ?>
  <div id="limited-card" style="background:rgba(230,126,34,.10);border:1px solid rgba(230,126,34,.45);border-radius:12px;padding:16px 18px;margin-bottom:18px;">
    <div style="font-size:14px;font-weight:700;color:#F5B041;margin-bottom:6px;">Your Etel-ID is limited to Ride</div>
    <div style="font-size:12.5px;color:#E8D9B0;margin-bottom:12px;">
      Add the items below to unlock Delivery, Market, Pay and every other Etel service. Ride keeps working in the meantime.
    </div>
    <?php
      $lim_items = array(
        'photo'       => 'Profile photo (Upload Photo, further down this page)',
        'fayda_front' => 'Fayda ID - front side (Add Fayda ID below)',
        'fayda_back'  => 'Fayda ID - back side (Add Fayda ID below)',
      );
      foreach ( $lim_items as $lim_key => $lim_label ) :
        $lim_done = ! in_array( $lim_key, $lim_missing, true );
    ?>
    <div style="display:flex;align-items:center;gap:10px;font-size:13px;color:<?php echo $lim_done ? '#6ee7a0' : '#FFFEF8'; ?>;margin:4px 0;">
      <span style="font-weight:800;width:16px;text-align:center;"><?php echo $lim_done ? '&#10003;' : '&#9675;'; ?></span>
      <span><?php echo esc_html( $lim_label ); ?></span>
    </div>
    <?php endforeach; ?>
  </div>
  <?php endif; ?>

  <?php
    $fid_kyc    = isset($member->kyc_level) ? (int) $member->kyc_level : 0;
    $fid_status = isset($member->pass2_status) ? $member->pass2_status : '';
    $fid_note   = isset($member->pass2_review_note) ? $member->pass2_review_note : '';
  ?>
  <?php if ( $fid_kyc < 2 ) : ?>
  <div id="fid-banner" style="background:rgba(212,175,55,.1);border:1px solid rgba(212,175,55,.35);border-radius:12px;padding:14px 16px;margin-bottom:18px;">
    <?php if ( $fid_status === 'pending' ) : ?>
      <div style="font-size:13px;color:#F2CC6B;">⏳ Your Fayda ID photos are submitted and waiting for admin review. We'll unlock Etel Pay as soon as they're approved.</div>
    <?php else: ?>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;cursor:pointer;" onclick="fidToggle()">
        <div style="font-size:13px;color:#F2CC6B;">⚠️ Add your Fayda ID to pass verification 2 and unlock Etel Pay.</div>
        <span style="font-size:11px;color:#D4AF37;text-decoration:underline;">Add Fayda ID →</span>
      </div>
      <?php if ( $fid_status === 'rejected' && $fid_note ) : ?>
      <div style="font-size:12px;color:#ef9a9a;margin-top:8px;">Last submission was rejected: <?php echo esc_html($fid_note); ?> — please retake the photos.</div>
      <?php endif; ?>
      <div id="fid-upload" style="display:none;margin-top:14px;border-top:1px solid rgba(212,175,55,.2);padding-top:14px;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <label style="cursor:pointer;background:rgba(255,255,255,.06);border:1px solid rgba(212,175,55,.3);border-radius:8px;padding:10px 14px;font-size:12px;color:#fff;">
            <!-- capture="environment" removed - it forced the camera
                 open directly and skipped the browser's native picker,
                 so there was no way to choose an existing photo from
                 the gallery/files. Same accept="image/*" without
                 capture already works both ways for the Profile Photo
                 upload just below (pf-photo-file) - this brings Fayda
                 front/back in line with that, using the OS/browser's
                 own file picker (which offers "Take Photo" AND "Choose
                 from Library/Files" together) instead of forcing one. -->
            <input type="file" accept="image/*" id="fid-front" style="display:none;" onchange="fidPreview('front')">📷 Front of Fayda ID
          </label>
          <label style="cursor:pointer;background:rgba(255,255,255,.06);border:1px solid rgba(212,175,55,.3);border-radius:8px;padding:10px 14px;font-size:12px;color:#fff;">
            <input type="file" accept="image/*" id="fid-back" style="display:none;" onchange="fidPreview('back')">📷 Back of Fayda ID
          </label>
        </div>
        <div id="fid-preview" style="display:flex;gap:8px;margin-bottom:10px;"></div>
        <button type="button" id="fid-submit" disabled onclick="fidSubmit()" style="background:linear-gradient(135deg,#C8960C,#D4AF37);color:#0d0d0d;font-weight:700;border:none;border-radius:8px;padding:10px 18px;font-size:13px;cursor:pointer;opacity:.5;">Submit for Review</button>
        <div id="fid-msg" style="font-size:12px;margin-top:8px;"></div>
      </div>
    <?php endif; ?>
  </div>
  <?php endif; ?>

  <form id="pf-form" autocomplete="off">

    <!-- ══ PHOTO ══ -->
    <div class="pf-section" style="animation-delay:.05s">
      <div class="pf-section-head">
        <div class="pf-section-icon">📸</div>
        <h3>Profile Photo</h3>
      </div>
      <div class="pf-section-body">
        <input type="hidden" name="photo_url" id="pf-photo-url"
          value="<?php echo esc_attr($member->photo_url); ?>">
        <div class="pf-photo-area" onclick="document.getElementById('pf-photo-file').click()">
          <div class="pf-photo-preview" id="pf-photo-preview">
            <?php if (!empty($member->photo_url)): ?>
            <img src="<?php echo esc_url($member->photo_url); ?>" alt="">
            <?php else: echo esc_html($init); endif; ?>
          </div>
          <div>
            <div class="pf-photo-lbl">Upload Photo</div>
            <div class="pf-photo-sub">JPG, PNG or WebP · Max 2MB<br>Will appear on your ID card.</div>
          </div>
        </div>
        <input type="file" id="pf-photo-file" accept="image/*"
          style="display:none" onchange="handlePhotoFile(this)">
      </div>
    </div>

    <!-- ══ PERSONAL ══ -->
    <div class="pf-section" style="animation-delay:.1s">
      <div class="pf-section-head">
        <div class="pf-section-icon">👤</div>
        <h3>Personal Information</h3>
      </div>
      <div class="pf-section-body">
        <div class="pf-grid">
          <div class="pf-field">
            <label class="pf-label">Full Name (Latin) <span class="req">*</span></label>
            <input type="text" class="pf-input" name="full_name"
              value="<?php echo esc_attr($member->full_name); ?>" required>
          </div>
          <div class="pf-field">
            <label class="pf-label">Full Name (Amharic)</label>
            <input type="text" class="pf-input" name="full_name_am"
              value="<?php echo esc_attr($member->full_name_am); ?>"
              placeholder="ሙሉ ስም" style="font-family:'Noto Sans Ethiopic',sans-serif;">
          </div>
          <div class="pf-field">
            <label class="pf-label">Date of Birth</label>
            <input type="date" class="pf-input" name="dob"
              value="<?php echo esc_attr($member->dob); ?>">
          </div>
          <div class="pf-field">
            <label class="pf-label">Sex</label>
            <select class="pf-select" name="sex">
              <option value="Male"   <?php selected($member->sex,'Male'); ?>>Male | ወንድ</option>
              <option value="Female" <?php selected($member->sex,'Female'); ?>>Female | ሴት</option>
              <option value="Other"  <?php selected($member->sex,'Other'); ?>>Other</option>
            </select>
          </div>
          <div class="pf-field">
            <label class="pf-label">Blood Type</label>
            <select class="pf-select" name="blood_type">
              <option value="">— Optional —</option>
              <?php foreach ($blood as $bt): ?>
              <option value="<?php echo esc_attr($bt); ?>"
                <?php selected($member->blood_type,$bt); ?>><?php echo esc_html($bt); ?></option>
              <?php endforeach; ?>
            </select>
          </div>
          <div class="pf-field">
            <label class="pf-label">Nationality</label>
            <input type="text" class="pf-input" name="nationality"
              value="<?php echo esc_attr($member->nationality ?: 'Ethiopian'); ?>">
          </div>
        </div>
      </div>
    </div>

    <!-- ══ CONTACT ══ -->
    <div class="pf-section" style="animation-delay:.15s">
      <div class="pf-section-head">
        <div class="pf-section-icon">📞</div>
        <h3>Contact Information</h3>
      </div>
      <div class="pf-section-body">
        <div class="pf-grid">
          <div class="pf-field">
            <label class="pf-label">Phone <span class="req">*</span></label>
            <input type="tel" class="pf-input" name="phone" readonly
              value="<?php echo esc_attr($member->phone); ?>"
              placeholder="+251 9XX XXX XXX" required>
            <div style="font-size:11px;opacity:.7;margin-top:4px">Your phone number identifies you in every Etel service, so it can only be changed by Etel support after they check it is really you.</div>
          </div>
          <div class="pf-field">
            <label class="pf-label">Email</label>
            <input type="email" class="pf-input" name="email"
              value="<?php echo esc_attr($member->email); ?>"
              placeholder="you@example.com">
          </div>
          <div class="pf-field" id="pf-curpw-wrap" style="display:none">
            <label class="pf-label">Current password (needed to change your email)</label>
            <input type="password" class="pf-input" name="current_password" autocomplete="current-password">
          </div>
        </div>
      </div>
    </div>

    <!-- ══ ADDRESS ══ -->
    <div class="pf-section" style="animation-delay:.2s">
      <div class="pf-section-head">
        <div class="pf-section-icon">📍</div>
        <h3>Address</h3>
      </div>
      <div class="pf-section-body">
        <div class="pf-grid">
          <div class="pf-field">
            <label class="pf-label">Region</label>
            <select class="pf-select" name="region">
              <option value="">— Select Region —</option>
              <?php foreach ($regions as $r): ?>
              <option value="<?php echo esc_attr($r); ?>"
                <?php selected($member->region,$r); ?>><?php echo esc_html($r); ?></option>
              <?php endforeach; ?>
            </select>
          </div>
          <div class="pf-field">
            <label class="pf-label">Zone / City</label>
            <input type="text" class="pf-input" name="zone"
              value="<?php echo esc_attr($member->zone); ?>"
              placeholder="e.g. Hawassa">
          </div>
          <div class="pf-field full">
            <label class="pf-label">Woreda / Sub-city</label>
            <input type="text" class="pf-input" name="woreda"
              value="<?php echo esc_attr(isset($member->woreda) ? $member->woreda : ''); ?>"
              placeholder="e.g. Bole">
          </div>
        </div>
      </div>
    </div>

    <!-- ══ COMPANY ══ -->
    <div class="pf-section" style="animation-delay:.25s">
      <div class="pf-section-head">
        <div class="pf-section-icon">🏢</div>
        <h3>Company & Role</h3>
      </div>
      <div class="pf-section-body">
        <div class="pf-grid">
          <div class="pf-field">
            <label class="pf-label">Primary Company</label>
            <select class="pf-select" name="primary_company_slug">
              <?php foreach ($companies as $slug => $co): ?>
              <option value="<?php echo esc_attr($slug); ?>"
                <?php selected(strtolower(str_replace(' ','-',$member->primary_company)),$slug); ?>>
                <?php echo esc_html($co['name']); ?>
              </option>
              <?php endforeach; ?>
            </select>
          </div>
          <div class="pf-field">
            <label class="pf-label">Role / Position</label>
            <input type="text" class="pf-input" name="role"
              value="<?php echo esc_attr($member->role); ?>"
              placeholder="e.g. Staff, Customer">
          </div>
          <div class="pf-field">
            <label class="pf-label">Department</label>
            <input type="text" class="pf-input" name="department"
              value="<?php echo esc_attr(isset($member->department) ? $member->department : ''); ?>"
              placeholder="e.g. Operations">
          </div>
        </div>
      </div>
    </div>

    <!-- ══ READ-ONLY ID INFO ══ -->
    <div class="pf-section" style="animation-delay:.3s">
      <div class="pf-section-head">
        <div class="pf-section-icon">🪪</div>
        <h3>Identity Numbers</h3>
        <span style="font-family:'JetBrains Mono',monospace;font-size:9px;color:rgba(212,175,55,.4);letter-spacing:1px;">READ-ONLY</span>
      </div>
      <div class="pf-section-body">
        <div class="pf-grid">
          <div class="pf-field">
            <label class="pf-label">Etel-ID</label>
            <input type="text" class="pf-input" readonly
              value="<?php echo esc_attr($member->etel_id); ?>">
          </div>
          <div class="pf-field">
            <label class="pf-label">FIN Number</label>
            <input type="text" class="pf-input" readonly
              value="<?php echo esc_attr($member->fin); ?>">
          </div>
          <div class="pf-field">
            <label class="pf-label">Issue Date</label>
            <input type="text" class="pf-input" readonly
              value="<?php echo esc_attr($member->issue_date); ?>">
          </div>
          <div class="pf-field">
            <label class="pf-label">Expiry Date</label>
            <input type="text" class="pf-input" readonly
              value="<?php echo esc_attr($member->expiry_date); ?>">
          </div>
        </div>
        <div class="pf-readonly-note">
          <i class="ti ti-lock" style="font-size:14px;"></i>
          Identity numbers are assigned by Etel Group and cannot be changed here.
          Contact admin for corrections.
        </div>
      </div>
    </div>

    <!-- ══ SUBMIT ══ -->
    <div class="pf-section" style="animation-delay:.35s">
      <div class="pf-section-body">
        <div class="pf-submit-wrap">
          <button type="submit" class="pf-submit-btn" id="pf-submit-btn">
            <i class="ti ti-device-floppy"></i>
            <span id="pf-submit-lbl">Save Profile</span>
          </button>
          <a href="<?php echo esc_url(home_url('/portal/')); ?>" class="pf-cancel-btn">
            <i class="ti ti-x"></i> Cancel
          </a>
        </div>
        <div class="pf-msg" id="pf-msg"></div>
      </div>
    </div>

  </form>

  <div class="pf-footer">
    <?php echo esc_html($org_name); ?> · ኢትኤል ቡድን · v<?php echo ETELID_VERSION; ?>
  </div>
</div><!-- /pf-wrap -->

<script>
var _PF = {
  ajax:  '<?php echo esc_js($ajax); ?>',
  nonce: '<?php echo esc_js($nonce); ?>',
  authNonce: '<?php echo esc_js($auth_nonce); ?>'
};

/* ── Fayda ID Pass 2 self-submit ── */
var _fidData = {};
function fidToggle() {
  var el = document.getElementById('fid-upload');
  if (el) el.style.display = (el.style.display === 'none' ? 'block' : 'none');
}
function fidPreview(side) {
  var input = document.getElementById('fid-' + side);
  var f = input.files[0];
  if (!f) return;
  var reader = new FileReader();
  reader.onload = function(e) {
    _fidData[side] = e.target.result;
    var prev = document.getElementById('fid-preview');
    var existing = document.getElementById('fid-prev-' + side);
    var imgHtml = '<img id="fid-prev-' + side + '" src="' + e.target.result + '" style="max-width:120px;max-height:80px;border-radius:6px;border:1px solid rgba(212,175,55,.3);">';
    if (existing) { existing.outerHTML = imgHtml; } else { prev.insertAdjacentHTML('beforeend', imgHtml); }
    var btn = document.getElementById('fid-submit');
    if (_fidData.front && _fidData.back) { btn.disabled = false; btn.style.opacity = '1'; }
  };
  reader.readAsDataURL(f);
}
function fidSubmit() {
  if (!_fidData.front || !_fidData.back) return;
  var btn = document.getElementById('fid-submit');
  var msg = document.getElementById('fid-msg');
  btn.disabled = true; btn.textContent = 'Submitting…';
  var body = 'action=etelid_fayda_id_submit&nonce=' + encodeURIComponent(_PF.authNonce)
    + '&front_image=' + encodeURIComponent(_fidData.front)
    + '&back_image=' + encodeURIComponent(_fidData.back);
  fetch(_PF.ajax, { method: 'POST', headers: {'Content-Type':'application/x-www-form-urlencoded'}, body: body, credentials: 'same-origin' })
    .then(function(r){ return r.json(); })
    .then(function(j){
      msg.style.color = j.success ? '#6ee7a0' : '#ef9a9a';
      msg.textContent = (j.data && j.data.message) ? j.data.message : (j.success ? 'Submitted.' : 'Something went wrong.');
      if (j.success) { setTimeout(function(){ window.location.reload(); }, 1400); }
      else { btn.disabled = false; btn.textContent = 'Submit for Review'; }
    })
    .catch(function(){
      msg.style.color = '#ef9a9a';
      msg.textContent = 'Network error. Please try again.';
      btn.disabled = false; btn.textContent = 'Submit for Review';
    });
}

/* ── Photo preview + compress ── */
function updatePhotoPreview(url) {
  var p   = document.getElementById('pf-photo-preview');
  var av  = document.getElementById('pf-av-display');
  var img = '<img src="'+url+'" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">';
  if (p)  p.innerHTML  = img;
  if (av) av.innerHTML = img;
}

function handlePhotoFile(input) {
  if (!input.files || !input.files[0]) return;
  var file = input.files[0];

  /* Validate type */
  if (!file.type.match(/^image\//)) {
    alert('Please select an image file (JPG, PNG, WebP).');
    return;
  }

  /* Compress using canvas before storing as base64
   * Resize to max 400×400px and compress to JPEG 80% */
  var reader = new FileReader();
  reader.onload = function(e) {
    var img = new Image();
    img.onload = function() {
      var MAX = 400;
      var w = img.width, h = img.height;
      if (w > MAX || h > MAX) {
        if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
        else       { w = Math.round(w * MAX / h); h = MAX; }
      }
      var canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      var ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      var compressed = canvas.toDataURL('image/jpeg', 0.80);
      document.getElementById('pf-photo-url').value = compressed;
      updatePhotoPreview(compressed);
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

/* Changing the email address asks for the current password. */
(function () {
  var em = document.querySelector('[name=email]'), wrap = document.getElementById('pf-curpw-wrap');
  if (!em || !wrap) return;
  var orig = (em.value || '').trim().toLowerCase();
  em.addEventListener('input', function () {
    wrap.style.display = ((em.value || '').trim().toLowerCase() !== orig) ? '' : 'none';
  });
})();

/* ── Form submit ── */
document.getElementById('pf-form').addEventListener('submit', function(e) {
  e.preventDefault();
  var btn = document.getElementById('pf-submit-btn');
  var lbl = document.getElementById('pf-submit-lbl');
  var msg = document.getElementById('pf-msg');
  btn.disabled = true;
  lbl.textContent = 'Saving…';
  msg.style.display = 'none';

  var data   = new FormData(this);
  var body   = 'action=etelid_profile_update&nonce=' + _PF.nonce;
  data.forEach(function(v, k) {
    body += '&' + encodeURIComponent(k) + '=' + encodeURIComponent(v);
  });

  fetch(_PF.ajax, {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body: body
  }).then(function(r){ return r.json(); }).then(function(res) {
    if (res.success) {
      msg.className = 'pf-msg pf-msg-ok';
      msg.innerHTML = '✓ ' + (res.data.message || 'Profile updated successfully!');
      msg.style.display = 'block';
      /* Live update name in strip */
      var name   = document.querySelector('[name=full_name]').value;
      var nameEl = document.getElementById('pf-display-name');
      if (nameEl && name) nameEl.textContent = name;
      /* Live update photo */
      var photoUrl = document.getElementById('pf-photo-url').value;
      if (photoUrl) updatePhotoPreview(photoUrl);
      /* Scroll to message */
      msg.scrollIntoView({behavior:'smooth', block:'center'});
      /* Auto-redirect after 2s */
      setTimeout(function(){
        window.location.href = '<?php echo esc_js(home_url("/portal/")); ?>';
      }, 2000);
    } else {
      msg.className = 'pf-msg pf-msg-err';
      msg.innerHTML = '✗ ' + (res.data && res.data.message ? res.data.message : 'Update failed. Please try again.');
      msg.style.display = 'block';
      msg.scrollIntoView({behavior:'smooth', block:'center'});
    }
    btn.disabled = false;
    lbl.textContent = 'Save Profile';
  }).catch(function() {
    btn.disabled = false;
    lbl.textContent = 'Save Profile';
    msg.className = 'pf-msg pf-msg-err';
    msg.innerHTML = '✗ Network error. Please try again.';
    msg.style.display = 'block';
  });
});
</script>
<!-- ETEL AI -- cross-company assistant widget -->
<script src="<?php echo esc_url( etelid_sites_root() ); ?>/EtelAi/etel-ai-widget.js" data-project="etel-id"></script>
<script src="<?php echo esc_url( etelid_sites_root() ); ?>/delivery/js/etel-help-fab.js" data-app="id" defer></script>
<script src="<?php echo esc_url( etelid_sites_root() ); ?>/delivery/js/etel-langs.js?v=11" data-walk-am="1" defer></script>
</body>
</html>
