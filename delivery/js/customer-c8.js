/* Customer app C8 (Orders + Favorites). Re-draws the two lists that customer.js builds (loadOrders, loadFavorites): ONE main action per order (Track / Rate / Reorder),
   the other actions in a "..." menu, plain status words, flat progress bar; Favorites as calm rows; loading, empty and error states.
   The buttons are the same ones customer.js made (same data-act), only moved, so every action still works. No data is fetched or changed here. A file, not inline script (CSP). */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function T(k, d) { try { var v = ETEL_I18N.t(k); return v && v !== k ? v : d; } catch (e) { return d; } }
  function am() { try { return ETEL_I18N.current() === 'am'; } catch (e) { return false; } }
  function E(s) { return escapeHtml(String(s == null ? '' : s)); }
  function icon(n) { return '<svg class="c8-i" viewBox="0 0 24 24" aria-hidden="true"><use href="img/etel-icons.svg#i-' + n + '"/></svg>'; }
  // drop emoji and symbols (surrogate pairs, 2600-27BF, variation selector) and spaces left in front
  function plain(s) {
    var o = '';
    s = String(s || '');
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); if ((c >= 0xD800 && c <= 0xDFFF) || (c >= 0x2600 && c <= 0x27BF) || c === 0xFE0F || c === 0x2B50) continue; o += s.charAt(i); }
    return o.replace(/^\s+/, '').replace(/\s{2,}/g, ' ');
  }
  function money(node) {
    if (!am()) return;
    var w = document.createTreeWalker(node, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) if (/ETB/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/ETB/g, '\u1265\u122d');
  }
  var STATUS = { 'ORDER PLACED': ['c8_s_pending', 'Order placed', 'live'], 'ASSIGNED': ['c8_s_assigned', 'Assigned', 'live'], 'PICKED UP': ['c8_s_picked', 'Picked up', 'live'],
    'ON THE WAY': ['c8_s_transit', 'On the way', 'live'], 'DELIVERED': ['c8_s_delivered', 'Delivered', 'done'], 'CANCELLED': ['c8_s_cancelled', 'Cancelled', 'bad'] };

  function skeleton(box, n, cls) {
    var h = ''; for (var i = 0; i < n; i++) h += '<div class="c8-skel ' + (cls || '') + '" aria-hidden="true"></div>';
    box.innerHTML = h;
  }
  function stateBox(icn, title, sub, btn) {
    return '<div class="c8-empty">' + icon(icn) + '<div class="c8-empty-t">' + E(title) + '</div>' + (sub ? '<div class="c8-empty-s">' + E(sub) + '</div>' : '') + (btn || '') + '</div>';
  }

  /* ---------------- Orders ---------------- */
  function card(c) {
    if (c.classList.contains('c8-card')) return;
    c.classList.add('c8-card');
    var head = c.children[0], route = c.children[1];
    if (head) {
      head.classList.add('c8-head');
      var pill = head.children[1];
      if (pill) {
        var key = STATUS[(pill.textContent || '').trim().toUpperCase()];
        pill.classList.add('c8-pill'); if (key) { pill.classList.add('c8-p-' + key[2]); pill.textContent = T(key[0], key[1]); }
      }
    }
    if (route) { route.classList.add('c8-route'); route.textContent = plain(route.textContent); }
    var bar = c.querySelector('[style*="gradient"]'); if (bar) bar.style.background = '#B8860B';
    [].forEach.call(c.children, function (k) { if (k.querySelector && k.querySelector('[style*="width:"][style*="%"]')) k.classList.add('c8-prog'); });
    var sel = function (a) { return c.querySelector('[data-act="' + a + '"]'); };
    var track = sel('openTrackOrder'), chat = sel('EtelOrderChat.open'), reorder = sel('reorderOrder'), rate = sel('openRating'), issue = sel('openOrderIssue');
    var rated = [].filter.call(c.children, function (k) { return /\u2605/.test(k.textContent || '') && !k.querySelector('button'); })[0];
    if (rated) rated.classList.add('c8-rated');
    var lab = { openTrackOrder: T('c8_track', 'Track order'), openRating: T('c8_rate', 'Rate this order'), openOrderIssue: T('c8_issue', 'Report an issue') };
    [track, rate, issue].forEach(function (b) { if (b) b.textContent = lab[b.getAttribute('data-act')]; });
    [chat, reorder].forEach(function (b) { if (b) b.textContent = plain(b.textContent); });
    var main = track || rate || reorder;
    var rest = [chat, reorder, issue].filter(function (b) { return b && b !== main; });
    var row = document.createElement('div'); row.className = 'c8-act';
    if (main) { main.className = 'c8-main'; row.appendChild(main); }
    var menu = null;
    if (rest.length) {
      var more = document.createElement('button'); more.type = 'button'; more.className = 'c8-more'; more.setAttribute('aria-label', T('c8_more', 'More')); more.setAttribute('aria-haspopup', 'true'); more.setAttribute('aria-expanded', 'false'); more.innerHTML = icon('more');
      row.appendChild(more);
      menu = document.createElement('div'); menu.className = 'c8-menu'; menu.hidden = true;
      rest.forEach(function (b) { b.className = 'c8-item'; menu.appendChild(b); });
    }
    [].forEach.call(c.querySelectorAll('button'), function (b) { if (!row.contains(b) && !(menu && menu.contains(b))) b.style.display = 'none'; });
    c.appendChild(row); if (menu) c.appendChild(menu);
    money(c);
  }
  function orders() {
    var l = $('orders-list'); if (!l) return;
    var t = l.textContent || '';
    if (l.children.length === 1 && t.indexOf('Failed to load orders') !== -1) { l.innerHTML = stateBox('alert', T('c8_err_o', 'Could not load your orders.'), '', '<button type="button" class="c8-btn" data-act="loadOrders">' + E(T('c8_retry', 'Try again')) + '</button>'); return; }
    if (l.children.length === 1 && t.indexOf('No orders yet') !== -1) { l.innerHTML = stateBox('receipt', T('c8_none_t', 'No orders yet'), T('c8_none_s', 'When you order, it shows here.'), '<button type="button" class="c8-btn c8-go" data-act="switchCategory" data-args=\'["home"]\'>' + E(T('c8_browse', 'Browse shops')) + '</button>'); return; }
    if (l.querySelector('.c8-skel') || l.querySelector('.c8-empty')) return;
    [].forEach.call(l.children, card);
    var hot = l.querySelector('.c8-card .c8-main[data-act="openTrackOrder"]'); if (hot) hot.classList.add('c8-hot');
    var tt = document.querySelector('#view-orders .section-title'); if (tt) tt.textContent = plain(T('orders_title', 'My Orders'));
  }

  /* ---------------- Favorites ---------------- */
  function logoOf(id) {
    try { var it = itemsCache.filter(function (x) { return String(x.service_giver_id) === String(id) && x.logo_url; })[0]; return it ? it.logo_url : ''; } catch (e) { return ''; }
  }
  function favorites() {
    var l = $('favorites-list'); if (!l) return;
    var t = l.textContent || '';
    var tt = document.querySelector('#view-favorites .section-title'); if (tt) tt.textContent = T('c8_fav_title', 'My Favorites');
    if (l.querySelector('.c8-skel') || l.querySelector('.c8-empty') || l.querySelector('.c8-fav')) return;
    if (t.indexOf('Could not load favorites') !== -1) { l.innerHTML = stateBox('alert', T('c8_err_f', 'Could not load your favorites.'), '', '<button type="button" class="c8-btn" data-act="loadFavorites">' + E(T('c8_retry', 'Try again')) + '</button>'); return; }
    if (t.indexOf('No favorites yet') !== -1) { l.innerHTML = stateBox('star', T('c8_fav_none_t', 'No favorites yet'), T('c8_fav_none_s', 'Tap the star on a shop to save it here.'), '<button type="button" class="c8-btn c8-go" data-act="switchCategory" data-args=\'["home"]\'>' + E(T('c8_browse', 'Browse shops')) + '</button>'); return; }
    var rows = [].map.call(l.children, function (r) {
      var id = 0; try { id = JSON.parse(r.getAttribute('data-args') || '[0]')[0]; } catch (e) { }
      var nm = r.children[1] && r.children[1].children[0] ? r.children[1].children[0].textContent : '';
      var meta = r.children[1] && r.children[1].children[1] ? r.children[1].children[1].textContent : '';
      return { id: Number(id), nm: nm, meta: plain(meta) };
    });
    l.innerHTML = rows.map(function (r) {
      var lg = logoOf(r.id);
      var av = lg ? '<img src="' + escUrl(lg) + '" alt="" width="56" height="56" loading="lazy" decoding="async" data-fallback="hide">' : '';
      return '<div class="c8-fav" role="button" tabindex="0"' + _ea('filterBySGAndGoHome', [r.id]) + '>' +
        '<div class="c8-av"><span>' + E((r.nm || '?').charAt(0).toUpperCase()) + '</span>' + av + '</div>' +
        '<div class="c8-fav-t"><div class="c8-fav-n">' + E(r.nm) + '</div><div class="c8-fav-m">' + E(r.meta) + '</div></div>' +
        '<button type="button" class="c8-star" aria-label="' + E(T('c8_unfav', 'Remove from favorites')) + '"' + _ea('toggleFavorite', [r.id, EtelActions.EL], { stop: true }) + '>' + icon('star') + '</button></div>';
    }).join('');
  }

  /* ---------------- hooks ---------------- */
  var lo = window.loadOrders;
  if (typeof lo === 'function') window.loadOrders = async function () {
    var p = lo.apply(this, arguments);
    try { var b = $('orders-list'); if (b) skeleton(b, 3, 'c8-skel-card'); } catch (e) { }
    var r = await p;
    try { orders(); } catch (e) { if (window.console) console.warn('[c8]', e); }
    return r;
  };
  var lf = window.loadFavorites;
  if (typeof lf === 'function') window.loadFavorites = async function () {
    var p = lf.apply(this, arguments);
    try { var b = $('favorites-list'); if (b) skeleton(b, 3, 'c8-skel-row'); } catch (e) { }
    var r = await p;
    try { favorites(); } catch (e) { if (window.console) console.warn('[c8]', e); }
    return r;
  };
  document.addEventListener('click', function (e) {
    var more = e.target.closest && e.target.closest('.c8-more');
    [].forEach.call(document.querySelectorAll('.c8-card.c8-open'), function (c) {
      if (more && c.contains(more)) return;
      c.classList.remove('c8-open'); var m = c.querySelector('.c8-menu'); if (m) m.hidden = true; var mb = c.querySelector('.c8-more'); if (mb) mb.setAttribute('aria-expanded', 'false');
    });
    if (more) {
      var c = more.closest('.c8-card'), m = c.querySelector('.c8-menu'), open = !c.classList.contains('c8-open');
      c.classList.toggle('c8-open', open); if (m) m.hidden = !open; more.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') [].forEach.call(document.querySelectorAll('.c8-card.c8-open .c8-more'), function (b) { b.click(); }); });
  window.addEventListener('etel:lang', function () { try { var v = $('view-orders'); if (v && v.style.display !== 'none' && typeof window.loadOrders === 'function') window.loadOrders(); var f = $('view-favorites'); if (f && f.style.display !== 'none' && typeof window.loadFavorites === 'function') window.loadFavorites(); } catch (e) { } });
})();
