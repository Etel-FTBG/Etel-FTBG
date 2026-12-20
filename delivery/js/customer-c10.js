/* Customer app C10 (Profile, Points, no signal, nothing open). Re-draws the profile drawer (toggleProfile) with the SAME rows and actions, grouped and 56px high;
   restyles the points sheet (openPointsSheet); adds a quiet "No connection" bar and a "No shop is open right now" card. No data is fetched or changed here:
   the numbers come from fillProfileStats / loadLoyalty as before. A file, not inline script (CSP). */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function T(k, d) { try { var v = ETEL_I18N.t(k); return v && v !== k ? v : d; } catch (e) { return d; } }
  function am() { try { return ETEL_I18N.current() === 'am'; } catch (e) { return false; } }
  function E(s) { return escapeHtml(String(s == null ? '' : s)); }
  function icon(n) { return '<svg class="c10-i" viewBox="0 0 24 24" aria-hidden="true"><use href="img/etel-icons.svg#i-' + n + '"/></svg>'; }

  /* ---------- profile drawer ---------- */
  // [icon, title key, title, line key, line, target]  (target = what a tap does, exactly as the old rows did)
  var GROUPS = [
    ['c10_g_acc', 'Account', [
      ['receipt', 'c10_orders_t', 'My Orders', 'c10_orders_s', 'Track and view all orders', 'orders'],
      ['wallet', 'c10_pay_t', 'Wallet & Payments', 'c10_pay_s', 'Balance and transactions', 'payments'],
      ['star', 'c10_fav_t', 'My Favorites', 'c10_fav_s', 'Saved restaurants', 'favorites'],
      ['pin', 'c10_addr_t', 'Saved Addresses', 'c10_addr_s', 'Manage your locations', 'addresses'],
      ['bell', 'c10_notif_t', 'Notifications', 'c10_notif_s', 'Order updates & offers', 'notifications']]],
    ['c10_g_rew', 'Rewards', [
      ['gift', 'c10_ref_t', 'Referral & Rewards', 'c10_ref_s', 'Earn ETB with friends', 'referrals']]],
    ['c10_g_set', 'Settings', [
      ['sliders', 'c10_set_t', 'Settings & Privacy', 'c10_set_s', 'Account preferences', 'settings'],
      ['eye', 'c10_disp_t', 'Display Size', 'c10_disp_s', 'Text, icons, buttons & logos', '__display'],
      ['shield', 'c10_2fa_t', 'Two-step sign-in', 'c10_2fa_s', 'A code from your phone when you sign in', '__2fa'],
      ['moon', 'c10_theme_t', 'Light / Dark mode', 'c10_theme_s', 'Switch the app appearance', '__theme'],
      ['refresh', 'c10_ref2_t', 'Refresh app', 'c10_ref2_s', 'Reload shops, orders and prices', '__refresh']]]
  ];
  function acts(target) {
    var a = target === '__display' ? [['closeProfile'], ['EtelDisplay.open']] : target === '__2fa' ? [['closeProfile'], ['Etel2FASettings.open']]
      : target === '__theme' ? [['customerToggleTheme'], ['closeProfile']] : target === '__refresh' ? [['closeProfile'], ['refreshCurrentView']] : [['closeProfile'], ['switchCategory', target]];
    return " data-acts='" + JSON.stringify(a) + "'";
  }
  function row(r) {
    return '<button type="button" class="c10-row"' + acts(r[5]) + '><span class="c10-ric">' + icon(r[0]) + '</span><span class="c10-rtx"><span class="c10-rt">' + E(T(r[1], r[2])) + '</span><span class="c10-rs">' + E(T(r[3], r[4])) + '</span></span>' + icon('right') + '</button>';
  }
  function profile() {
    var drop = $('profile-drop'), box = $('profile-info'); if (!drop || !box || drop.style.display !== 'block') return;
    var u = {}; try { u = user || {}; } catch (e) { }
    var init = (u.name || 'U').split(' ').map(function (w) { return w[0] || ''; }).join('').toUpperCase().slice(0, 2);
    var stats = [['pf-orders', 'c10_st_o', 'Orders', '0', ''], ['pf-points', 'c10_st_p', 'Points', '0', 'pts'], ['pf-saved', 'c10_st_s', 'Saved', (am() ? '\u1265\u122d' : 'ETB') + ' 0', '']];
    var h = '<div class="c10-wrap"><div class="c10-hero"><div class="c10-av" aria-hidden="true">' + E(init) + '</div><div class="c10-who"><div class="c10-name">' + E(u.name || T('c10_guest', 'Guest')) + '</div><div class="c10-phone">' + E(u.phone || T('c10_nophone', 'No phone')) + '</div></div></div>';
    h += '<div class="c10-stats">' + stats.map(function (s) {
      var inner = '<span id="' + s[0] + '" class="c10-sv">' + E(s[3]) + '</span><span class="c10-sl">' + E(T(s[1], s[2])) + '</span>';
      return s[4] ? '<button type="button" class="c10-stat" data-acts=\'[["closeProfile"],["openPointsSheet"]]\'>' + inner + '</button>' : '<div class="c10-stat">' + inner + '</div>';
    }).join('') + '</div>';
    GROUPS.forEach(function (g) { h += '<div class="c10-group">' + E(T(g[0], g[1])) + '</div><div class="c10-list">' + g[2].map(row).join('') + '</div>'; });
    h += '<div class="c10-list c10-extra"><a data-etel-apk data-etel-apk-display="flex" href="#" class="c10-row" style="display:none"><span class="c10-ric">' + icon('download') + '</span><span class="c10-rtx"><span class="c10-rt">' + E(T('c10_apk', 'Download the ETEL app')) + '</span><span class="c10-rs">' + E(T('c10_apk_s', 'Faster, and opens even with a weak connection')) + '</span></span>' + icon('right') + '</a>';
    if (u.role === 'admin') h += '<a href="admin.html" class="c10-row"><span class="c10-ric">' + icon('shield') + '</span><span class="c10-rtx"><span class="c10-rt">' + E(T('c10_admin', 'Admin Dashboard')) + '</span><span class="c10-rs">' + E(T('c10_admin_s', "You're signed in as admin")) + '</span></span>' + icon('right') + '</a>';
    h += '</div><button type="button" class="c10-out" data-act="doLogout">' + icon('logout') + '<span>' + E(T('c10_signout', 'Sign out')) + '</span></button><div class="c10-ver">ETEL Delivery v3.7 \u00B7 \u1210\u12CB\u1233</div></div>';
    box.innerHTML = h;
    var x = document.querySelector('#profile-drop .profile-close-btn'); if (x) { x.innerHTML = icon('x'); x.setAttribute('aria-label', T('c10_close', 'Close')); }
    try { if (typeof fillProfileStats === 'function') fillProfileStats(); } catch (e) { }
  }
  var tp = window.toggleProfile;
  if (typeof tp === 'function') window.toggleProfile = function () { var r = tp.apply(this, arguments); try { profile(); } catch (e) { if (window.console) console.warn('[c10]', e); } return r; };
  var fs = window.fillProfileStats;
  if (typeof fs === 'function') window.fillProfileStats = async function () {
    var r = await fs.apply(this, arguments);
    try { var s = $('pf-saved'); if (s && am()) s.textContent = s.textContent.replace('ETB', '\u1265\u122d'); } catch (e) { }
    return r;
  };

  /* ---------- points sheet ---------- */
  function sheet() {
    var bg = $('cust-modal-bg'), box = bg && bg.firstElementChild; if (!box || box.querySelector('.c10-pn')) return;
    bg.classList.add('c10-pts');
    var k = box.children;
    if (k[0]) { k[0].classList.add('c10-pt'); k[0].textContent = T('pts_title', 'Points'); }
    if (k[1]) k[1].classList.add('c10-pn');
    if (k[2]) { k[2].classList.add('c10-pw'); if (am()) k[2].textContent = k[2].textContent.replace('ETB', '\u1265\u122d'); }
    if (k[3]) k[3].classList.add('c10-sub');
    if (k[4]) k[4].classList.add('c10-p');
    if (k[5]) k[5].classList.add('c10-sub');
    for (var i = 6; i < k.length; i++) {
      var c = k[i]; if (c.tagName === 'BUTTON') continue;
      if (c.querySelector('b')) { c.classList.add('c10-hist'); var b = c.querySelector('b'); b.classList.add(parseInt(b.textContent, 10) >= 0 ? 'c10-plus' : 'c10-minus'); } else c.classList.add('c10-p');
    }
    var x = box.querySelector('[data-act="custCloseModal"]'); if (x) { x.classList.add('c10-x'); x.innerHTML = icon('x'); x.setAttribute('aria-label', T('c10_close', 'Close')); }
  }
  var ps = window.openPointsSheet;
  if (typeof ps === 'function') window.openPointsSheet = async function () {
    var r = await ps.apply(this, arguments);
    try { sheet(); } catch (e) { if (window.console) console.warn('[c10]', e); }
    return r;
  };

  /* ---------- no signal ---------- */
  function offlineBar() {
    var b = $('c10-offline');
    if (!b) { b = document.createElement('div'); b.id = 'c10-offline'; b.setAttribute('role', 'status'); b.hidden = true; document.body.appendChild(b); }
    b.innerHTML = icon('signal') + '<span>' + E(T('c6_offline', 'No connection. Showing the last update.')) + '</span>';
    b.hidden = navigator.onLine !== false;
    return b;
  }
  window.addEventListener('offline', function () { offlineBar().hidden = false; });
  window.addEventListener('online', function () { offlineBar().hidden = true; });
  window.addEventListener('etel:lang', function () { offlineBar(); schedule(); });

  /* ---------- nothing open ---------- */
  function closedCard() {
    var ids = []; try { ids = Object.keys(_sgOnline); } catch (e) { }
    var allShut = ids.length > 0 && ids.every(function (i) { return _sgOnline[i] === false; });
    var c = $('c10-closed');
    if (!allShut) { if (c) c.hidden = true; return; }
    var title = document.querySelector('[data-i18n="c2_popular"]'), head = title && title.closest('.section-header'); if (!head) return;
    if (!c) { c = document.createElement('div'); c.id = 'c10-closed'; head.parentNode.insertBefore(c, head); }
    var hrs = []; try { hrs = Object.keys(_sgHours).map(function (i) { return _sgHours[i]; }).filter(Boolean).sort(); } catch (e) { }
    var sub = hrs.length ? T('c10_closed_h', 'The first shop opens at {t}. You can browse menus now.').replace('{t}', hrs[0]) : T('c10_closed_s', 'You can browse menus now and order when a shop opens.');
    c.hidden = false;
    c.innerHTML = icon('clock') + '<div class="c10-ctx"><div class="c10-ct">' + E(T('c10_closed_t', 'No shop is open right now')) + '</div><div class="c10-cs">' + E(sub) + '</div><button type="button" class="c10-cb" data-act="scrollToId" data-args=\'["sg-scroll"]\'>' + E(T('c10_browse', 'Browse menus')) + '</button></div>';
  }
  var tmr = null;
  function schedule() { clearTimeout(tmr); tmr = setTimeout(function () { try { closedCard(); } catch (e) { } }, 120); }
  function init() {
    offlineBar();
    var sg = $('sg-scroll'); if (sg) new MutationObserver(schedule).observe(sg, { childList: true });
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
