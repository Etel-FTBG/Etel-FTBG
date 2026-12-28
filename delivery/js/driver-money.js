/* ETEL Driver D6: the Money tab (Phase 2, picture 9). Additive script, phones only; the frozen bundle is not touched.
   One clear top: "You keep this week" with a 7-day bar chart (from driver_get_statement), the debt bar ("You owe Etel ETB X / limit" with Pay now),
   then four rows: Cash out, Weekly statement, Fuel log, Etel balance (+ Your performance). A row opens the OLD card (still there, still working) below it;
   one at a time. Cash out opens the old cash-out box. No fee percent anywhere. No server change. Fails quietly with a Try again line. */
(function () {
  'use strict';
  if (window.__etelDriverMoney) return; window.__etelDriverMoney = true;
  var T = { en: { title: 'Money', week: 'This week', keep: 'You keep this week', trips: 'Trips', online: 'Online hours', tips: 'Tips', cash: 'Cash out', cashSub: 'ready to cash out', cashNone: 'Nothing to cash out yet', stmt: 'Weekly statement', stmtSub: 'Every trip, tips and hours', fuel: 'Fuel log', fuelSub: 'Track what you spend', bal: 'Etel balance', balSub: 'Top up or pay what you owe', perf: 'Your performance', perfSub: 'Net ETB per hour and fares', retry: 'Try again', fail: 'Could not load. Try again.', none: 'No trips this week yet', chart: 'Earnings in the last 7 days' },
    am: { title: '\u1308\u1295\u12d8\u1265', week: '\u12ed\u1205 \u1233\u121d\u1295\u1275', keep: '\u1260\u12da\u1205 \u1233\u121d\u1295\u1275 \u12e8\u121a\u1240\u122d\u120d\u12ce', trips: '\u1309\u12de\u12ce\u127d', online: '\u12e8\u1218\u1235\u1218\u122d \u120b\u12ed \u1230\u12d3\u1275', tips: '\u1309\u122d\u123b', cash: '\u1308\u1295\u12d8\u1265 \u121b\u12cd\u1323\u1275', cashSub: '\u1208\u121b\u12cd\u1323\u1275 \u12dd\u130d\u1301', cashNone: '\u1208\u121b\u12cd\u1323\u1275 \u1308\u1293 \u1308\u1295\u12d8\u1265 \u12e8\u1208\u121d', stmt: '\u12e8\u1233\u121d\u1295\u1275 \u1218\u130d\u1208\u132b', stmtSub: '\u1201\u1209\u121d \u1309\u12de\u12ce\u127d\u1363 \u1309\u122d\u123b \u12a5\u1293 \u1230\u12d3\u1275', fuel: '\u12e8\u1290\u12f3\u1305 \u1218\u12dd\u1308\u1265', fuelSub: '\u12c8\u132a\u12ce\u1295 \u12ed\u12a8\u1273\u1270\u1209', bal: '\u12e8\u12a2\u1274\u120d \u1240\u122a \u1202\u1233\u1265', balSub: '\u12ed\u1219\u1209 \u12c8\u12ed\u121d \u12eb\u1208\u1265\u12ce\u1275\u1295 \u12ed\u12ad\u1348\u1209', perf: '\u12e8\u12a5\u122d\u1235\u12ce \u12a0\u1348\u133b\u1338\u121d', perfSub: '\u1260\u1230\u12d3\u1275 \u12e8\u1270\u1323\u122b \u1265\u122d \u12a5\u1293 \u12ad\u134d\u12eb', retry: '\u12a5\u1295\u12f0\u1308\u1293 \u12ed\u121e\u12ad\u1229', fail: '\u1218\u132b\u1295 \u12a0\u120d\u1270\u127b\u1208\u121d\u1362 \u12a5\u1295\u12f0\u1308\u1293 \u12ed\u121e\u12ad\u1229\u1362', none: '\u1260\u12da\u1205 \u1233\u121d\u1295\u1275 \u1308\u1293 \u1309\u12de \u12e8\u1208\u121d', chart: '\u1263\u1208\u1349\u1275 7 \u1240\u1293\u1275 \u1308\u1262' } };
  var DATA = null, FAILED = false, OPEN = '', LOADING = false;
  var DAYS = { en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], am: ['\u1230\u129e', '\u121b\u12ad\u1230\u129e', '\u1228\u1261\u12d5', '\u1210\u1219\u1235', '\u12a0\u122d\u1265', '\u1245\u12f3\u121c', '\u12a5\u1201\u12f5'] };
  var LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k) { var l = T[lang()] || T.en; return l[k] == null ? T.en[k] : l[k]; }
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg class="d6-ic" aria-hidden="true" width="22" height="22"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function birr(n) { return 'ETB ' + (Math.round((parseFloat(n) || 0) * 100) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 }); }
  function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
  function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
  var ROWS = [['cash', 'download', null], ['stmt', 'file', 'drv-stmt-card'], ['fuel', 'flame', 'fuel-management-card'], ['bal', 'wallet', 'etel-money-card'], ['perf', 'chart', 'kpi-dashboard-card']];
  function target(id) { return id === 'etel-money-card' ? document.querySelector('.etel-money-card') : $(id); }
  function payoutCard() { var b = $('money-cashout-btn'); return b && b.closest ? b.closest('.money-card') : null; }

  function build() {
    var page = document.querySelector('#page-money .money-page'); if (!page || $('d6-money')) return;
    var root = document.createElement('section'); root.id = 'd6-money'; root.setAttribute('aria-label', 'Money');
    root.innerHTML = '<div class="d6-top"><h2 class="d6-h" data-k="title"></h2><span class="d6-tag" data-k="week"></span></div>' +
      '<div class="d6-hero"><span class="d6-lbl" data-k="keep"></span><div class="d6-amt" id="d6-amt" data-no-i18n>ETB -</div>' +
      '<div class="d6-stats"><div class="d6-cell"><span class="d6-lbl" data-k="trips"></span><b id="d6-trips" data-no-i18n>-</b></div>' +
      '<div class="d6-cell"><span class="d6-lbl" data-k="online"></span><b id="d6-hours" data-no-i18n>-</b></div>' +
      '<div class="d6-cell"><span class="d6-lbl" data-k="tips"></span><b id="d6-tips" data-no-i18n>-</b></div></div>' +
      '<div class="d6-bars" id="d6-bars" role="img"></div><div class="d6-msg" id="d6-msg" role="status" hidden></div></div>' +
      '<div class="d6-slot-debt" id="d6-slot-debt"></div><div class="d6-rows" id="d6-rows"></div>';
    page.insertBefore(root, page.firstChild);
    var rows = root.querySelector('#d6-rows');
    rows.innerHTML = ROWS.map(function (r) {
      return '<button type="button" class="d6-row" data-row="' + r[0] + '" aria-expanded="false"><span class="d6-ico">' + ic(r[1]) + '</span><span class="d6-main"><b data-k="' + r[0] + '"></b><span class="d6-sub" data-sub="' + r[0] + '"></span></span>' + ic('right').replace('d6-ic', 'd6-ic d6-go') + '</button>';
    }).join('');
    root.addEventListener('click', onClick);
  }
  function onClick(e) {
    var rt = e.target.closest && e.target.closest('[data-retry]'); if (rt) { load(true); return; }
    var b = e.target.closest && e.target.closest('[data-row]'); if (!b) return; var k = b.getAttribute('data-row');
    if (k === 'cash') { if (typeof window.etelOpenPayout === 'function') { try { window.etelOpenPayout(); } catch (er0) { /* the sheet shows its own error */ } } else if (typeof window.openCashoutModal === 'function') { try { window.openCashoutModal(); } catch (er) { /* the old box shows its own error */ } } return; }
    OPEN = OPEN === k ? '' : k; paint();
    if (OPEN) { var r = ROWS.filter(function (x) { return x[0] === OPEN; })[0], c = r && target(r[2]); if (c && c.scrollIntoView) { try { c.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (er2) { c.scrollIntoView(); } } }
  }
  function bars() {
    var days = (DATA && DATA.days) || [], max = 0, i, wd = new Date().getDay(), today = wd === 0 ? 6 : wd - 1;
    for (i = 0; i < 7; i++) if (days[i] && days[i].you_keep > max) max = days[i].you_keep;
    var out = '', names = DAYS[lang()];
    for (i = 0; i < 7; i++) {
      var d = days[i] || { you_keep: 0, trips: 0 }, h = max > 0 ? Math.max(4, Math.round(d.you_keep / max * 88)) : 4;
      out += '<div class="d6-bar' + (i === today ? ' hi' : '') + '"><i style="height:' + h + 'px" aria-hidden="true"></i><span aria-hidden="true" data-no-i18n>' + LETTERS[i] + '</span></div>';
    }
    return out;
  }
  function paint() {
    var root = $('d6-money'); if (!root) return;
    root.querySelectorAll('[data-k]').forEach(function (e) { var v = tx(e.getAttribute('data-k')); if (e.textContent !== v) e.textContent = v; });
    var d = DATA, t = d && d.totals || {}, set = function (id, v) { var e = $(id); if (e && e.textContent !== v) e.textContent = v; };
    set('d6-amt', d ? birr(d.total_with_tips) : 'ETB -'); set('d6-trips', d ? String(t.trips || 0) : '-'); set('d6-hours', d ? String(d.online_hours || 0) + ' h' : '-'); set('d6-tips', d ? birr(d.tips || 0) : '-');
    var bx = $('d6-bars'); if (bx) { var h = bars(); if (bx.innerHTML !== h) bx.innerHTML = h; var days = (d && d.days) || [], names = DAYS[lang()];
      bx.setAttribute('aria-label', tx('chart') + ': ' + days.map(function (x, i) { return names[i] + ' ' + birr(x.you_keep); }).join(', ')); }
    var m = $('d6-msg');
    if (m) { if (FAILED && !d) { m.hidden = false; m.innerHTML = '<span>' + esc(tx('fail')) + '</span> <button type="button" class="d6-link" data-retry="1">' + esc(tx('retry')) + '</button>'; }
      else if (d && !(t.trips > 0) && !(d.tips > 0)) { m.hidden = false; m.textContent = tx('none'); } else { m.hidden = true; m.textContent = ''; } }
    var avail = (window.DRV && DRV.availableBalance) || 0, sub = { stmt: tx('stmtSub'), fuel: tx('fuelSub'), bal: tx('balSub'), perf: tx('perfSub') };
    var cs = root.querySelector('[data-sub="cash"]');
    if (cs) { var ch = avail > 0 ? '<span data-no-i18n>' + esc(birr(avail)) + '</span> <span>' + esc(tx('cashSub')) + '</span>' : esc(tx('cashNone')); if (cs.innerHTML !== ch) cs.innerHTML = ch; }
    ['stmt', 'fuel', 'bal', 'perf'].forEach(function (k) { var e = root.querySelector('[data-sub="' + k + '"]'); if (e && e.textContent !== sub[k]) e.textContent = sub[k]; });
    root.querySelectorAll('.d6-row').forEach(function (b) { var k = b.getAttribute('data-row'); b.setAttribute('aria-expanded', k === OPEN ? 'true' : 'false'); b.classList.toggle('open', k === OPEN); });
    ROWS.forEach(function (r) { var c = r[2] && target(r[2]); if (c) { c.classList.add('d6-hide'); c.classList.toggle('d6-show', r[0] === OPEN); } });
    var tips = $('drv-tips-card'); if (tips) { tips.classList.add('d6-hide'); tips.classList.toggle('d6-show', OPEN === 'stmt'); }
    var hero = document.querySelector('#page-money .money-hero'); if (hero) hero.classList.add('d6-old');
    var pc = payoutCard(); if (pc) pc.classList.add('d6-old');
    var debt = $('etel-debt-note-money'), slot = $('d6-slot-debt'); if (debt && slot && debt.parentNode !== slot) slot.appendChild(debt);
  }
  function load(force) {
    if (LOADING || !token()) return; if (DATA && !force) return; LOADING = true;
    fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() }, body: JSON.stringify({ action: 'driver_get_statement' }) })
      .then(function (r) { return r.json(); })
      .then(function (r) { LOADING = false; if (r && r.success) { DATA = r.data || {}; FAILED = false; } else FAILED = true; paint(); })
      .catch(function () { LOADING = false; FAILED = true; paint(); });
  }
  function tick() { build(); paint(); if ($('d6-money') && !DATA && !FAILED) load(); }
  function start() { tick(); setInterval(tick, 1000); window.addEventListener('etel:lang', paint); window.addEventListener('etel:debt', paint);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) load(true); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
