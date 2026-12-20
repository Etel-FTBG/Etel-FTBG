/* Customer app C3 (Shop page). Re-draws the shop page from the same data customer.js already loads (itemsCache rows): cover + logo, name with ONE info line,
   a "Popular" row of photo cards, menu rows with photos and a small + button, category tabs (the existing chips), gold cart bar on top.
   It never changes the cart, prices or orders: the + button and the rows call the existing addToCart / openItemDetail by name. A file, not inline script (CSP). */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  function $(id) { return document.getElementById(id); }
  function T(k, d) { try { var v = ETEL_I18N.t(k); return v && v !== k ? v : d; } catch (e) { return d; } }
  function am() { try { return ETEL_I18N.current() === 'am'; } catch (e) { return false; } }
  function E(s) { return escapeHtml(String(s == null ? '' : s)); }
  function U(s) { return escUrl(s); }
  function money(n) { return (am() ? '\u1265\u122d ' : 'ETB ') + Math.round(parseFloat(n) || 0); }
  function icon(n, cls) { return '<svg class="c3-i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true"><use href="img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function name(i) { return (am() && i.name_am) ? i.name_am : (i.name || ''); }
  function desc(i) { return (am() && i.description_am) ? i.description_am : (i.description || ''); }
  function gone(i) { return i.is_available != 1 || parseInt(i.stock_quantity, 10) <= 0; }
  function clean(s) { return String(s || '').replace(/[<>"'\\]/g, ''); }

  function photo(i, w, h, cls) {
    var ph = '<span class="c3-ph" aria-hidden="true">' + icon('food') + '</span>';
    if (!i.image_url) return '<div class="' + cls + '">' + ph + '</div>';
    return '<div class="' + cls + '">' + ph + '<img src="' + U(i.image_url) + '" alt="" width="' + w + '" height="' + h + '" loading="lazy" decoding="async" data-fallback="hide"></div>';
  }
  // the + : items with extras open the item (to choose), the rest are added straight away, exactly as the old card did
  function addBtn(i) {
    if (gone(i)) return '<span class="c3-sold">' + E(T(i.sold_out ? 'sold_today' : 'item_unavail', 'Sold out')) + '</span>';
    var act = (i.extras && i.extras.length)
      ? _ea('openItemDetail', [Number(i.id)], { stop: true })
      : _ea('addToCart', [Number(i.id), clean(name(i)), Number(i.price), Number(i.service_giver_id), clean(i.business_name)], { stop: true });
    return '<button type="button" class="c3-add" aria-label="' + E(T('add_to_cart', 'Add')) + '"' + act + '>' + icon('plus') + '</button>';
  }
  function row(i) {
    var d = desc(i);
    return '<div class="c3-row' + (gone(i) ? ' c3-gone' : '') + '" role="button" tabindex="0"' + _ea('openItemDetail', [Number(i.id)]) + '>' +
      '<div class="c3-txt"><div class="c3-name">' + E(name(i)) + '</div>' + (d ? '<div class="c3-desc">' + E(d) + '</div>' : '') +
      '<div class="c3-price">' + money(i.price) + '</div></div>' +
      '<div class="c3-media">' + photo(i, 88, 88, 'c3-pic') + addBtn(i) + '</div></div>';
  }
  function pop(i) {
    return '<div class="c3-pop' + (gone(i) ? ' c3-gone' : '') + '" role="button" tabindex="0"' + _ea('openItemDetail', [Number(i.id)]) + '>' +
      '<div class="c3-media">' + photo(i, 140, 104, 'c3-pic') + addBtn(i) + '</div>' +
      '<div class="c3-name">' + E(name(i)) + '</div><div class="c3-price">' + money(i.price) + '</div></div>';
  }

  function ensurePopular() {
    var panel = $('shop-detail-menu-panel'); if (!panel) return null;
    var box = $('c3-popular');
    if (!box) { box = document.createElement('div'); box.id = 'c3-popular'; panel.parentNode.insertBefore(box, panel); }
    return box;
  }
  function tabIsMenu() { var m = $('shop-tab-menu'); return !m || m.classList.contains('active'); }

  var drawMenu = window.renderShopMenu;
  window.renderShopMenu = function () {
    var panel = $('shop-detail-menu-panel'); if (!panel) return;
    var list = _shopMenuItems.filter(function (i) { return _shopMenuMatch(i, _shopMenuFilter); });
    var box = ensurePopular();
    if (box) {
      var hot = _shopMenuFilter === 'all' ? _shopMenuItems.filter(function (i) { return !gone(i) && _shopMenuMatch(i, 'popular'); }).slice(0, 8) : [];
      box.innerHTML = hot.length ? '<h2 class="c3-h">' + E(T('c3_pop', 'Popular')) + '</h2><div class="c3-poprow">' + hot.map(pop).join('') + '</div>' : '';
      box.style.display = hot.length && tabIsMenu() ? '' : 'none';
    }
    panel.innerHTML = list.length ? list.map(row).join('') : '<div class="c3-empty">' + E(T('c3_none', 'Nothing here yet.')) + '</div>';
  };

  function head(sg) {
    var hero = $('shop-detail-hero'); if (!hero || !_shopMenuItems.length) return;
    var first = _shopMenuItems[0], h = $('c3-head');
    if (!h) { h = document.createElement('div'); h.id = 'c3-head'; hero.parentNode.insertBefore(h, hero.nextSibling); }
    var rating = parseFloat(first.rating) || 0, st = '';
    if (_sgHours[sg]) st = '<span class="c3-st">' + E(T('c3_opens', 'Opens {t}').replace('{t}', _sgHours[sg])) + '</span>';
    else if (_sgOnline[sg] === true) st = '<span class="c3-st c3-open">' + E(T('c2_open', 'Open')) + '</span>';
    else if (_sgOnline[sg] === false) st = '<span class="c3-st">' + E(T('c2_closed', 'Closed')) + '</span>';
    var bits = [];
    if (rating) bits.push('<span class="c3-rate">' + icon('star') + rating.toFixed(1) + '</span>');
    bits.push('<span>' + E(first.zone || 'Hawassa') + '</span>');
    if (st) bits.push(st);
    h.innerHTML = '<h1 id="c3-title" class="c3-title">' + E(first.business_name || 'Shop') + '</h1><div id="c3-info" class="c3-info">' + bits.join('<span class="c3-dot" aria-hidden="true"></span>') + '</div>';
  }

  var open = window.openShopDetail;
  if (typeof open === 'function') window.openShopDetail = function (sg) {
    var r = open.apply(this, arguments);
    try { head(sg); document.body.classList.add('c3-open'); var v = $('view-shop-detail'); if (v) v.scrollTop = 0; } catch (e) { if (window.console) console.warn('[c3]', e); }
    return r;
  };
  var shut = window.closeShopDetail;
  if (typeof shut === 'function') window.closeShopDetail = function () { document.body.classList.remove('c3-open'); return shut.apply(this, arguments); };
  var tab = window.switchShopDetailTab;
  if (typeof tab === 'function') window.switchShopDetailTab = function () {
    var r = tab.apply(this, arguments); var b = $('c3-popular'); if (b) b.style.display = b.innerHTML && tabIsMenu() ? '' : 'none'; return r;
  };
  window.addEventListener('etel:lang', function () { try { var v = $('view-shop-detail'); if (v && v.style.display !== 'none' && _shopDetailSgId != null) { head(_shopDetailSgId); window.renderShopMenu(); } } catch (e) { } });
  void drawMenu; void NS;
})();
