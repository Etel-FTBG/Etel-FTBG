/* EtelGebeya admin: Home page with cards, page search, collapsible menu groups, light/dark theme. ASCII only. */
(function () {
  'use strict';
  var LS = window.localStorage;
  function get(k) { try { return LS.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { LS.setItem(k, v); } catch (e) { /* private mode */ } }

  // ---------- theme (applied at once, so there is no flash) ----------
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t === 'light' ? 'light' : 'dark');
    put('eg_theme', t === 'light' ? 'light' : 'dark');
    var b = document.getElementById('eg-theme-btn');
    if (b) { b.textContent = t === 'light' ? '\u2600\uFE0F' : '\uD83C\uDF19'; b.title = t === 'light' ? 'Switch to dark theme' : 'Switch to light theme'; }
  }

  function css() {
    var s = document.createElement('style'); s.id = 'eg-nav-css';
    s.textContent =
      '#eg-find{display:block;width:calc(100% - 12px);margin:4px 6px 6px;padding:.5rem .7rem;border-radius:8px;border:1px solid var(--glass-brd);background:rgba(212,175,55,.08);color:var(--text);font:inherit;font-size:.82rem;outline:none}' +
      '#eg-find:focus{border-color:var(--g4)}' +
      '.sidebar .sb-section{cursor:pointer;user-select:none}.sidebar .sb-section::after{content:"\\25BE";float:right;opacity:.6}.sidebar .sb-section.eg-c::after{content:"\\25B8"}' +
      '.eg-sf,.eg-cl{display:none !important}.eg-searching .eg-cl{display:flex !important}.eg-searching .sb-section::after{content:""}' +
      '#eg-home-hi{font-size:1rem;margin:0 0 1rem;color:var(--text-dim)}#eg-home-hi b{color:var(--g3)}' +
      '.eg-hs{font:700 .68rem var(--fm);letter-spacing:.1em;text-transform:uppercase;color:var(--text-muted);margin:1.1rem 0 .5rem}' +
      '.eg-hg{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:12px}' +
      '.eg-hc{position:relative;text-align:left;cursor:pointer;color:var(--text);font:inherit;padding:1rem;border-radius:14px;border:1px solid var(--glass-brd);background:var(--glass);transition:transform .2s,border-color .2s}' +
      '.eg-hc:hover,.eg-hc:focus-visible{transform:translateY(-3px);border-color:var(--g4);outline:none}' +
      '.eg-hc .i{font-size:1.5rem;display:block;margin-bottom:.4rem}.eg-hc b{display:block;font-size:.95rem}.eg-hc small{display:block;color:var(--text-dim);font-size:.76rem;margin-top:.2rem;line-height:1.35}' +
      '.eg-hc .n{position:absolute;top:10px;right:10px;background:#EF4444;color:#fff;border-radius:10px;font:700 .68rem system-ui;padding:1px 7px}' +
      '@media(max-width:768px){#eg-find{display:none}.eg-hg{grid-template-columns:1fr 1fr}}' +
      /* light theme */
      'html[data-theme="light"]{--g1:#3a2808;--g2:#6b4a12;--g3:#7d5510;--g4:#B8860B;--g5:#8a5a10;--carbon-0:#fffdf6;--carbon-1:#fbf5e2;--carbon-2:#fff9ea;--carbon-3:#f4e9c8;--glass:rgba(255,255,255,.88);--glass-brd:rgba(160,112,32,.38);--text:#2a1a06;--text-dim:#5f4a24;--text-muted:#7d6a45}' +
      'html[data-theme="light"] body{background:linear-gradient(155deg,#fff8e1 0%,#f6e7b0 45%,#fff3c9 100%) fixed !important}' +
      'html[data-theme="light"] .header,html[data-theme="light"] .sidebar{background:linear-gradient(180deg,#fffdf6,#f4e9c8) !important;border-color:rgba(160,112,32,.35) !important}' +
      'html[data-theme="light"] .nav-item.active{background:rgba(184,134,11,.18);color:#4a3210}' +
      'html[data-theme="light"] .stat-card,html[data-theme="light"] .chart-card,html[data-theme="light"] .card,html[data-theme="light"] .tbl-wrap{background:#fffdf6 !important;color:#2a1a06}' +
      'html[data-theme="light"] .content-header{background:rgba(255,253,246,.75) !important}' +
      'html[data-theme="light"] .ct-title,html[data-theme="light"] .sc-value{color:#4a3210 !important}';
    document.head.appendChild(s);
  }

  // ---------- menu helpers ----------
  function navItems() { return Array.prototype.slice.call(document.querySelectorAll('.sidebar .nav-item')); }
  function shown(el) { return el.style.display !== 'none' && !el.classList.contains('eg-sf'); }
  function eachGroup(fn) {
    var kids = Array.prototype.slice.call(document.querySelectorAll('.sidebar > div > *')), sec = null, items = [];
    kids.forEach(function (k) {
      if (k.classList.contains('sb-section')) { if (sec) fn(sec, items); sec = k; items = []; }
      else if (sec && k.classList.contains('nav-item')) items.push(k);
    });
    if (sec) fn(sec, items);
  }
  function label(n) { var s = n.querySelectorAll('span'); return (s[1] ? s[1].textContent : n.textContent).trim(); }

  // ---------- collapsible groups ----------
  function saved() { try { return JSON.parse(get('eg_nav_closed') || '[]'); } catch (e) { return []; } }
  function applyCollapse() {
    var closed = saved();
    eachGroup(function (sec, items) {
      var c = closed.indexOf(sec.textContent.trim()) >= 0;
      sec.classList.toggle('eg-c', c);
      items.forEach(function (i) { i.classList.toggle('eg-cl', c); });
    });
  }
  function bindCollapse() {
    var box = document.querySelector('.sidebar > div'); if (!box) return;
    box.addEventListener('click', function (ev) {
      var sec = ev.target.closest && ev.target.closest('.sb-section'); if (!sec) return;
      var name = sec.textContent.trim(), c = saved(), i = c.indexOf(name);
      if (i >= 0) c.splice(i, 1); else c.push(name);
      put('eg_nav_closed', JSON.stringify(c)); applyCollapse();
    });
  }

  // ---------- search ----------
  function doFind(q) {
    q = (q || '').trim().toLowerCase();
    var sb = document.querySelector('.sidebar'); sb.classList.toggle('eg-searching', !!q);
    navItems().forEach(function (n) {
      var key = (n.getAttribute('data-panel') || '');
      var meta = (typeof panelMeta !== 'undefined' && panelMeta[key]) ? (panelMeta[key].title + ' ' + panelMeta[key].sub) : '';
      n.classList.toggle('eg-sf', !!q && (label(n) + ' ' + meta).toLowerCase().indexOf(q) < 0);
    });
    eachGroup(function (sec, items) { sec.classList.toggle('eg-sf', !!q && !items.some(shown)); });
  }
  function bindFind() {
    var box = document.querySelector('.sidebar > div'); if (!box || document.getElementById('eg-find')) return;
    var i = document.createElement('input'); i.id = 'eg-find'; i.type = 'search'; i.placeholder = 'Find a page...'; i.setAttribute('aria-label', 'Find a page'); i.autocomplete = 'off';
    box.insertBefore(i, box.firstChild);
    i.addEventListener('input', function () { doFind(i.value); });
    i.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { i.value = ''; doFind(''); }
      if (ev.key === 'Enter') { var f = navItems().filter(function (n) { return shown(n) && n.getAttribute('data-panel') && n.getAttribute('data-panel') !== 'home'; })[0]; if (f && i.value.trim()) { f.click(); i.value = ''; doFind(''); } }
    });
  }

  // ---------- Home page ----------
  function addHome() {
    var dash = document.getElementById('panel-dashboard'), box = document.querySelector('.sidebar > div');
    if (!dash || !box || document.getElementById('panel-home')) return;
    var p = document.createElement('div'); p.id = 'panel-home'; p.className = 'panel';
    dash.parentNode.insertBefore(p, dash);
    var n = document.createElement('div'); n.className = 'nav-item'; n.setAttribute('data-panel', 'home'); n.id = 'nav-item-home';
    n.setAttribute('onclick', "switchPanel('home',this)");
    n.innerHTML = '<span class="nav-icon">\uD83C\uDFE0</span><span>Home</span>';
    var first = box.querySelector('.sb-section'); box.insertBefore(n, first);
    if (typeof panelMeta !== 'undefined') panelMeta.home = { title: 'Home', sub: 'Everything you can do, in one place', actions: '' };
  }
  var APPS = [
    ['\uD83E\uDEAA', 'EtelID', 'https://id.etel.et/', 'One sign-in and role for every Etel app'],
    ['\uD83D\uDE9A', 'Delivery and Ride admin', 'https://ride.etel.et/admin', 'Orders, couriers, drivers and rides'],
    ['\uD83D\uDCB3', 'EtelPay', 'https://pay.etel.et/', 'Wallet and payments'],
    ['\u26FD', 'EtelMadeya admin', 'https://gas.etel.et/admin/', 'Fuel and station management'],
    ['\uD83C\uDF10', 'Etel Group', 'https://www.etel.et/', 'The group website']
  ];
  window.egRenderHome = function () {
    var p = document.getElementById('panel-home'); if (!p) return;
    p.textContent = '';
    var who = document.querySelector('.eg-who b'), role = document.querySelector('.eg-who small');
    var hi = document.createElement('div'); hi.id = 'eg-home-hi';
    hi.appendChild(document.createTextNode('Welcome'));
    if (who) { hi.appendChild(document.createTextNode(', ')); var b = document.createElement('b'); b.textContent = who.firstChild ? who.firstChild.textContent : who.textContent; hi.appendChild(b); }
    if (role) hi.appendChild(document.createTextNode(' (' + role.textContent + ')'));
    hi.appendChild(document.createTextNode('. Pick a page to start.'));
    p.appendChild(hi);
    var count = 0;
    eachGroup(function (sec, items) {
      var list = items.filter(function (n) { return n.style.display !== 'none' && n.getAttribute('data-panel') && n.getAttribute('data-panel') !== 'home'; });
      if (!list.length) return;
      var h = document.createElement('div'); h.className = 'eg-hs'; h.textContent = sec.textContent.trim(); p.appendChild(h);
      var g = document.createElement('div'); g.className = 'eg-hg'; p.appendChild(g);
      list.forEach(function (n) {
        var key = n.getAttribute('data-panel'), meta = (typeof panelMeta !== 'undefined' && panelMeta[key]) || {};
        var c = document.createElement('button'); c.type = 'button'; c.className = 'eg-hc'; count++;
        var ic = document.createElement('span'); ic.className = 'i'; ic.textContent = (n.querySelector('.nav-icon') || {}).textContent || '';
        var t = document.createElement('b'); t.textContent = label(n);
        var d = document.createElement('small'); d.textContent = meta.sub || '';
        c.appendChild(ic); c.appendChild(t); c.appendChild(d);
        var nb = n.querySelector('.nav-badge');
        if (nb && nb.style.display !== 'none' && nb.textContent.trim()) { var x = document.createElement('span'); x.className = 'n'; x.textContent = nb.textContent.trim(); c.appendChild(x); }
        c.onclick = function () { switchPanel(key, n); };
        g.appendChild(c);
      });
    });
    // Etel apps: plain links for the Super Admin only. Nothing is shared with the other sites.
    if (window.EG_CAPS && window.EG_CAPS.indexOf('*') >= 0) {
      var h2 = document.createElement('div'); h2.className = 'eg-hs'; h2.textContent = 'Etel apps'; p.appendChild(h2);
      var g2 = document.createElement('div'); g2.className = 'eg-hg'; g2.id = 'eg-apps'; p.appendChild(g2);
      APPS.forEach(function (a) {
        var l = document.createElement('a'); l.className = 'eg-hc'; l.href = a[2]; l.target = '_blank'; l.rel = 'noopener noreferrer'; l.style.textDecoration = 'none';
        var ic = document.createElement('span'); ic.className = 'i'; ic.textContent = a[0];
        var t = document.createElement('b'); t.textContent = a[1];
        var d = document.createElement('small'); d.textContent = a[3];
        l.appendChild(ic); l.appendChild(t); l.appendChild(d); g2.appendChild(l);
      });
    }
    if (!count) { var e = document.createElement('div'); e.className = 'eg-hs'; e.textContent = 'No pages are open for your role yet. Ask the Super Admin.'; p.appendChild(e); }
  };

  // ---------- theme button ----------
  function addThemeBtn() {
    var hr = document.querySelector('.header-right'); if (!hr || document.getElementById('eg-theme-btn')) return;
    var b = document.createElement('button'); b.className = 'h-btn'; b.id = 'eg-theme-btn'; b.type = 'button'; b.setAttribute('aria-label', 'Theme');
    b.onclick = function () { setTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light'); };
    var bell = document.getElementById('eg-bell'); hr.insertBefore(b, bell && bell.parentNode.parentNode === hr ? bell.parentNode : hr.children[2] || null);
    setTheme(document.documentElement.getAttribute('data-theme') || 'dark');
  }

  setTheme(get('eg_theme') === 'light' ? 'light' : 'dark');
  css(); addHome(); bindFind(); bindCollapse(); applyCollapse(); addThemeBtn();
  window.egNavDone = true;
})();
