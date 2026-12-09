/* ETEL: Driver / Courier / Ride pages opened on a short name without "/delivery/" in the address (ride.etel.et/driver/, delivery.etel.et/driver/).
   The released app bundles work out the API and file addresses from the page address; without "/delivery/" they ask for /driver/api/boot.php
   and /driver/js/... which do not exist (the page stays dark and the slider does nothing). This script runs first and moves those requests
   to the real place: /api/boot.php, /js/..., the same files the short name serves at its top. Pages with "/delivery/" in the address are not touched.
   Covers fetch, XMLHttpRequest, EventSource and sendBeacon. Additive; no inline handlers. */
(function () {
'use strict';
if (window.__etelHostBase) return;
var m = /^\/(driver|ride|courier)\//.exec(location.pathname || '');
if (!m || (location.pathname || '').indexOf('/delivery/') !== -1) return;
window.__etelHostBase = true;
var app = m[1];
var RE = new RegExp('^/' + app + '/((?:api|js|css|img|assets|uploads|help|icons|sounds|fonts)/.*)$');
function fix(u) {
  try {
    var a = new URL(String(u), location.href);
    if (a.origin !== location.origin) return u;
    var r = RE.exec(a.pathname);
    return r ? (a.origin + '/' + r[1] + a.search + a.hash) : u;
  } catch (e) { return u; }
}
if (window.fetch) {
  var rf = window.fetch.bind(window);
  window.fetch = function (input, init) {
    try {
      if (typeof input === 'string' || (window.URL && input instanceof URL)) input = fix(input);
      else if (input && typeof input.url === 'string' && window.Request && input instanceof Request) { var n = fix(input.url); if (n !== input.url) input = new Request(n, input); }
    } catch (e) { /* send it as it was */ }
    return rf(input, init);
  };
}
if (window.XMLHttpRequest) {
  var xo = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) { var a = [].slice.call(arguments); try { a[1] = fix(url); } catch (e) {} return xo.apply(this, a); };
}
if (window.EventSource) {
  var ES = window.EventSource;
  window.EventSource = function (url, opts) { return new ES(fix(url), opts); };
  window.EventSource.prototype = ES.prototype;
  ['CONNECTING', 'OPEN', 'CLOSED'].forEach(function (k) { window.EventSource[k] = ES[k]; });
}
if (navigator.sendBeacon) {
  var sb = navigator.sendBeacon.bind(navigator);
  navigator.sendBeacon = function (url, data) { return sb(fix(url), data); };
}
})();
