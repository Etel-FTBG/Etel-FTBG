/* ============================================================
   ETEL Admin - Drivers side drawer (Phase 2, picture 4). Loaded after js/admin-drv.js, which owns the list.
   Reads admin_driver_extra. Actions: Send pay reminder (admin_driver_remind), Suspend / Let drive again (admin_suspend_driver,
   admin_unsuspend_driver, the same as the old page), Review papers (the old page's review form, opened from here), Call.
   No fee percentage is shown. Every server value goes through esc().
   ============================================================ */
(function () {
'use strict';
var D = window.AdminDrvP, O = window.AdminOrdP; if (!D || !O) return;
var S = D.S, esc = O.esc, ic = O.ic, fmt = O.fmt, K = O.K, mask = O.mask, pill = O.pill, api = D.api;
var lastId = null;
function drEl() { return document.getElementById('drvp-dr'); }
function can(c) { var a = window.ETEL_CAPS || []; return a.indexOf('*') >= 0 || a.indexOf(c) >= 0; }
function openDriver(id, from) {
  if (!id) return;
  D.build();
  if (from) lastId = id;
  S.openId = id; S.detail = null; S.derr = ''; S.menu = false;
  document.body.classList.add('ordp-dr-open');
  var dr = drEl(); dr.hidden = false;
  drawer(); D.paint();
  var my = id;
  api('admin_driver_extra', { id: id }).then(function (a) {
    if (S.openId !== my) return;
    if (a.ok && a.data && a.data.id) S.detail = a.data; else S.derr = a.msg || 'Could not load this driver.';
    drawer();
  }, function () { if (S.openId === my) { S.derr = 'Could not reach the server.'; drawer(); } });
}
function closeDrawer() {
  S.openId = null; S.detail = null; S.menu = false;
  var dr = drEl(); if (dr) dr.hidden = true;
  document.body.classList.remove('ordp-dr-open');
  D.paint();
  var back = lastId ? document.querySelector('#drvp .ordp-code[data-open="' + lastId + '"]') : null;
  if (back) back.focus();
}
function since(s) { var m = /^(\d{4})-(\d\d)/.exec(s || ''); return m ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][parseInt(m[2], 10) - 1] + ' ' + m[1] : ''; }
function drawer() {
  var dr = drEl(); if (!dr || !S.openId) return;
  var d = S.detail, row0 = null;
  if (S.data) S.data.rows.forEach(function (r) { if (r.id === S.openId) row0 = r; });
  var nm = d ? d.name : (row0 ? row0.name : '');
  var head = '<div class="ordp-dr-h"><div class="drvp-who"><span class="drvp-av big" aria-hidden="true">' + esc(D.initials(nm)) + '</span><div><span class="ordp-eyebrow">Driver</span><h2 id="drvp-dr-title">' + esc(nm || '...') + '</h2>' +
    (d ? '<small class="drvp-sub">' + esc(D.vname(d.vehicle)) + (d.plate ? ' · ' + esc(d.plate) : '') + (d.since ? ' · since ' + esc(since(d.since)) : '') + '</small>' : '') + '</div></div>' +
    '<button type="button" class="ordp-x" data-close aria-label="Close">' + ic('x') + '</button></div>';
  if (S.derr) { dr.innerHTML = head + '<div class="ordp-dr-b"><div class="ordp-msg bad" role="alert">' + ic('alert') + '<span>' + esc(S.derr) + '</span><button type="button" class="ordp-btn" data-dretry>Try again</button></div></div>'; focusHead(dr); return; }
  if (!d) { dr.innerHTML = head + '<div class="ordp-dr-b" aria-busy="true"><div class="ordp-skel"></div><div class="ordp-skel"></div><div class="ordp-skel"></div></div>'; focusHead(dr); return; }
  var st = D.stateOf({ state: d.state, id_mismatch: d.ready && d.ready[0] && d.ready[0].tone === 'bad' });
  var b = '<div class="ordp-chips">' + pill(st[0], st[1]) + (d.rating ? '<span class="ordp-pill muted">' + ic('star') + esc(d.rating) + '</span>' : '') + '</div>';
  if (d.owed > 0) {
    b += '<div class="ordp-note ' + (d.over ? 'warn' : 'info') + '">' + ic('cash') + '<div><b>ETB ' + fmt(d.owed, 2) + ' owed to Etel</b><span>' +
      (d.over ? 'Over the ' + fmt(d.limit) + ' limit: cash trips are paused until the driver pays with Telebirr or EtelPay.' : (d.limit ? 'The limit is ETB ' + fmt(d.limit) + '. Cash trips pause above it.' : 'There is no cash limit set.')) + '</span></div></div>';
  }
  b += '<section><h3>This week</h3><div class="drvp-tiles"><div><span>Trips</span><b class="num">' + fmt(d.week.trips) + '</b></div><div><span>Earned, ETB</span><b class="num">' + fmt(d.week.earned) + '</b></div><div><span>Rating</span><b class="num">' + (d.rating ? esc(d.rating) : '-') + '</b></div></div></section>';
  b += '<section><h3>Ready to drive</h3><ul class="ordp-steps">' + d.ready.map(function (i) {
    var cls = i.tone === 'ok' ? 'done' : (i.tone === 'bad' ? 'bad' : 'now'), icn = i.tone === 'ok' ? 'check' : (i.tone === 'bad' ? 'x' : 'clock');
    return '<li class="' + cls + '"><span class="ordp-dot">' + ic(icn) + '</span><span class="ordp-st">' + esc(i.label) + (i.text ? ' · ' + esc(i.text) : '') + '</span></li>';
  }).join('') + '</ul></section>';
  if (d.suspended) b += '<section><h3>Suspended</h3><p class="ordp-dim">' + (d.suspended_reason ? esc(d.suspended_reason) : 'No reason was written.') + '</p></section>';
  if (d.history && d.history.length) b += '<section><h3>History</h3><ul class="ordp-log">' + d.history.map(function (h) {
    return '<li><b>' + esc(h.text) + '</b><small class="num">' + esc(String(h.at || '').slice(0, 16)) + '</small></li>';
  }).join('') + '</ul></section>';
  var pend = d.state === 'pending';
  var main;
  if (d.owed > 0 && can('users.manage')) main = '<button type="button" class="ordp-main" data-remind>' + ic('message') + 'Send pay reminder</button>';
  else if (pend) main = '<button type="button" class="ordp-main" data-review>' + ic('idcard') + 'Review and approve</button>';
  else main = '<button type="button" class="ordp-main" data-review>' + ic('file') + 'Papers and details</button>';
  var call = d.phone ? '<a class="ordp-btn" href="tel:' + esc(d.phone) + '">' + ic('phone') + 'Call</a>' : '';
  var tail = '';
  if (can('users.manage')) tail = d.suspended ? '<button type="button" class="ordp-btn" data-unsus>Let drive again</button>' : '<button type="button" class="ordp-btn danger" data-sus>Suspend</button>';
  var foot = '<div class="ordp-dr-f">' + main + call + tail + '</div>';
  var keep = dr.querySelector('.ordp-dr-b'), sc = keep ? keep.scrollTop : 0;
  dr.innerHTML = head + '<div class="ordp-dr-b">' + b + '</div>' + foot;
  var nb = dr.querySelector('.ordp-dr-b'); if (nb && keep && !keep.getAttribute('aria-busy')) nb.scrollTop = sc;
  focusHead(dr);
}
function focusHead(dr) { if (!dr.contains(document.activeElement)) { var x = dr.querySelector('[data-close]'); if (x) x.focus(); } }
function refresh() { var id = S.openId; D.load(true); S.detail = null; if (id) openDriver(id); }
function onDrawerClick(e) {
  var t = e.target.closest ? e.target : null; if (!t) return;
  var d = S.detail, k = K();
  if (t.closest('[data-close]')) { closeDrawer(); return; }
  if (t.closest('[data-dretry]')) { openDriver(S.openId); return; }
  if (!d) return;
  if (t.closest('[data-review]')) {
    var m = document.getElementById('drvp-more'); if (m) m.open = true;
    closeDrawer();
    D.oldClick('data-review', d.id);
    return;
  }
  if (t.closest('[data-remind]')) {
    k.confirm({ title: 'Send a pay reminder to ' + (d.name || 'this driver') + '?', text: 'They get a notice and a push about the ETB ' + fmt(d.owed, 0) + ' they owe Etel. You can send one every 6 hours.', label: 'Send reminder' }).then(function (r) {
      if (!r) return;
      api('admin_driver_remind', { user_id: d.id }).then(function (x) {
        if (x.ok) { k.toast('Reminder sent'); refresh(); } else k.toast(x.msg || 'Could not send the reminder.', true);
      });
    });
    return;
  }
  if (t.closest('[data-sus]')) {
    k.confirm({ title: 'Suspend ' + (d.name || 'this driver') + '?', text: 'They go offline now and cannot drive until you let them.', label: 'Suspend', danger: true, reason: 'Why? (optional, the driver can see it)' }).then(function (r) {
      if (!r) return;
      api('admin_suspend_driver', { user_id: d.id, reason: r.reason || '' }).then(function (x) {
        if (x.ok) { k.toast('Driver suspended'); refresh(); } else k.toast(x.msg || 'Could not suspend.', true);
      });
    });
    return;
  }
  if (t.closest('[data-unsus]')) {
    k.confirm({ title: 'Let ' + (d.name || 'this driver') + ' drive again?', text: 'They can go online again.', label: 'Let drive' }).then(function (r) {
      if (!r) return;
      api('admin_unsuspend_driver', { user_id: d.id }).then(function (x) {
        if (x.ok) { k.toast('Driver can drive again'); refresh(); } else k.toast(x.msg || 'Could not do it.', true);
      });
    });
  }
}
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && S.openId && !document.querySelector('.ak-modal')) closeDrawer();
});
D.dr = { open: openDriver, close: closeDrawer, click: onDrawerClick };
})();
