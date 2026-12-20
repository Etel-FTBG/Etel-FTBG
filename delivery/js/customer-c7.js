/* Customer app C7 (Delivered + rate). Re-draws the Delivered page (showOrderDeliveredScreen) and the rating sheet (openRating): a flat green check, plain words,
   summary rows, ONE gold "Rate your delivery"; in the sheet big 44px stars, 44px tag chips, a sticky gold Submit. The same elements and actions are kept
   (the Rate button's own handler, setRateStar, toggleRateTag, submitRating), so the rating is sent exactly as before. A file, not inline script (CSP). */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function T(k, d) { try { var v = ETEL_I18N.t(k); return v && v !== k ? v : d; } catch (e) { return d; } }
  function am() { try { return ETEL_I18N.current() === 'am'; } catch (e) { return false; } }
  function E(s) { return escapeHtml(String(s == null ? '' : s)); }
  function icon(n, c) { return '<svg class="c7-i ' + (c || '') + '" viewBox="0 0 24 24" aria-hidden="true"><use href="img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function money(n) { return (am() ? '\u1265\u122d ' : 'ETB ') + (parseFloat(n) || 0).toFixed(2); }
  // drop a leading emoji or symbol: keep from the first letter, digit or Ethiopic character
  function lead(s) {
    s = String(s || '');
    for (var k = 0; k < s.length; k++) { var c = s.charCodeAt(k); if ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 0x1200 && c <= 0x137F)) return s.slice(k); }
    return s;
  }

  /* ---------- Delivered page ---------- */
  function delivered(orderId, conf) {
    var v = $('view-order-delivered'), box = v && v.firstElementChild; if (!box) return;
    v.classList.add('c7-page'); box.classList.add('c7-wrap');
    var k = box.children;
    if (k[0] && !k[0].classList.contains('c7-check')) { k[0].classList.add('c7-check'); k[0].innerHTML = icon('check'); }
    if (k[1]) { k[1].classList.add('c7-title'); k[1].textContent = T('c7_title', 'Delivered'); }
    if (k[2]) { k[2].classList.add('c7-sub'); k[2].textContent = T('c7_sub', 'Your order has arrived. Enjoy!'); }
    var sum = $('order-delivered-summary');
    if (sum) {
      var fare = conf ? parseFloat(conf.fare_total || 0) : 0;
      var rows = [['receipt', T('c7_order', 'Order'), (conf && conf.order_code) || ('#' + orderId)]];
      if (conf && conf.courier_name) rows.push(['bike', T('c7_courier', 'Courier'), conf.courier_name]);
      rows.push(['wallet', T('c7_total', 'Total'), money(fare)]);
      sum.classList.add('c7-sum');
      sum.innerHTML = rows.map(function (r) { return '<div class="c7-row">' + icon(r[0]) + '<span class="c7-lab">' + E(r[1]) + '</span><span class="c7-val">' + E(r[2]) + '</span></div>'; }).join('');
    }
    var det = [].filter.call(box.querySelectorAll('button'), function (b) { return /switchCategory/.test(b.getAttribute('data-acts') || ''); })[0];
    if (det) { det.classList.add('c7-sec'); det.textContent = T('c7_details', 'View order details'); }
    var rate = $('order-delivered-rate-btn');
    if (rate) { rate.classList.add('c7-main'); rate.textContent = T('c7_rate', 'Rate your delivery'); }
    if (!v.querySelector('.c7-x')) {
      var x = document.createElement('button'); x.type = 'button'; x.className = 'c7-x'; x.setAttribute('data-act', 'closeOrderDeliveredScreen'); x.setAttribute('aria-label', T('c7_close', 'Close')); x.innerHTML = icon('x'); v.appendChild(x);
    }
  }
  var showD = window.showOrderDeliveredScreen;
  if (typeof showD === 'function') window.showOrderDeliveredScreen = function (orderId, conf) {
    var r = showD.apply(this, arguments);
    try { delivered(orderId, conf); } catch (e) { if (window.console) console.warn('[c7]', e); }
    return r;
  };

  /* ---------- rating sheet ---------- */
  function marks() {
    [].forEach.call(document.querySelectorAll('#modal.c7-rate .rate-stars'), function (row) {
      var v = 0; try { v = _rate[row.getAttribute('data-row')] || 0; } catch (e) { }
      [].forEach.call(row.querySelectorAll('[data-n]'), function (s) { s.classList.toggle('c7-on', parseInt(s.getAttribute('data-n'), 10) <= v); });
    });
    [].forEach.call(document.querySelectorAll('#modal.c7-rate .rate-tag'), function (b) {
      var on = false; try { on = _rate.tags.indexOf(b.getAttribute('data-tag')) !== -1; } catch (e) { }
      b.classList.toggle('c7-on', on);
    });
  }
  function sheet() {
    var m = $('modal'), box = m && m.querySelector('.modal-box'); if (!box || !box.querySelector('.rate-stars')) return;
    m.classList.add('c7-rate');
    var h = box.querySelector('h3'); if (h) { h.classList.add('c7-h'); h.textContent = T('rate_title', 'Rate your order'); }
    [].forEach.call(box.querySelectorAll('.rate-stars [data-n]'), function (s) {
      s.innerHTML = icon('star'); s.setAttribute('aria-label', s.getAttribute('data-n') + ' ' + T('c7_star', 'star')); s.setAttribute('tabindex', '0');
    });
    [].forEach.call(box.querySelectorAll('.rate-tag'), function (b) { b.textContent = lead(b.textContent); });
    var x = box.querySelector('.modal-close'); if (x) { x.classList.add('c7-x'); x.innerHTML = icon('x'); x.setAttribute('aria-label', T('c7_close', 'Close')); }
    var sub = box.querySelector('[data-act="submitRating"]');
    if (sub) { sub.classList.add('c7-submit'); var f = document.createElement('div'); f.className = 'c7-foot'; f.appendChild(sub); box.appendChild(f); }
    marks();
  }
  var openR = window.openRating;
  if (typeof openR === 'function') window.openRating = function () {
    var r = openR.apply(this, arguments);
    try { sheet(); } catch (e) { if (window.console) console.warn('[c7]', e); }
    return r;
  };
  ['setRateStar', 'toggleRateTag'].forEach(function (n) {
    var f = window[n]; if (typeof f !== 'function') return;
    window[n] = function () { var r = f.apply(this, arguments); try { marks(); } catch (e) { } return r; };
  });
  var closeM = window.closeModal;
  if (typeof closeM === 'function') window.closeModal = function () { var m = $('modal'); if (m) m.classList.remove('c7-rate'); return closeM.apply(this, arguments); };
})();
