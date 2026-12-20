/* Customer app C6 (Track order). Reorders the existing tracking screen and adds: a status card in words with the shop photo, the points line,
   scan-courier-QR and help buttons, a grey loading shape and a no-signal bar. Everything shown comes from the order the server already sends
   (track_order) and customer_loyalty. A file, not inline script (CSP). Hooks customer.js: openTrackOrder, closeTrackOrder, renderTrackDetails. */
(function () {
  'use strict';
  var lastOk = 0, openedAt = 0, ready = false, timer = 0, bal = null;
  var KEYS = { 'Order placed': 'pending', 'Courier assigned': 'assigned', 'Being prepared': 'preparing', 'Ready for pickup': 'accepted', 'Courier picked up': 'picked_up', 'On the way': 'in_transit', 'Delivered': 'delivered' };
  function T(k, d) { try { var v = ETEL_I18N.t(k); return v && v !== k ? v : (d !== undefined ? d : k); } catch (e) { return d !== undefined ? d : k; } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function ico(n) { return '<svg class="c6-ic" viewBox="0 0 24 24" aria-hidden="true"><use href="img/etel-icons.svg#i-' + n + '"/></svg>'; }

  function setup() {
    var v = $('view-track-order'); if (!v || ready) return; ready = true;
    var inner = v.children[1]; if (!inner) return;
    var mk = function (tag, cls, id) { var e = document.createElement(tag); if (cls) e.className = cls; if (id) e.id = id; return e; };
    var off = mk('div', 'c6-offline', null); off.setAttribute('role', 'status'); off.hidden = true;
    off.innerHTML = ico('signal') + '<span>' + E(T('c6_offline', 'No connection. Showing the last update.')) + '</span>';
    var wrap = mk('div', 'c6-mapwrap'); wrap.appendChild($('track-map')); wrap.appendChild($('track-eta'));
    var status = mk('div', 'c6-status', 'c6-status');
    var acts = mk('div', 'c6-actions');
    acts.appendChild($('track-chat-row'));
    var row = mk('div', 'c6-btnrow');
    row.innerHTML = '<button type="button" class="c6-btn" data-c6="qr" hidden>' + ico('camera') + '<span>' + E(T('c6_scan', 'Scan courier QR')) + '</span></button>' +
      '<button type="button" class="c6-btn" data-c6="help">' + ico('help') + '<span>' + E(T('c6_help', 'Help with this order')) + '</span></button>';
    acts.appendChild(row);
    var pts = mk('div', 'c6-points', 'c6-points'); pts.hidden = true;
    [off, wrap, status, $('track-timeline'), $('track-courier-card'), acts, pts, $('track-cancel-row'), $('track-package-card'), $('track-details')].forEach(function (n) { if (n) inner.appendChild(n); });
    v.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-c6]'); if (!b) return;
      var o = window.__c6order || {};
      if (b.getAttribute('data-c6') === 'qr') { try { openCourierQRScanner(); } catch (x) {} }
      else { try { openOrderIssue(o.id, o.order_code || ''); } catch (x) {} }
    });
  }

  function shopPhoto(name) {
    var list = []; try { list = Array.isArray(itemsCache) ? itemsCache : []; } catch (e) {}
    for (var i = 0; i < list.length; i++) { var it = list[i]; if (name && it.business_name === name) { var u = it.logo_url || it.cover_url || it.image_url; if (u) return u; } }
    return '';
  }
  function pointsFor(o) {
    var m = o.money; if (!m || m.subtotal == null || o.order_kind === 'package') return 0;
    var base = Math.floor(Math.max(0, parseFloat(m.subtotal) || 0) * 0.1), d = new Date(String(o.placed_at || '').replace(' ', 'T'));
    var dow = isNaN(d.getTime()) ? new Date().getDay() : d.getDay();   // the server doubles on Saturday and Sunday of the placed date
    return (dow === 0 || dow === 6) ? base * 2 : base;
  }

  function render(o) {
    setup(); window.__c6order = o; lastOk = Date.now();
    var v = $('view-track-order'); if (v) v.classList.remove('c6-wait');
    var st = o.stage || o.status || '', pkg = o.order_kind === 'package';
    var word = (!pkg && st) ? T('c6_s_' + st, '') : '';
    if (!word) word = ($('track-order-status') || {}).textContent || '';
    var photo = pkg ? '' : shopPhoto(o.service_giver_name), name = pkg ? (o.sender_name || '') : (o.service_giver_name || '');
    var items = (o.items || []).map(function (i) { return i.item_name + (i.quantity > 1 ? ' \u00d7' + i.quantity : ''); }).join(', ');
    var tile = photo ? '<img class="c6-shop" src="' + E(photo) + '" alt="" width="56" height="56" loading="lazy" data-fallback="hide">' : '<span class="c6-shop c6-shop-ph">' + ico(pkg ? 'package' : 'store') + '</span>';
    $('c6-status').innerHTML = tile + '<div class="c6-stxt"><div class="c6-word">' + E(word) + '</div>' + (name ? '<div class="c6-shopname">' + E(name) + '</div>' : '') + (items ? '<div class="c6-items">' + E(items) + '</div>' : '') + '</div>';
    // steps in the customer's language (the server sends English labels)
    [].forEach.call(document.querySelectorAll('#track-timeline > div > div > span'), function (s) { var k = KEYS[s.textContent.trim()]; if (k) { var w = T('c6_s_' + k, ''); if (w) s.textContent = w; } });
    // actions
    var qr = document.querySelector('#view-track-order [data-c6="qr"]'); if (qr) qr.hidden = !(st === 'picked_up' || st === 'in_transit');
    // points: about what this order earns once delivered (1 point per ETB 10 of items, double on Saturday and Sunday; the server awards the real number)
    var pe = $('c6-points'), n = pointsFor(o), live = st !== 'delivered' && st !== 'cancelled';
    if (n > 0 && live) {
      var show = function () { pe.innerHTML = ico('star') + '<span>' + E(T('c6_earn_a', 'You will earn about') + ' ' + n + ' ' + T('c6_earn_b', 'points') + (bal !== null ? ' \u00b7 ' + T('c6_have', 'You have') + ' ' + bal : '')) + '</span>'; pe.hidden = false; };
      show(); if (bal === null) { try { loadLoyalty().then(function (d) { if (d && d.points != null) { bal = Number(d.points).toLocaleString(); show(); } }); } catch (e) {} }
    } else pe.hidden = true;
  }

  function tick() {
    var v = $('view-track-order'); if (!v || v.style.display === 'none') return;
    var off = v.querySelector('.c6-offline'); if (!off) return;
    var ref = lastOk || openedAt;
    off.hidden = !(Date.now() - ref > 9000);
  }

  function wrap() {
    var d = window.renderTrackDetails, open = window.openTrackOrder, close = window.closeTrackOrder;
    if (typeof d === 'function') window.renderTrackDetails = function (o) { d.apply(this, arguments); try { render(o); } catch (e) { if (window.console) console.warn('[c6]', e); } };
    if (typeof open === 'function') window.openTrackOrder = function () {
      setup(); lastOk = 0; openedAt = Date.now(); bal = null;
      var v = $('view-track-order'); if (v) v.classList.add('c6-wait');
      var r = open.apply(this, arguments);
      var m = $('track-map'); if (m && /loading/i.test(m.textContent)) m.textContent = '';
      var s = $('c6-status'); if (s) s.innerHTML = ''; var p = $('c6-points'); if (p) p.hidden = true;
      clearInterval(timer); timer = setInterval(tick, 2000);
      return r;
    };
    if (typeof close === 'function') window.closeTrackOrder = function () { clearInterval(timer); lastOk = 0; return close.apply(this, arguments); };
  }
  wrap();
  window.addEventListener('etel:lang', function () { if (window.__c6order) { try { render(window.__c6order); } catch (e) {} } });
})();
