/* Service Giver app - Reviews and Sales report (STEP 7). Loaded after servicegiver-settings.js. The QR scanner is in servicegiver-qr.js.
   Reviews: redrawn here (stars as line icons, tags in plain words, no emoji) from the same server call (sg_reviews); Reply still uses replyToReview.
   Sales report: the old drawing stays; this file adds the offline state, "Try again" on error, a visible "Best day" line (no number is tooltip-only)
   and aria-pressed on the period buttons. All server text is escaped. */
(function () {
'use strict';
function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function T(k, fb) { try { var v = window.sgT && window.sgT(k); return v && v !== k ? v : fb; } catch (e) { return fb; } }
function ic(n, cls) { return '<svg class="e-ic' + (cls ? ' ' + cls : '') + '" aria-hidden="true" width="20" height="20"><use href="img/etel-icons.svg#i-' + n + '"/></svg>'; }
function plain(s) { return String(s || '').replace(/^[^A-Za-z0-9ሀ-፿]+/, '').trim(); }
function state(el, kind, text, retry) {
  el.innerHTML = '<div class="sgi-state sgi-' + kind + '" role="' + (kind === 'load' ? 'status' : 'alert') + '">' + (kind === 'load' ? '<span class="sgi-spin" aria-hidden="true"></span>' : ic(kind === 'off' ? 'signal' : (kind === 'empty' ? 'star' : 'alert'))) +
    '<p>' + esc(text) + '</p>' + (retry ? '<button type="button" class="sgi-retry" data-sgi-retry="' + retry + '">' + esc(T('sg_retry', 'Try again')) + '</button>' : '') + '</div>';
}
function fail(el, text, retry) { if (navigator.onLine === false) state(el, 'off', 'You are offline. This loads when you are back online.', retry); else state(el, 'fail', text, retry); }
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-sgi-retry]'); if (!b) return;
  var f = window[b.getAttribute('data-sgi-retry')]; if (typeof f === 'function') f();
});

/* ---------- Reviews ---------- */
var TAGS = { fast_delivery: 'Fast delivery', great_taste: 'Great taste', well_packed: 'Well packed', friendly_courier: 'Friendly courier', good_value: 'Good value', late: 'Late', cold: 'Arrived cold', wrong_item: 'Wrong item' };
function stars(n) { var h = ''; for (var i = 1; i <= 5; i++) h += ic('star', 'sgi-st ' + (i <= n ? 'on' : 'off')); return '<span class="sgi-stars" role="img" aria-label="' + n + ' / 5">' + h + '</span>'; }
if (document.getElementById('sg-reviews-body') && typeof window.loadSgReviews === 'function') {
  var rseq = 0;
  window.loadSgReviews = async function () {
    var body = document.getElementById('sg-reviews-body'); if (!body) return;
    var my = ++rseq; state(body, 'load', T('sg_loading_dots', 'Loading...'), '');
    var d = navigator.onLine === false ? null : await apiCall('sg_reviews', {});
    if (my !== rseq) return;
    if (!d) { fail(body, T('sg_rv_fail', 'Could not load reviews.'), 'loadSgReviews'); return; }
    var badge = document.getElementById('sg-reviews-badge');
    if (badge) { badge.textContent = d.unreplied || 0; badge.style.display = d.unreplied ? 'inline-block' : 'none'; }
    var h = '<div class="sgi-kpis"><div class="sgi-kpi"><span>' + esc(T('sg_rv_avg', 'Average')) + '</span><b>' + (d.total ? Number(d.average).toFixed(1) : '—') + '</b>' + (d.total ? stars(Math.round(d.average)) : '') + '</div>' +
      '<div class="sgi-kpi"><span>' + esc(T('sg_rv_reviews', 'Reviews')) + '</span><b>' + Number(d.total || 0) + '</b><small>' + esc(T('sg_rv_all_time', 'all time')) + '</small></div>' +
      '<div class="sgi-kpi"><span>' + esc(T('sg_rv_need', 'Need a reply')) + '</span><b>' + Number(d.unreplied || 0) + '</b><small>' + esc(T(d.unreplied ? 'sg_rv_reply_build' : 'sg_rv_answered', d.unreplied ? 'reply to build trust' : 'all answered')) + '</small></div></div>';
    var list = d.reviews || [];
    if (!list.length) { body.innerHTML = h; var holder = document.createElement('div'); body.appendChild(holder); state(holder, 'empty', T('sg_rv_none', 'No reviews yet. They appear here after customers rate delivered orders.'), ''); return; }
    h += list.map(function (r) {
      var when = r.rated_at ? new Date(String(r.rated_at).replace(' ', 'T')).toLocaleDateString() : '';
      var tags = r.tags ? String(r.tags).split(',').filter(Boolean).map(function (k) { return '<span class="sgi-tag">' + esc(plain(T('sg_tag_' + k, TAGS[k] || k))) + '</span>'; }).join('') : '';
      return '<article class="sgi-rv" id="rv-' + esc(r.id) + '"><div class="sgi-rvtop">' + stars(Number(r.stars) || 0) + '<span class="sgi-meta">' + esc(r.order_code) + ' &middot; ' + esc(when) + '</span></div>' +
        (tags ? '<div class="sgi-tags">' + tags + '</div>' : '') + (r.comment ? '<p class="sgi-cm">' + esc(r.comment) + '</p>' : '') +
        '<p class="sgi-by">' + esc(r.reviewer_first_name || T('sg_rv_customer', 'Customer')) + '</p>' +
        (r.shop_reply ? '<div class="sgi-reply"><b>' + esc(T('sg_rv_your_reply', 'Your reply')) + '</b><p>' + esc(r.shop_reply) + '</p></div>' : '') +
        (d.can_reply ? '<div class="sgi-form"><textarea id="rv-text-' + esc(r.id) + '" maxlength="300" aria-label="' + esc(T('sg_rv_write_ph', 'Write a short, polite reply...')) + '" placeholder="' + esc(r.shop_reply ? T('sg_rv_edit_ph', 'Edit your reply...') : T('sg_rv_write_ph', 'Write a short, polite reply...')) + '">' + esc(r.shop_reply || '') + '</textarea>' +
          '<button type="button" class="sgi-q" ' + _ea('replyToReview', [r.id]) + '>' + esc(r.shop_reply ? T('sg_rv_update', 'Update reply') : T('sg_rv_reply', 'Reply')) + '</button></div>' : '') + '</article>';
    }).join('');
    body.innerHTML = h;
  };
}

/* ---------- Sales report ---------- */
if (document.getElementById('sales-report-body') && typeof window.loadSalesReport === 'function') {
  var orig = window.loadSalesReport, sseq = 0;
  window.loadSalesReport = async function (days) {
    var body = document.getElementById('sales-report-body'); if (!body) return;
    var my = ++sseq;
    if (navigator.onLine === false) { fail(body, '', 'loadSalesReport'); mark(); return; }
    await orig(days);
    if (my !== sseq) return;
    if (body.querySelector('p[style*="e74c3c"]')) fail(body, T('sg_sr_fail', 'Could not load the report.'), 'loadSalesReport');
    else best(body);
    mark();
  };
  function mark() { document.querySelectorAll('#sr-range .sr-pill').forEach(function (b) { b.setAttribute('aria-pressed', b.classList.contains('active') ? 'true' : 'false'); }); }
  function best(body) {
    var bars = body.querySelector('.sr-card .sr-bars'); if (!bars || body.querySelector('.sgi-best')) return;
    var top = null, topV = 0;
    bars.querySelectorAll('.sr-bar').forEach(function (b) { var t = b.getAttribute('title') || ''; var v = parseFloat((t.split(': ')[1] || '').replace(/[^0-9.]/g, '')) || 0; if (v > topV) { topV = v; top = t; } });
    if (!top) return;
    var p = document.createElement('p'); p.className = 'sgi-best'; p.textContent = T('sg_best_day', 'Best day') + ': ' + top.replace(/^\d{4}-/, '');
    bars.parentNode.appendChild(p);
  }
  mark();
  new MutationObserver(mark).observe(document.getElementById('sr-range'), { attributes: true, subtree: true, attributeFilter: ['class'] });
}
})();
