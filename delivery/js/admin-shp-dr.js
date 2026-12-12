/* ============================================================
   ETEL Admin - Shops side drawer (Phase 2). Loaded after js/admin-shp.js, which owns the list.
   Reads admin_service_giver_detail. Actions use the same guarded server actions as the old page: Verify / Let sell again
   (admin_verify_service_giver), Suspend (admin_suspend_service_giver), papers Approve / Send back (admin_sg_doc_review), Call.
   The full profile, hand-over and payouts open the old drawer (window.etelOpenServiceGiver). Every server value goes through esc().
   ============================================================ */
(function () {
'use strict';
var H = window.AdminShpP, O = window.AdminOrdP; if (!H || !O) return;
var S = H.S, esc = O.esc, ic = O.ic, fmt = O.fmt, K = O.K, pill = O.pill, api = H.api;
var lastId = null;
function drEl() { return document.getElementById('shpp-dr'); }
function can(c) { var a = window.ETEL_CAPS || []; return a.indexOf('*') >= 0 || a.indexOf(c) >= 0; }
function openShop(id, from) {
  if (!id) return;
  H.build();
  if (from) lastId = id;
  S.openId = id; S.detail = null; S.derr = '';
  document.body.classList.add('ordp-dr-open');
  var dr = drEl(); dr.hidden = false;
  drawer(); H.paint();
  var my = id;
  api('admin_service_giver_detail', { id: id }).then(function (a) {
    if (S.openId !== my) return;
    if (a.ok && a.data && a.data.service_giver) S.detail = a.data; else S.derr = a.msg || 'Could not load this shop.';
    drawer();
  }, function () { if (S.openId === my) { S.derr = 'Could not reach the server.'; drawer(); } });
}
function closeDrawer() {
  S.openId = null; S.detail = null;
  var dr = drEl(); if (dr) dr.hidden = true;
  document.body.classList.remove('ordp-dr-open');
  H.paint();
  var back = lastId ? document.querySelector('#shpp .ordp-code[data-open="' + lastId + '"]') : null;
  if (back) back.focus();
}
function since(s) { var m = /^(\d{4})-(\d\d)/.exec(s || ''); return m ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][parseInt(m[2], 10) - 1] + ' ' + m[1] : ''; }
function safeUrl(u) { u = String(u || ''); return /^(https?:\/\/|\/)/i.test(u) ? u : ''; }
var DOC = { approved: ['Approved', 'ok'], rejected: ['Sent back', 'bad'], pending: ['Waiting for you', 'warn'] };
function papers(d) {
  var types = d.doc_types || {}, have = {}, out = [];
  (d.documents || []).forEach(function (x) { have[x.doc_type] = x; });
  Object.keys(types).forEach(function (k) {
    var t = types[k], x = have[k], st = x ? (DOC[x.status] || ['Waiting for you', 'warn']) : ['Not sent', t.required ? 'bad' : 'muted'];
    var h = '<li class="shpp-doc"><div class="shpp-doc-t"><b>' + esc(t.label) + '</b>' + (t.required ? '' : ' <span class="ordp-dim">(optional)</span>') + '</div>' + pill(st[0], st[1]);
    if (x && x.status === 'rejected' && x.reject_reason) h += '<small class="shpp-doc-w">' + esc(x.reject_reason) + '</small>';
    if (x) {
      h += '<div class="shpp-doc-a">';
      if (safeUrl(x.file_url)) h += '<a class="ordp-btn" href="' + esc(safeUrl(x.file_url)) + '" target="_blank" rel="noopener">' + ic('eye') + 'View</a>';
      if (can('service_givers.manage') && x.status !== 'approved') h += '<button type="button" class="ordp-btn" data-docok="' + x.id + '">' + ic('check') + 'Approve</button>';
      if (can('service_givers.manage') && x.status !== 'rejected') h += '<button type="button" class="ordp-btn danger" data-docno="' + x.id + '">Send back</button>';
      h += '</div>';
    }
    out.push(h + '</li>');
  });
  return out.length ? '<ul class="shpp-docs">' + out.join('') + '</ul>' : '<p class="ordp-dim">No papers are needed yet.</p>';
}
function drawer() {
  var dr = drEl(); if (!dr || !S.openId) return;
  var d = S.detail, g = d ? d.service_giver : null, row0 = null;
  (S.rows || []).forEach(function (r) { if (r.id === S.openId) row0 = r; });
  var nm = g ? (g.business_name || g.name) : (row0 ? (row0.business_name || row0.name) : '');
  var head = '<div class="ordp-dr-h"><div class="shpp-who"><span class="shpp-av big" aria-hidden="true">' + esc(H.initials(nm)) + '</span><div><span class="ordp-eyebrow">Shop</span><h2 id="shpp-dr-title">' + esc(nm || '...') + '</h2>' +
    (g ? '<small class="shpp-sub">' + esc(H.tname(g.service_type)) + (g.service_giver_code ? ' · ' + esc(g.service_giver_code) : '') + (g.created_at ? ' · since ' + esc(since(g.created_at)) : '') + '</small>' : '') + '</div></div>' +
    '<button type="button" class="ordp-x" data-close aria-label="Close">' + ic('x') + '</button></div>';
  if (S.derr) { dr.innerHTML = head + '<div class="ordp-dr-b"><div class="ordp-msg bad" role="alert">' + ic('alert') + '<span>' + esc(S.derr) + '</span><button type="button" class="ordp-btn" data-dretry>Try again</button></div></div>'; focusHead(dr); return; }
  if (!g) { dr.innerHTML = head + '<div class="ordp-dr-b" aria-busy="true"><div class="ordp-skel"></div><div class="ordp-skel"></div><div class="ordp-skel"></div></div>'; focusHead(dr); return; }
  var st = H.stateOf(g), s = d.stats || {};
  var b = '<div class="ordp-chips">' + pill(st[0], st[1]) + (g.average_rating > 0 ? '<span class="ordp-pill muted">' + ic('star') + esc(String(Math.round(g.average_rating * 10) / 10)) + '</span>' : '') +
    (s.open ? '<span class="ordp-pill info">' + fmt(s.open) + ' open orders</span>' : '') + '</div>';
  b += '<section><h3>Orders</h3><div class="shpp-tiles"><div><span>Today</span><b class="num">' + fmt(s.today) + '</b></div><div><span>Last 7 days</span><b class="num">' + fmt(s.d7) + '</b></div>' +
    '<div><span>Last 30 days</span><b class="num">' + fmt(s.d30) + '</b></div><div><span>Sales, 30 days, ETB</span><b class="num">' + fmt(s.sales_30d) + '</b></div>' +
    '<div><span>Cancelled, 30 days</span><b class="num">' + fmt(s.cancelled_30d) + '</b></div><div><span>Staff</span><b class="num">' + (s.staff == null ? '-' : fmt(s.staff)) + '</b></div></div></section>';
  b += '<section><h3>Business</h3><dl class="shpp-dl"><dt>Owner</dt><dd>' + esc(g.name || '-') + '</dd><dt>Phone</dt><dd class="num">' + esc(g.phone || '-') + '</dd>' +
    '<dt>Place</dt><dd>' + esc([g.zone, g.address].filter(Boolean).join(' · ') || '-') + '</dd>' +
    '<dt>Open hours</dt><dd class="num">' + (g.opens_at && g.closes_at ? esc(String(g.opens_at).slice(0, 5) + ' - ' + String(g.closes_at).slice(0, 5)) : 'Not set') + '</dd></dl></section>';
  var rd = d.readiness;
  if (rd && rd.items && rd.items.length) {
    b += '<section><h3>Go-live checklist <span class="ordp-dim num">' + fmt(rd.done) + ' of ' + fmt(rd.total) + '</span></h3><ul class="ordp-steps">' + rd.items.map(function (i) {
      return '<li class="' + (i.ok ? 'done' : 'now') + '"><span class="ordp-dot">' + ic(i.ok ? 'check' : 'clock') + '</span><span class="ordp-st">' + esc(i.label) + (!i.ok && i.hint ? ' · ' + esc(i.hint) : '') + '</span></li>';
    }).join('') + '</ul></section>';
  }
  b += '<section><h3>Papers</h3>' + papers(d) + '</section>';
  if (d.recent && d.recent.length) b += '<section><h3>Latest orders</h3><ul class="ordp-log">' + d.recent.map(function (o) {
    return '<li><b class="num">' + esc(o.order_code) + '</b> · ' + esc(String(o.status || '').replace(/_/g, ' ')) + '<small class="num">ETB ' + fmt(o.fare_total) + ' · ' + esc(String(o.placed_at || '').slice(0, 16)) + '</small></li>';
  }).join('') + '</ul></section>';
  var pend = g.status === 'pending', sus = g.status === 'suspended', main = '';
  if (can('service_givers.manage')) {
    if (pend) main = '<button type="button" class="ordp-main" data-verify>' + ic('check') + 'Approve this shop</button>';
    else if (sus) main = '<button type="button" class="ordp-main" data-verify>' + ic('check') + 'Let sell again</button>';
  }
  if (!main) main = '<button type="button" class="ordp-main" data-full>' + ic('file') + 'Full profile and hand-over</button>';
  var call = g.phone ? '<a class="ordp-btn" href="tel:' + esc(g.phone) + '">' + ic('phone') + 'Call</a>' : '';
  var more = main.indexOf('data-full') < 0 ? '<button type="button" class="ordp-btn" data-full>' + ic('file') + 'Full profile</button>' : '';
  var tail = can('service_givers.manage') && !sus ? '<button type="button" class="ordp-btn danger" data-sus>Suspend</button>' : '';
  var keep = dr.querySelector('.ordp-dr-b'), sc = keep ? keep.scrollTop : 0;
  dr.innerHTML = head + '<div class="ordp-dr-b">' + b + '</div><div class="ordp-dr-f">' + main + call + more + tail + '</div>';
  var nb = dr.querySelector('.ordp-dr-b'); if (nb && keep && !keep.getAttribute('aria-busy')) nb.scrollTop = sc;
  focusHead(dr);
}
function focusHead(dr) { if (!dr.contains(document.activeElement)) { var x = dr.querySelector('[data-close]'); if (x) x.focus(); } }
function refresh() { var id = S.openId; H.load(true); S.detail = null; if (id) openShop(id); }
function onDrawerClick(e) {
  var t = e.target.closest ? e.target : null; if (!t) return;
  var d = S.detail, k = K(), g = d ? d.service_giver : null, b;
  if (t.closest('[data-close]')) { closeDrawer(); return; }
  if (t.closest('[data-dretry]')) { openShop(S.openId); return; }
  if (!g) return;
  var nm = g.business_name || g.name || 'this shop';
  if (t.closest('[data-full]')) {
    var id = g.id; closeDrawer();
    if (typeof window.etelOpenServiceGiver === 'function') window.etelOpenServiceGiver(id);
    else { var m = document.getElementById('shpp-more'); if (m) m.open = true; }
    return;
  }
  if (t.closest('[data-verify]')) {
    var was = g.status === 'suspended';
    k.confirm({ title: (was ? 'Let ' + nm + ' sell again?' : 'Approve ' + nm + '?'), text: was ? 'The shop can open and take orders again.' : 'The shop goes live and customers can order from it.', label: was ? 'Let sell' : 'Approve' }).then(function (r) {
      if (!r) return;
      api('admin_verify_service_giver', { id: g.id }).then(function (x) {
        if (x.ok) { k.toast(was ? 'Shop can sell again' : 'Shop approved'); refresh(); } else k.toast(x.msg || 'Could not do it.', true);
      });
    });
    return;
  }
  if (t.closest('[data-sus]')) {
    k.confirm({ title: 'Suspend ' + nm + '?', text: 'The shop goes offline now and cannot take orders until you let it sell again.', label: 'Suspend', danger: true }).then(function (r) {
      if (!r) return;
      api('admin_suspend_service_giver', { id: g.id }).then(function (x) {
        if (x.ok) { k.toast('Shop suspended'); refresh(); } else k.toast(x.msg || 'Could not suspend.', true);
      });
    });
    return;
  }
  if ((b = t.closest('[data-docok]'))) {
    var did = parseInt(b.getAttribute('data-docok'), 10);
    api('admin_sg_doc_review', { id: did, decision: 'approve' }).then(function (x) {
      if (x.ok) { k.toast('Paper approved'); refresh(); } else k.toast(x.msg || 'Could not approve.', true);
    });
    return;
  }
  if ((b = t.closest('[data-docno]'))) {
    var nid = parseInt(b.getAttribute('data-docno'), 10);
    k.confirm({ title: 'Send this paper back?', text: 'Tell the owner what is wrong, so they can send it again.', label: 'Send back', danger: true, reason: 'Tell the owner what is wrong', required: true }).then(function (r) {
      if (!r) return;
      var why = String(r.reason || '').trim();
      if (!why) { k.toast('Tell the owner what is wrong.', true); return; }
      api('admin_sg_doc_review', { id: nid, decision: 'reject', reason: why }).then(function (x) {
        if (x.ok) { k.toast('Sent back to the owner'); refresh(); } else k.toast(x.msg || 'Could not send it back.', true);
      });
    });
  }
}
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && S.openId && !document.querySelector('.ak-modal')) closeDrawer();
});
H.dr = { open: openShop, close: closeDrawer, click: onDrawerClick };
})();
