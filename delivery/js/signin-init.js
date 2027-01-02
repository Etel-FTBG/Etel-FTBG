/* ETEL sign-in page (login.html): page start (DOMContentLoaded) and the language switch. Moved out of login.html in G1, code unchanged unless noted. */
/* ── Init ── */
document.addEventListener('DOMContentLoaded', function() {
  if (typeof Auth !== 'undefined' && Auth.isLoggedIn()) {
    var u = Auth.getUser();
    var map={admin:'admin.html',service_giver:'servicegiver.html',courier:'courier/',driver:'driver/'};
    var jobPage = siJobPage(u, new URLSearchParams(location.search).get('role'));
    if (new URLSearchParams(location.search).get('apply') === '1') { location.href = 'apply.html'; return; }
    location.href = (function(t){return window.etelRideHome?etelRideHome(t):t;})(jobPage || safeRedirectTarget() || map[u&&u.role] || 'customer.html');
    return;
  }
  var params = new URLSearchParams(location.search);
  if (params.get('role')) setRole(params.get('role'));
  if (params.get('mode')==='register') switchMode('register');

  /* Lock the role picker when launched as one of the dedicated installed
     apps (Ride / Driver / Courier / Service), so opening e.g. the Courier
     PWA drops straight into Courier, with no other tabs to pick from.
     Gated on actual standalone display mode (not just the URL params) so
     a normal browser deep-link with the same params still shows the full
     picker as before; only the installed app itself gets locked.

     Courier and Service previously had NO auth gate at all (fixed
     separately in courier/index.html and servicegiver.html), and now
     redirect with an explicit ?role=... param the same way Driver
     already did - so they're genuine, reliable signals here, not a
     guess.

     Admin deliberately does NOT get locked, even though its own app
     (admin.html) now also carries role=admin - Admin is meant to reach
     every role from its own app, matching "only Admin sees all tabs".

     The shared "ETEL Delivery" app (com.etel.delivery / manifest.php)
     still has no manifest of its own - its start_url is verified plain
     "login.html" with zero query params, which is what an ordinary
     customer's home-screen launch always looks like, so that bare case
     locks to Customer. */
  var launchedStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true;
  var launchedAsRideApp = _forceRideRedirect || safeRedirectTarget() === 'ride/';
  var launchedAsDriverApp = params.get('role') === 'driver';
  var launchedAsCourierApp = params.get('role') === 'courier';
  var launchedAsServiceApp = params.get('role') === 'service_giver';
  var launchedBareWithNoRoleHint = !params.get('role') && !params.get('redirect');
  /* BUG FIX: this whole block used to be gated behind `if (launchedStandalone)`
   * below - meaning the focused single-role view (hide the tab switcher,
   * show only the relevant role's login) only ever worked once the page
   * was ALREADY running as an installed, standalone PWA. A plain browser
   * visit with an explicit ?role=driver hint - exactly what the EtelID
   * portal's "Driver App" button produces (a normal target="_blank" tab,
   * never standalone) - still correctly pre-selected the Driver tab via
   * the earlier setRole() call at page load, but never got the tab
   * switcher hidden, so the user saw every tab instead of a focused,
   * Driver-only screen. An explicit role hint in the URL is just as
   * strong a signal of intent as already being installed, so that
   * branch no longer requires standalone mode - only the "no hint at
   * all, default to customer" branch stays standalone-gated, since a
   * bare browser visit to plain login.html with no role and no redirect
   * is the normal general-purpose login page and should keep showing
   * every tab, same as before. */
  if (launchedAsRideApp || launchedAsDriverApp || launchedAsCourierApp || launchedAsServiceApp) {
    if (launchedAsRideApp) setRole('ride');
    else if (launchedAsDriverApp) setRole('driver');
    else if (launchedAsCourierApp) setRole('courier');
    else setRole('service_giver');
    var tabs = document.querySelector('.del-role-tabs');
    if (tabs) tabs.style.display = 'none';
  } else if (launchedStandalone && launchedBareWithNoRoleHint) {
    setRole('customer');
    var tabs2 = document.querySelector('.del-role-tabs');
    if (tabs2) tabs2.style.display = 'none';
  } else if (launchedBareWithNoRoleHint && !params.get('mode')) {
    // Plain browser visit: single sign-in, no role tabs (see autoTarget above).
    _autoRole = true;
    var tabs3 = document.querySelector('.del-role-tabs');
    if (tabs3) tabs3.style.display = 'none';
    var sw = document.getElementById('auto-switch'); if (sw) sw.style.display = '';
  }

  updateCardHeader();
  updateLangSwitchUI();
  siJobLink(siJob(params.get('role')));
});

/* Opened for a job: a clear way to its registration form for someone who is new. Amharic is a draft. */
function siJobLink(job) {
  var a = document.querySelector('a.si-link[href="apply.html"]');
  if (!job || !a) return;
  var text = { driver: ['New driver? Register here', 'አዲስ ሹፌር? እዚህ ይመዝገቡ'], courier: ['New courier? Register here', 'አዲስ ተላላኪ? እዚህ ይመዝገቡ'], business: ['New shop? Register here', 'አዲስ ሱቅ? እዚህ ይመዝገቡ'] }[job];
  a.id = 'si-job'; a.href = 'apply.html?job=' + job; a.textContent = text[ETEL_I18N.current() === 'am' ? 1 : 0];
  a.style.cssText = 'display:block;text-align:center;padding:13px;border:2px solid #D4AF37;border-radius:12px;font-weight:700';
}

/* Language switcher - uses the shared ETEL_I18N engine (js/core.js).
   ETEL_I18N.apply(lang) both persists to localStorage and re-renders every
   [data-i18n]/[data-i18n-ph] element immediately; the JS-generated strings
   (card title, hero description, staff-landing caption) aren't plain DOM
   text ETEL_I18N can walk on its own, so they're re-rendered explicitly
   right after. Also persists to the user's account (users.lang) once
   they're authenticated on a later page - this page runs entirely
   signed-out, so only localStorage applies here. */
function setLoginLang(lang) {
  ETEL_I18N.apply(lang);
  updateCardHeader();
  var staffTabs = document.getElementById('staff-role-tabs');
  if (staffTabs && staffTabs.style.display !== 'none') {
    setStaffPreview(_staffPreview, document.querySelector('.del-staff-tab.on'));
  }
  updateLangSwitchUI();
  try {
    if (typeof Auth !== 'undefined' && Auth.isLoggedIn && Auth.isLoggedIn() && typeof ETEL !== 'undefined') {
      var headers = { 'Content-Type': 'application/json' };
      if (Auth.getToken) headers['Authorization'] = 'Bearer ' + Auth.getToken();
      fetch(ETEL.api, { method: 'POST', headers: headers, body: JSON.stringify({ action: 'set_user_language', lang: lang }) }).catch(function () {});
    }
  } catch (e) { /* not authenticated on this page - localStorage already has it */ }
}
function updateLangSwitchUI() {
  var lang = ETEL_I18N.current();
  var enBtn = document.getElementById('lang-btn-en');
  var amBtn = document.getElementById('lang-btn-am');
  if (enBtn) { enBtn.style.background = (lang === 'en') ? 'rgba(212,175,55,.22)' : 'transparent'; enBtn.style.color = (lang === 'en') ? 'var(--g5,#C8960C)' : 'var(--ink2,#555)'; }
  if (amBtn) { amBtn.style.background = (lang === 'am') ? 'rgba(212,175,55,.22)' : 'transparent'; amBtn.style.color = (lang === 'am') ? 'var(--g5,#C8960C)' : 'var(--ink2,#555)'; }
}
