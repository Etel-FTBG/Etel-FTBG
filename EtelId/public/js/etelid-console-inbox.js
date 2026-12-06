/* Etel-ID Admin Console - notification centre: the bell in the top bar and the Notifications page.
   Loaded after etelid-console-staff.js and before etelid-console.js; it adds itself to window.EtelConsoleExt.
   Items come live from the server and follow the person's role. Read marks are per person. */
(function () {
'use strict';
var prev = window.EtelConsoleExt;
window.EtelConsoleExt = function (K) {
  if (prev) prev(K);
  var VIEWS = K.VIEWS, esc = K.esc, api = K.api, toast = K.toast, err = K.err, VIEW = K.view(), $ = function (id) { return document.getElementById(id); };
  var S = { tab: 'all', sev: '', q: '', data: null };

  var st = document.createElement('style');
  st.textContent = '#ec-bell{position:relative}#ec-bell .eb-n{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:#d4af37;color:#1b1408;font:800 11px/18px system-ui,sans-serif;text-align:center;display:none}' +
    '#ec-bell.has .eb-n{display:block}#ec-bell.crit .eb-n{background:#d6364a;color:#fff}' +
    '.nt-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}.nt-tab{border:1.5px solid var(--line2);background:var(--card);color:var(--ink);border-radius:20px;padding:6px 13px;font:700 12.5px system-ui,sans-serif;cursor:pointer}.nt-tab.on{background:var(--gold);color:#1b1408;border-color:var(--gold)}' +
    '.nt-row{display:flex;gap:12px;align-items:flex-start;padding:12px 4px;border-top:1px solid var(--line);cursor:pointer}.nt-row.unread{background:color-mix(in srgb,var(--gold) 7%,transparent)}' +
    '.nt-dot{flex:none;width:10px;height:10px;border-radius:50%;margin-top:6px;background:transparent}.nt-row.unread .nt-dot{background:var(--gold)}.nt-row.crit .nt-dot{background:#d6364a}' +
    '.nt-sev{font:800 10px system-ui,sans-serif;text-transform:uppercase;letter-spacing:.06em;padding:2px 8px;border-radius:6px;color:#fff;background:#8a8aa0}.nt-sev.critical{background:#d6364a}.nt-sev.important{background:#d4af37;color:#1b1408}';
  document.head.appendChild(st);

  /* bell: before the theme button */
  var theme = $('ec-theme'), bell = document.createElement('button');
  bell.id = 'ec-bell'; bell.type = 'button'; bell.className = 'ec-theme'; bell.setAttribute('aria-label', 'Notifications'); bell.title = 'Notifications';
  bell.innerHTML = '&#128276;<span class="eb-n"></span>';
  if (theme && theme.parentNode) theme.parentNode.insertBefore(bell, theme);
  bell.addEventListener('click', function () { K.show('notifications'); });
  function badge(n, crit) {
    var s = bell.querySelector('.eb-n'); s.textContent = n > 99 ? '99+' : String(n);
    bell.classList.toggle('has', n > 0); bell.classList.toggle('crit', !!crit);
    bell.setAttribute('aria-label', n > 0 ? n + ' unread notifications' : 'Notifications');
  }
  function poll() { if (document.hidden) return; api('etelid_inbox', { count_only: 1 }).then(function (r) { if (r && r.success) badge(r.data.unread, r.data.critical > 0); }); }
  poll(); setInterval(poll, 60000);

  K.TITLES.notifications = ['Notifications', 'What needs your attention, for your role'];
  function drawDyn() {
    var d = S.data, box = $('nt-dyn'); if (!box || !d) return;
    var tabs = Object.keys(d.tabs).map(function (k) { return '<button type="button" class="nt-tab' + (S.tab === k ? ' on' : '') + '" data-nt-tab="' + k + '">' + esc(d.tabs[k]) + ' (' + (d.counts.tabs[k] || 0) + ')</button>'; }).join('');
    var rows = d.items.length ? d.items.map(function (it) {
      return '<div class="nt-row ' + (it.read ? '' : 'unread ') + (it.severity === 'critical' ? 'crit' : '') + '" data-nt-key="' + esc(it.key) + '" data-nt-view="' + esc(it.view) + '" tabindex="0" role="button"><span class="nt-dot"></span><div style="flex:1;min-width:0"><div><span class="nt-sev ' + esc(it.severity) + '">' + esc(it.severity) + '</span> <b>' + esc(it.title) + '</b></div><div style="color:var(--mute);font-size:13px;margin-top:3px">' + esc(it.detail) + '</div></div><small style="color:var(--mute);white-space:nowrap">' + esc(it.time) + '</small></div>';
    }).join('') : '<div class="ec-empty">Nothing here. You are all caught up.</div>';
    box.innerHTML = '<div class="nt-tabs">' + tabs + '</div>' + rows;
    badge(d.counts.unread, d.counts.critical > 0);
  }
  function load() { return api('etelid_inbox', { tab: S.tab, severity: S.sev, q: S.q }).then(function (r) { if (!r.success) { VIEW.innerHTML = '<div class="ec-empty">' + esc(err(r)) + '</div>'; return; } S.data = r.data; drawDyn(); }); }
  VIEWS.notifications = function () {
    VIEW.innerHTML = '<div class="ec-card"><h2>&#128276; Notifications</h2><div class="desc">Only what your role may see. Tap an item to mark it read and open the page.</div>' +
      '<div class="ec-tools" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><input class="ec-search" id="nt-q" placeholder="Search..." value="' + esc(S.q) + '"><select class="ec-in" id="nt-sev" style="max-width:170px"><option value="">All severities</option><option value="critical">Critical</option><option value="important">Important</option><option value="info">Info</option></select><button type="button" class="btn btn-outline btn-sm" id="nt-all">Mark all read</button></div>' +
      '<div id="nt-dyn"><div class="ec-loading">Loading...</div></div></div>';
    $('nt-sev').value = S.sev;
    $('nt-q').addEventListener('input', function () { S.q = this.value; clearTimeout(S.t); S.t = setTimeout(load, 250); });
    $('nt-sev').addEventListener('change', function () { S.sev = this.value; load(); });
    $('nt-all').addEventListener('click', function () { api('etelid_inbox_mark', { all: 1, tab: S.tab }).then(function (r) { if (r.success) { toast('Marked read'); load(); } else toast(err(r), true); }); });
    load();
  };
  function openRow(row) {
    var key = row.getAttribute('data-nt-key'), v = row.getAttribute('data-nt-view');
    api('etelid_inbox_mark', { keys: key }).then(function () { poll(); });
    if (v && VIEWS[v]) K.show(v);
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-nt-tab],[data-nt-key]') : null; if (!t) return;
    if (t.hasAttribute('data-nt-tab')) { S.tab = t.getAttribute('data-nt-tab'); load(); return; }
    openRow(t);
  });
  document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-nt-key]')) { e.preventDefault(); openRow(e.target); } });
};
})();
