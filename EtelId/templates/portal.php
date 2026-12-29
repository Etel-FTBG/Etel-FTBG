<?php
/**
 * Etel-ID Premium — Member Portal v4.0.0
 * Premium standalone page. No WP theme.
 */
if ( ! defined( 'ABSPATH' ) ) exit;

$member = EtelID_Auth::get_current_member();
if ( ! $member ) { wp_redirect( home_url('/login/') ); exit; }

$verify_url   = EtelID_QR::verify_url( $member->etel_id );
/* rawurlencode handles Ethiopic characters in ID prefix (e.g. ኤ.E-2026-00002) */
$print_url    = home_url('/print/'  . rawurlencode($member->etel_id));
$org_name     = get_option('etelid_org_name','Etel Group');
/* Quick-launch links to the group's other apps. The addresses are options (Etel-ID > Settings), nothing is hardcoded. */
$driver_app_url   = etelid_short_app_url( etelid_sibling_url( get_option('etelid_driver_app_url', '') ?: 'https://ethelmarket.com/delivery/driver/' ) );
$rider_app_url    = etelid_short_app_url( etelid_sibling_url( get_option('etelid_ride_app_url', '') ?: 'https://ethelmarket.com/delivery/ride/' ) );
$customer_app_url = etelid_short_app_url( etelid_sibling_url( get_option('etelid_customer_app_url', '') ?: 'https://ethelmarket.com/delivery/customer.html' ) );
/* The group's other systems; addresses are options, nothing hardcoded. */
$more_apps = array(
    array( 'EtelPay',     'etel-pay-badge.webp',     'etelid_pay_app_url',     'https://pay.etel.et/' ),
    array( 'EtelGebeya',  'etel-gebeya-badge.webp',  'etelid_gebeya_app_url',  'https://shop.etel.et/' ),
    array( 'EtelMadeya',  'etel-madeya-badge.webp',  'etelid_madeya_app_url',  'https://gas.etel.et/' ),
);
$logo_src     = defined('ETELID_LOGO_B64') ? ETELID_LOGO_B64 : ETELID_URL.'public/images/etel-logo.png';
$nonce        = wp_create_nonce('etelid_auth');
$ajax         = admin_url('admin-ajax.php');
$card_css     = file_get_contents(ETELID_PATH.'public/css/etelid-card.css');

/* Member helpers */
$parts = explode(' ', trim($member->full_name));
$init  = '';
foreach ($parts as $p) { if ($p) $init .= strtoupper(substr($p,0,1)); }
$init  = substr($init,0,2);

$expiry_ts    = $member->expiry_date ? strtotime($member->expiry_date) : 0;
$days_left    = $expiry_ts ? max(0, round(($expiry_ts - time()) / 86400)) : 0;
$expiry_warn  = $days_left > 0 && $days_left < 90;

/* Admin check */
/* Strict admin check: only the member set in Settings (etelid_admin_member_id). */
$is_admin = EtelID_Auth::is_site_admin( $member );
/* Data for the in-portal Fayda Quick Register modal (admin only — no
 * point loading these for the ~99% of visits that aren't the admin). */
$fayda_companies = $is_admin ? EtelID_Generator::companies() : array();
$fayda_regions    = $is_admin ? EtelID_Generator::regions()   : array();
$fayda_nonce      = $is_admin ? wp_create_nonce( 'etelid_auth' ) : '';
?><!DOCTYPE html>
<html lang="en">
<head>
<link rel="icon" type="image/png" href="<?php echo esc_url( etelid_sites_root() ); ?>/EtelGroup/icons/tab-icon-96.png?v=1">
<link rel="apple-touch-icon" href="<?php echo esc_url( ETELID_URL . 'public/images/etelid-apple-touch-icon.png?v=3' ); ?>">
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0">
<title>My Etel-ID · <?php echo esc_html($member->full_name); ?></title>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-fonts.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-fonts.css' ) ); ?>">
<?php echo EtelID_Labels::base_css_tag(); ?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-portal-base.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-portal-base.css' ) ); ?>">
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-icons.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-icons.css' ) ); ?>">
<style>
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
<?php echo $card_css; ?>

.p-status-lbl{font-family:'Outfit',sans-serif;font-size:13px;color:var(--g3);letter-spacing:1.5px;text-transform:uppercase;}
<?php if($expiry_warn): ?>
.p-expiry-warn{
  display:flex;align-items:center;gap:10px;
  padding:12px 16px;
  background:rgba(245,158,11,.1);border:1px solid rgba(245,158,11,.3);
  border-radius:10px;margin-bottom:16px;
  font-family:'Outfit',sans-serif;font-size:13px;color:#fcd34d;
}
<?php endif; ?>

/* ════════════════════════════════════════════════
   ACTION BUTTONS GRID
════════════════════════════════════════════════ */
.p-actions{
  display:grid;
  grid-template-columns:repeat(auto-fill,minmax(110px,1fr));
  gap:10px;margin-bottom:24px;
}
.p-action.admin{border-color:rgba(34,197,94,.22);background:rgba(34,197,94,.06);}
.p-action.admin:hover{border-color:rgba(34,197,94,.45);background:rgba(34,197,94,.1);}
.p-action.admin .p-action-icon{background:linear-gradient(135deg,#166534,#15803d);}
@media(max-width:800px){.p-grid{grid-template-columns:1fr;}}
/* FLIPPED state: front hides, back shows */
.p-card-wrap.flipped .p-card-face:first-child{
  opacity:0;
  transform:scale(0.97);
  z-index:1;
  pointer-events:none;
}
.p-card-wrap.flipped .p-card-face-back{
  opacity:1;
  transform:scale(1);
  z-index:2;
  pointer-events:auto;
}
.p-card-face .eid-card-front,
.p-card-face .eid-card-back{
  position:absolute!important;
  inset:0;border-radius:10px;
}
@keyframes scan-line{0%{top:0;opacity:.8}80%{opacity:.8}100%{top:100%;opacity:0}}
.p-flip-btn{
  display:inline-flex;align-items:center;gap:7px;
  padding:9px 20px;background:rgba(212,175,55,.1);
  border:1.5px solid rgba(212,175,55,.3);border-radius:24px;
  font-family:'Outfit',sans-serif;font-size:13px;
  color:var(--g2);letter-spacing:1.5px;text-transform:uppercase;
  cursor:pointer;transition:all .2s;
}
.p-flip-btn:hover{background:rgba(212,175,55,.2);border-color:rgba(212,175,55,.6);color:var(--g1);}
@media(max-width:500px){.p-details{grid-template-columns:1fr;}}
.p-id-val.lg{font-size:18px;color:var(--g2);}

/* ════════════════════════════════════════════════
   FOOTER
════════════════════════════════════════════════ */
.p-footer{
  text-align:center;padding:20px 0 0;
  font-family:'Outfit',sans-serif;font-size:13px;
  color:rgba(212,175,55,.28);letter-spacing:2px;text-transform:uppercase;
}
</style>
<?php /* Premium ETEL overlay (light/dark theme) - separate files so a stale cached copy of the old portal cannot hide it. */ ?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-portal-pro.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-portal-pro.css' ) ); ?>">
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-card2.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-card2.css' ) ); ?>">
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-home.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-home.css' ) ); ?>">
<?php /* The admin dialogs (.eap-modal) are on the page for EVERY member, so their stylesheet, which also hides them, must load for every member, not only for the admin. */ ?>
<link rel="stylesheet" href="<?php echo esc_url( ETELID_URL . 'public/css/etelid-adminkit.css?v=' . (int) @filemtime( ETELID_PATH . 'public/css/etelid-adminkit.css' ) ); ?>">
<script>window.EtelIDPortalPro=<?php echo wp_json_encode( array( 'url' => ETELID_URL, 'name' => $member->full_name, 'id' => $member->etel_id, 'initials' => $init, 'photo' => $member->photo_url ) ); ?>;</script>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/etelid-portal-pro.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/etelid-portal-pro.js' ) ); ?>"></script>
</head>
<body>
<div class="p-page">
<div class="p-orb p-orb-1"></div>
<div class="p-orb p-orb-2"></div>

<!-- ════ NAV ════ -->
<nav class="p-nav">
  <div class="p-nav-brand">
    <img src="<?php echo esc_attr($logo_src); ?>" alt="" class="p-nav-logo">
    <div class="p-nav-text">
      <span class="p-nav-main"><?php echo esc_html($org_name); ?></span>
      <span class="p-nav-sub">ኢትኤል ቡድን · Member Portal</span>
    </div>
  </div>
  <div class="p-nav-right">
    <div class="p-nav-chip" style="display:none;" id="p-member-chip">
      <div class="p-nav-av">
        <?php if ($member->photo_url): ?>
        <img src="<?php echo esc_url($member->photo_url); ?>" alt="">
        <?php else: echo esc_html($init); endif; ?>
      </div>
      <div>
        <div class="p-nav-name"><?php echo esc_html($member->full_name); ?></div>
        <div class="p-nav-id"><?php echo esc_html($member->etel_id); ?></div>
      </div>
    </div>
    <span data-etel-lang-host style="display:inline-flex;align-items:center"></span>
    <button class="p-signout" onclick="doSignOut()" aria-label="Sign Out">
      <i class="ti ti-logout"></i> <span class="p-signout-t">Sign Out</span>
    </button>
  </div>
</nav>
<script>
/* Show member chip only on wider screens */
if(window.innerWidth>600){document.getElementById('p-member-chip').style.display='flex';}
</script>

<?php
/* ════ v3.10.0 — FAYDA quick-register follow-ups ════
 * 1. Force a password change if this account was created via the
 *    admin Fayda quick-register flow (must_change_password = 1).
 * 2. Nudge towards Pass 2 (biometric + info) if not done yet —
 *    Etel Pay requires kyc_level >= 2. */
$etelid_must_change = ! empty( $member->must_change_password );
$etelid_kyc_level   = isset( $member->kyc_level ) ? (int) $member->kyc_level : 0;
/* Quick Register (see class-etelid-auth-ajax.php::quick_register()) only
 * ever collects full name, photo, Fayda ID, email, and phone - dob is
 * always required by every other entry point (the full registration
 * wizard, admin-created accounts, the Fayda quick-register admin tool),
 * so an empty dob reliably means this account still needs the rest of
 * its profile filled in, regardless of which flow created it.
 *
 * HARDENING: this banner never actually showed for a single Quick
 * Register account, live-reported. Root cause: the dob column is
 * DATE NOT NULL - inserting the empty string EtelID_Generator::create()
 * writes when no dob was collected gets silently coerced by MySQL to
 * '0000-00-00', not stored as NULL/empty. empty('0000-00-00') is false
 * in PHP (it's a non-blank, non-zero string), so the condition below
 * never matched a real Quick Register account. Checking for that exact
 * sentinel value alongside empty() is what actually catches it. */
$etelid_profile_incomplete = empty( $member->dob ) || '0000-00-00' === $member->dob;
?>
<?php if ( ! empty( $member->profile_limited ) ): ?>
<div id="etelid-limited-banner" style="position:relative;z-index:41;max-width:1100px;margin:14px auto 0;padding:14px 18px;border-radius:12px;background:rgba(230,126,34,.14);border:1px solid rgba(230,126,34,.55);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
  <div style="color:#FFFEF8;font-size:13px;line-height:1.5;">
    <strong style="color:#F5B041;">Your Etel-ID is limited to Ride.</strong>
    Add your profile photo and both sides of your Fayda ID to unlock Delivery, Market, Pay and every other Etel service.
  </div>
  <a href="<?php echo esc_url( home_url('/profile/') ); ?>" style="background:linear-gradient(135deg,#E8C84A,#C8922A);color:#1A0E00;font-weight:700;font-size:13px;padding:9px 16px;border-radius:8px;text-decoration:none;white-space:nowrap;">Add photo &amp; Fayda ID</a>
</div>
<?php endif; ?>
<?php
/* Phone verification: a self-service member proves they receive messages on their number (code by SMS or WhatsApp). Until
 * they do, the other Etel apps may refuse their sign-in (see EtelID_Phone_Verify). */
$etelid_pv = class_exists( 'EtelID_Phone_Verify' ) ? EtelID_Phone_Verify::portal_state( $member ) : null;
if ( $etelid_pv && ! $etelid_pv['verified'] && ( $etelid_pv['channels'] || $etelid_pv['required'] ) ):
    $etelid_pv_labels = array( 'sms' => 'SMS', 'whatsapp' => 'WhatsApp' );
?>
<div id="etelid-pv-banner" style="position:relative;z-index:42;max-width:1100px;margin:14px auto 0;padding:14px 18px;border-radius:12px;background:rgba(52,152,219,.13);border:1px solid rgba(52,152,219,.5);font-family:'Outfit',sans-serif;">
  <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
    <div style="color:#FFFEF8;font-size:13px;line-height:1.5;">
      <strong style="color:#7FC4F5;">Verify your phone number.</strong>
      <?php if ( $etelid_pv['required'] ) : ?>Delivery, Ride, Pay and the other Etel apps stay locked until you confirm that <b><?php echo esc_html( $etelid_pv['masked'] ); ?></b> is yours.<?php else : ?>Confirm that <b><?php echo esc_html( $etelid_pv['masked'] ); ?></b> is yours. It keeps your account safe.<?php endif; ?>
    </div>
    <div id="etelid-pv-send" style="display:flex;gap:8px;flex-wrap:wrap;">
      <?php if ( $etelid_pv['channels'] ) : foreach ( $etelid_pv['channels'] as $etelid_ch ) : ?>
        <button type="button" data-pv-send="<?php echo esc_attr( $etelid_ch ); ?>" style="background:linear-gradient(135deg,#E8C84A,#C8922A);color:#1A0E00;font-weight:700;font-size:13px;padding:9px 16px;border:0;border-radius:8px;cursor:pointer;white-space:nowrap;">Send code by <?php echo esc_html( isset( $etelid_pv_labels[ $etelid_ch ] ) ? $etelid_pv_labels[ $etelid_ch ] : $etelid_ch ); ?></button>
      <?php endforeach; else : ?>
        <span style="color:#cbbf9a;font-size:13px;">Codes cannot be sent yet. Please contact Etel support to verify your number.</span>
      <?php endif; ?>
    </div>
  </div>
  <div id="etelid-pv-code" style="display:none;margin-top:12px;gap:8px;align-items:center;flex-wrap:wrap;">
    <input type="text" id="etelid-pv-input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6-digit code" aria-label="6-digit code" style="width:150px;background:rgba(255,255,255,.08);border:1px solid rgba(127,196,245,.5);border-radius:8px;padding:9px 12px;color:#fff;font-family:inherit;font-size:15px;letter-spacing:.2em;">
    <button type="button" id="etelid-pv-check" style="background:linear-gradient(135deg,#E8C84A,#C8922A);color:#1A0E00;font-weight:700;font-size:13px;padding:9px 16px;border:0;border-radius:8px;cursor:pointer;">Confirm</button>
  </div>
  <div id="etelid-pv-msg" role="status" style="margin-top:8px;font-size:13px;color:#cbbf9a;min-height:16px;"></div>
</div>
<script>
(function(){
  var box=document.getElementById('etelid-pv-banner'); if(!box) return;
  var msg=document.getElementById('etelid-pv-msg'), codeRow=document.getElementById('etelid-pv-code'), input=document.getElementById('etelid-pv-input');
  function say(t,bad){ msg.textContent=t; msg.style.color=bad?'#ff9a8a':'#9be3a6'; }
  function call(action,extra){
    var body='action='+encodeURIComponent(action)+'&nonce='+encodeURIComponent(_P.nonce);
    Object.keys(extra||{}).forEach(function(k){ body+='&'+encodeURIComponent(k)+'='+encodeURIComponent(extra[k]); });
    return fetch(_P.ajax,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:body}).then(function(r){return r.json();}).catch(function(){return {success:false,data:{message:'Network problem. Please try again.'}};});
  }
  Array.prototype.forEach.call(box.querySelectorAll('[data-pv-send]'),function(b){
    b.addEventListener('click',function(){
      b.disabled=true; say('Sending…',false);
      call('etelid_phone_verify_send',{channel:b.getAttribute('data-pv-send')}).then(function(res){
        var d=res&&res.data||{};
        if(res.success&&d.already){ location.reload(); return; }
        say(d.message||(res.success?'Code sent.':'Could not send the code.'),!res.success);
        if(res.success){ codeRow.style.display='flex'; input.focus(); setTimeout(function(){ b.disabled=false; },60000); } else { b.disabled=false; }
      });
    });
  });
  document.getElementById('etelid-pv-check').addEventListener('click',function(){
    var c=(input.value||'').replace(/\D/g,''); if(c.length!==6){ say('Enter the 6-digit code.',true); return; }
    call('etelid_phone_verify_check',{code:c}).then(function(res){
      var d=res&&res.data||{};
      if(res.success){ say(d.message||'Verified.',false); setTimeout(function(){ location.reload(); },900); } else { say(d.message||'That code is not right.',true); }
    });
  });
})();
</script>
<?php endif; ?>
<?php if ( $etelid_profile_incomplete ): ?>
<div id="etelid-complete-profile-banner" style="position:relative;z-index:40;max-width:1100px;margin:14px auto 0;padding:12px 18px;border-radius:12px;background:rgba(212,175,55,.12);border:1px solid rgba(212,175,55,.35);display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;font-family:'Outfit',sans-serif;">
  <div style="display:flex;align-items:center;gap:10px;color:#FFFEF8;font-size:13px;">
    <i class="ti ti-user-exclamation" style="color:#D4AF37;font-size:18px;"></i>
    <span>Your profile is missing a few details (date of birth, address, and a password of your own). Add them any time.</span>
  </div>
  <div style="display:flex;gap:8px;">
    <a href="<?php echo esc_url( home_url('/profile/') ); ?>" style="background:linear-gradient(135deg,#E8C84A,#C8922A);color:#1A0E00;font-weight:700;font-size:13px;padding:8px 14px;border-radius:8px;text-decoration:none;">Complete Now</a>
    <button type="button" onclick="document.getElementById('etelid-complete-profile-banner').style.display='none';" style="background:transparent;border:1px solid rgba(212,175,55,.35);color:#D4AF37;border-radius:8px;font-size:13px;padding:8px 12px;cursor:pointer;">Later</button>
  </div>
</div>
<?php endif; ?>

<?php if ( $etelid_kyc_level < 2 && ! $etelid_must_change ): ?>
<div id="etelid-pass2-banner" style="position:relative;z-index:40;max-width:1100px;margin:14px auto 0;padding:12px 18px;border-radius:12px;background:rgba(212,175,55,.12);border:1px solid rgba(212,175,55,.35);display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;font-family:'Outfit',sans-serif;">
  <div style="display:flex;align-items:center;gap:10px;color:#FFFEF8;font-size:13px;">
    <i class="ti ti-shield-exclamation" style="color:#D4AF37;font-size:18px;"></i>
    <span>Etel Pay is locked. Finish the second verification step (face photo + a few details) to unlock it.</span>
  </div>
  <div style="display:flex;gap:8px;">
    <a href="<?php echo esc_url( home_url('/verify-pass2/') ); ?>" style="background:linear-gradient(135deg,#E8C84A,#C8922A);color:#1A0E00;font-weight:700;font-size:13px;padding:8px 14px;border-radius:8px;text-decoration:none;">Verify now</a>
    <button type="button" onclick="document.getElementById('etelid-pass2-banner').style.display='none';" style="background:transparent;border:1px solid rgba(212,175,55,.35);color:#D4AF37;border-radius:8px;font-size:13px;padding:8px 12px;cursor:pointer;">Later</button>
  </div>
</div>
<?php endif; ?>

<?php if ( $etelid_must_change ): ?>
<div id="etelid-mcp-overlay" style="position:fixed;inset:0;background:rgba(8,4,0,.86);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;font-family:'Outfit',sans-serif;">
  <div style="max-width:420px;width:100%;background:rgba(26,14,0,.95);border:1px solid rgba(212,175,55,.35);border-radius:16px;padding:26px;">
    <h2 style="font-family:'Outfit',sans-serif;color:#E8C84A;font-size:17px;margin-bottom:8px;display:flex;align-items:center;gap:8px;"><i class="ti ti-lock"></i> Set a new password</h2>
    <p style="font-size:13px;color:#cbbf9a;margin-bottom:16px;line-height:1.5;">Your account was created with a temporary password. Please set your own password to continue.</p>
    <label style="display:block;font-size:13px;color:#D4AF37;margin-bottom:5px;">Temporary password</label>
    <input type="password" id="mcp-old" style="width:100%;background:rgba(255,255,255,.06);border:1px solid rgba(212,175,55,.28);border-radius:8px;padding:10px 12px;color:#fff;font-family:inherit;font-size:13px;margin-bottom:10px;">
    <label style="display:block;font-size:13px;color:#D4AF37;margin-bottom:5px;">New password (min 8 characters)</label>
    <input type="password" id="mcp-new" style="width:100%;background:rgba(255,255,255,.06);border:1px solid rgba(212,175,55,.28);border-radius:8px;padding:10px 12px;color:#fff;font-family:inherit;font-size:13px;margin-bottom:10px;">
    <div id="mcp-pw-checklist" style="display:none;font-size:13px;margin:-4px 0 10px;line-height:1.7;">
      <div id="mcp-pwc-len" data-label="At least 8 characters" style="color:#cbbf9a;">[ ] At least 8 characters</div>
      <div id="mcp-pwc-upper" data-label="One uppercase letter (A-Z)" style="color:#cbbf9a;">[ ] One uppercase letter (A-Z)</div>
      <div id="mcp-pwc-lower" data-label="One lowercase letter (a-z)" style="color:#cbbf9a;">[ ] One lowercase letter (a-z)</div>
      <div id="mcp-pwc-num" data-label="One number (0-9)" style="color:#cbbf9a;">[ ] One number (0-9)</div>
      <div id="mcp-pwc-special" data-label="One special character (!@#$%...)" style="color:#cbbf9a;">[ ] One special character (!@#$%...)</div>
    </div>
    <label style="display:block;font-size:13px;color:#D4AF37;margin-bottom:5px;">Confirm new password</label>
    <input type="password" id="mcp-confirm" style="width:100%;background:rgba(255,255,255,.06);border:1px solid rgba(212,175,55,.28);border-radius:8px;padding:10px 12px;color:#fff;font-family:inherit;font-size:13px;margin-bottom:14px;">
    <button type="button" id="mcp-submit" style="width:100%;background:linear-gradient(135deg,#E8C84A,#C8922A);color:#1A0E00;font-family:'Outfit',sans-serif;font-weight:700;border:none;border-radius:10px;padding:12px;cursor:pointer;font-size:13px;">Change Password &amp; Continue</button>
    <div id="mcp-msg" style="font-size:13px;margin-top:10px;display:none;border-radius:8px;padding:9px 11px;"></div>
  </div>
</div>
<script>
(function(){
  var btn = document.getElementById('mcp-submit');
  var msg = document.getElementById('mcp-msg');
  /* Live strength checklist, same shape as the registration wizard's
   * (templates/auth-page.php) - purely informational like there (the
   * only hard requirement, here and server-side in
   * EtelID_Auth_Ajax::change_password(), is the 8-character minimum),
   * but shown here too so a person changing their temp password gets
   * the same guidance as someone registering fresh. */
  function mcpPwCheckItem(id, met) {
    var el = document.getElementById(id);
    el.style.color = met ? '#86efac' : '#cbbf9a';
    el.textContent = (met ? '[OK] ' : '[ ] ') + el.getAttribute('data-label');
  }
  document.getElementById('mcp-new').addEventListener('input', function() {
    var pw = this.value;
    var checklist = document.getElementById('mcp-pw-checklist');
    if (!pw) { checklist.style.display = 'none'; return; }
    checklist.style.display = 'block';
    mcpPwCheckItem('mcp-pwc-len',     pw.length >= 8);
    mcpPwCheckItem('mcp-pwc-upper',   /[A-Z]/.test(pw));
    mcpPwCheckItem('mcp-pwc-lower',   /[a-z]/.test(pw));
    mcpPwCheckItem('mcp-pwc-num',     /[0-9]/.test(pw));
    mcpPwCheckItem('mcp-pwc-special', /[^A-Za-z0-9]/.test(pw));
  });
  btn.addEventListener('click', function(){
    var oldP = document.getElementById('mcp-old').value;
    var newP = document.getElementById('mcp-new').value;
    var cfP  = document.getElementById('mcp-confirm').value;
    if (!oldP || newP.length < 8 || newP !== cfP) {
      msg.style.display='block'; msg.style.background='rgba(239,68,68,.12)'; msg.style.color='#fca5a5';
      msg.textContent = (!oldP) ? 'Enter your temporary password.' : (newP.length<8 ? 'New password must be at least 8 characters.' : 'Passwords do not match.');
      return;
    }
    btn.disabled = true; btn.textContent = 'Saving…';
    var fd = new FormData();
    fd.append('action','etelid_auth_change_password');
    fd.append('nonce', '<?php echo esc_js( $nonce ); ?>');
    fd.append('old_password', oldP);
    fd.append('new_password', newP);
    fd.append('confirm_password', cfP);
    fetch('<?php echo esc_url( $ajax ); ?>', { method:'POST', body: fd, credentials:'same-origin' })
      .then(function(r){ return r.json(); })
      .then(function(j){
        if (j.success) {
          document.getElementById('etelid-mcp-overlay').remove();
        } else {
          msg.style.display='block'; msg.style.background='rgba(239,68,68,.12)'; msg.style.color='#fca5a5';
          msg.textContent = (j.data && j.data.message) ? j.data.message : 'Could not change password.';
          btn.disabled = false; btn.textContent = 'Change Password & Continue';
        }
      })
      .catch(function(){
        msg.style.display='block'; msg.style.background='rgba(239,68,68,.12)'; msg.style.color='#fca5a5';
        msg.textContent = 'Network error. Please try again.';
        btn.disabled = false; btn.textContent = 'Change Password & Continue';
      });
  });
})();
</script>
<?php endif; ?>

<!-- ════ CONTENT ════ -->
<div class="p-wrap">

  <?php include ETELID_PATH . 'templates/portal/home.php'; include ETELID_PATH . 'templates/portal/mycard.php'; include ETELID_PATH . 'templates/portal/security.php'; include ETELID_PATH . 'templates/portal/profile.php'; include ETELID_PATH . 'templates/portal/apps.php'; include ETELID_PATH . 'templates/portal/emergency.php'; include ETELID_PATH . 'templates/portal/lost.php'; include ETELID_PATH . 'templates/portal/accounts.php'; include ETELID_PATH . 'templates/portal/nfcmanage.php'; include ETELID_PATH . 'templates/portal/admin.php'; include ETELID_PATH . 'templates/portal/secflows.php'; ?>


  <div class="p-footer">
    <?php echo esc_html($org_name); ?> · ኢትኤል ቡድን · <?php echo esc_html( EtelID_Labels::site( get_option('etelid_org_website','etel.et') ) ); ?>
  </div>
</div><!-- /p-wrap -->
</div><!-- /p-page -->

<script>
var _P = {
  ajax:  '<?php echo esc_js($ajax); ?>',
  nonce: '<?php echo esc_js($nonce); ?>',
  verifyBase: '<?php echo esc_js( home_url( '/verify/' ) ); ?>',
  flip:  false
};

/* ── Generic AJAX helper for the in-portal admin panels (Members/Pages/Media/Menus/Branding/Reset PW) ── */
async function _eidPanel(action, params, isFormData) {
  params = params || {};
  try {
    var opts = { method: 'POST' };
    if (isFormData) {
      var fd = new FormData();
      fd.append('action', action);
      fd.append('nonce', _P.nonce);
      Object.keys(params).forEach(function(k){ fd.append(k, params[k]); });
      opts.body = fd;
    } else {
      var body = 'action=' + encodeURIComponent(action) + '&nonce=' + encodeURIComponent(_P.nonce);
      Object.keys(params).forEach(function(k){ body += '&' + encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); });
      opts.headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
      opts.body = body;
    }
    var r = await fetch(_P.ajax, opts);
    var data = await r.json();
    return data;
  } catch (e) {
    return { success: false, data: { message: 'Network error: ' + e.message } };
  }
}

function _eidPanelMsg(elId, msg, ok) {
  var el = document.getElementById(elId);
  if (!el) return;
  el.style.display = 'block';
  el.style.color = ok ? '#6ee7a0' : '#ef9a9a';
  el.style.background = ok ? 'rgba(34,197,94,.1)' : 'rgba(239,68,68,.1)';
  el.style.border = '1px solid ' + (ok ? 'rgba(34,197,94,.35)' : 'rgba(239,68,68,.35)');
  el.style.borderRadius = '8px';
  el.style.padding = '8px 12px';
  el.style.fontSize = '12px';
  el.style.marginTop = '10px';
  el.textContent = msg;
}

/* ── Platform Logos (admin-only) ── */
function openPlatformLogosModal() {
  _eapOpen('eap-platform-logos-modal');
  loadPlatformLogos();
}
function closePlatformLogosModal() { _eapClose('eap-platform-logos-modal'); }

async function loadPlatformLogos() {
  var res = await _eidPanel('etelid_links_admin_logos_list', {});
  var grid = document.getElementById('p-logos-grid');
  if (!res.success) {
    grid.innerHTML = '<div style="color:#ef9a9a;font-size:13px;">' + ((res.data && res.data.message) || 'Could not load.') + '</div>';
    return;
  }
  _PL.platforms = res.data.platforms || {};
  renderPlatformLogosGrid();
}

function renderPlatformLogosGrid() {
  var grid = document.getElementById('p-logos-grid');
  grid.innerHTML = '';
  ['social', 'bank'].forEach(function (type) {
    var group = (_PL.platforms && _PL.platforms[type]) || {};
    Object.keys(group).forEach(function (key) {
      var meta = group[key];
      var tile = document.createElement('div');
      tile.className = 'eap-item eap-logo';

      var preview = document.createElement('div');
      preview.className = 'eap-badge';
      if (!meta.logo && meta.color) preview.style.background = meta.color;
      if (meta.logo) { var im = document.createElement('img'); im.src = meta.logo; im.alt = ''; preview.appendChild(im); } else { preview.textContent = meta.mono; }
      tile.appendChild(preview);

      var lbl = document.createElement('div');
      lbl.className = 'eap-t eap-logo-lbl';
      lbl.textContent = meta.label;
      tile.appendChild(lbl);

      var fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = 'image/*';
      fileInput.hidden = true;
      fileInput.addEventListener('change', function () {
        if (fileInput.files && fileInput.files[0]) uploadPlatformLogo(type, key, fileInput.files[0]);
      });
      tile.appendChild(fileInput);

      var upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'eap-btn-ghost eap-wfull';
      upBtn.textContent = meta.logo ? 'Replace' : 'Upload';
      upBtn.addEventListener('click', function () { fileInput.click(); });
      tile.appendChild(upBtn);

      if (meta.logo) {
        var rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.className = 'eap-btn-danger eap-wfull';
        rmBtn.textContent = 'Remove';
        rmBtn.addEventListener('click', function () { removePlatformLogo(type, key); });
        tile.appendChild(rmBtn);
      }

      grid.appendChild(tile);
    });
  });
}

async function uploadPlatformLogo(type, key, file) {
  var res = await _eidPanel('etelid_links_admin_logo_upload', { link_type: type, platform: key, file: file }, true);
  if (!res.success) { alert((res.data && res.data.message) || 'Upload failed.'); return; }
  _PL.platforms = res.data.platforms || {};
  renderPlatformLogosGrid();
  loadLinks(); // refresh the member's own list so badges reflect the new logo immediately
}

async function removePlatformLogo(type, key) {
  if (!confirm('Remove this platform\'s logo? It will fall back to the color badge for everyone.')) return;
  var res = await _eidPanel('etelid_links_admin_logo_remove', { link_type: type, platform: key });
  if (!res.success) { alert((res.data && res.data.message) || 'Could not remove.'); return; }
  _PL.platforms = res.data.platforms || {};
  renderPlatformLogosGrid();
  loadLinks();
}

/* ── Sign out ── */
function doSignOut() {
  fetch(_P.ajax, {
    method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body:'action=etelid_auth_logout&nonce='+_P.nonce
  }).then(function(r){return r.json();}).then(function(res){
    location.href = (res.success && res.data.redirect)
      ? res.data.redirect
      : '<?php echo esc_js(home_url("/login/")); ?>';
  });
}

</script>

<?php /* the three big admin dialogs sit here, outside the page container, so nothing can cover them */ include ETELID_PATH . 'templates/portal/admin-updater.php'; include ETELID_PATH . 'templates/portal/admin-fayda.php'; include ETELID_PATH . 'templates/portal/admin-diag.php'; include ETELID_PATH . 'templates/portal/admin-apps.php'; include ETELID_PATH . 'templates/portal/admin-amharic.php'; ?>

<!-- ── Members Controller ── -->
<div id="eap-members-modal" class="eap-modal">
  <div class="eap-box eap-w-xl">
    <div class="eap-head">
      <div><div class="eap-title">Members Controller</div><div class="eap-sub">Cross-system member directory — EtelID, EtelPay, Delivery &amp; Ride</div></div>
      <button class="eap-close" onclick="closeMembersModal()">✕</button>
    </div>
    <div class="eap-body" style="padding:16px;">
      <div class="eap-tabs" id="eap-mem-tabs">
        <div class="eap-tab active" data-src="etelid" onclick="eapMemSwitch('etelid')">EtelID</div>
        <div class="eap-tab" data-src="pay" onclick="eapMemSwitch('pay')">EtelPay</div>
        <div class="eap-tab" data-src="delivery" onclick="eapMemSwitch('delivery')">Delivery &amp; Ride</div>
      </div>
      <div id="eap-mem-search-row" style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap;">
        <input type="text" id="eap-mem-search" class="eap-input" style="flex:1;min-width:160px;" placeholder="Search name, phone, Etel-ID, email…" onkeydown="if(event.key==='Enter')eapMemLoad(1)">
        <select id="eap-mem-status" class="eap-input" style="width:auto;" onchange="eapMemLoad(1)">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="expired">Expired</option>
          <option value="revoked">Revoked</option>
        </select>
        <select id="eap-mem-role" class="eap-input" style="width:auto;display:none;" onchange="eapMemLoad(1)">
          <option value="">All roles</option>
          <option value="customer">Customer</option>
          <option value="driver">Driver</option>
          <option value="service_giver">Service Giver</option>
          <option value="courier">Courier</option>
          <option value="admin">Admin</option>
        </select>
        <button class="eap-btn-gold" onclick="eapMemLoad(1)">Search</button>
      </div>
      <div style="display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap;">
        <div style="flex:1 1 320px;min-width:280px;max-width:420px;">
          <div class="eap-panel" id="eap-mem-list" style="max-height:64vh;overflow-y:auto;border-radius:8px;"><div class="eap-m" style="font-size:13px;padding:14px;">Loading…</div></div>
          <div id="eap-mem-pager" style="display:flex;justify-content:center;gap:10px;margin-top:12px;"></div>
        </div>
        <div class="eap-panel" id="eap-mem-detail" style="flex:2 1 460px;min-width:300px;max-height:74vh;overflow-y:auto;border-radius:8px;padding:16px;">
          <div class="eap-m" style="font-size:13px;text-align:center;padding:40px 20px;">← Select a member from the list to view full details</div>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- ── Device Biometric Registration (Face ID / Touch ID / fingerprint) ── -->
<!-- ── Biometric Center ── -->
<div id="eap-biometric-modal" class="eap-modal">
  <div class="eap-box eap-w-lg">
    <div class="eap-head">
      <div><div class="eap-title">Biometric Center</div><div class="eap-sub">Real device biometric (WebAuthn) status &amp; physical NFC card linking — no fake data, everything here reflects an actual registered device or card</div></div>
      <button class="eap-close" onclick="closeBiometricCenterModal()">✕</button>
    </div>
    <div class="eap-body" style="padding:16px;">
      <div style="display:flex;gap:8px;margin-bottom:14px;">
        <input type="text" id="eap-bio-search" class="eap-input" style="flex:1" placeholder="Search member by name, phone, Etel-ID…" onkeydown="if(event.key==='Enter')eapBioSearch()">
        <button class="eap-btn-gold" onclick="eapBioSearch()">Search</button>
      </div>
      <div id="eap-bio-search-results" style="margin-bottom:16px;"></div>
      <div id="eap-bio-detail"><div class="eap-m" style="font-size:13px;padding:14px;text-align:center;">Search for a member to view their biometric enrollment.</div></div>
    </div>
  </div>
</div>

<!-- ── Platform Logos (admin-only: one real logo image per social/bank
     platform, used on every member's NFC card from then on) ── -->
<div id="eap-platform-logos-modal" class="eap-modal">
  <div class="eap-box">
    <div class="eap-head">
      <div><div class="eap-title">Platform Logos</div><div class="eap-sub">Upload one real logo per platform - it replaces the color badge on every member's card, everywhere, instantly.</div></div>
      <button class="eap-close" onclick="closePlatformLogosModal()">✕</button>
    </div>
    <div class="eap-body" style="padding:16px;">
      <div id="p-logos-grid" class="eap-logo-grid">Loading...</div>
    </div>
  </div>
</div>

<!-- ── Company Roles ── -->
<div id="eap-company-roles-modal" class="eap-modal">
  <div class="eap-box eap-w-xl">
    <div class="eap-head">
      <div><div class="eap-title">Company Roles</div><div class="eap-sub">Set who is admin/owner for each project — that's who receives payments and payouts via ኢE Pay</div></div>
      <button class="eap-close" onclick="closeCompanyRolesModal()">✕</button>
    </div>
    <div class="eap-body" style="padding:16px;">
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;align-items:flex-end;">
        <div class="eap-field" style="flex:1;min-width:180px;margin:0">
          <label>Member (Etel-ID or phone)</label>
          <input type="text" id="eap-cr-identifier" class="eap-input" placeholder="EG-2026-00001 or +2519...">
        </div>
        <div class="eap-field" style="flex:1;min-width:160px;margin:0">
          <label>Company Slug</label>
          <input type="text" id="eap-cr-slug" class="eap-input" list="eap-cr-known-slugs" placeholder="e.g. delivery, gebeya, pay">
          <datalist id="eap-cr-known-slugs"></datalist>
        </div>
        <div class="eap-field" style="min-width:150px;margin:0">
          <label>Role</label>
          <select id="eap-cr-role" class="eap-input">
            <option value="">Choose…</option>
            <option value="admin">Admin</option>
            <option value="owner">Owner</option>
            <option value="creator">Creator</option>
            <option value="Member">Member</option>
          </select>
        </div>
        <button class="eap-btn-gold" onclick="eapCrSet()">Save</button>
      </div>
      <div id="eap-cr-msg" style="font-size:13px;margin-bottom:12px;"></div>
      <div id="eap-cr-list" style="max-height:56vh;overflow-y:auto;"><div class="eap-m" style="font-size:13px;padding:14px;">Loading…</div></div>
    </div>
  </div>
</div>

<!-- ── Pages Manager ── -->
<div id="eap-pages-modal" class="eap-modal">
  <div class="eap-box">
    <div class="eap-head">
      <div><div class="eap-title">Pages</div><div class="eap-sub">Create and edit WordPress pages without leaving the portal</div></div>
      <button class="eap-close" onclick="closePagesModal()">✕</button>
    </div>
    <div class="eap-body">
      <div id="eap-pages-list-view">
        <div style="display:flex;justify-content:flex-end;margin-bottom:12px;">
          <button class="eap-btn-gold" onclick="eapPageEdit(0)">+ New Page</button>
        </div>
        <div id="eap-pages-list"><div class="eap-m" style="font-size:13px;">Loading…</div></div>
      </div>
      <div id="eap-pages-edit-view" style="display:none;">
        <input type="hidden" id="eap-page-id" value="0">
        <div class="eap-field"><label>Title</label><input type="text" id="eap-page-title" class="eap-input"></div>
        <div class="eap-field"><label>Content</label><textarea id="eap-page-content" class="eap-input" rows="10"></textarea></div>
        <div class="eap-field"><label>Status</label>
          <select id="eap-page-status" class="eap-input">
            <option value="publish">Published</option>
            <option value="draft">Draft</option>
            <option value="pending">Pending Review</option>
          </select>
        </div>
        <div style="display:flex;gap:10px;">
          <button class="eap-btn-gold" onclick="eapPageSave()">Save Page</button>
          <button class="eap-btn-ghost" onclick="eapPagesShowList()">← Back to List</button>
        </div>
        <div id="eap-page-msg"></div>
      </div>
    </div>
  </div>
</div>

<!-- ── Media Manager ── -->
<div id="eap-media-modal" class="eap-modal">
  <div class="eap-box">
    <div class="eap-head">
      <div><div class="eap-title">Media Library</div><div class="eap-sub">Upload and manage images &amp; files</div></div>
      <button class="eap-close" onclick="closeMediaModal()">✕</button>
    </div>
    <div class="eap-body">
      <div style="margin-bottom:14px;">
        <input type="file" id="eap-media-file" style="display:none;" onchange="eapMediaUpload()">
        <button class="eap-btn-gold" onclick="document.getElementById('eap-media-file').click()">⬆ Upload File</button>
        <span class="eap-g" id="eap-media-msg" style="margin-left:10px;font-size:13px;"></span>
      </div>
      <div id="eap-media-grid" class="eap-media-grid"><div class="eap-m" style="font-size:13px;">Loading…</div></div>
    </div>
  </div>
</div>

<!-- ── Menus Manager ── -->
<div id="eap-menus-modal" class="eap-modal">
  <div class="eap-box">
    <div class="eap-head">
      <div><div class="eap-title">Menus</div><div class="eap-sub">Edit navigation menu items, order, and links</div></div>
      <button class="eap-close" onclick="closeMenusModal()">✕</button>
    </div>
    <div class="eap-body">
      <div class="eap-field"><label>Menu</label>
        <select id="eap-menu-select" class="eap-input" onchange="eapMenuLoadItems()"></select>
      </div>
      <div id="eap-menu-items"></div>
      <button class="eap-btn-ghost" style="margin-top:10px;" onclick="eapMenuAddRow()">+ Add Item</button>
      <div style="display:flex;gap:10px;margin-top:16px;">
        <button class="eap-btn-gold" onclick="eapMenuSave()">Save Menu</button>
      </div>
      <div id="eap-menu-msg"></div>
    </div>
  </div>
</div>

<!-- ── Branding (Theme) ── -->
<div id="eap-branding-modal" class="eap-modal">
  <div class="eap-box">
    <div class="eap-head">
      <div><div class="eap-title">Theme &amp; Branding</div><div class="eap-sub">Site identity and the gold/dark design-system accent — not the full WP Customizer</div></div>
      <button class="eap-close" onclick="closeBrandingModal()">✕</button>
    </div>
    <div class="eap-body">
      <div class="eap-grid2">
        <div class="eap-field"><label>Site Title</label><input type="text" id="eap-b-title" class="eap-input"></div>
        <div class="eap-field"><label>Tagline</label><input type="text" id="eap-b-tagline" class="eap-input"></div>
        <div class="eap-field"><label>Organization Name</label><input type="text" id="eap-b-org" class="eap-input"></div>
        <div class="eap-field"><label>Website</label><input type="text" id="eap-b-website" class="eap-input"></div>
        <div class="eap-field"><label>Org Email</label><input type="email" id="eap-b-email" class="eap-input"></div>
        <div class="eap-field"><label>Gold Accent</label><input type="color" id="eap-b-gold" class="eap-input" style="height:38px;padding:2px;"></div>
      </div>
      <div class="eap-field"><label>Logo</label>
        <div style="display:flex;align-items:center;gap:10px;">
          <img id="eap-b-logo-preview" src="" style="height:40px;display:none;border-radius:4px;">
          <input type="file" id="eap-b-logo-file" style="display:none;" onchange="eapBrandingUploadLogo()">
          <button type="button" class="eap-btn-ghost" onclick="document.getElementById('eap-b-logo-file').click()">Upload Logo</button>
        </div>
      </div>
      <div class="eap-field"><label>Custom CSS</label><textarea id="eap-b-css" class="eap-input" rows="6" placeholder="/* optional overrides */"></textarea></div>
      <button class="eap-btn-gold" onclick="eapBrandingSave()">Save Branding</button>
      <div id="eap-branding-msg"></div>
    </div>
  </div>
</div>

<!-- ── Reset Password ── -->
<div id="eap-resetpw-modal" class="eap-modal">
  <div class="eap-box eap-w-sm">
    <div class="eap-head">
      <div><div class="eap-title">Reset Password</div><div class="eap-sub">Set a new login password for any member</div></div>
      <button class="eap-close" onclick="closeResetPwModal()">✕</button>
    </div>
    <div class="eap-body">
      <div class="eap-field"><label>Find Member (name, phone, or Etel-ID)</label>
        <div style="display:flex;gap:8px;">
          <input type="text" id="eap-rp-search" class="eap-input" onkeydown="if(event.key==='Enter')eapRpSearch()">
          <button class="eap-btn-ghost" onclick="eapRpSearch()">Find</button>
        </div>
      </div>
      <div id="eap-rp-results"></div>
      <div class="eap-bt" id="eap-rp-form" style="display:none;margin-top:14px;padding-top:14px;">
        <input type="hidden" id="eap-rp-id">
        <div class="eap-g" id="eap-rp-who" style="font-size:13px;margin-bottom:10px;"></div>
        <div class="eap-field"><label>New Password</label><input type="password" id="eap-rp-pass" class="eap-input" placeholder="Min 6 characters"></div>
        <div class="eap-field"><label>Confirm Password</label><input type="password" id="eap-rp-confirm" class="eap-input"></div>
        <button class="eap-btn-gold" onclick="eapRpSubmit()">Set Password</button>
        <button class="eap-btn-ghost" style="margin-left:8px;" onclick="eapRpReset2fa()" title="For a member who lost their phone and backup codes">Reset two-step sign-in</button>
      </div>
      <div id="eap-rp-msg"></div>
    </div>
  </div>
</div>

<div id="eap-nfc-modal" class="eap-modal">
  <div class="eap-box eap-w-md">
    <div class="eap-head">
      <div><div class="eap-title">Write NFC Card</div><div class="eap-sub">Issue a tap-to-verify link onto a member's NFC tag</div></div>
      <button class="eap-close" onclick="closeNfcModal()">✕</button>
    </div>
    <div class="eap-body" style="padding:16px;">
      <div class="eap-field">
        <label>Find member</label>
        <div style="display:flex;gap:8px;">
          <input type="text" id="eap-nfc-search" class="eap-input" style="flex:1;" placeholder="Name, phone, or Etel-ID… (leave blank to list all)" oninput="eapNfcSearchDebounced()" onkeydown="if(event.key==='Enter')eapNfcSearch()">
          <button class="eap-btn-ghost" onclick="eapNfcSearch()">Search</button>
        </div>
      </div>
      <div id="eap-nfc-results" style="margin-top:8px;max-height:240px;overflow-y:auto;"></div>

      <div class="eap-bt" id="eap-nfc-selected" style="display:none;margin-top:16px;padding-top:14px;">
        <div class="eap-g" style="font-size:13px;margin-bottom:10px;">Selected: <strong id="eap-nfc-sel-name"></strong> (<span id="eap-nfc-sel-id"></span>)</div>

        <div class="eap-field"><label>Profile URL</label>
          <div style="display:flex;gap:8px;">
            <input type="text" id="eap-nfc-url" class="eap-input" readonly style="flex:1;">
            <button class="eap-btn-ghost" onclick="eapNfcCopy()">Copy</button>
          </div>
        </div>

        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px;">
          <a id="eap-nfc-test-link" href="#" target="_blank" class="eap-btn-ghost" style="text-decoration:none;">Open / Test on This Phone</a>
          <button class="eap-btn-gold" onclick="eapNfcWrite(event)">Write to NFC Tag</button>
        </div>
        <div class="eap-g" id="eap-nfc-status" style="font-size:13px;margin-top:10px;min-height:16px;"></div>
        <div class="eap-m" style="font-size:13px;margin-top:8px;line-height:1.5;">
          No physical tag yet? "Open / Test on This Phone" loads the exact page a tap will show later — confirms the link works before you buy NTAG213 cards.
        </div>
      </div>
    </div>
  </div>
</div>

<script src="<?php echo esc_url( ETELID_URL . 'public/vendor/qrcode.js' ); ?>"></script>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/portal-main.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/portal-main.js' ) ); ?>"></script>


<?php echo EtelID_Labels::help_html(); ?>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/etelid-card2.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/etelid-card2.js' ) ); ?>"></script>
<script src="<?php echo esc_url( ETELID_URL . 'public/js/portal-home.js?v=' . (int) @filemtime( ETELID_PATH . 'public/js/portal-home.js' ) ); ?>"></script>
<?php if (class_exists('Etelid_Code')) { /* this page has no wp_footer(), so load the Etel Code button here */ ?>
<script>window.ETEL_CODE_API=<?php echo wp_json_encode(esc_url_raw(rest_url('etelid/v1/code/'))); ?>;</script>
<script src="<?php echo esc_url(ETELID_URL . 'assets/etel-code-widget.js'); ?>?v=4" defer></script>
<?php } ?>
<?php etelid_langs_script(); ?>
</body>
</html>
