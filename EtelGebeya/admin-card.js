/* Etel Gebeya admin - person card at the bottom of the side menu.
   Avatar letters, name, role, DEMO tag. Menu: My profile, Display size, Language, Sign out. */
(function () {
  function e(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function letters(name) {
    var p = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!p.length) return 'SA';
    return (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  }
  var me = null;

  function css() {
    if (document.getElementById('eg-card-css')) return;
    var s = document.createElement('style'); s.id = 'eg-card-css';
    s.textContent = '#eg-card{position:sticky;z-index:60;bottom:0;margin-top:auto;padding:.5rem;background:inherit;border-top:1px solid rgba(212,175,55,.25)}' +
      '#eg-card-btn{display:flex;align-items:center;gap:.6rem;width:100%;background:none;border:0;color:inherit;cursor:pointer;text-align:left;padding:.35rem;border-radius:10px;font:inherit}' +
      '#eg-card-btn:hover{background:rgba(212,175,55,.12)}' +
      '.eg-av{flex:0 0 34px;width:34px;height:34px;border-radius:50%;background:#d4af37;color:#1a1a1a;font:700 .8rem system-ui;display:flex;align-items:center;justify-content:center}' +
      '.eg-who{min-width:0;line-height:1.2}.eg-who b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;font-size:.82rem;overflow:hidden;word-break:break-word}.eg-who small{opacity:.7;font-size:.72rem}' +
      '.eg-demo{background:#d4af37;color:#1a1a1a;border-radius:6px;font:700 .62rem system-ui;padding:1px 5px;margin-left:4px}' +
      '#eg-card-menu{position:fixed;min-width:200px;max-width:calc(100vw - 16px);background:#fff;color:#111;border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.35);overflow:hidden;z-index:10000}' +
      '#eg-card-menu button{display:block;width:100%;text-align:left;background:none;border:0;padding:.6rem .9rem;cursor:pointer;font:inherit;color:inherit}' +
      '#eg-card-menu button:hover{background:#f6efd2}#eg-card-prof{padding:.7rem .9rem;font-size:.8rem;border-top:1px solid #eee}' +
      '@media(max-width:768px){.eg-who{display:none}}';
    document.head.appendChild(s);
  }
  function build() {
    var sb = document.querySelector('.sidebar');
    if (!sb) return;
    css();
    var old = document.getElementById('eg-card'); if (old) old.remove();
    var role = me.role || 'Super Admin';
    var d = document.createElement('div'); d.id = 'eg-card';
    d.innerHTML = '<div id="eg-card-menu" hidden></div><button id="eg-card-btn" aria-haspopup="menu" aria-expanded="false"><span class="eg-av">' + e(letters(me.name || role)) + '</span>' +
      '<span class="eg-who"><b>' + e(me.name || 'Super Admin') + (me.demo ? '<span class="eg-demo">DEMO</span>' : '') + '</b><small>' + e(role) + '</small></span></button>';
    sb.appendChild(d);
    var btn = d.querySelector('#eg-card-btn'), menu = d.querySelector('#eg-card-menu');
    function close() { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    function item(label, fn) { var b = document.createElement('button'); b.textContent = label; b.onclick = function (ev) { ev.stopPropagation(); fn(); }; return b; }
    function fill() {
      menu.innerHTML = '';
      menu.appendChild(item('My profile', function () {
        var p = document.getElementById('eg-card-prof');
        if (p) { p.remove(); return; }
        p = document.createElement('div'); p.id = 'eg-card-prof';
        p.innerHTML = '<b>' + e(me.name || 'Super Admin') + '</b><br>Role: ' + e(role) + (me.phone_hint ? '<br>Phone: ' + e(me.phone_hint) : '') + (me.etel_id ? '<br>EtelID: ' + e(me.etel_id) : '') + (me.demo ? '<br>Demo account: test data only.' : '');
        menu.appendChild(p);
      }));
      var disp = document.querySelector('[data-etel-display-open]');
      if (disp) menu.appendChild(item('Display size', function () { close(); disp.click(); }));
      if (window.EtelLangs && typeof window.EtelLangs.open === 'function') menu.appendChild(item('Language', function () { close(); window.EtelLangs.open(); }));
      menu.appendChild(item('Sign out', function () { close(); if (typeof doLogout === 'function') doLogout(); }));
    }
    btn.onclick = function (ev) {
      ev.stopPropagation();
      if (menu.hidden) { fill(); var rc = btn.getBoundingClientRect(); menu.style.left = Math.max(8, rc.left) + 'px'; menu.style.bottom = (window.innerHeight - rc.top + 6) + 'px'; menu.hidden = false; btn.setAttribute('aria-expanded', 'true'); } else close();
    };
    if (!window.__egCardBound) {
      window.__egCardBound = true;
      document.addEventListener('click', function (ev) {
        var c = document.getElementById('eg-card'), m = document.getElementById('eg-card-menu');
        if (c && m && !m.hidden && !c.contains(ev.target)) { m.hidden = true; document.getElementById('eg-card-btn').setAttribute('aria-expanded', 'false'); }
      });
      document.addEventListener('keydown', function (ev) {
        var m = document.getElementById('eg-card-menu');
        if (ev.key === 'Escape' && m && !m.hidden) { m.hidden = true; document.getElementById('eg-card-btn').setAttribute('aria-expanded', 'false'); document.getElementById('eg-card-btn').focus(); }
      });
    }
  }
  window.egBuildCard = function (data) { me = data || {}; build(); };
  window.egInitCard = init;
  async function init() {
    try {
      var r = await api('admin_get_my_capabilities', {}, 'GET');
      if (r.ok) window.egBuildCard(r.data);
    } catch (x) { /* quiet: no card is better than a broken one */ }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 700); }); else setTimeout(init, 700);
})();
