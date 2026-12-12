/* ============================================================
   ETEL Service Giver app - Dashboard, My Services (Phase 2). Loaded after js/servicegiver-orders.js.
   It only changes how things are DRAWN; it calls no server action itself. Every button uses the old guarded functions of servicegiver.js through _ea()
   (toggleItem, setSoldOut, openEditItemModal, deleteItemFromButton). Every server value goes through escapeHtml() / escUrl().
   - Dashboard: the old emoji in the tile and card titles are not shown; a strip says how many new orders wait, with one gold button that opens Orders on New.
   - My Services: search, tabs All / Available / Hidden / Sold out, one card per item.
   Settings is CSS only (css/servicegiver-p2.css).
   ============================================================ */
(function () {
'use strict';
if (typeof window.renderServices !== 'function' || typeof window.escapeHtml !== 'function') return;
var EMO = /^[\uD83C-\uDBFF\uDC00-\uDFFF\u2190-\u2BFF\uFE0F\u200D\s]+/;
try { EMO = new RegExp('^[\\p{Extended_Pictographic}\\uFE0F\\u200D\\s]+', 'u'); } catch (e) { /* old phone: keep the simple pattern */ }
var sf = { tab: 'all', q: '' };
function plain(k) { var t = ''; try { t = window.sgT(k) || ''; } catch (e) { /* none */ } return t.replace(/^[^A-Za-zሀ-፿0-9]+/, '').replace(/\s+/g, ' ').trim(); }
function ic(n) { return '<svg class="e-ic" aria-hidden="true" width="18" height="18"><use href="img/etel-icons.svg#i-' + n + '"/></svg>'; }
function money(n) { return 'ETB ' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function isOn(it) { return it.is_available == '1' || it.is_available === true; }
function stateOf(it) { return !isOn(it) ? 'hidden' : (it.sold_out == 1 ? 'soldout' : 'available'); }

/* ---------- emoji off the titles and buttons of these screens ---------- */
var STRIP = '#item-modal-overlay .btn, #catalog-overlay .btn, #item-modal-overlay .modal-title, #page-dashboard .kpi-label, #page-dashboard .card-title, #page-services .card-title, #page-services .card-header .btn, #page-settings .card-title';
var busy = false;
function strip() {
  if (busy) return; busy = true;
  document.querySelectorAll(STRIP).forEach(function (el) {
    var n = el.firstChild;
    if (n && n.nodeType === 3 && EMO.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(EMO, '');
  });
  busy = false;
}

/* ---------- dashboard: new orders waiting ---------- */
function waiting() { return (window._sgOrders || []).filter(function (o) { return (o.status || 'pending') === 'pending'; }).length; }
function strip2() {
  var pg = document.getElementById('page-dashboard'); if (!pg) return;
  var el = document.getElementById('sgs-new');
  if (!el) {
    el = document.createElement('div'); el.id = 'sgs-new'; el.className = 'sgs-new';
    var grid = pg.querySelector('.kpi-grid'); if (grid) pg.insertBefore(el, grid); else pg.appendChild(el);
  }
  var n = waiting();
  el.hidden = !n;
  if (!n) { el.innerHTML = ''; return; }
  el.innerHTML = '<div class="sgs-new-t">' + ic('bell') + '<div><b class="num">' + n + '</b> <span>' + (n === 1 ? 'new order waiting' : 'new orders waiting') + '</span></div></div><button type="button" class="sgs-main" data-sgs-new>See new orders</button>';
}
document.addEventListener('click', function (e) {
  if (!(e.target.closest && e.target.closest('[data-sgs-new]'))) return;
  var m = document.querySelector('.menu-item[data-page="orders"]'); if (m) m.click();
  if (window.SgOrders) window.SgOrders.showTab('new');
});
var prevRecent = window.renderRecentOrders;
window.renderRecentOrders = function () { var r = typeof prevRecent === 'function' ? prevRecent.apply(this, arguments) : undefined; strip2(); return r; };
var prevAll = window.renderAllOrders;
window.renderAllOrders = function () { var r = typeof prevAll === 'function' ? prevAll.apply(this, arguments) : undefined; strip2(); return r; };

/* ---------- My Services ---------- */
function counts(list) { var c = { all: list.length, available: 0, hidden: 0, soldout: 0 }; list.forEach(function (it) { c[stateOf(it)]++; }); return c; }
function card(it, canManage) {
  var st = stateOf(it), on = isOn(it);
  var img = it.image_url ? '<img src="' + window.escUrl(it.image_url) + '" alt="" loading="lazy">' : '<span class="sgs-ph">' + ic('camera') + (canManage ? '<small>Add photo</small>' : '') + '</span>';
  if (canManage) img = '<button type="button" class="sgs-imgb" data-sgm-photo ' + _ea('openEditItemModal', [it.id]) + ' aria-label="' + window.escapeHtml(it.name || '') + '">' + img + '</button>';
  var pill = st === 'available' ? '<span class="sgo-pill ok">' + window.escapeHtml(plain('sg_it_available') || 'Available') + '</span>' : (st === 'soldout' ? '<span class="sgo-pill warn">Sold out today</span>' : '<span class="sgo-pill muted">' + window.escapeHtml(plain('sg_it_hidden') || 'Hidden') + '</span>');
  var extra = [it.portion, it.menu_section].filter(Boolean).map(function (x) { return window.escapeHtml(x); }).join(' · ');
  var sw = '<label class="sgs-sw"><input type="checkbox" role="switch" aria-label="Available today" ' + (on ? 'checked ' : '') + (canManage ? _ea('toggleItem', [it.id, EtelActions.CHECKED], { event: 'change' }) : 'disabled') + '><i class="sgs-sk" aria-hidden="true"></i><span>' + (on ? 'Available today' : 'Not available today') + '</span></label>';
  var sold = '';
  if (canManage && on) sold = it.sold_out == 1 ? '<button type="button" class="sgo-quiet" ' + _ea('setSoldOut', [it.id, 0]) + '>' + window.escapeHtml(plain('sg_it_undo')) + '</button>' : '<button type="button" class="sgo-quiet" ' + _ea('setSoldOut', [it.id, 1]) + '>' + window.escapeHtml(plain('sg_it_soldout')) + '</button>';
  var acts = canManage ? '<div class="sgs-acts">' + sold + '<button type="button" class="sgo-quiet" ' + _ea('openEditItemModal', [it.id]) + '>' + window.escapeHtml(plain('sg_it_edit')) + '</button>' +
    '<button type="button" class="sgo-danger" data-name="' + window.escapeHtml(it.name) + '" ' + _ea('deleteItemFromButton', [it.id, EtelActions.EL]) + '>' + 'Delete</button></div>' : '';
  return '<article class="sgs-item ' + st + '"><div class="sgs-img">' + img + '</div><div class="sgs-info"><b class="sgs-name">' + window.escapeHtml(it.name) + '</b>' +
    '<small>' + window.escapeHtml(String(it.category || '').replace(/_/g, ' ')) + (it.quality ? ' · ' + window.escapeHtml(it.quality) : '') + (extra ? ' · ' + extra : '') + '</small>' +
    '<div class="sgs-row"><b class="sgs-price">' + window.escapeHtml(money(it.price)) + '</b><span class="sgs-stock">Stock ' + window.escapeHtml(String(it.stock_quantity == null ? '-' : it.stock_quantity)) + '</span>' + pill + '</div></div>' +
    '<div class="sgs-side">' + sw + '</div>' + acts + '</article>';
}
function drawServices(items) {
  var box = document.getElementById('services-container'); if (!box) return;
  items = items || [];
  var caps = (typeof currentCapabilities !== 'undefined' && currentCapabilities) || [];
  var can = caps.indexOf('*') !== -1 || caps.indexOf('menu.manage') !== -1;
  if (!items.length) { box.innerHTML = '<div class="sgo-empty">' + ic('package') + '<b>No items yet</b><span>' + window.escapeHtml(plain('sg_it_empty')) + '</span></div>'; return; }
  var c = counts(items), q = sf.q.toLowerCase();
  var shown = items.filter(function (it) { return (sf.tab === 'all' || stateOf(it) === sf.tab) && (!q || String(it.name || '').toLowerCase().indexOf(q) >= 0); });
  var tabs = [['all', 'All'], ['available', 'Available'], ['hidden', 'Hidden'], ['soldout', 'Sold out']];
  var h = '<div class="sgo sgs"><label class="sgs-search">' + ic('search') + '<input id="sgs-q" type="search" value="' + window.escapeHtml(sf.q) + '" placeholder="Search items" aria-label="Search items" autocomplete="off"></label>' +
    '<div class="sgo-tabs" role="tablist" aria-label="Item status">' + tabs.map(function (t) {
      return '<button type="button" role="tab" class="sgo-tab" data-sgs-tab="' + t[0] + '" aria-selected="' + (sf.tab === t[0]) + '"><span>' + t[1] + '</span> <b>' + c[t[0]] + '</b></button>';
    }).join('') + '</div>';
  h += shown.length ? '<div class="sgs-grid">' + shown.map(function (it) { return card(it, can); }).join('') + '</div>' : '<div class="sgo-empty">' + ic('search') + '<b>Nothing here</b><span>No items match.</span></div>';
  var keep = document.activeElement && document.activeElement.id === 'sgs-q', pos = keep ? document.activeElement.selectionStart : 0;
  box.innerHTML = h + '</div>';
  if (keep) { var q2 = document.getElementById('sgs-q'); if (q2) { q2.focus(); try { q2.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } } }
}
window.renderServices = drawServices;
document.addEventListener('click', function (e) {
  var t = e.target.closest ? e.target.closest('[data-sgs-tab]') : null; if (!t) return;
  sf.tab = t.getAttribute('data-sgs-tab'); drawServices(typeof servicesCache !== 'undefined' ? servicesCache : []);
  var again = document.querySelector('#services-container [data-sgs-tab="' + sf.tab + '"]'); if (again) again.focus();
});
var deb = null;
document.addEventListener('input', function (e) {
  if (!e.target || e.target.id !== 'sgs-q') return;
  var v = e.target.value; clearTimeout(deb);
  deb = setTimeout(function () { sf.q = v.trim(); drawServices(typeof servicesCache !== 'undefined' ? servicesCache : []); }, 200);
});

function start() {
  strip(); strip2();
  var obs = new MutationObserver(strip);
  ['page-dashboard', 'page-services', 'page-settings', 'item-modal-overlay', 'catalog-overlay'].forEach(function (id) { var p = document.getElementById(id); if (p) obs.observe(p, { childList: true, subtree: true, characterData: true }); });
  if (typeof servicesCache !== 'undefined' && servicesCache.length) drawServices(servicesCache);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
