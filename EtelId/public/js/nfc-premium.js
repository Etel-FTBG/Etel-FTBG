/* NFC page daily-use helpers (front end only, no server calls).
   1. Remembers the service the person used last and puts it first, with a
      "Last used" tag: a driver who confirms a pickup every day gets it on top.
   2. A short vibration on tap (phones that allow it), so a tap feels real. */
(function () {
  'use strict';
  var KEY = 'etelid_nfc_last_stage';
  function get() { try { return window.localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function set(v) { try { window.localStorage.setItem(KEY, v); } catch (e) { /* private mode */ } }
  function buzz() { try { if (navigator.vibrate) navigator.vibrate(14); } catch (e) { /* ignore */ } }

  var IDENT = 'etelid_nfc_ident';
  var EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 6.2A10.7 10.7 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.2 3.9M6.5 7.6C3.9 9.3 2 12 2 12s3.6 6 10 6c1.5 0 2.9-.3 4.1-.8"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';

  /* Sign-in screen: show/hide password, and remember the Etel-ID (never the
     password) on this phone so the next tap only needs the password. */
  function initGate() {
    var ident = document.getElementById('nfc-gate-ident');
    var pass = document.getElementById('nfc-gate-pass');
    var btn = document.getElementById('nfc-gate-submit');
    if (!ident || !pass || !btn || pass.parentNode.className.indexOf('np-pass') !== -1) return;
    var wrap = document.createElement('div');
    wrap.className = 'np-pass';
    pass.parentNode.insertBefore(wrap, pass);
    wrap.appendChild(pass);
    var eye = document.createElement('button');
    eye.type = 'button'; eye.className = 'np-eye'; eye.setAttribute('aria-label', 'Show password'); eye.innerHTML = EYE;
    eye.addEventListener('click', function () {
      var show = pass.type === 'password';
      pass.type = show ? 'text' : 'password';
      eye.innerHTML = show ? EYE_OFF : EYE;
      eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });
    wrap.appendChild(eye);
    var lab = document.createElement('label');
    lab.className = 'np-remember';
    lab.innerHTML = '<input type="checkbox" id="np-remember" checked> <span>Remember my Etel-ID on this phone</span>';
    btn.parentNode.insertBefore(lab, btn);
    var saved = '';
    try { saved = window.localStorage.getItem(IDENT) || ''; } catch (e) { saved = ''; }
    if (saved && !ident.value) { ident.value = saved; try { pass.focus(); } catch (e2) { /* ignore */ } }
    btn.addEventListener('click', function () {
      var box = document.getElementById('np-remember');
      try {
        if (box && box.checked && ident.value) { window.localStorage.setItem(IDENT, ident.value); }
        else if (box && !box.checked) { window.localStorage.removeItem(IDENT); }
      } catch (e3) { /* private mode */ }
    }, true);
  }

  function init() {
    var menu = document.getElementById('nfc-step-menu');
    if (!menu) return;
    var rows = menu.querySelectorAll('.nfc-svc-row');
    var last = get();
    if (last) {
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].getAttribute('data-stage') === last) {
          rows[i].classList.add('np-last');
          var first = menu.querySelector('.nfc-svc-row');
          if (first && first !== rows[i]) { menu.insertBefore(rows[i], first); }
          break;
        }
      }
    }
    menu.addEventListener('click', function (ev) {
      var t = ev.target;
      while (t && t !== menu && !(t.classList && t.classList.contains('nfc-svc-row'))) { t = t.parentNode; }
      if (t && t !== menu) { set(t.getAttribute('data-stage') || ''); buzz(); }
    }, true);
    initGate();
    var grid = document.getElementById('nfc-links-grid');
    if (grid) {
      grid.addEventListener('click', function (ev) {
        var t = ev.target;
        while (t && t !== grid && !(t.classList && t.classList.contains('nfc-link-item'))) { t = t.parentNode; }
        if (t && t !== grid) { buzz(); }
      }, true);
    }
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
})();
