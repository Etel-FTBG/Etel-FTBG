/* ETEL Admin - Notification centre: the bell in the top bar and the "Notifications" page.
   Data: admin_notifications (what THIS staff member may see, with their own read marks) and admin_notifications_mark.
   The server decides what each role sees (SOS needs sos.view, and so on); this file only shows it. Read marks are per staff member.
   Critical items (SOS, red health rows) are listed first until the source says they are solved.
   Built on AdminKit. English only (Amharic not translated yet). Every value goes through esc; no inline handlers. */
(function () {
'use strict';
var K = window.AdminKit;
if (!K || window.ETELNotif) return;
var esc = K.esc;
var TABS = [['all', 'All'], ['system', 'System alerts'], ['rides', 'Rides'], ['deliveries', 'Deliveries'], ['safety', 'Safety / SOS'], ['support', 'Support']];
var N = { d: null, tab: 'all', q: '', rs: 'all', sev: 'all', timer: null, busy: false };

function root() { return document.getElementById('panel-notifications'); }
function run(a, b) { return K.api(a, b || {}); }

function css() {
  if (document.getElementById('nt-css')) return;
  var s = document.createElement('style'); s.id = 'nt-css';
  s.textContent = [
    '.nt-bell{position:relative;display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:12px;border:1px solid var(--line,#2a3558);background:transparent;color:inherit;cursor:pointer;font-size:18px;margin-right:6px;align-self:center}',
    '.nt-bell:hover,.nt-bell:focus-visible{border-color:#D4AF37;outline:none}',
    '.nt-badge{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;padding:0 5px;border-radius:99px;background:#D4AF37;color:#0b1b4d;font-size:11px;font-weight:800;line-height:18px;text-align:center}',
    '.nt-badge.crit{background:#c62839;color:#fff}.nt-badge[hidden]{display:none}',
    '.nt-hero{padding:18px;border-radius:18px;margin:0 0 14px;background:linear-gradient(135deg,#0b1b4d,#1a2f6e 60%,#3a2a05)}',
    '.nt-hero h2{margin:0 0 4px;font-size:19px;color:#f6e7b0!important;-webkit-text-fill-color:#f6e7b0!important;background:none!important}',
    '.nt-hero p{margin:0;font-size:13px;color:#c9d3e8!important;-webkit-text-fill-color:#c9d3e8!important}',
    '.nt-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:0 0 14px}',
    '.nt-card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px}',
    '.nt-card b{display:block;font-size:26px;line-height:1.1}.nt-card span{font-size:12.5px;color:var(--mute)}',
    '.nt-card.crit b{color:#c62839}',
    '.nt-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 10px}',
    '.nt-tab{border:1px solid var(--line);background:var(--card);color:inherit;border-radius:99px;padding:6px 12px;font-size:13px;cursor:pointer}',
    '.nt-tab[aria-selected="true"]{background:#D4AF37;color:#0b1b4d;border-color:#D4AF37;font-weight:700}',
    '.nt-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 10px}',
    '.nt-in{padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:inherit;font-size:13px}',
    '.nt-list{background:var(--card);border:1px solid var(--line);border-radius:16px;overflow:hidden}',
    '.nt-item{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-top:1px solid var(--line);cursor:pointer;width:100%;text-align:left;background:transparent;color:inherit;border-left:0;border-right:0;border-bottom:0;font:inherit}',
    '.nt-item:first-child{border-top:0}.nt-item:hover,.nt-item:focus-visible{background:var(--soft);outline:none}',
    '.nt-item.unread .nt-title{font-weight:800}.nt-item.read{opacity:.7}',
    '.nt-dot{flex:0 0 10px;height:10px;border-radius:50%;margin-top:5px;background:transparent;border:1px solid var(--line)}',
    '.nt-item.unread .nt-dot{background:#D4AF37;border-color:#D4AF37}.nt-item.sev-critical .nt-dot{background:#c62839;border-color:#c62839}',
    '.nt-body{flex:1;min-width:0}.nt-title{font-size:14px}.nt-detail{font-size:12.5px;color:var(--mute);word-break:break-word}',
    '.nt-when{font-size:11.5px;color:var(--mute);white-space:nowrap}',
    '.nt-sev{display:inline-block;font-size:10.5px;font-weight:800;letter-spacing:.05em;padding:1px 7px;border-radius:99px;margin-left:6px;background:var(--soft);border:1px solid var(--line)}',
    '.nt-sev.critical{background:#fde8ec;color:#7d0f24;border-color:#c62839}.nt-sev.warning{background:#fff4d6;color:#6b4d00;border-color:#D4AF37}',
    '.nt-count{font-size:12.5px;color:var(--mute);margin:8px 2px}'
  ].join('');
  document.head.appendChild(s);
}

/* ---------- bell ---------- */
function bellBadge(c) {
  var b = document.getElementById('nt-badge'); if (!b) return;
  var n = c ? c.unread : 0;
  b.textContent = n > 99 ? '99+' : String(n);
  b.hidden = !n;
  b.className = 'nt-badge' + (c && c.unread_critical ? ' crit' : '');
  var bell = document.getElementById('nt-bell');
  if (bell) bell.setAttribute('aria-label', 'Notifications, ' + n + ' unread' + (c && c.unread_critical ? ', ' + c.unread_critical + ' critical' : ''));
}
function placeBell() {
  var b = document.getElementById('nt-bell'); if (!b) return;
  var phone = window.matchMedia && window.matchMedia('(max-width: 768px)').matches;
  var hdr = document.querySelector('.header'), right = document.querySelector('.header-right');
  if (phone && hdr) { if (b.parentNode !== hdr) hdr.appendChild(b); b.style.marginRight = '0'; }          /* phones hide .header-right, so the bell sits at the end of the header */
  else if (right) { if (b.parentNode !== right) right.insertBefore(b, right.firstChild); b.style.marginRight = '6px'; }
}
function addBell() {
  if (document.getElementById('nt-bell')) return;
  if (!document.querySelector('.header-right') && !document.querySelector('.header')) return;
  css();
  var b = document.createElement('button'); b.type = 'button'; b.id = 'nt-bell'; b.className = 'nt-bell'; b.setAttribute('aria-label', 'Notifications'); b.setAttribute('title', 'Notifications');
  b.innerHTML = '<span aria-hidden="true">\uD83D\uDD14</span><span id="nt-badge" class="nt-badge" hidden>0</span>';
  b.addEventListener('click', function () { if (typeof window.switchPage === 'function') window.switchPage('notifications', document.querySelector('.nav-item[data-page="notifications"]')); });
  (document.querySelector('.header-right') || document.querySelector('.header')).appendChild(b);
  placeBell();
  window.addEventListener('resize', placeBell);
}

/* ---------- data ---------- */
function fetchAll() {
  return run('admin_notifications').then(function (r) {
    if (!K.okRes(r)) return false;
    N.d = K.data(r); bellBadge(N.d.counts);
    if (currentIsPage()) paint();
    if (window.ETELAlerts) window.ETELAlerts.take(N.d.items);
    return true;
  });
}
function currentIsPage() { var p = root(); return !!p && p.style.display !== 'none' && p.offsetParent !== null; }
/* Every 15 s, also while the tab is in the background, so a new request can ring. A worker keeps time because browsers slow page timers in hidden tabs. */
function startPoll() {
  if (N.timer) return;
  var ms = window.ETEL_ALERT_POLL_MS || 15000;
  var tick = function () { fetchAll(); };
  try { var w = new Worker('js/admin-alerts-tick.js?ms=' + ms); w.onmessage = tick; N.timer = w; } catch (e) { N.timer = setInterval(tick, ms); }
}

/* ---------- page ---------- */
function when(ts) { try { return K.ago(ts); } catch (e) { return String(ts || ''); } }
function visible() {
  if (!N.d) return [];
  var q = N.q.toLowerCase();
  return N.d.items.filter(function (it) {
    if (N.tab !== 'all' && it.tab !== N.tab) return false;
    if (N.rs === 'unread' && it.read) return false;
    if (N.rs === 'read' && !it.read) return false;
    if (N.sev !== 'all' && it.severity !== N.sev) return false;
    if (q && (it.title + ' ' + it.detail).toLowerCase().indexOf(q) < 0) return false;
    return true;
  });
}
/* The search box, the two menus and the Mark all read button are drawn ONCE, so typing is never interrupted; only #nt-dyn is redrawn. */
function shell() {
  return '<div class="ak"><div class="nt-hero"><h2>Notifications</h2><p>What needs your attention. You only see what your role may see. Read marks are yours alone.</p></div>' +
    '<div id="nt-cards"></div><div id="nt-tabs"></div>' +
    '<div class="nt-bar"><input id="nt-q" class="nt-in" type="search" placeholder="Search notifications" aria-label="Search notifications" value="' + esc(N.q) + '">' +
    '<select id="nt-rs" class="nt-in" aria-label="Read or unread"><option value="all">Read and unread</option><option value="unread">Unread</option><option value="read">Read</option></select>' +
    '<select id="nt-sev" class="nt-in" aria-label="Severity"><option value="all">Any severity</option><option value="critical">Critical</option><option value="warning">Warning</option><option value="info">Info</option></select>' +
    '<button type="button" class="ak-btn" id="nt-markall">Mark all read</button></div>' +
    '<div class="nt-count" id="nt-showing" role="status"></div><div id="nt-listbox"></div></div>';
}
function paint() {
  var el = root(); if (!el || !N.d) return;
  if (!document.getElementById('nt-listbox')) { el.innerHTML = shell(); document.getElementById('nt-rs').value = N.rs; document.getElementById('nt-sev').value = N.sev; }
  var c = N.d.counts, list = visible();
  document.getElementById('nt-cards').innerHTML = '<div class="nt-cards"><div class="nt-card" id="nt-c-unread"><b>' + esc(c.unread) + '</b><span>Unread</span></div>' +
    '<div class="nt-card crit" id="nt-c-crit"><b>' + esc(c.unread_critical) + '</b><span>Unread critical</span></div></div>';
  var th = '<div class="nt-tabs" role="tablist" aria-label="Notification groups">';
  TABS.forEach(function (t) {
    var n = t[0] === 'all' ? c.unread : (c.tabs[t[0]] ? c.tabs[t[0]].unread : 0);
    th += '<button type="button" role="tab" class="nt-tab" data-nt-tab="' + esc(t[0]) + '" aria-selected="' + (N.tab === t[0] ? 'true' : 'false') + '">' + esc(t[1]) + (n ? ' (' + esc(n) + ')' : '') + '</button>';
  });
  document.getElementById('nt-tabs').innerHTML = th + '</div>';
  document.getElementById('nt-markall').disabled = !c.unread;
  document.getElementById('nt-showing').textContent = 'Showing ' + list.length + ' of ' + c.total;
  var h = '';
  if (!list.length) h = K.empty('🔔', c.total ? 'Nothing matches these filters' : 'You are all caught up', c.total ? 'Change the tab, search or filters.' : 'New alerts will show here and on the bell.');
  else {
    h = '<div class="nt-list">';
    list.forEach(function (it) {
      h += '<button type="button" class="nt-item ' + (it.read ? 'read' : 'unread') + ' sev-' + esc(it.severity) + '" data-nt-key="' + esc(it.key) + '">' +
        '<span class="nt-dot" aria-hidden="true"></span><span class="nt-body"><span class="nt-title">' + esc(it.title) + '</span>' +
        (it.severity !== 'info' ? '<span class="nt-sev ' + esc(it.severity) + '">' + esc(it.severity.toUpperCase()) + '</span>' : '') +
        '<span class="nt-detail" style="display:block">' + esc(it.detail) + '</span></span><span class="nt-when">' + esc(when(it.ts)) + '</span></button>';
    });
    h += '</div>';
  }
  document.getElementById('nt-listbox').innerHTML = h;
}
function markKeys(keys) {
  if (!keys.length || N.busy) return Promise.resolve();
  N.busy = true;
  return run('admin_notifications_mark', { keys: keys }).then(function () { N.busy = false; return fetchAll(); }, function () { N.busy = false; });
}
function onClick(e) {
  var t = e.target.closest ? e.target.closest('[data-nt-tab],[data-nt-key],#nt-markall') : null; if (!t) return;
  if (t.hasAttribute('data-nt-tab')) { N.tab = t.getAttribute('data-nt-tab'); paint(); return; }
  if (t.id === 'nt-markall') {
    if (N.busy) return; N.busy = true;
    run('admin_notifications_mark', { all: 1, tab: N.tab }).then(function () { N.busy = false; K.toast('Marked as read'); return fetchAll(); }, function () { N.busy = false; });
    return;
  }
  var key = t.getAttribute('data-nt-key'), it = null;
  (N.d ? N.d.items : []).forEach(function (x) { if (x.key === key) it = x; });
  if (!it) return;
  var go = function () { if (it.page && typeof window.switchPage === 'function') window.switchPage(it.page, document.querySelector('.nav-item[data-page="' + it.page + '"]')); };
  if (it.read) { go(); return; }
  markKeys([key]).then(go);
}
function onInput(e) {
  var id = e.target && e.target.id;
  if (id === 'nt-q') { N.q = e.target.value; paint(); }
  else if (id === 'nt-rs') { N.rs = e.target.value; paint(); }
  else if (id === 'nt-sev') { N.sev = e.target.value; paint(); }
}
function open() {
  var el = root(); if (!el) return; css();
  if (!el._nt) { el._nt = true; el.addEventListener('click', onClick); el.addEventListener('input', onInput); el.addEventListener('change', onInput); }
  if (N.d) paint(); else el.innerHTML = '<div class="ak">' + K.skeleton(3) + '</div>';   /* the skeleton is replaced by shell() on the first paint */
  fetchAll().then(function (okk) { if (!okk && !N.d) el.innerHTML = '<div class="ak">' + K.empty('⚠️', 'Could not load notifications', 'Check the connection and open this page again.') + '</div>'; });
}
function hook() {
  if (window.__ntHooked || typeof window.switchPage !== 'function') return;
  window.__ntHooked = true;
  var orig = window.switchPage;
  window.switchPage = function (page) {
    var r = orig.apply(this, arguments);
    if (page === 'notifications') {
      var ttl = document.getElementById('page-title'); if (ttl) ttl.textContent = 'Notifications';
      var ab = document.getElementById('action-buttons'); if (ab) ab.innerHTML = '';
      open();
    }
    return r;
  };
}
function install() {
  K.ensurePanel('notifications', 'notifications', '🔔', 'Notifications', 'dashboard');
  hook(); addBell(); startPoll(); fetchAll();
  window.ETELNotif = { refresh: fetchAll, repaint: paint, state: N, mark: markKeys };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
