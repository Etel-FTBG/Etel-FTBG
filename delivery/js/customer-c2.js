/* Customer app C2 (Home). Builds only from real data: the hero card from real shops, photos on the round categories from real item photos,
   "Order again" from the customer's own delivered orders, the free-delivery tag from customer_get_promos (a live rule, or no tag).
   A file, not inline script (CSP). Uses globals from customer.js: itemsCache, apiGet, escUrl, escapeHtml, reorderOrder, openShopDetail, Auth, _flt. */
(function () {
  'use strict';
  var STALE = 300000, promoMin = null, promoAt = 0, againAt = 0, againHtml = '', againBusy = false, tmr = 0;
  function T(k, d) { try { var v = ETEL_I18N.t(k); return v && v !== k ? v : (d !== undefined ? d : k); } catch (e) { return d || k; } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function U(u) { try { return escUrl(u); } catch (e) { return ''; } }
  function items() { try { return Array.isArray(itemsCache) ? itemsCache : []; } catch (e) { return []; } }
  function $(id) { return document.getElementById(id); }

  function shops() {
    var by = {}, out = [];
    items().forEach(function (it) {
      var id = it.service_giver_id, s = by[id];
      if (!s) { s = by[id] = { id: id, name: it.business_name || 'Shop', zone: it.zone || '', cover: '', img: '', logo: '', online: null, prep: Infinity, rating: 0 }; out.push(s); }
      if (!s.cover && it.cover_url) s.cover = it.cover_url;
      if (!s.img && it.image_url) s.img = it.image_url;
      if (!s.logo && it.logo_url) s.logo = it.logo_url;
      if (it.is_online !== undefined && it.is_online !== null) s.online = parseInt(it.is_online, 10) === 1;
      var pt = parseInt(it.preparation_time, 10); if (pt > 0 && pt < s.prep) s.prep = pt;
      var rt = parseFloat(it.rating); if (rt > s.rating) s.rating = rt;
    });
    return out;
  }
  function freeText() {
    if (promoMin === null || promoMin < 0) return '';
    if (promoMin === 0) return T('c2_free_all', 'Free delivery');
    return (T('c2_free_a', 'Free delivery over ETB') + ' ' + Math.round(promoMin) + ' ' + T('c2_free_b', '')).replace(/\s+$/, '');
  }
  function freeTag() { var f = freeText(); return f ? '<span class="c2-free">' + E(f) + '</span>' : ''; }
  function loadPromo() {
    if (Date.now() - promoAt < STALE) return Promise.resolve();
    promoAt = Date.now();
    return apiGet('customer_get_promos', {}).then(function (r) {
      var v = r && r.success && r.data ? r.data.free_delivery_min : null;
      promoMin = (v === null || v === undefined || isNaN(parseFloat(v))) ? null : parseFloat(v);
    }).catch(function () { promoMin = null; });
  }
  function stillLoading() { var s = $('sg-scroll'); return !!(s && s.querySelector('.skeleton-shop, .c2-skel')); }

  function hero() {
    var h = $('c2-hero'); if (!h) return;
    if (stillLoading()) return;
    var list = shops().filter(function (s) { return s.cover || s.img; });
    list.sort(function (a, b) { return ((b.online === true) - (a.online === true)) || (b.rating - a.rating); });
    list = list.slice(0, 3);
    if (!list.length) { h.style.display = 'none'; h.innerHTML = ''; return; }
    h.style.display = '';
    var tag = freeTag();
    h.innerHTML = '<div class="c2-track">' + list.map(function (s) {
      var eta = isFinite(s.prep) ? ' \u00b7 ' + (s.prep + 10) + '\u2013' + (s.prep + 20) + ' ' + E(T('shop_min', 'min')) : '';
      var rate = s.rating > 0 ? '<svg class="c2-ic" viewBox="0 0 24 24" aria-hidden="true"><use href="img/etel-icons.svg#i-star"/></svg>' + s.rating.toFixed(1) + ' \u00b7 ' : '';
      return '<div class="c2-slide" data-c2-open="' + Number(s.id) + '">' +
        '<img src="' + U(s.cover || s.img) + '" alt="" width="358" height="190" loading="lazy" data-fallback="hide">' +
        tag +
        '<div class="c2-bar"><div class="c2-name">' + E(s.name) + '</div><div class="c2-meta">' + rate + E(s.zone || 'Hawassa') + eta + '</div>' +
        '<button type="button" class="c2-cta" data-c2-shop="' + Number(s.id) + '">' + E(T('c2_order_now', 'Order now')) + '</button></div></div>';
    }).join('') + '</div>' +
      (list.length > 1 ? '<div class="c2-dots" aria-hidden="true">' + list.map(function (s, i) { return '<span class="c2-dot' + (i ? '' : ' on') + '"></span>'; }).join('') + '</div>' : '');
  }

  function cats() {
    var map = [['sg-scroll', 'food'], ['"grocery"', 'grocery'], ['"pharmacy"', 'pharmacy']];
    [].forEach.call(document.querySelectorAll('#view-home .svc-grid .svc-tile'), function (tile) {
      var ico = tile.querySelector('.svc-ico'); if (!ico || ico.querySelector('.c2-cat-img')) return;
      var key = (tile.getAttribute('data-args') || '');
      var cat = ''; map.forEach(function (m) { if (key.indexOf(m[0]) !== -1) cat = m[1]; });
      if (!cat) return;
      var it = items().filter(function (x) { return x.category === cat && x.image_url; })[0];
      if (!it) return;
      var im = document.createElement('img'); im.className = 'c2-cat-img'; im.alt = ''; im.width = 64; im.height = 64; im.loading = 'lazy';
      im.setAttribute('data-fallback', 'hide'); im.src = it.image_url; ico.appendChild(im);
    });
  }

  function tags() {
    var f = freeText();
    [].forEach.call(document.querySelectorAll('#sg-scroll .restaurant-card .restaurant-card-image'), function (box) {
      var old = box.querySelector('.c2-free');
      if (!f) { if (old) old.remove(); return; }
      if (old) { old.textContent = f; return; }
      var s = document.createElement('span'); s.className = 'c2-free'; s.textContent = f; box.appendChild(s);
    });
  }

  function itemById(id) { return items().filter(function (x) { return Number(x.id) === Number(id); })[0]; }
  function againCard(o, lines) {
    var ok = lines.filter(function (l) { return l.orderable && l.service_giver_id; });
    if (!ok.length) return '';
    var first = ok[0], it = itemById(first.item_id) || {}, sh = shops().filter(function (s) { return Number(s.id) === Number(first.service_giver_id); })[0] || {};
    var photo = it.image_url || sh.cover || sh.img || sh.logo || '';
    var total = 0; ok.forEach(function (l) { total += (parseFloat(l.price) || 0) * (l.quantity || 1); });
    var names = first.name + (first.quantity > 1 ? ' \u00d7' + first.quantity : '') + (ok.length > 1 ? ' +' + (ok.length - 1) : '');
    return '<div class="c2-again-card"><div class="c2-again-top">' +
      (photo ? '<img src="' + U(photo) + '" alt="" width="56" height="56" loading="lazy" data-fallback="hide">' : '<span class="c2-again-ph"><svg class="c2-ic" viewBox="0 0 24 24" aria-hidden="true"><use href="img/etel-icons.svg#i-store"/></svg></span>') +
      '<div class="c2-again-txt"><div class="c2-again-shop">' + E(first.business_name || sh.name || '') + '</div><div class="c2-again-items">' + E(names) + '</div>' +
      (total > 0 ? '<div class="c2-again-price">ETB ' + Math.round(total) + '</div>' : '') + '</div></div>' +
      '<button type="button" class="c2-again-btn" data-c2-again="' + Number(o.id) + '">' + E(T('c2_again_btn', 'Order again')) + '</button></div>';
  }
  function again() {
    var sec = $('c2-again'), row = $('c2-again-row'); if (!sec || !row) return;
    var tok = false; try { tok = !!Auth.getToken(); } catch (e) {}
    if (!tok || !items().length) { sec.hidden = true; return; }
    if (againHtml && Date.now() - againAt < STALE) { row.innerHTML = againHtml; sec.hidden = false; return; }
    if (againBusy) return; againBusy = true;
    apiGet('customer_get_orders', {}).then(function (res) {
      var done = ((res && res.success && res.data && res.data.orders) || []).filter(function (o) { return o.status === 'delivered'; }).slice(0, 4);
      return Promise.all(done.map(function (o) {
        return apiGet('customer_reorder_items', { order_id: o.id }).then(function (r) { return againCard(o, (r && r.success && r.data && r.data.items) || []); }).catch(function () { return ''; });
      }));
    }).then(function (cards) {
      againAt = Date.now(); againHtml = (cards || []).filter(Boolean).join('');
      row.innerHTML = againHtml; sec.hidden = !againHtml;
    }).catch(function () { sec.hidden = true; }).then(function () { againBusy = false; });
  }

  function refresh() {
    hero(); cats(); tags(); again();
  }
  function schedule() { clearTimeout(tmr); tmr = setTimeout(function () { loadPromo().then(refresh); refresh(); }, 60); }

  // the full item list shows only while someone searches or filters by cuisine
  function sync() {
    var q = ($('search-input') || {}).value || '', cu = false;
    try { cu = !!(_flt && _flt.cuisine); } catch (e) {}
    document.body.classList.toggle('c2-searching', !!(q.trim() || cu));
  }

  function init() {
    var sg = $('sg-scroll'); if (!sg) return;
    new MutationObserver(schedule).observe(sg, { childList: true });
    var si = $('search-input'); if (si) si.addEventListener('input', function () { setTimeout(sync, 0); });
    document.addEventListener('click', function (e) {
      setTimeout(sync, 60);
      var a = e.target.closest && e.target.closest('[data-c2-again]');
      if (a) { e.preventDefault(); againAt = 0; try { reorderOrder(parseInt(a.getAttribute('data-c2-again'), 10)); } catch (x) {} return; }
      var o = e.target.closest && e.target.closest('[data-c2-open]');
      if (o) { try { openShopDetail(Number(o.getAttribute('data-c2-open'))); } catch (x) {} }
    });
    window.addEventListener('etel:lang', function () { againHtml = ''; schedule(); });
    var tr = null; document.addEventListener('scroll', function (e) {
      var t = e.target; if (!t || !t.classList || !t.classList.contains('c2-track')) return;
      cancelAnimationFrame(tr); tr = requestAnimationFrame(function () {
        var i = Math.round(t.scrollLeft / Math.max(1, t.clientWidth));
        [].forEach.call(t.parentNode.querySelectorAll('.c2-dot'), function (d, n) { d.classList.toggle('on', n === i); });
      });
    }, true);
    setTimeout(function () { var h = $('c2-hero'); if (h && stillLoading() && !items().length) h.style.display = 'none'; }, 9000);
    schedule(); sync();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
