/* Customer app C5 (Checkout). Only re-arranges and re-styles the cart drawer that customer.js draws: where, who, how to send, how to pay, promo and points,
   the total, ONE gold Place order. No money, price, payment or limit logic is here or changed. A file, not inline script (CSP).
   Hooks: renderCartDrawer (after each draw the pieces are wrapped in place; the same elements, same ids) and highlightPaymentBtn (selected row mark). */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function T(k, d) { try { var v = ETEL_I18N.t(k); return v && v !== k ? v : d; } catch (e) { return d; } }
  var MARK = [['DELIVERY TIER', 'tier'], ['SCHEDULE FOR LATER', 'sched'], ['DELIVERY ADDRESS', 'addr'], ['OPTIONAL GATE', 'photo'], ['RECIPIENT', 'who'], ['PAYMENT METHOD', 'pay']];

  // wrap the pieces of the checkout form between the author's comment markers into sections (in place, nothing is removed)
  function sections(root) {
    if (!root || root.getAttribute('data-c5')) return;
    root.setAttribute('data-c5', '1');
    var kids = [].slice.call(root.childNodes), groups = [], cur = null;
    kids.forEach(function (n) {
      if (n.nodeType === 8) {
        var hit = null; MARK.forEach(function (m) { if (n.nodeValue.indexOf(m[0]) !== -1) hit = m[1]; });
        if (hit) { cur = { k: hit, nodes: [] }; groups.push(cur); return; }
      }
      if (n.nodeType === 1 && n.id === 'checkout-btn') { cur = null; groups.push({ k: 'foot', nodes: [n] }); return; }
      if (cur) cur.nodes.push(n);
    });
    // photo belongs with the address, the schedule and speed sit together
    groups.forEach(function (g) {
      if (!g.nodes.length) return;
      var s = document.createElement('section'); s.className = 'c5-sec c5-' + (g.k === 'photo' ? 'addr' : g.k === 'foot' ? 'foot' : g.k);
      g.nodes[0].parentNode.insertBefore(s, g.nodes[0]);
      g.nodes.forEach(function (n) { s.appendChild(n); });
    });
    // section titles are small labels in the author's markup: keep them, the CSS makes them headings
  }

  function items() {
    var box = $('cart-items'); if (!box || box.firstElementChild && box.firstElementChild.classList.contains('c5-items')) return;
    if (!box.children.length) return;
    var w = document.createElement('div'); w.className = 'c5-sec c5-items';
    while (box.firstChild) w.appendChild(box.firstChild);
    box.appendChild(w);
  }

  function totals() {
    var tot = $('cart-total'); if (!tot) return;
    var first = tot.firstElementChild; if (!first) return;
    first.id = 'c5-totals'; first.classList.add('c5-totals');
    var rows = [].slice.call(first.children), tip = T('lbl_tip', 'Tip');
    rows.forEach(function (r, i) {
      r.classList.add('c5-row');
      var k = i === 0 ? 'items' : i === 1 ? 'delivery' : i === 2 ? 'service' : (i === rows.length - 1 ? 'total' : (r.classList.contains('co-discount') ? 'discount' : 'tip'));
      if (i > 2 && i < rows.length - 1 && k === 'tip' && (r.textContent || '').indexOf(tip) !== 0 && !r.classList.contains('co-discount')) k = 'tip';
      r.setAttribute('data-k', k);
    });
    // never show a fee percent: the amount is the line
    var wk = document.createTreeWalker(first, NodeFilter.SHOW_TEXT, null), nd;
    while ((nd = wk.nextNode())) { if (/\(\s*[\d.,]+\s*%\s*\)/.test(nd.nodeValue)) nd.nodeValue = nd.nodeValue.replace(/\s*\(\s*[\d.,]+\s*%\s*\)/g, ''); }
  }

  function pay() {
    var btns = [].slice.call(document.querySelectorAll('#cart-checkout [data-pay]'));
    if (!btns.length) return;
    btns[0].parentNode.classList.add('c5-paylist');
    btns.forEach(function (b) {
      if (!b.querySelector('.c5-radio')) { var r = document.createElement('span'); r.className = 'c5-radio'; r.setAttribute('aria-hidden', 'true'); b.insertBefore(r, b.firstChild); }
      b.classList.toggle('c5-on', b.getAttribute('data-pay') === (window.__c5pay || currentPay()));
    });
  }
  function currentPay() { try { return selectedPayment; } catch (e) { return ''; } }

  function organize() {
    try { items(); sections(document.querySelector('#cart-checkout > div')); totals(); pay(); } catch (e) { if (window.console) console.warn('[c5]', e); }
  }

  var draw = window.renderCartDrawer, hi = window.highlightPaymentBtn;
  if (typeof draw === 'function') window.renderCartDrawer = function () { var r = draw.apply(this, arguments); organize(); return r; };
  if (typeof hi === 'function') window.highlightPaymentBtn = function (m) { var r = hi.apply(this, arguments); window.__c5pay = m; pay(); return r; };

  // The old message sits far up in the page, so the person never saw why Place order did nothing.
  // Show every message in a bar right above the button and bring the missing field into view.
  var sm = window.showCoMsg;
  if (typeof sm === 'function') window.showCoMsg = function (text, color) {
    var r = sm.apply(this, arguments);
    try {
      var foot = document.querySelector('#cart-checkout .c5-foot'), bar = $('c5-msg');
      if (foot && !bar) { bar = document.createElement('div'); bar.id = 'c5-msg'; bar.setAttribute('role', 'alert'); foot.insertBefore(bar, foot.firstChild); }
      if (bar) { bar.textContent = text || ''; bar.style.display = text ? 'block' : 'none'; }
      var t = String(text || ''), id = /address/i.test(t) ? 'co-address' : /name/i.test(t) ? 'co-name' : /telebirr/i.test(t) ? 'tb-phone' : /phone/i.test(t) ? 'co-phone' : '';
      var f = id && $(id);
      if (f) { f.scrollIntoView({ block: 'center' }); if (f.focus) f.focus({ preventScroll: true }); }
    } catch (e) { }
    return r;
  };
})();
