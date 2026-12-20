/* Customer app C11 (Home dishes). Rows of real dishes on Home, built from the items customer.js already loads (itemsCache): Popular dishes (most ordered),
   Best price (deals first, then cheapest), Ready in 20 min. Each card: photo, name, shop, price and a one-tap +. Only dishes that can be ordered now:
   not sold out, shop not closed. The + and the card call the existing addToCart / openItemDetail, so the cart works as before. A file, not inline script (CSP). */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function T(k, d) { try { var v = ETEL_I18N.t(k); return v && v !== k ? v : d; } catch (e) { return d; } }
  function am() { try { return ETEL_I18N.current() === 'am'; } catch (e) { return false; } }
  function E(s) { return escapeHtml(String(s == null ? '' : s)); }
  function items() { try { return Array.isArray(itemsCache) ? itemsCache : []; } catch (e) { return []; } }
  function money(n) { return (am() ? '\u1265\u122d ' : 'ETB ') + Math.round(parseFloat(n) || 0); }
  function icon(n) { return '<svg class="c11-i" viewBox="0 0 24 24" aria-hidden="true"><use href="img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function clean(s) { return String(s || '').replace(/[<>"'\\]/g, ''); }
  function nm(i) { return (am() && i.name_am) ? i.name_am : (i.name || ''); }
  function num(v) { return parseFloat(v) || 0; }
  function saving(i) { var o = num(i.original_price), p = num(i.price); return o > p ? Math.round(o - p) : 0; }
  // orderable now: in stock, and the shop is not closed (by its switch or by its opening hours)
  function ok(i) {
    if (i.is_available != 1 || parseInt(i.stock_quantity, 10) <= 0) return false;
    try { if (_sgOnline[i.service_giver_id] === false || _sgHours[i.service_giver_id]) return false; } catch (e) { }
    return num(i.price) > 0;
  }

  function addBtn(i) {
    var act = (i.extras && i.extras.length)
      ? _ea('openItemDetail', [Number(i.id)], { stop: true })
      : _ea('addToCart', [Number(i.id), clean(nm(i)), Number(i.price), Number(i.service_giver_id), clean(i.business_name)], { stop: true });
    return '<button type="button" class="c11-add" aria-label="' + E(T('c11_add', 'Add')) + '"' + act + '>' + icon('plus') + '</button>';
  }
  function card(i) {
    var ph = '<span class="c11-ph" aria-hidden="true">' + icon('food') + '</span>';
    var pic = i.image_url ? ph + '<img src="' + escUrl(i.image_url) + '" alt="" width="148" height="110" loading="lazy" decoding="async" data-fallback="hide">' : ph;
    var sv = saving(i);
    return '<div class="c11-card" role="button" tabindex="0"' + _ea('openItemDetail', [Number(i.id)]) + '>' +
      '<div class="c11-media"><div class="c11-pic">' + pic + '</div>' + addBtn(i) + '</div>' +
      '<div class="c11-name">' + E(nm(i)) + '</div><div class="c11-shop">' + E(i.business_name || '') + '</div>' +
      '<div class="c11-price">' + money(i.price) + (sv ? ' <s>' + money(i.original_price) + '</s>' : '') + '</div>' +
      (sv ? '<div class="c11-save">' + E(T('c11_save', 'Save ETB {n}').replace('{n}', sv).replace('ETB', am() ? '\u1265\u122d' : 'ETB')) + '</div>' : '') + '</div>';
  }
  function row(k, title, list) {
    return '<section class="c11-sec" data-k="' + k + '"><h2 class="c11-h">' + E(title) + '</h2><div class="c11-row">' + list.slice(0, 8).map(card).join('') + '</div></section>';
  }

  var last = '';
  function render() {
    var box = $('c11-dishes'); if (!box) return;
    var all = items().filter(ok);
    if (!items().length) return;                       // still loading: the grey shapes stay
    var pop = all.filter(function (i) { return parseInt(i.times_ordered, 10) > 0 || parseInt(i.is_popular, 10) === 1; })
      .sort(function (a, b) { return (parseInt(b.times_ordered, 10) || 0) - (parseInt(a.times_ordered, 10) || 0); });
    var best = all.slice().sort(function (a, b) { return (saving(b) - saving(a)) || (num(a.price) - num(b.price)); });
    var quick = all.filter(function (i) { var m = parseInt(i.preparation_time, 10); return m > 0 && m <= 20; })
      .sort(function (a, b) { return (parseInt(a.preparation_time, 10) - parseInt(b.preparation_time, 10)) || (num(a.price) - num(b.price)); });
    var html = '';
    if (pop.length > 1) html += row('pop', T('c11_pop', 'Popular dishes'), pop);
    if (best.length > 1) html += row('best', T('c11_best', 'Best price'), best);
    if (quick.length > 1) html += row('quick', T('c11_quick', 'Ready in 20 min'), quick);
    if (html === last) return;
    last = html; box.innerHTML = html; box.classList.toggle('c11-empty', !html);
  }

  var tmr = null;
  function schedule() { clearTimeout(tmr); tmr = setTimeout(render, 80); }
  function init() {
    var sg = $('sg-scroll'); if (!sg || !$('c11-dishes')) return;
    new MutationObserver(schedule).observe(sg, { childList: true });
    window.addEventListener('etel:lang', function () { last = ''; schedule(); });
    setTimeout(function () { var b = $('c11-dishes'); if (b && !items().length) b.classList.add('c11-empty'); }, 9000);
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
