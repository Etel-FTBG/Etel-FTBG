/* ETEL sign-in page (login.html): views, roles, brand header, alerts, EtelID sign-in. Moved out of login.html in G1, code unchanged unless noted. */
/* ── Mode/view switching ── */
var _mode = 'login';
function switchMode(m) {
  _mode = m;
  document.getElementById('fv-login').classList.toggle('on', m==='login');
  document.getElementById('fv-register').classList.toggle('on', m==='register');
  clearAlert();
  var courierFields = document.getElementById('courier-fields');
  if (courierFields) courierFields.style.display = (_role==='courier' && m==='register') ? 'block' : 'none';
  updateCardHeader();
}

/* G1: the last word of the title is gold (one gold word on the navy top) */
function siSetTitle(el, text) {
  if (!el) return;
  text = String(text || '').replace(/\s+$/, '');
  var i = Math.max(text.lastIndexOf(' '), text.lastIndexOf(','));
  while (i > -1 && i === text.length - 1) { text = text.slice(0, -1); i = Math.max(text.lastIndexOf(' '), text.lastIndexOf(',')); }
  el.textContent = '';
  if (i > -1) el.appendChild(document.createTextNode(text.slice(0, i + 1)));
  var w = document.createElement('span'); w.className = 'si-gold'; w.textContent = text.slice(i + 1); el.appendChild(w);
}
function siBtnLabel(key, fallback) { var v = ETEL_I18N.t(key); return (v !== key) ? v : fallback; }

var _role = 'customer';

/* One sign-in for everyone. On a plain browser visit to login.html (no ?role=, no ?redirect=) the five
   role tabs are hidden: the person types their EtelID/phone + password once and is sent to the app that
   matches their account (the server already tells us the real role). "Choose app" below the form brings
   the tabs back for the rare case of someone who needs a specific one. */
var _autoRole = false;
function autoTarget(u) {
  var map = { customer:'customer.html', courier:'courier/', driver:'driver/', service_giver:'servicegiver.html', admin:'admin.html' };
  var ur = u ? u.role : null;
  if (u && u.ride_scoped) return (ur === 'driver') ? 'driver/' : (ur === 'admin' ? 'admin.html' : 'ride/');
  return map[ur] || 'customer.html';
}
function showRoleTabs() {
  _autoRole = false;
  var tabs = document.querySelector('.del-role-tabs'); if (tabs) tabs.style.display = '';
  var sw = document.getElementById('auto-switch'); if (sw) sw.style.display = 'none';
  setRole('customer');
}

/* Where to send the user after a successful login, if they arrived here
   wanting to go somewhere specific (e.g. tapped "Ride" while logged out).
   Whitelisted against a fixed list of known local pages only - never
   trust an arbitrary ?redirect= value directly, that's an open-redirect
   hole. Falls back to null so callers use their normal role-based default. */
function safeRedirectTarget() {
  var allowed = ['ride/', 'customer.html', 'courier/', 'driver/', 'servicegiver.html', 'admin.html'];
  if (_forceRideRedirect) return window.etelRideHome ? etelRideHome('ride/') : 'ride/';   // on ride.etel.et the Ride app is "/", not "/ride/"
  var r = new URLSearchParams(location.search).get('redirect');
  return (r && allowed.indexOf(r) !== -1) ? (window.etelRideHome ? etelRideHome(r) : r) : null;
}
var ROLE_IDS = { customer:'tab-c', courier:'tab-d', driver:'tab-r', service_giver:'tab-s', ride:'tab-ride' };
// Ride isn't a real backend role - Ride passengers are just customers,
// distinguished only by where they land after login (ride/ instead of
// customer.html). Previously the ONLY way to reach that context was
// arriving with ?redirect=ride/... already in the URL (e.g. clicking
// the Ride card elsewhere in the app) - there was no way to pick it
// from the tab row itself. _forceRideRedirect covers that gap: the tab
// sets it, safeRedirectTarget() honors it the same way it would honor
// a real ?redirect= param, so every downstream consumer (isRideContext,
// the post-login navigation, applyBrandTheme) keeps working unchanged.
var _forceRideRedirect = false;

function setRole(r) {
  // Admin sign-in no longer lives on this page at all (see
  // admin-login.html) - the only remaining way anyone could ask for it
  // here is a stray ?role=admin in the URL, now that the tab button
  // itself is gone. Silently fall back to Customer rather than letting
  // that still work as an unlisted backdoor into the admin login flow.
  if (r === 'admin') r = 'customer';
  _forceRideRedirect = (r === 'ride');
  _role = _forceRideRedirect ? 'customer' : r; // backend only knows 5 roles - map Ride's tab to the real one underneath
  Object.keys(ROLE_IDS).forEach(function(k) {
    var el = document.getElementById(ROLE_IDS[k]);
    if (el) el.classList.toggle('on', k === r);
  });
  var cf = document.getElementById('courier-fields');
  if (cf) cf.style.display = (r==='courier' && _mode==='register') ? 'block' : 'none';
  var staffTabs = document.getElementById('staff-role-tabs');
  var staffCap  = document.getElementById('staff-landing-caption');
  if (r === 'admin') {
    if (staffTabs) staffTabs.style.display = 'flex';
    // Default to the first sub-tab's preview rather than leaving the
    // caption blank until someone clicks one.
    setStaffPreview('dispatcher', staffTabs ? staffTabs.querySelector('.del-staff-tab') : null);
  } else {
    if (staffTabs) staffTabs.style.display = 'none';
    if (staffCap)  staffCap.style.display = 'none';
  }
  clearAlert();
  updateCardHeader();
  syncManifestForRole(r);
}
/* The staff sub-tabs are a preview for a real staff account (their
   landing always comes from the server's actual staff_role - clicking
   a different sub-tab never changes what a genuine Dispatcher/Finance/
   etc. account is granted). But for an account with NO staff_role at
   all (a true full admin/owner, not EtelGroup-managed), there's nothing
   for the server to base a landing on - in that specific case only,
   _staffPreview below is used as a convenience so an admin can preview
   each role's dashboard, since a full admin already has access to
   every page regardless of which one they land on first. See the
   fallback in doLogin()/doEtelIdLogin() further down. */
var _staffPreview = 'dispatcher';
var STAFF_LANDING_PREVIEW = { dispatcher: 'rides', finance: 'pricing', 'traffic officer': 'rides', manager: 'dashboard' };
var STAFF_LANDING_LABELS  = { rides: 'Rides Management', pricing: 'Pricing (Fares & Zones)', dashboard: 'Dashboard Overview' };
function setStaffPreview(staffRole, el) {
  function tr(key, fallback) { var v = ETEL_I18N.t(key); return (v !== key) ? v : fallback; }
  _staffPreview = staffRole;
  document.querySelectorAll('.del-staff-tab').forEach(function (b) { b.classList.remove('on'); });
  if (el) el.classList.add('on');
  var cap = document.getElementById('staff-landing-caption');
  if (!cap) return;
  cap.style.display = 'block';
  if (staffRole === 'admin') {
    cap.textContent = tr('staff_full_admin', 'Full admin access — every panel');
  } else {
    var landing = STAFF_LANDING_PREVIEW[staffRole];
    var label = landing ? STAFF_LANDING_LABELS[landing] : null;
    cap.textContent = label ? (tr('staff_lands_on_prefix', 'Typically lands on: ') + label) : tr('staff_landing_depends', 'Landing page depends on your EtelGroup role');
  }
}
/* The manifest/icon <link> tags are only decided once, at initial page
   load, from whatever the URL happened to carry (see the inline script
   at the very top of <head>). Clicking a tab never touched them or the
   URL, so "click Courier, then tap Install App" always installed
   Delivery's manifest regardless of the tab shown on screen. This keeps
   the <link> tags AND the URL itself in sync with whichever tab is
   actually selected, so Install App - and reloading, sharing, or
   bookmarking the page - all capture the real current identity. */
function syncManifestForRole(tabId) {
  var manifestMap = {
    driver: 'manifest-driver.json', ride: 'manifest-ride.json',
    courier: 'manifest-courier.json', service_giver: 'manifest-service.json',
    admin: 'manifest-admin.json'
  };
  var iconMap = {
    driver: 'icons/driver-icon-96.png', ride: 'icons/ride-icon-96.png',
    courier: 'icons/courier-icon-96.png', service_giver: 'icons/service-icon-96.png',
    admin: 'icons/admin-icon-96.png'
  };
  var appleMap = {
    driver: 'icons/driver-apple-touch-icon.png', ride: 'icons/ride-apple-touch-icon.png',
    courier: 'icons/courier-apple-touch-icon.png', service_giver: 'icons/service-apple-touch-icon.png',
    admin: 'icons/admin-apple-touch-icon.png'
  };
  var manifestHref = manifestMap[tabId] || 'manifest.php';
  var iconHref = iconMap[tabId] || 'icons/icon-96.png';
  var appleHref = appleMap[tabId] || 'icons/apple-touch-icon.png';

  var manifestLink = document.querySelector('link[rel="manifest"]');
  if (manifestLink && manifestLink.getAttribute('href') !== manifestHref) manifestLink.setAttribute('href', manifestHref);
  var iconLink = document.querySelector('link[rel="icon"]');
  /* the tab icon is the same ae monogram for every system: it does not change with the role */
  var appleLink = document.querySelector('link[rel="apple-touch-icon"]');
  if (appleLink && appleLink.getAttribute('href') !== appleHref) appleLink.setAttribute('href', appleHref);

  try {
    var url = new URL(location.href);
    url.searchParams.delete('role');
    url.searchParams.delete('redirect');
    if (tabId === 'driver') url.searchParams.set('role', 'driver');
    else if (tabId === 'ride') url.searchParams.set('redirect', 'ride/');
    else if (tabId === 'courier') url.searchParams.set('role', 'courier');
    else if (tabId === 'service_giver') url.searchParams.set('role', 'service_giver');
    else if (tabId === 'admin') url.searchParams.set('role', 'admin');
    history.replaceState(null, '', url.toString());
  } catch (e) { /* URL API unsupported - non-fatal, the <link> tags above still updated correctly */ }
}
/* Is this a Ride-context login? Two signals, either is enough:
     1. Arrived via ?redirect=ride/... (the Ride card on the homepage sets
        this, and it's already whitelist-validated by safeRedirectTarget)
     2. The visitor picked the Driver tab themselves - Driver is part of
        the Ride system, not Delivery, regardless of how they arrived. */
function isRideContext() {
  var r = safeRedirectTarget();
  if (r && r.indexOf('ride/') === 0) return true;
  return _role === 'driver';
}

/* Full app name shown on the login card - matches the four real,
   separately-installable PWA identities (ኢE_Delivery, ኢE_Ride,
   ኢE_Courier, ኢE_Drive), not just a generic role label. "customer" role
   alone is ambiguous - it's shared between Delivery customers and Ride
   passengers - so that one still needs the ride-context check too. */
function appNameForContext() {
  function tr(key, fallback) { var v = ETEL_I18N.t(key); return (v !== key) ? v : fallback; }
  if (_role === 'driver') return tr('app_name_drive', 'ETEL Drive');
  if (_role === 'courier') return tr('app_name_courier', 'ETEL Courier');
  if (_role === 'customer') return isRideContext() ? tr('app_name_ride', 'ETEL Ride') : tr('app_name_delivery', 'ETEL Delivery');
  if (_role === 'admin') return tr('app_name_group', 'ETEL Group');
  if (_role === 'service_giver') return tr('app_name_service', 'ETEL Service');
  return tr('app_name_delivery', 'ETEL Delivery');
}

/* Word used in "Welcome back, {word}" / "...your {word} account." on the
   login card - same copy pattern for every role now, not just Driver. */
var ROLE_WELCOME_WORD_KEYS = {
  customer: 'welcome_word_customer', courier: 'welcome_word_courier',
  driver: 'welcome_word_driver', service_giver: 'welcome_word_service'
};
function welcomeRoleWord() {
  function tr(key, fallback) { var v = ETEL_I18N.t(key); return (v !== key) ? v : fallback; }
  if (_role === 'customer' && isRideContext()) return tr('welcome_word_passenger', 'Rider');
  var key = ROLE_WELCOME_WORD_KEYS[_role];
  return (key ? tr(key, null) : null) || 'User';
}

function updateCardHeader() {
  function tr(key, fallback) { var v = ETEL_I18N.t(key); return (v !== key) ? v : fallback; }
  var t = document.getElementById('del-card-title');
  var s = document.getElementById('del-card-sub');
  var appName = appNameForContext();
  if (_mode === 'login' && _autoRole) {
    siSetTitle(t, tr('welcome_back_auto', 'Welcome back'));
    if(s) s.textContent = tr('signin_auto_sub', 'One sign-in for every ETEL app. We open the right one for your account.');
  } else if (_mode === 'login') {
    var word = welcomeRoleWord();
    siSetTitle(t, tr('welcome_back_prefix', 'Welcome back, ') + word);
    if(s) s.textContent = tr('signin_account_prefix', 'Sign in to continue to your ') + word.toLowerCase() + tr('signin_account_suffix', ' account.');
  } else if (_mode === 'register') {
    siSetTitle(t, tr('register_title', 'Create Account'));
    if(s) s.textContent = tr('join_prefix', 'Join ') + appName;
  }
  applyBrandTheme();
}

function applyBrandTheme() {
  var driver = _role === 'driver';
  // Only 'customer' is genuinely ambiguous between Delivery and Ride
  // (Ride passengers authenticate as customer underneath). Courier,
  // Service, and Admin have no Ride identity and must never inherit
  // Ride branding just because the page arrived via ?redirect=ride/.
  var ride = !driver && _role === 'customer' && isRideContext();
  var courier = !driver && !ride && _role === 'courier';
  var serviceGiver = !driver && !ride && _role === 'service_giver';
  var admin = !driver && !ride && _role === 'admin';
  // Driver previously shared every Ride-context asset (logo, background,
  // even the accent color) - now genuinely distinct, matching the same
  // three-way split already done for manifests and PWA icons tonight.
  // Courier, Service, and Admin now each get their own coin/logo too.
  var logoPng, logoWebp, accentColor;
  if (driver) {
    logoPng = 'assets/images/logo-driver.png'; logoWebp = 'assets/images/logo-driver.webp';
    accentColor = '#D4AF37';
  } else if (ride) {
    logoPng = 'assets/images/logo-ride.png'; logoWebp = 'assets/images/logo-ride.webp';
    accentColor = '#3395FF';
  } else if (courier) {
    logoPng = 'assets/images/logo-courier.png'; logoWebp = 'assets/images/logo-courier.webp';
    accentColor = '#E5A83A';
  } else if (serviceGiver) {
    logoPng = 'assets/images/logo-service.png'; logoWebp = 'assets/images/logo-service.webp';
    accentColor = '#E5A83A';
  } else if (admin) {
    logoPng = 'assets/images/logo-admin.png'; logoWebp = 'assets/images/logo-admin.webp';
    accentColor = '#D4AF37';
  } else {
    logoPng = 'assets/images/logo.png'; logoWebp = 'assets/images/logo.webp';
    accentColor = '';
  }
  ['auth-logo-left', 'auth-logo-card'].forEach(function (id) {
    var img = document.getElementById(id);
    var src = document.getElementById(id + '-src');
    if (img && img.getAttribute('src') !== logoPng) img.setAttribute('src', logoPng);
    if (src && src.getAttribute('srcset') !== logoWebp) src.setAttribute('srcset', logoWebp);
  });
  var name = document.getElementById('auth-name');
  var sub  = document.getElementById('auth-sub');
  var desc = document.getElementById('auth-desc');
  var mark = document.getElementById('auth-mark');
  if (name) name.textContent = driver ? 'ETEL DRIVER' : ride ? 'ETEL RIDE' : courier ? 'ETEL COURIER' : serviceGiver ? 'ETEL SERVICE' : admin ? 'ETEL ADMIN' : 'ETEL DELIVERY';
  if (sub)  sub.textContent  = driver ? 'ኢትኤል ሹፌር · Hawassa' : ride ? 'ኢትኤል ጉዞ · Hawassa' : courier ? 'ኢትኤል ተላላኪ · Hawassa' : serviceGiver ? 'ኢትኤል አገልግሎት · Hawassa' : admin ? 'ኢትኤል ቡድን · Hawassa' : 'ኢትኤል ድሊቨሪ · Hawassa';
  if (desc) {
    var trDesc = function (key, fallback) { var v = ETEL_I18N.t(key); return (v !== key) ? v : fallback; };
    desc.textContent = driver
      ? trDesc('desc_driver', 'Go online and start earning across all Hawassa zones.')
      : ride
      ? trDesc('desc_ride', 'Safe, affordable rides across all Hawassa zones.')
      : courier
      ? trDesc('desc_courier', 'Pick up and deliver orders across all Hawassa zones.')
      : serviceGiver
      ? trDesc('desc_service', 'Manage your shop and orders across all Hawassa zones.')
      : admin
      ? trDesc('desc_admin', 'Manage Etel Group staff, roles, and operations.')
      : trDesc('desc_default', 'Fast food, groceries & packages across all 12 Hawassa zones.');
  }
  if (mark) mark.style.color = accentColor;
}

function clearAlert() {
  var a = document.getElementById('falert');
  if (a) { a.className = 'del-falert'; a.textContent = ''; }
}
function _activeAlertId() {
  return 'falert';
}
function showAlert(msg, type) {
  var a = document.getElementById(_activeAlertId());
  if (a) { a.textContent = msg; a.className = 'del-falert on ' + (type||'err'); }
}

function togglePw()  { var i = document.getElementById('inp-pw');  if(i) i.type = i.type==='password'?'text':'password'; }
function togglePw2() { var i = document.getElementById('reg-pw');  if(i) i.type = i.type==='password'?'text':'password'; }

/* ── EtelID SSO login ── */
/* A new person (still a customer) who came for a job goes to its registration form, not the customer app. */
function siJob(role) { return ({ driver: 'driver', courier: 'courier', service_giver: 'business' })[role] || ''; }
function siJobPage(u, role) { var job = siJob(role); return (job && u && u.role === 'customer' && !u.ride_scoped) ? 'apply.html?job=' + job : ''; }

async function doEtelIdLogin() {
  var ident = (document.getElementById('inp-phone').value||'').trim();
  var pw    = (document.getElementById('inp-pw').value||'');
  if (!ident || !pw) { showAlert('Enter your EtelID (EG-..., FIN, card no. or phone) and password.'); return; }
  var btn = document.getElementById('del-etelid-btn');
  if(btn) { btn.disabled = true; btn.innerHTML = '<span class="del-spin"></span>' + siBtnLabel('signing_in', 'Signing in...'); }
  clearAlert();
  try {
    // The Admin tab needs a different check than every other role: it
    // must never auto-provision a plain customer account, and it
    // additionally recognizes Etel-Group-assigned staff roles (see
    // EtelGroup admin's Employees panel) - see admin_etelid_login.
    var action = (_role === 'admin') ? 'admin_etelid_login' : 'etelid_login';
    var eidBody = { identifier: ident.replace(/\s/g,''), password: pw, role: _role, app: _forceRideRedirect ? 'ride' : _role };
    if (_autoRole) eidBody.app = 'auto';
    var res = await api(action, eidBody);
    // A Ride-only staff account is refused on the Customer path unless it says it is the Ride app: retry once as Ride.
    if (_autoRole && res && !res.success && /limited to the Ride system/i.test(res.message || '')) { eidBody.app = 'ride'; res = await api(action, eidBody); }
    // Two-step sign-in (admin accounts): ask for the authenticator/backup code and resend.
    while (res && res.requires_2fa && window.Etel2FA) {
      var eidCode = await Etel2FA.ask(res.message);
      if (!eidCode) break;
      eidBody.totp_code = eidCode;
      res = await api(action, eidBody);
    }
    if (btn) { btn.disabled = false; btn.textContent = siBtnLabel('signin_btn', 'Sign in'); }
    /* A shop that registered itself (sell.etel.et) has no Etel-ID: its phone and password are tried next. Only a business account is accepted here. */
    if (!res.success && /^\+?[0-9]{9,13}$/.test(eidBody.identifier)) {
      var shop = await api('sg_login', { phone: eidBody.identifier, password: pw });
      if (shop && shop.success && shop.data.user && shop.data.user.role === 'service_giver') { Auth.save(shop.data); location.href = 'servicegiver.html'; return; }
    }
    if (!res.success) { siShowProblem(res); return; }
    Auth.save(res.data);
    var u  = Auth.getUser();
    var ur = u ? u.role : null;
    var map = { customer:'customer.html', courier:'courier/', driver:'driver/', service_giver:'servicegiver.html', admin:'admin.html' };
    // If the Customer tab was the one actually used to sign in, always
    // land there regardless of the account's real role - the backend
    // now allows any EtelID through the Customer tab (see the matching
    // change in etelid_login/login), so the redirect must honor that
    // choice instead of bouncing a driver/courier/service_giver account
    // straight back to their own app, which would silently undo the
    // whole point of allowing the login through in the first place.
    var target = (_role === 'customer') ? 'customer.html' : ((ur === 'admin' && map[_role]) ? map[_role] : (map[ur] || 'customer.html'));
    // Ride-only accounts (audit test users) on the Driver tab go to the Driver app if they are drivers, else the Ride app - never the Delivery customer page.
    if (u && u.ride_scoped && _role === 'driver') target = (ur === 'driver') ? 'driver/' : 'ride/';
    if (_autoRole) target = autoTarget(u);
    /* the shop tab, by a courier or driver who owns a shop (the server let them in) */
    if (_role === 'service_giver' && (ur === 'courier' || ur === 'driver')) target = 'servicegiver.html';
    target = (window.etelRideHome ? etelRideHome(target) : target);
    /* came from apply.html to sign in: go back there, whatever the account's job is */
    var wantApply = false; try { wantApply = !!sessionStorage.getItem('etel_want_apply'); } catch (e) { }
    if (wantApply && ur !== 'admin') { location.href = 'apply.html'; return; }
    // Staff signing in via admin_etelid_login carry a staff_role from
    // EtelGroup's Employees panel (Dispatcher, Finance, Traffic Officer,
    // Manager, etc.) - land them on the admin page most relevant to that
    // role instead of always starting at the full Dashboard. Only
    // applies when the Admin tab was actually selected - if an admin
    // deliberately picked Driver/Courier/etc to sign into that
    // interface, respect that choice instead of redirecting to Rides.
    //
    // A genuine staff account's real staff_role always wins - clicking a
    // different sub-tab pre-login never changes what they're granted.
    // Only when there's NO real staff_role at all (a true full admin,
    // not EtelGroup-managed) does the sub-tab preview (_staffPreview)
    // get used, purely as a "preview this role's dashboard" convenience
    // - safe because a full admin already has access to every page
    // regardless of which one they land on first.
    if (_role === 'admin' && ur === 'admin') {
        var effectiveStaffRole = (u && u.staff_role) ? String(u.staff_role).trim().toLowerCase() : _staffPreview;
        var landing = STAFF_LANDING_PREVIEW[effectiveStaffRole];
        if (landing) target += '?landing=' + encodeURIComponent(landing);
    }
    // Came to register (apply.html sends ?apply=1): back to the form, whatever the account is.
    if (new URLSearchParams(location.search).get('apply') === '1') { location.href = 'apply.html'; return; }
    // G4: an account with more than one app is asked once which to open (js/signin-apps.js). One app = no question.
    if (_autoRole && !safeRedirectTarget() && window.siAskApp && siAskApp(res.data, u)) return;
    showAlert('Welcome! Signing in via EtelID...', 'ok');
    var jobPage = siJobPage(u, _role);
    if (jobPage) { setTimeout(function() { location.href = jobPage; }, 600); return; }
    setTimeout(function() { location.href = ((ur === 'admin' && _role === 'customer') ? 'admin.html' : (safeRedirectTarget() || target)); }, 600);
  } catch(err) {
    if (btn) { btn.disabled = false; btn.textContent = siBtnLabel('signin_btn', 'Sign in'); }
    siShowProblem({ success: false, message: 'Cannot reach server: ' + (err && err.message || '') });
  }
}

