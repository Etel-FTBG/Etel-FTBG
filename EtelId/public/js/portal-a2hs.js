/* Portal "Add to Home Screen": opens EtelId like an app, one tap from the phone.
   Android Chrome: real Install button when the browser offers it. iPhone and
   other browsers: short step list. Hidden when already opened as an app. */
(function () {
  'use strict';
  var body = document.getElementById('p-a2hs-body');
  if (!body) return;

  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var deferred = null;

  /* Manifest built from this page's own address, so it always matches the live domain. */
  try {
    var start = location.origin + location.pathname;
    var m = {
      name: 'EtelID', short_name: 'EtelID', start_url: start, scope: location.origin + '/',
      display: 'standalone', background_color: '#030205', theme_color: '#030205',
      icons: [
        { src: body.getAttribute('data-icon192'), sizes: '192x192', type: 'image/png' },
        { src: body.getAttribute('data-icon512'), sizes: '512x512', type: 'image/png' }
      ]
    };
    if (!document.querySelector('link[rel="manifest"]')) {
      var l = document.createElement('link');
      l.rel = 'manifest';
      l.href = 'data:application/manifest+json,' + encodeURIComponent(JSON.stringify(m));
      document.head.appendChild(l);
    }
  } catch (e) { /* the step list still works */ }

  function steps() {
    if (isIOS) {
      return '<ol style="margin:0 0 4px 18px;padding:0;font-size:12.5px;line-height:1.7;">'
        + '<li>Open this page in <b>Safari</b>.</li>'
        + '<li>Tap the <b>Share</b> button (square with an arrow).</li>'
        + '<li>Tap <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>';
    }
    return '<ol style="margin:0 0 4px 18px;padding:0;font-size:12.5px;line-height:1.7;">'
      + '<li>Open the browser menu (three dots).</li>'
      + '<li>Tap <b>Add to Home screen</b> or <b>Install app</b>.</li>'
      + '<li>Tap <b>Add</b>.</li></ol>';
  }

  function render() {
    if (standalone) {
      body.innerHTML = '<p style="font-size:12.5px;color:var(--g5);margin:0;">You are already using EtelID from your home screen.</p>';
      return;
    }
    var h = '<p style="font-size:12px;color:var(--g5);margin:0 0 10px;">Put EtelID on your phone like an app. Open your card, wallet and services in one tap.</p>';
    if (deferred) {
      h += '<button type="button" class="p-pw-btn" id="p-a2hs-btn" style="width:100%;margin-bottom:12px;">Add EtelID to my home screen</button>';
    }
    h += steps();
    body.innerHTML = h;
    var b = document.getElementById('p-a2hs-btn');
    if (b) {
      b.addEventListener('click', function () {
        if (!deferred) return;
        deferred.prompt();
        deferred.userChoice.then(function () { deferred = null; render(); });
      });
    }
  }

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; render(); });
  window.addEventListener('appinstalled', function () { standalone = true; render(); });
  render();
})();
