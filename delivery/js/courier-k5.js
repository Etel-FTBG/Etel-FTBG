/* ETEL Courier K5 - To the customer, the package PIN and Delivered (Phase 2, screens 7, 8, 9). No server change. Phones only.
   Shop order on its way to the customer: steps strip, "Deliver to <name>", the cash to collect, ONE gold "I am at the door" (it presses the REAL Show Delivery QR
   button), Open route / Call / Message and "Ask the customer to confirm" (the REAL Request Customer Confirmation button).
   Package PIN dialog and the Delivered screen are the real ones, restyled; a shop order that the customer confirms gets the same Delivered screen.
   Amharic is a DRAFT until a native speaker checks it. */
(function () {
  'use strict';
  var SPRITE = (function () {
    var s = document.querySelector('script[src*="courier-k5.js"]');
    return ((s && s.getAttribute('src')) || '../js/courier-k5.js').replace(/js\/courier-k5\.js.*$/, 'img/etel-icons.svg');
  })();
  var AM = { 'Trip time': '\u12e8\u1309\u12de \u130a\u12dc', 'min': '\u12f0\u1242\u1243', 'Deliver to': '\u1208\u12da\u1205 \u12eb\u12f5\u122d\u1231\u1366', 'Collect cash': '\u1325\u122c \u1308\u1295\u12d8\u1265 \u12ed\u1240\u1260\u1209', 'Take this amount from the customer.': '\u12ed\u1205\u1295 \u1218\u1320\u1295 \u12a8\u12f0\u1295\u1260\u129b\u12cd \u12ed\u12cd\u1230\u12f1\u1362', 'I am at the door': '\u1260\u1229 \u120b\u12ed \u12f0\u122d\u123b\u1208\u1201', 'Open route': '\u1218\u1295\u1308\u12f5 \u12ad\u1348\u1275', 'Call': '\u12f0\u12cd\u120d', 'Message': '\u1218\u120d\u12a5\u12ad\u1275', 'Ask the customer to confirm in their app': '\u12f0\u1295\u1260\u129b\u12cd \u1260\u1218\u1270\u130d\u1260\u122a\u12eb\u12cd \u12a5\u1295\u12f2\u12eb\u1228\u130b\u130d\u1325 \u12ed\u1320\u12ed\u1241', 'On the way': '\u1260\u1218\u1295\u1308\u12f5', 'Pick up': '\u1218\u12cd\u1230\u12f5', 'Delivered': '\u12f0\u122d\u1237\u120d', 'order': '\u1275\u12d5\u12db\u12dd', 'Ask {n} for the delivery PIN': '{n}\u1295 \u12e8\u121b\u12f5\u1228\u123b \u1352\u1295 \u12ed\u1320\u12ed\u1241', 'Ask {n} for the pickup PIN': '{n}\u1295 \u12e8\u1218\u12cd\u1230\u1303 \u1352\u1295 \u12ed\u1320\u12ed\u1241', 'the recipient': '\u1270\u1240\u1263\u12e9\u1295', 'the sender': '\u120b\u12aa\u12cd\u1295', 'Package': '\u12a5\u123d\u130d', 'collect': '\u1325\u122c \u1308\u1295\u12d8\u1265 \u12ed\u1240\u1260\u1209', 'Next job': '\u1240\u1323\u12ed \u1225\u122b', 'You earned': '\u12eb\u1308\u1299\u1275', 'Delivery pay': '\u12e8\u121b\u12f5\u1228\u123b \u12ad\u134d\u12eb', 'Tip': '\u1309\u122d\u123b' };
  function lang() { try { return (localStorage.getItem('etel_lang') || 'en').indexOf('am') === 0 ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function T(s) { return lang() === 'am' && AM[s] ? AM[s] : s; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="' + SPRITE + '#i-' + n + '"/></svg>'; }
  function $(id) { return document.getElementById(id); }
  function money(n) { return (parseFloat(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function steps(n) {
    var l = ['Pick up', 'On the way', 'Delivered'];
    return '<div class="k5-steps" role="img" aria-label="' + esc(T(l[n])) + '">' + l.map(function (x, i) { return '<div class="' + (i < n ? 'done' : i === n ? 'now' : '') + '"><i></i><span>' + esc(T(x)) + '</span></div>'; }).join('') + '</div>';
  }
  function byCode(code) { var l = window._activeOrders || []; for (var i = 0; i < l.length; i++) if (String(l[i].order_code) === code) return l[i]; return null; }
  function set(b, icon, text) { b.innerHTML = ic(icon) + '<span>' + esc(T(text)) + '</span>'; }
  var SEEN = {}, LASTPKG = null;   // orders that were on the way to the customer: kept for the Delivered screen after they leave the Active list

  /* ---- 1. a shop order on its way to the customer ---- */
  function patch() {
    var box = $('active-content'); if (!box) return;
    var cards = box.querySelectorAll('.job-card.accepted:not([data-k5])');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i], nav = card.querySelector('.nav-btn-customer'); if (!nav) continue;
      var idEl = card.querySelector('.job-id'), code = idEl ? (idEl.textContent || '').trim() : '', o = byCode(code) || {};
      card.setAttribute('data-k5', '1'); SEEN[code] = o;
      var to = o.recipient_address || o.to_zone || '', cash = String(o.payment_method || '').toLowerCase() === 'cash';
      var head = document.createElement('div'); head.className = 'k5-head';
      head.innerHTML = steps(1) + '<h2>' + esc(T('Deliver to')) + ' ' + esc(o.recipient_name || to) + '</h2><p class="k5-sub">' + esc(to) + (to ? ' \u00b7 ' : '') + esc(T('order')) + ' ' + esc(code) + '</p>' +
        (cash ? '<div class="k5-cash"><div><b>' + esc(T('Collect cash')) + '</b><span>' + esc(T('Take this amount from the customer.')) + '</span></div><b class="k5-money">ETB ' + esc(money(o.fare_total)) + '</b></div>' : '');
      card.insertBefore(head, card.firstChild);
      var qr = card.querySelector('button[onclick^="showOrderQR("]'), ask = card.querySelector('button[onclick^="requestDeliveryConfirmation("]');
      var acts = document.createElement('div'); acts.className = 'k5-acts';
      if (qr) { qr.classList.add('k5-gold'); set(qr, 'check', 'I am at the door'); acts.appendChild(qr); }
      var tiles = document.createElement('div'); tiles.className = 'k5-tiles';
      nav.classList.add('k5-tile'); set(nav, 'nav', 'Open route'); tiles.appendChild(nav);
      var ph = String(o.recipient_phone || '').replace(/[^0-9+]/g, '');
      if (ph.length >= 7 && String(o.recipient_phone).indexOf('*') < 0) { var a = document.createElement('a'); a.className = 'k5-tile'; a.href = 'tel:' + ph; a.innerHTML = ic('phone') + '<span>' + esc(T('Call')) + '</span>'; tiles.appendChild(a); }
      if (window.EtelOrderChat && window.EtelOrderChat.open && o.id) {
        var m = document.createElement('button'); m.type = 'button'; m.className = 'k5-tile'; set(m, 'message', 'Message');
        m.addEventListener('click', function (id) { return function () { window.EtelOrderChat.open(id); }; }(o.id)); tiles.appendChild(m);
      }
      acts.appendChild(tiles);
      if (ask) { ask.classList.add('k5-quiet'); set(ask, 'bell', 'Ask the customer to confirm in their app'); acts.appendChild(ask); }
      var wait = card.querySelector('.conf-waiting'); if (wait) { wait.classList.add('k5-wait'); acts.appendChild(wait); }
      card.appendChild(acts);
      var maps = card.querySelectorAll('a[href*="google.com/maps"]');
      for (var j = 0; j < maps.length; j++) { var mp = maps[j], p = mp.previousElementSibling, n = mp.nextElementSibling; mp.classList.add('k5-hide'); if (p && !p.querySelector('button')) p.classList.add('k5-hide'); if (n && !n.querySelector('button') && n.tagName === 'DIV') n.classList.add('k5-hide'); }
    }
  }

  /* ---- 2. the package PIN dialog (pickup and delivery) ---- */
  function pin(ov) {
    if (ov.getAttribute('data-k5')) return; ov.setAttribute('data-k5', '1');
    var card = ov.firstElementChild; if (!card) return;
    var pickup = /pickup/i.test(ov.getAttribute('aria-label') || '');
    var ttl = card.children[0], sub = card.children[1], mt = /[A-Z]{2,4}-[A-Z0-9]{2,}/.exec(sub ? sub.textContent : ''), o = mt ? byCode(mt[0]) : null;
    if (o && !pickup) LASTPKG = o;
    if (o) {
      var who = pickup ? (o.sender_name || T('the sender')) : (o.recipient_name || T('the recipient'));
      if (ttl) ttl.textContent = T(pickup ? 'Ask {n} for the pickup PIN' : 'Ask {n} for the delivery PIN').replace('{n}', who);
      var cashy = String(o.payment_method || '').toLowerCase() === 'cash';
      if (sub) sub.textContent = T('Package') + ' \u00b7 ' + (o.order_code || '') + (cashy && !pickup ? ' \u00b7 ' + T('collect') + ' ETB ' + money(o.fare_total) : '');
    }
    var st = document.createElement('div'); st.className = 'k5-pinsteps'; st.innerHTML = steps(pickup ? 0 : 1); ov.insertBefore(st, card);
  }

  /* ---- 3. Delivered ---- */
  function payOf(o) {
    var tip = parseFloat(o.courier_tip) || 0, total = parseFloat(o.delivery_fee) || 0;
    var base = (o.courier_pay != null && o.courier_pay !== '') ? parseFloat(o.courier_pay) : (total - tip);
    return { base: base, tip: tip, total: total };
  }
  /* Minutes from the courier accepting to the delivery (both stamps come from the same database clock). Nothing when a stamp is missing or the number is silly. */
  function tripMin(o) {
    var a = o && o.courier_accepted_at, d = o && o.delivered_at; if (!a || !d) return 0;
    var m = Math.round((new Date(String(d).replace(' ', 'T')) - new Date(String(a).replace(' ', 'T'))) / 60000);
    return (m >= 1 && m <= 600) ? m : 0;
  }
  /* Delivery pay, the customer's tip (only when there is one) and what you earned. Never the order total. */
  function payRows(o) {
    var p = payOf(o);
    return '<div><span>' + esc(T('Delivery pay')) + '</span><b>' + esc(money(p.base)) + '</b></div>' +
      (p.tip > 0 ? '<div><span>' + esc(T('Tip')) + '</span><b>' + esc(money(p.tip)) + '</b></div>' : '') +
      '<div class="k5-tot"><span>' + esc(T('You earned')) + '</span><b class="k5-money">ETB ' + esc(money(p.total)) + '</b></div>' +
      (tripMin(o) ? '<div><span>' + esc(T('Trip time')) + '</span><b>' + tripMin(o) + ' ' + esc(T('min')) + '</b></div>' : '');
  }
  /* The tip can arrive when the customer confirms: ask for the delivered list once and use the final numbers. */
  function finalOrder(code, cb) {
    if (typeof apiGet !== 'function') return;
    try {
      apiGet('courier_get_my_orders', { status: 'delivered' }).then(function (res) {
        var l = (res && res.success && res.data && res.data.orders) || [];
        for (var i = 0; i < l.length; i++) if (String(l[i].order_code) === String(code)) { cb(l[i]); return; }
      }, function () { /* the numbers we had stay */ });
    } catch (e) { /* the numbers we had stay */ }
  }
  function done(ov) {
    if (ov.getAttribute('data-k5')) return; ov.setAttribute('data-k5', '1');
    ov.setAttribute('data-k5cash', LASTPKG && String(LASTPKG.payment_method || '').toLowerCase() === 'cash' ? '1' : '0');
    var ok = $('pkg-done-ok'); if (!ok) return;
    set(ok, 'package', 'Next job');
    ok.addEventListener('click', function () { var t = document.querySelector('#k1-tabs [data-k1t="jobs"]'); if (t) t.click(); });
    var pk = LASTPKG;
    if (pk) {
      var box = document.createElement('div'); box.className = 'k5-rows k5-pkrows'; box.hidden = true; ok.parentNode.insertBefore(box, ok);
      var paint = function (o) { if ((parseFloat(o.courier_tip) || 0) > 0 || tripMin(o)) { box.innerHTML = payRows(o); box.hidden = false; } };
      paint(pk); finalOrder(pk.order_code, paint);
    }
  }
  function shopDone(o) {
    if ($('k5-done')) return;
    var ov = document.createElement('div'); ov.id = 'k5-done'; ov.setAttribute('data-k5cash', String(o.payment_method || '').toLowerCase() === 'cash' ? '1' : '0'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'k5-dh');
    ov.innerHTML = '<div class="k5-okc">' + ic('check') + '</div><h2 id="k5-dh">' + esc(T('Delivered')) + '</h2><p class="k5-sub">' + esc(o.order_code || '') + '</p>' +
      '<div class="k5-rows" id="k5-pay">' + payRows(o) + '</div>' +
      '<button type="button" id="k5-next" class="k5-gold">' + ic('package') + '<span>' + esc(T('Next job')) + '</span></button>';
    document.body.appendChild(ov);
    $('k5-next').addEventListener('click', function () { ov.remove(); var t = document.querySelector('#k1-tabs [data-k1t="jobs"]'); if (t) t.click(); });
    ov.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); ov.remove(); } });
    $('k5-next').focus();
    finalOrder(o.order_code, function (f) { var r = $('k5-pay'); if (r) r.innerHTML = payRows(f); });
  }
  function hook() {
    var f = window.showToast;
    if (typeof f !== 'function' || f.__k5) return;
    var w = function (msg) {
      var r = f.apply(this, arguments);
      try {
        if (/Delivery confirmed by customer/i.test(String(msg))) {
          var best = null; for (var c in SEEN) if (SEEN[c] && SEEN[c].status !== 'delivered') best = SEEN[c];
          if (best) { shopDone(best); delete SEEN[best.order_code]; }
        }
      } catch (e) { /* the toast still shows */ }
      return r;
    };
    w.__k5 = true; window.showToast = w;
  }
  function init() {
    document.documentElement.setAttribute('data-k5', '1');
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) for (var j = 0; j < list[i].addedNodes.length; j++) {
        var n = list[i].addedNodes[j]; if (!n || n.nodeType !== 1) continue;
        if (n.id === 'pkg-pin-overlay') pin(n); else if (n.id === 'pkg-done-overlay') done(n);
      }
    }).observe(document.body, { childList: true });
    var tries = 0, t = setInterval(function () {
      var box = $('active-content');
      if (box && !box.__k5) { box.__k5 = true; var d = null; new MutationObserver(function () { clearTimeout(d); d = setTimeout(patch, 30); }).observe(box, { childList: true }); patch(); }
      hook();
      if ((box && box.__k5 && typeof window.showToast === 'function' && window.showToast.__k5) || ++tries > 80) clearInterval(t);
    }, 250);
    setInterval(function () { hook(); patch(); }, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
