/* Etel-ID "Add to Home Screen" (Profile page, Premium v2): opens Etel-ID like an app, one tap from the phone.
   Android Chrome: a real Install button when the browser offers it. iPhone and other browsers: a short step list.
   Hidden-state text when already opened as an app. Same logic as before; the text is built with textContent only. */
(function () {
  'use strict';
  function start() {
    var body = document.getElementById('p-a2hs-body');
    if (!body) return;
    var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    var ua = navigator.userAgent || '';
    var isIOS = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    var deferred = null;

    /* Manifest built from this page's own address, so it always matches the live domain. */
    try {
      var m = {
        name: 'EtelID', short_name: 'EtelID', start_url: location.origin + location.pathname, scope: location.origin + '/',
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

    function li(ol, parts) {
      var el = document.createElement('li');
      parts.forEach(function (p) {
        if (typeof p === 'string') el.appendChild(document.createTextNode(p));
        else { var b = document.createElement('b'); b.textContent = p[0]; el.appendChild(b); }
      });
      ol.appendChild(el);
    }
    function steps() {
      var ol = document.createElement('ol');
      if (isIOS) {
        li(ol, ['Open this page in ', ['Safari'], '.']);
        li(ol, ['Tap the ', ['Share'], ' button (square with an arrow).']);
        li(ol, ['Tap ', ['Add to Home Screen'], ', then ', ['Add'], '.']);
      } else {
        li(ol, ['Open the browser menu (three dots).']);
        li(ol, ['Tap ', ['Add to Home screen'], ' or ', ['Install app'], '.']);
        li(ol, ['Tap ', ['Add'], '.']);
      }
      return ol;
    }
    function render() {
      body.textContent = '';
      var p = document.createElement('p');
      if (standalone) { p.textContent = 'You are already using EtelID from your home screen.'; body.appendChild(p); return; }
      p.textContent = 'Put EtelID on your phone like an app. Open your card, wallet and services in one tap.';
      body.appendChild(p);
      if (deferred) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'eid-a2-go'; b.id = 'p-a2hs-btn'; b.textContent = 'Add EtelID to my home screen';
        b.addEventListener('click', function () {
          if (!deferred) return;
          deferred.prompt();
          deferred.userChoice.then(function () { deferred = null; render(); });
        });
        body.appendChild(b);
      }
      body.appendChild(steps());
    }
    window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; render(); });
    window.addEventListener('appinstalled', function () { standalone = true; render(); });
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
