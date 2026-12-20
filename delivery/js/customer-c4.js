/* Customer app C4 (Item page). Re-arranges the item sheet that customer.js draws (openItemDetail): big photo, name, one shop line, price, extras with
   44px steppers, and a sticky footer with the quantity stepper and ONE gold "Add · ETB X" button. The same elements and actions are kept (detailExtraChange,
   _detailQtyChange, detailAddToCart, closeItemDetail), so adding to the cart works exactly as before. "Often ordered with" is not shown: there is no data for it. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function T(k, d) { try { var v = ETEL_I18N.t(k); return v && v !== k ? v : d; } catch (e) { return d; } }
  function am() { try { return ETEL_I18N.current() === 'am'; } catch (e) { return false; } }
  function E(s) { return escapeHtml(String(s == null ? '' : s)); }
  function icon(n) { return '<svg class="c4-i" viewBox="0 0 24 24" aria-hidden="true"><use href="img/etel-icons.svg#i-' + n + '"/></svg>'; }

  // Amharic: the sheet has a few English words written inside customer.js; show them in Amharic and money as ብር (draft words)
  var TR = { 'Extra': ['c4_extra', 'Extra'], 'Optional \u00B7 tap + for how many': ['c4_opt', 'Optional'], 'No description provided yet.': ['c4_nodesc', 'No description yet.'], 'Free': ['c4_free', 'Free'] };
  function words(root) {
    if (!root) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) {
      var s = n.nodeValue, t = s.trim();
      if (am()) {
        if (TR[t]) n.nodeValue = s.replace(t, T(TR[t][0], TR[t][1]));
        else if (/ETB/.test(s)) n.nodeValue = s.replace(/ETB/g, '\u1265\u122d').replace(/\s+each\s*$/, '');
      } else if (/^\s*\+ ETB \d+ each\s*$/.test(s)) { /* English keeps the old words */ }
    }
  }

  function organize() {
    var m = $('item-detail-overlay'), sheet = m && m.firstElementChild, it = (typeof _detailItem !== 'undefined') ? _detailItem : null;
    if (!sheet || !it) return;
    sheet.classList.add('c4-sheet');
    var close = sheet.querySelector('[data-act="closeItemDetail"]');
    if (close) { close.classList.add('c4-close'); close.setAttribute('aria-label', T('c4_close', 'Close')); close.innerHTML = icon('x'); }
    var photo = close && close.nextElementSibling;
    if (photo) {
      photo.classList.add('c4-photo');
      [].forEach.call(photo.querySelectorAll('img'), function (im) { im.setAttribute('width', '480'); im.setAttribute('height', '260'); });
      if (!photo.querySelector('img') && !photo.querySelector('svg, .ph-brand')) photo.insertAdjacentHTML('afterbegin', icon('food'));
    }
    var sale = [].filter.call(sheet.children, function (c) { return /^\s*SALE\s*$/.test(c.textContent || ''); })[0];
    if (sale) sale.classList.add('c4-sale');
    var body = sheet.lastElementChild; if (!body) return;
    body.classList.add('c4-body');
    var k = body.children;
    if (k[0]) k[0].classList.add('c4-name');
    if (k[1]) {
      k[1].classList.add('c4-shop');
      var r = parseFloat(it.rating) || 0;
      k[1].innerHTML = E(it.business_name || '') + (it.zone ? ' \u00B7 ' + E(it.zone) : '') + (r > 0 ? '<span class="c4-rate">' + icon('star') + r.toFixed(1) + '</span>' : '');
    }
    if (k[2]) k[2].classList.add('c4-price');
    if (k[3]) k[3].classList.add('c4-desc');
    if (k[4]) {
      k[4].classList.add('c4-info');
      var mins = parseInt(it.preparation_time, 10);
      var gone = k[4].querySelector('div + div, div[style*="red"]');
      var goneTxt = gone ? gone.textContent : '';
      if (!goneTxt && k[4].children.length === 1 && !mins) goneTxt = '';
      k[4].innerHTML = (mins ? '<div class="c4-min">' + icon('clock') + '~' + mins + ' ' + E(T('c4_min', 'min')) + '</div>' : '') + (goneTxt ? '<div class="c4-gone">' + E(goneTxt) + '</div>' : '');
    }
    var ex = [].filter.call(k, function (c) { return c.querySelector('[data-act="detailExtraChange"]'); })[0];
    if (ex) {
      ex.classList.add('c4-extras');
      [].forEach.call(ex.children, function (c, i) { c.classList.add(i === 0 ? 'c4-extras-h' : 'c4-extra'); });
    }
    var qty = [].filter.call(k, function (c) { return c.querySelector('[data-act="_detailQtyChange"]'); })[0];
    var add = body.querySelector('[data-act="detailAddToCart"]');
    if (qty) qty.classList.add('c4-qty');
    if (add) {
      add.classList.add('c4-add');
      var lab = $('detail-add-label'); if (lab) lab.textContent = T('c4_add', 'Add');
      var foot = document.createElement('div'); foot.className = 'c4-foot';
      if (qty) foot.appendChild(qty);
      foot.appendChild(add); sheet.appendChild(foot);
    }
    words(sheet);
    sheet.scrollTop = 0;
  }

  var open = window.openItemDetail;
  if (typeof open === 'function') window.openItemDetail = function () {
    var r = open.apply(this, arguments);
    try { organize(); } catch (e) { if (window.console) console.warn('[c4]', e); }
    return r;
  };
  var rf = window._detailRefreshTotal;
  if (typeof rf === 'function') window._detailRefreshTotal = function () { var r = rf.apply(this, arguments); try { words($('detail-add-total') && $('detail-add-total').parentNode); } catch (e) { } return r; };
})();
