/* ETEL Courier K7 - Money (Phase 2, screen 10). No server change. Phones only.
   The Money tab becomes: title "Money" + "This week", the week card (what you earned this week, deliveries, tips, streak, one bar per day),
   the Cash you owe Etel card (K6), today's earnings with the daily goal (the old card, restyled), the weekly statement (the old card, restyled) and a Fuel log row
   (it opens the real profile panel, where the fuel log is). Numbers come from the existing actions courier_get_statement (this week, per day, pay and tips)
   and courier_earnings_summary (streak). The pay is the delivery pay plus tips, never the order total. Amharic is a DRAFT until a native speaker checks it. */
(function () {
  'use strict';
  var SPRITE = (function () {
    var s = document.querySelector('script[src*="courier-k7.js"]');
    return ((s && s.getAttribute('src')) || '../js/courier-k7.js').replace(/js\/courier-k7\.js.*$/, 'img/etel-icons.svg');
  })();
  var AM = { 'Money': '\u1308\u1295\u12d8\u1265', 'This week': '\u12ed\u1205 \u1233\u121d\u1295\u1275', 'You earned this week': '\u1260\u12da\u1205 \u1233\u121d\u1295\u1275 \u12eb\u1308\u1299\u1275', 'deliveries': '\u121b\u12f5\u1228\u1236\u127d', 'delivery': '\u121b\u12f5\u1228\u1235', 'tips': '\u1309\u122d\u123b', 'day streak': '\u1270\u12a8\u1273\u1273\u12ed \u1240\u1295', 'No deliveries this week yet.': '\u1260\u12da\u1205 \u1233\u121d\u1295\u1275 \u12a5\u1235\u12ab\u1201\u1295 \u121b\u12f5\u1228\u1235 \u12e8\u1208\u121d\u1362', 'Could not load this week.': '\u12ed\u1205\u1295 \u1233\u121d\u1295\u1275 \u1218\u132b\u1295 \u12a0\u120d\u1270\u127b\u1208\u121d\u1362', 'Try again': '\u12a5\u1295\u12f0\u1308\u1293 \u12ed\u121e\u12ad\u1229', 'Loading...': '\u1260\u1218\u132b\u1295 \u120b\u12ed...', 'Fuel log': '\u12e8\u1290\u12f3\u1305 \u1218\u12dd\u1308\u1265', 'Add your fuel and see what it costs you.': '\u1290\u12f3\u1305\u12ce\u1295 \u12ed\u1218\u12dd\u130d\u1261\u1364 \u121d\u1295 \u12eb\u1205\u120d \u12a5\u1295\u12f0\u121a\u12eb\u1235\u12c8\u1323\u12ce\u1275 \u12ed\u1218\u120d\u12a8\u1271\u1362', 'Today': '\u12db\u122c' };
  var AMD = ['\u1230','\u121b','\u1228','\u1210','\u12d3','\u1245','\u12a5'], ENDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  var KEY = 'etel_k7_week';
  function lang() { try { return (localStorage.getItem('etel_lang') || 'en').indexOf('am') === 0 ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function T(s) { return lang() === 'am' && AM[s] ? AM[s] : s; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="' + SPRITE + '#i-' + n + '"/></svg>'; }
  function $(id) { return document.getElementById(id); }
  function q(s) { return document.querySelector(s); }
  function money(n) { return (parseFloat(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  var D = null, streak = null, state = 'loading', inflight = false;
  try { D = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { D = null; }

  function load() {
    if (inflight) return; inflight = true;
    if (typeof apiGet !== 'function') { inflight = false; state = D ? 'stale' : 'error'; paint(); return; }
    var a = apiGet('courier_get_statement', {}), b = apiGet('courier_earnings_summary', {}).catch(function () { return null; });
    Promise.all([a, b]).then(function (r) {
      var s = r[0], e = r[1];
      if (!(s && s.success && s.data && s.data.totals && s.data.days)) throw new Error('bad');
      D = { days: s.data.days.map(function (d) { return { date: d.date, n: +d.deliveries || 0, e: +d.earned || 0 }; }), n: +s.data.totals.deliveries || 0, tips: +s.data.totals.tips || 0, earned: +s.data.totals.earned || 0, week: s.data.week_start };
      if (e && e.success && e.data) { streak = +e.data.streak_days || 0; D.streak = streak; } else if (D && streak != null) D.streak = streak;
      try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (x) { /* private mode */ }
      state = 'ok';
    }).catch(function () { state = D ? 'stale' : 'error'; }).then(function () { inflight = false; paint(); });
  }

  function build() {
    if ($('k7-week')) return true;
    var host = q('.sidebar .earn-card'); if (!host || !host.parentNode) return false;
    var par = host.parentNode, anchor = $('k6-cash') || host;
    var h = document.createElement('div'); h.id = 'k7-head';
    h.innerHTML = '<h2 data-k7-l="Money">Money</h2><span class="k7-chip" data-k7-l="This week">This week</span>';
    var w = document.createElement('section'); w.id = 'k7-week'; w.setAttribute('aria-busy', 'true');
    w.innerHTML = '<span class="k7-lab" data-k7-l="You earned this week">You earned this week</span><div class="k7-big"><b class="k7-money" id="k7-amt">-</b></div>' +
      '<p class="k7-sub" id="k7-sub"></p><div class="k7-bars" id="k7-bars" role="img"></div><p class="k7-note" id="k7-note" role="status"></p>' +
      '<button type="button" class="k7-link" id="k7-retry" hidden><span data-k7-l="Try again">Try again</span></button>';
    par.insertBefore(h, anchor); par.insertBefore(w, anchor);
    $('k7-retry').addEventListener('click', function () { state = 'loading'; paint(); load(); });
    var st = $('cst-card');
    if (!$('k7-fuel')) {
      var f = document.createElement('div'); f.setAttribute('role', 'button'); f.tabIndex = 0; f.id = 'k7-fuel';
      f.innerHTML = '<span class="k7-fi">' + ic('receipt') + '</span><span class="k7-ft"><b data-k7-l="Fuel log">Fuel log</b><span data-k7-l="Add your fuel and see what it costs you.">Add your fuel and see what it costs you.</span></span>' + ic('right');
      (st && st.parentNode ? st.parentNode : par).insertBefore(f, st ? st.nextSibling : null);
      var open = function () { var b = q('.profile-btn'); if (b) b.click(); };
      var lastClick = 0;
      f.addEventListener('click', function () { lastClick = Date.now(); open(); });
      /* Enter and Space: the site's etel-a11y.js turns them into a click on pages that load it; where it does not, open here. Never both. */
      f.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault(); var t0 = Date.now();
        setTimeout(function () { if (lastClick < t0) open(); }, 80);
      });
    }
    return true;
  }
  function paint() {
    if (!build()) return;
    var w = $('k7-week'); w.setAttribute('data-state', state); w.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
    var amt = $('k7-amt'), sub = $('k7-sub'), bars = $('k7-bars'), note = $('k7-note'), retry = $('k7-retry');
    retry.hidden = !(state === 'error' || state === 'stale');
    if (!D) { amt.textContent = state === 'loading' ? '...' : '-'; sub.textContent = ''; bars.innerHTML = ''; note.textContent = state === 'loading' ? T('Loading...') : T('Could not load this week.'); }
    else {
      amt.textContent = 'ETB ' + money(D.earned);
      sub.textContent = D.n + ' ' + T(D.n === 1 ? 'delivery' : 'deliveries') + ' \u00b7 ' + T('tips') + ' ETB ' + money(D.tips) + (D.streak != null ? ' \u00b7 ' + D.streak + ' ' + T('day streak') : '');
      var best = 0, names = lang() === 'am' ? AMD : ENDAYS, nd = new Date(), today = nd.getFullYear() + '-' + ('0' + (nd.getMonth() + 1)).slice(-2) + '-' + ('0' + nd.getDate()).slice(-2), html = '', label = [];
      D.days.forEach(function (d) { if (d.e > best) best = d.e; });
      D.days.forEach(function (d, i) {
        var hgt = best > 0 && d.e > 0 ? Math.max(8, Math.round(d.e / best * 100)) : 0;
        html += '<div class="k7-col' + (d.date === today ? ' now' : '') + '"><div class="k7-bw"><i style="height:' + hgt + '%"></i></div><span>' + esc(names[i]) + '</span></div>';
        label.push(names[i] + ' ' + money(d.e));
      });
      bars.innerHTML = html; bars.setAttribute('aria-label', label.join(', '));
      note.textContent = state === 'stale' ? T('Could not load this week.') : (D.n === 0 ? T('No deliveries this week yet.') : '');
    }
    labels();
  }
  function labels() {
    var l = document.querySelectorAll('[data-k7-l]');
    for (var i = 0; i < l.length; i++) { var k = l[i].getAttribute('data-k7-l'), v = T(k); if (l[i].textContent !== v) l[i].textContent = v; }
  }
  function init() {
    document.documentElement.setAttribute('data-k7', '1');
    var tries = 0, wait = setInterval(function () { if (build() || ++tries > 80) { clearInterval(wait); paint(); load(); } }, 250);
    setInterval(function () { build(); if (document.documentElement.getAttribute('data-k1') === 'money' && !document.hidden) load(); labels(); }, 30000);
    new MutationObserver(function () { if (document.documentElement.getAttribute('data-k1') === 'money') load(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-k1'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
