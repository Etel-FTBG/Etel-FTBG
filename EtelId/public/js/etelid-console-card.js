/* Etel-ID Admin Console - person card at the bottom of the side menu (on phones: the bottom of the slide-out menu).
   Avatar letters, name, role, a gold DEMO tag for demo accounts, and a menu: My profile, Theme, Language, Sign out.
   Loaded after etelid-console-inbox.js and before etelid-console.js; it adds itself to window.EtelConsoleExt. */
(function () {
'use strict';
var prev = window.EtelConsoleExt;
window.EtelConsoleExt = function (K) {
  if (prev) prev(K);
  var C = K.C, esc = K.esc, foot = document.querySelector('.ec-side-foot');
  if (!foot) return;
  var name = String(C.name || 'Account'), role = C.super ? 'Super Admin' : (C.staff_role || 'Staff');
  var words = name.replace(/[^A-Za-z0-9ሀ-፿ ]+/g, ' ').split(/\s+/).filter(Boolean);
  var ini = ((words[0] || '?').charAt(0) + (words.length > 1 ? words[words.length - 1].charAt(0) : (words[0] || '').charAt(1))).toUpperCase();

  var st = document.createElement('style');
  st.textContent = '.ec-side-foot{border-top:0;padding:10px 0 4px;position:sticky;bottom:0;background:#120d22;z-index:3}.pc-card{display:flex;align-items:center;gap:10px;width:100%;padding:9px 10px;border-radius:14px;border:1.5px solid rgba(212,175,55,.28);background:rgba(255,255,255,.04);color:inherit;text-align:left;cursor:pointer;font:inherit}' +
    '.pc-card:hover,.pc-card[aria-expanded=true]{border-color:#D4AF37}.pc-av{flex:none;width:38px;height:38px;border-radius:50%;background:linear-gradient(135deg,#F2CC6B,#9a7a1c);color:#1b1408;font:800 14px system-ui,sans-serif;display:flex;align-items:center;justify-content:center}' +
    '.pc-tx{flex:1;min-width:0}.pc-top{display:flex;align-items:center;gap:6px}.pc-name{display:block;color:#F2CC6B;font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}.pc-role{display:block;font-size:11px;color:var(--side-mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.pc-demo{flex:none;font:800 9.5px system-ui,sans-serif;letter-spacing:.06em;padding:2px 6px;border-radius:6px;background:#D4AF37;color:#1b1408}' +
    '.pc-menu{position:absolute;left:0;right:0;bottom:100%;margin-bottom:8px;background:#1d1636;border:1.5px solid rgba(212,175,55,.4);border-radius:14px;padding:6px;display:none;box-shadow:0 12px 30px rgba(0,0,0,.45);z-index:5}.pc-menu.open{display:block}' +
    '.pc-item{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border:0;border-radius:10px;background:transparent;color:#f1ece0;font:600 13px system-ui,sans-serif;text-align:left;cursor:pointer;text-decoration:none}.pc-item:hover{background:rgba(212,175,55,.14)}.pc-item.out{color:#ff8a98}' +
    '.pc-bg{position:fixed;inset:0;z-index:200;background:rgba(8,6,18,.6);display:none;align-items:center;justify-content:center;padding:18px}.pc-bg.open{display:flex}.pc-box{width:100%;max-width:340px;background:var(--card,#fff);color:var(--ink,#111);border-radius:18px;padding:22px;text-align:center;border:1.5px solid rgba(212,175,55,.5)}.pc-box .pc-av{width:64px;height:64px;font-size:22px;margin:0 auto 10px}.pc-box h3{margin:0 0 2px}.pc-box p{margin:2px 0;color:var(--mute,#777);font-size:13px}.pc-box .btn{margin-top:14px}';
  document.head.appendChild(st);

  foot.innerHTML = '<div class="pc-wrap"><div class="pc-menu" id="pc-menu" role="menu">' +
    '<button type="button" class="pc-item" data-pc="profile" role="menuitem">&#128100; My profile</button>' +
    '<button type="button" class="pc-item" data-pc="theme" role="menuitem">&#127769; Theme</button>' +
    '<button type="button" class="pc-item" data-pc="lang" role="menuitem">&#127760; Language</button>' +
    '<a class="pc-item out" data-pc="out" role="menuitem" href="' + esc(C.logout || '/logout/') + '">&#128682; Sign out</a></div>' +
    '<button type="button" class="pc-card" id="pc-card" aria-haspopup="true" aria-expanded="false"><span class="pc-av">' + esc(ini) + '</span><span class="pc-tx"><span class="pc-top"><span class="pc-name">' + esc(name) + '</span>' + (C.demo ? '<span class="pc-demo">DEMO</span>' : '') + '</span><span class="pc-role">' + esc(role) + '</span></span></button></div>';
  var menu = document.getElementById('pc-menu'), card = document.getElementById('pc-card');
  var bg = document.createElement('div'); bg.className = 'pc-bg'; bg.id = 'pc-bg';
  bg.innerHTML = '<div class="pc-box" role="dialog" aria-label="My profile"><span class="pc-av">' + esc(ini) + '</span><h3>' + esc(name) + '</h3><p>' + esc(role) + (C.demo ? ' (DEMO account)' : '') + '</p><p>Etel-ID: <b>' + esc(C.id || '') + '</b></p><a class="btn btn-primary" href="' + esc(C.portal || '/portal/') + '">Open my portal</a> <button type="button" class="btn btn-outline" data-pc="close">Close</button></div>';
  document.body.appendChild(bg);

  function setMenu(open) { menu.classList.toggle('open', open); card.setAttribute('aria-expanded', open ? 'true' : 'false'); }
  function setProfile(open) { bg.classList.toggle('open', open); }
  card.addEventListener('click', function (e) { e.stopPropagation(); setMenu(!menu.classList.contains('open')); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-pc]') : null;
    if (!b) { if (menu.classList.contains('open') && !(e.target.closest && e.target.closest('.pc-wrap'))) setMenu(false); if (e.target === bg) setProfile(false); return; }
    var a = b.getAttribute('data-pc');
    if (a === 'out') return;
    setMenu(false);
    if (a === 'profile') setProfile(true);
    else if (a === 'close') setProfile(false);
    else if (a === 'theme') { var th = document.getElementById('ec-theme'); if (th) th.click(); }
    else if (a === 'lang') { document.body.classList.remove('nav-open'); if (window.EtelLangs && window.EtelLangs.open) window.EtelLangs.open(); else K.toast('Language list is not ready yet. Try again in a moment.', true); }
  });
  /* Escape closes the card's menu or the profile first, and then stops, so it never closes anything else with it */
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (bg.classList.contains('open')) { setProfile(false); e.stopPropagation(); card.focus(); }
    else if (menu.classList.contains('open')) { setMenu(false); e.stopPropagation(); card.focus(); }
  }, true);
};
})();
