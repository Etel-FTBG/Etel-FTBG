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
      '.eg-hc .i{font-size:1.5rem;display:block;margin-bottom:.4rem}' +
      '.eg-hc .i img{width:44px;height:44px;object-fit:contain;display:block}.eg-hc b{display:block;font-size:.95rem}.eg-hc small{display:block;color:var(--text-dim);font-size:.76rem;margin-top:.2rem;line-height:1.35}' +
      '.eg-hc .n{position:absolute;top:10px;right:10px;background:#EF4444;color:#fff;border-radius:10px;font:700 .68rem system-ui;padding:1px 7px}' +
      '@media(max-width:768px){#eg-find{display:none}.eg-hg{grid-template-columns:1fr 1fr}}' +
      /* light theme */
      'html[data-theme="light"]{--g1:#3a2808;--g2:#6b4a12;--g3:#7d5510;--g4:#B8860B;--g5:#8a5a10;--carbon-0:#fffdf6;--carbon-1:#fbf5e2;--carbon-2:#fff9ea;--carbon-3:#f4e9c8;--glass:rgba(255,255,255,.88);--glass-brd:rgba(160,112,32,.38);--text:#2a1a06;--text-dim:#5f4a24;--text-muted:#645333}' +
      'html[data-theme="light"] body{background:linear-gradient(155deg,#fff8e1 0%,#f6e7b0 45%,#fff3c9 100%) fixed !important}' +
      'html[data-theme="light"] .header,html[data-theme="light"] .sidebar{background:linear-gradient(180deg,#fffdf6,#f4e9c8) !important;border-color:rgba(160,112,32,.35) !important}' +
      'html[data-theme="light"] .nav-item.active{background:rgba(184,134,11,.18);color:#4a3210}' +
      'html[data-theme="light"] .stat-card,html[data-theme="light"] .chart-card,html[data-theme="light"] .card,html[data-theme="light"] .tbl-wrap{background:#fffdf6 !important;color:#2a1a06}' +
      'html[data-theme="light"] .content-header{background:rgba(255,253,246,.75) !important}' +
      /* phone bottom tabs (Phase B) */
      '#eg-tabs{display:none}' +
      '@media(max-width:768px){' +
        '#app{padding-bottom:58px;box-sizing:border-box}' +
        '.sidebar{display:none}' +
        '.sidebar.eg-drawer{display:flex;position:fixed;left:0;top:104px;bottom:58px;width:250px;z-index:900;box-shadow:8px 0 30px rgba(0,0,0,.45)}' +
        '.sidebar.eg-drawer .nav-item span:not(.nav-icon){display:inline}.sidebar.eg-drawer .sb-section{display:block}.sidebar.eg-drawer .nav-badge{display:flex}' +
        '#eg-find{display:block}' +
        '#eg-tabs{display:flex;position:fixed;left:0;right:0;bottom:0;height:58px;z-index:950;background:#130d05;border-top:1px solid rgba(212,175,55,.4)}' +
        '#eg-tabs button{flex:1;background:none;border:0;color:#E2D3A8;font:600 .68rem var(--fd);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;cursor:pointer;position:relative}' +
        '#eg-tabs button i{font-style:normal;font-size:1.25rem;line-height:1}' +
        '#eg-tabs button.on{color:#F5E6A3;box-shadow:inset 0 3px 0 #D4AF37}' +
        '#eg-tabs .n{position:absolute;top:4px;right:calc(50% - 22px);background:#EF4444;color:#fff;border-radius:9px;font:700 .6rem system-ui;padding:0 5px}' +
        '#hm-btn{bottom:70px !important}#hm-panel{bottom:122px !important;max-height:min(480px,calc(100vh - 260px)) !important}' +
      '}' +
      'html[data-theme="light"] #eg-tabs{background:#FFFDF6;border-top-color:rgba(160,112,32,.45)}' +
      'html[data-theme="light"] #eg-tabs button{color:#4A3A10}html[data-theme="light"] #eg-tabs button.on{color:#3A2808}' +
      /* readable text on the gold page (dark theme) and on cream (light theme) - Phase B */
      '#eg-home-hi{color:#2A1A06}#eg-home-hi b{color:#4A3210}.eg-hs{color:#3A2808}' +
      'html:not([data-theme="light"]) .btn-secondary{background:rgba(9,7,3,.82);color:#F5E6A3;border-color:rgba(212,175,55,.5)}' +
      'html:not([data-theme="light"]) .upd-tab-row{background:rgba(9,7,3,.85)}html:not([data-theme="light"]) .upd-tab{color:#E2D3A8}' +
      '#eg-push-box{background:rgba(9,7,3,.86);color:#F7EFD9;border:1px solid rgba(212,175,55,.35);border-radius:14px;padding:.9rem 1.1rem;margin-bottom:1rem}' +
      '#panel-diagnostics [style*="color:rgba(212,175,55"]{color:#D9B84A !important}' +
      'html:not([data-theme="light"]) .eg-hc small{color:#E0D2AE}' +
      '#hm-panel{max-height:min(480px,calc(100vh - 200px))}' +
      'html[data-theme="light"] #eg-push-box{background:#FFFDF6;color:#2A1A06;border-color:rgba(160,112,32,.4)}' +
      'html[data-theme="light"] .btn-primary{background:linear-gradient(135deg,#8a5a10,#6b4a12);color:#fff}' +
      'html[data-theme="light"] .sc-sub,html[data-theme="light"] #diag-summary span{filter:brightness(.6)}' +
      'html[data-theme="light"] #panel-settings .section-title{color:#1B5E20 !important}' +
      'html[data-theme="light"] .eg-hs{color:#6b5835}' +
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
  /* Same logos and the same apps as the "Etel apps" button the other apps carry (/delivery/js/etel-apps.js), plus the admin pages only a Super Admin needs. */
  var APPS = [
    ['id',       'EtelID',                 'https://id.etel.et/',                              'One sign-in and role for every Etel app'],
    ['delivery', 'Delivery and Ride admin', 'https://ride.etel.et/admin',                       'Orders, couriers, drivers and rides'],
    ['pay',      'EtelPay',                'https://pay.etel.et/',                             'Wallet and payments'],
    ['madeya',   'EtelMadeya admin',       'https://gas.etel.et/admin/',                       'Fuel and station management'],
    ['gebeya',   'Etel Gebeya',            'https://shop.etel.et/',                            'The shop for customers'],
    ['delivery', 'Etel Delivery',          'https://delivery.etel.et/delivery/customer.html',  'Order and track deliveries'],
    ['ride',     'Etel Ride',              'https://ride.etel.et/',                            'Book a ride'],
    ['driver',   'Etel Driver',            'https://delivery.etel.et/delivery/driver/',        'The driver app'],
    ['group',    'Etel Group',             'https://www.etel.et/',                             'The group website']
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
        var ic = document.createElement('span'); ic.className = 'i';
        var im = document.createElement('img'); im.src = '/delivery/img/apps/' + a[0] + '.webp'; im.alt = ''; im.width = 44; im.height = 44; im.loading = 'lazy'; ic.appendChild(im);
        var t = document.createElement('b'); t.textContent = a[1];
        var d = document.createElement('small'); d.textContent = a[3];
        l.appendChild(ic); l.appendChild(t); l.appendChild(d); g2.appendChild(l);
      });
    }
    if (!count) { var e = document.createElement('div'); e.className = 'eg-hs'; e.textContent = 'No pages are open for your role yet. Ask the Super Admin.'; p.appendChild(e); }
  };

  // ---------- phone bottom tabs ----------
  var TAB_PICK = ['dashboard', 'orders', 'products', 'vendors', 'transactions', 'payouts'];
  function tabIcon(n) { var i = n && n.querySelector('.nav-icon'); return i ? i.textContent : ''; }
  function syncTabs() {
    var bar = document.getElementById('eg-tabs'); if (!bar) return;
    var act = document.querySelector('.sidebar .nav-item.active'), key = act ? act.getAttribute('data-panel') : '';
    Array.prototype.forEach.call(bar.querySelectorAll('button[data-k]'), function (b) { b.classList.toggle('on', b.getAttribute('data-k') === key); });
    var nb = document.getElementById('eg-bell-n'), tn = bar.querySelector('.n');
    if (tn) { tn.textContent = nb ? nb.textContent : ''; tn.style.display = nb && nb.textContent.trim() && nb.style.display !== 'none' ? '' : 'none'; }
  }
  function closeDrawer() { var sb = document.querySelector('.sidebar'); if (sb) sb.classList.remove('eg-drawer'); }
  window.egBuildTabs = function () {
    var old = document.getElementById('eg-tabs'); if (old) old.remove();
    var items = navItems().filter(function (n) { return n.getAttribute('data-panel') && n.style.display !== 'none'; });
    var by = {}; items.forEach(function (n) { by[n.getAttribute('data-panel')] = n; });
    var keys = ['home'];
    TAB_PICK.forEach(function (k) { if (keys.length < 3 && by[k]) keys.push(k); });
    if (by.notifications) keys.push('notifications');
    var bar = document.createElement('nav'); bar.id = 'eg-tabs'; bar.setAttribute('aria-label', 'Main pages');
    keys.forEach(function (k) {
      var n = by[k]; if (!n) return;
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-k', k);
      var i = document.createElement('i'); i.textContent = tabIcon(n); var t = document.createElement('span'); t.textContent = label(n);
      b.appendChild(i); b.appendChild(t);
      if (k === 'notifications') { var c = document.createElement('span'); c.className = 'n'; c.style.display = 'none'; b.appendChild(c); }
      b.onclick = function () { closeDrawer(); switchPanel(k, n); };
      bar.appendChild(b);
    });
    var m = document.createElement('button'); m.type = 'button'; m.id = 'eg-tab-more'; m.innerHTML = '<i>\u2630</i><span>More</span>';
    m.onclick = function () { var sb = document.querySelector('.sidebar'); sb.classList.toggle('eg-drawer'); };
    bar.appendChild(m);
    document.body.appendChild(bar);
    var sb = document.querySelector('.sidebar');
    if (sb && !sb._egd) {
      sb._egd = true;
      sb.addEventListener('click', function (ev) { if (ev.target.closest && ev.target.closest('.nav-item') && sb.classList.contains('eg-drawer')) setTimeout(closeDrawer, 0); });
      new MutationObserver(syncTabs).observe(sb, { attributes: true, subtree: true, attributeFilter: ['class'] });
      document.addEventListener('click', function (ev) { if (sb.classList.contains('eg-drawer') && !ev.target.closest('.sidebar') && !ev.target.closest('#eg-tab-more')) closeDrawer(); });
    }
    syncTabs();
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
  window.egBuildTabs();
  window.egNavDone = true;
})();
