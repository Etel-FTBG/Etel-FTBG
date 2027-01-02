// Injected into every web app before it loads. It tells the native shell two things:
//  - the login token (so the background location and push notifications can run for that user), and
//  - when the user goes online or offline in the web Driver app (so the shell keeps running in the background).
// Language and theme chosen in the shell are written into the web app's own storage before it loads.
export function prefsJs(lang: 'en' | 'am', mode: 'dark' | 'light'): string {
  // The shell's language is written into the web app only when the shell's choice CHANGED (the marker etel_shell_lang). Otherwise a language chosen
  // inside the web app (Oromo, Tigrinya, Somali, ...) was overwritten with English at every page load, so the web picker did nothing in the app.
  return `(function(){try{var l='${lang}',s=localStorage.getItem('etel_shell_lang');if(s!==l||!localStorage.getItem('etel_lang')){localStorage.setItem('etel_lang',l);localStorage.setItem('etel_driver_lang',l);localStorage.setItem('etel_shell_lang',l);}localStorage.setItem('etel_ride_theme','${mode}');}catch(e){}})();true;`;
}

export const BRIDGE_JS = `
(function () {
  if (window.__etelHubBridge) return;
  window.__etelHubBridge = true;
  function post(o) { try { window.ReactNativeWebView.postMessage(JSON.stringify(o)); } catch (e) {} }
  function sendToken() { try { var t = localStorage.getItem('etel_token'); if (t) post({ type: 'token', token: t }); } catch (e) {} }
  // Questions to the app. No answer in time gives null.
  var asks = {}, askNo = 0;
  window.__etelApp = function (id, r) { var f = asks[id]; if (f) { delete asks[id]; f(r); } };
  function ask(type, data, ms) {
    return new Promise(function (done) {
      var id = ++askNo, t = setTimeout(function () { if (asks[id]) { delete asks[id]; done(null); } }, ms);
      asks[id] = function (r) { clearTimeout(t); done(r); };
      data.type = type; data.id = id; post(data);
    });
  }
  // One sender of the position (src/location/appGps.ts): with "App GPS" on, the page asks first and the app usually says "I send it".
  var lastYes = 0, lastTripEvent = 0, driving = 0;   // driving = the trip in progress; a next ride accepted or cancelled meanwhile does not change it
  function appSends() { return !!window.ETEL_APP_GPS && Date.now() - lastYes < 20000; }
  function answer(data) { return new Response(JSON.stringify({ success: true, data: data }), { status: 200, headers: { 'Content-Type': 'application/json' } }); }
  function trip(id) { post({ type: 'trip', ride_id: Number(id) || 0 }); }
  function readAnswer(action, body, started, j) {
    if (!j || j.success === false) return;
    var d = j.data || {};
    if (action === 'driver_go_online') { sendToken(); post({ type: 'online' }); }
    else if (action === 'driver_go_offline') post({ type: 'offline' });
    else if (action === 'login') setTimeout(sendToken, 300);
    else if (action === 'driver_toggle_wait') post({ type: 'wait' });
    else if (action === 'driver_get_profile') {
      if (started < lastTripEvent) return;   // asked before the trip changed
      var a = d.active_ride;
      driving = a && a.status === 'in_progress' ? Number(a.id) : 0;
      trip(a && (driving || a.status === 'accepted') ? a.id : 0);
    } else {
      lastTripEvent = Date.now();
      if (action === 'driver_accept_ride') { if (!driving) trip(body.request_id); }
      else if (action === 'driver_start_ride') { driving = Number(body.ride_id) || 0; trip(driving); }
      else if (driving && Number(body.ride_id) !== driving) return;
      else { driving = 0; trip(0); if (action === 'driver_arrived') post({ type: 'ended' }); }
    }
  }
  var READ = ['driver_go_online', 'driver_go_offline', 'login', 'driver_toggle_wait', 'driver_get_profile', 'driver_accept_ride', 'driver_start_ride', 'driver_arrived', 'driver_cancel_ride', 'driver_cash_received'];
  var origFetch = window.fetch;
  if (origFetch) {
    window.fetch = function (input, init) {
      var self = this, args = arguments, body = {}, started = Date.now();
      try { if (init && typeof init.body === 'string') body = JSON.parse(init.body) || {}; } catch (e) {}
      var action = body.action || '';
      function go() { return origFetch.apply(self, args); }
      // The web Courier asks with ?action=... : the app is told when the courier is online, so the position goes on with the screen off.
      var courier = /[?&]action=(courier_(?:go_online|go_offline|get_profile))(?:&|$)/.exec(String(input));
      if (courier) {
        var q = go();
        q.then(function (r) { return r.clone().json(); }).then(function (j) {
          if (!j || j.success !== true) return;
          var on = courier[1] === 'courier_go_online';
          if (courier[1] === 'courier_get_profile') {
            var st = j.data && j.data.status;
            if (!st) return;
            on = st === 'online' || st === 'busy';
          }
          if (on) sendToken();
          post({ type: 'courier', on: on });
        }).catch(function () {});
        return q;
      }
      if (action === 'driver_update_location') {
        var sendIt = function () { post({ type: 'page-sent' }); return go(); };
        if (!window.ETEL_APP_GPS) return sendIt();
        return ask('gps', { ride_id: Number(body.ride_id) || 0 }, 1500).then(function (r) {
          if (r && r.on) { lastYes = Date.now(); return answer(r.data); }
          if (!r && appSends()) return answer({ updated: true, meter: null });
          lastYes = 0;
          return sendIt();
        });
      }
      // End trip: the points saved on the phone go first, at most 5 seconds. The answer stays the server's own.
      var p = action === 'driver_arrived' && window.ETEL_APP_GPS ? ask('flush', {}, 5000).then(go) : go();
      if (READ.indexOf(action) >= 0) p.then(function (r) { return r.clone().json(); }).then(function (j) { readAnswer(action, body, started, j); }).catch(function () {});
      return p;
    };
  }
  // The "still here" note when the screen goes off also writes the position: not needed while the app sends.
  var origBeacon = navigator.sendBeacon;
  if (origBeacon) {
    navigator.sendBeacon = function (url) {
      if (appSends() && String(url).indexOf('driver_beacon_ping') >= 0) return true;
      return origBeacon.apply(navigator, arguments);
    };
  }
  window.addEventListener('load', sendToken);
  true;
})();
`;

// Run once the page has loaded: makes every web app fit the phone the same way. It pins the page to the phone's width (no zoomed-out or
// sideways-scrolling page), stops sideways overflow, and marks the page as running inside the app so the apps can style for it.
export const FIT_JS = `
(function () {
  try {
    var c = 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover';
    var ps = window.__etelPageScale;
    if (ps && ps < 0.999) { var sw = (window.screen && window.screen.width) || window.innerWidth; c = 'width=' + Math.round(sw / ps) + ', initial-scale=' + ps + ', minimum-scale=' + ps + ', maximum-scale=' + ps + ', user-scalable=no, viewport-fit=cover'; }
    var m = document.querySelector('meta[name=viewport]');
    if (!m) { m = document.createElement('meta'); m.name = 'viewport'; document.head.appendChild(m); }
    if (ps && ps < 0.999) m.content = c; else if (m.content.indexOf('maximum-scale') < 0) m.content = c;
    document.documentElement.classList.add('etel-in-app');
    if (!document.getElementById('etel-in-app-fit')) {
      var s = document.createElement('style'); s.id = 'etel-in-app-fit';
      s.textContent = 'html,body{max-width:100vw;overflow-x:hidden}html{-webkit-text-size-adjust:100%}';
      document.head.appendChild(s);
    }
  } catch (e) {}
  true;
})();
`;

// The "Page size" choice: how much of the page fits across the phone. 1 is the page at the phone's own width (about 360 px). Chrome and the TWA on the owner's
// phone drew the same pages about 1.6 times wider (a page-zoom setting of Chrome), so everything looked smaller and fitted; the app, which draws at the phone's
// width, looked too big. A smaller number lays the page out wider and shrinks it to fit, the way Chrome does. Runs BEFORE the page loads so the first layout is right.
export function pageScaleJs(scale: number): string {
  const s = Math.max(0.5, Math.min(1, Number(scale) || 1));
  return `window.__etelPageScale=${s};` + `
(function () {
  var s = window.__etelPageScale;
  if (!s || s >= 0.999) return;
  function apply() {
    var m = document.querySelector('meta[name=viewport]');
    if (!m) { if (!document.head) return false; m = document.createElement('meta'); m.name = 'viewport'; document.head.appendChild(m); }
    var sw = (window.screen && window.screen.width) || window.innerWidth;
    var v = 'width=' + Math.round(sw / s) + ', initial-scale=' + s + ', minimum-scale=' + s + ', maximum-scale=' + s + ', user-scalable=no, viewport-fit=cover';
    if (m.content !== v) m.content = v;
    return true;
  }
  var n = 0, iv = setInterval(function () { if (apply() || ++n > 300) clearInterval(iv); }, 10);
  document.addEventListener('DOMContentLoaded', apply);
})();
true;`;
}
