/* Service Giver app - Home (STEP 3). Loaded after servicegiver-golive.js.
   It only changes how Home is drawn. It calls no server action itself: the Open/Closed switch presses the old
   toggleSgOnline(), which does the server call and shows the old messages (including the "opening hours are in charge" one).
   - Order on the page: new orders (one gold button), Open/Closed switch, Finish setting up (or the one-time welcome), the 4 number cards, recent orders.
   - Number cards get a line icon; a shop with no reviews shows "No reviews yet" instead of a made-up 0.0 or 4.6 score.
   - Everything drawn here is plain text from this file; server values are not used as HTML. */
(function () {
'use strict';
var pg = document.getElementById('page-dashboard');
if (!pg) return;
function q(s, r) { return (r || document).querySelector(s); }
function ic(n) { return '<svg class="e-ic" aria-hidden="true" width="20" height="20"><use href="img/etel-icons.svg#i-' + n + '"/></svg>'; }
function tr(s) { try { return (window.sgT && window.sgT(s) !== s) ? window.sgT(s) : s; } catch (e) { return s; } }
var T = { open: 'Shop is open', closed: 'Shop is closed', openSub: 'Customers can order now.', closedSub: 'Customers cannot order. Tap the switch to open.', hoursSub: 'Following your opening hours', sw: 'Open or closed' };

/* ---------- Open / Closed, one tap ---------- */
function sg() { try { return typeof currentServiceGiver !== 'undefined' ? currentServiceGiver : null; } catch (e) { return null; } }
function buildOpen() {
  if (q('#sgh-open')) return;
  var el = document.createElement('div'); el.id = 'sgh-open'; el.className = 'sgh-open';
  el.innerHTML = '<span class="sgh-dot" aria-hidden="true"></span><div class="sgh-ot"><b id="sgh-open-t"></b><small id="sgh-open-s"></small></div>' +
    '<button type="button" id="sgh-sw" class="sgh-sw" role="switch" aria-checked="false" aria-label="' + T.sw + '"><i></i></button>';
  var grid = q('.kpi-grid', pg); if (grid) pg.insertBefore(el, grid); else pg.appendChild(el);
  q('#sgh-sw').addEventListener('click', function () {
    if (typeof window.toggleSgOnline === 'function') window.toggleSgOnline();
  });
}
/* Text is written only when its key changes, so the language walker (etel-langs.js) can translate it and we do not write the English back */
function setTxt(el, key, text) { if (!el || el.getAttribute('data-k') === key) return; el.setAttribute('data-k', key); el.textContent = text; }
function syncOpen() {
  var el = q('#sgh-open'); if (!el) return;
  var s = sg(), on = false, hrs = false;
  if (!s) { el.hidden = true; return; }
  el.hidden = false;
  try { on = !!(typeof sgIsOpen === 'function' && sgIsOpen(s)); hrs = !!(typeof sgByHours === 'function' && sgByHours(s)); } catch (e) { /* keep defaults */ }
  var sw = q('#sgh-sw');
  setTxt(q('#sgh-open-t'), on ? 'o' : 'c', on ? T.open : T.closed);
  var sub = q('#sgh-open-s'), a = q('.sgh-sa', sub), h = q('.sgh-sh', sub);
  if (!a) { sub.innerHTML = '<span class="sgh-sa"></span><span class="sgh-sh"></span>'; a = q('.sgh-sa', sub); h = q('.sgh-sh', sub); }
  setTxt(a, hrs ? 'h' : (on ? 'o' : 'c'), hrs ? T.hoursSub : (on ? T.openSub : T.closedSub));
  var hm = function (v) { return v ? String(v).slice(0, 5) : ''; };
  var ht = hrs ? ': ' + hm(s.opens_at) + ' - ' + hm(s.closes_at) : '';
  if (h.textContent !== ht) h.textContent = ht;
  el.classList.toggle('on', on);
  sw.setAttribute('aria-checked', on ? 'true' : 'false');
  if (!sw.getAttribute('data-k')) { sw.setAttribute('data-k', '1'); sw.setAttribute('aria-label', tr(T.sw)); }
}

/* ---------- order on the page ---------- */
function layout() {
  var grid = q('.kpi-grid', pg); if (!grid) return;
  var ids = ['sgs-new', 'sgh-open', 'sg-golive-card', 'sg-my-role-card'], ref = grid;
  for (var i = ids.length - 1; i >= 0; i--) {
    var e = document.getElementById(ids[i]); if (!e) continue;
    if (e.parentNode !== pg || e.nextElementSibling !== ref) pg.insertBefore(e, ref);
    ref = e;
  }
}

/* ---------- number cards ---------- */
var EMO = /^[\uD83C-\uDBFF\uDC00-\uDFFF\u2190-\u2BFF\uFE0F\u200D\s]+/;
try { EMO = new RegExp('^[\\p{Extended_Pictographic}\\uFE0F\\u200D\\s]+', 'u'); } catch (e) { /* old phone: simple pattern */ }
function stripEmoji(l) { for (var n = l.firstChild; n; n = n.nextSibling) { if (n.nodeType === 3 && EMO.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(EMO, ''); } }
var KP = { 'kpi-today-orders': 'package', 'kpi-completed': 'check', 'kpi-earnings': 'cash', 'kpi-rating': 'star' };
function cards() {
  Object.keys(KP).forEach(function (id) {
    var v = document.getElementById(id), c = v && v.closest('.kpi-card'); if (!c) return;
    c.classList.add('sgh-k'); if (id === 'kpi-earnings') c.classList.add('sgh-money');
    var l = q('.kpi-label', c);
    if (l) stripEmoji(l);
    if (l && !q('.sgh-ki', l)) { var s = document.createElement('span'); s.className = 'sgh-ki'; s.innerHTML = ic(KP[id]); l.insertBefore(s, l.firstChild); }
  });
  /* rating with no reviews is not a score. The old line (with #kpi-reviews inside) is kept, only hidden. */
  var s = sg(), n = s ? parseInt(s.rating_count || 0, 10) : -1, rv = document.getElementById('kpi-rating');
  if (rv && s) {
    var wrap = rv.closest('.kpi-card'), note = wrap && q('.kpi-change:not(.sgh-norev)', wrap), nr = wrap && q('.sgh-norev', wrap);
    if (wrap && note && !nr) { nr = document.createElement('div'); nr.className = 'kpi-change kpi-flat sgh-norev'; nr.hidden = true; nr.textContent = 'No reviews yet'; nr.setAttribute('data-k', 'n'); note.parentNode.insertBefore(nr, note.nextSibling); }
    if (nr) {
      setTxt(nr, 'n', 'No reviews yet');
      nr.hidden = !!n; note.classList.toggle('sgh-hide', !n);
      if (!n && rv.textContent !== '\u2014') rv.textContent = '\u2014';
    }
  }
}

function refresh() { buildOpen(); layout(); syncOpen(); cards(); }

/* run after the old code has drawn (it draws orders and numbers in these functions and when the status changes) */
['renderRecentOrders', 'updateOnlineStatusUI', 'loadDashboardData'].forEach(function (n) {
  var prev = window[n];
  if (typeof prev !== 'function') return;
  window[n] = function () { var r = prev.apply(this, arguments); try { refresh(); } catch (e) { /* never break the old screen */ } return r; };
});
document.addEventListener('click', function () { setTimeout(refresh, 120); }, true);
var t = 0, busy = false;
function soon() { if (t) return; t = setTimeout(function () { t = 0; if (busy) return; busy = true; try { refresh(); } finally { busy = false; } }, 100); }
new MutationObserver(function (ms) {
  for (var i = 0; i < ms.length; i++) { var n = ms[i].target; if (n && n.closest && n.closest('#sgh-open')) continue; soon(); return; }
}).observe(pg, { childList: true, subtree: true, characterData: true });
refresh();
setTimeout(refresh, 1200); setTimeout(refresh, 3000);
})();
