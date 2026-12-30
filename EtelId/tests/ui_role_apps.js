/* Browser test: Etel-ID Home shows the role apps by role. Run by hand.  BASE=http://localhost:8801 H=/path node EtelId/tests/ui_role_apps.js
 * H holds role-none.html (ordinary member), role-courier.html (roles Courier + Equb), role-admin.html (admin) and role-soon.html (admin, Courier + Agent marked "coming soon"),
 * each made by rendering templates/portal.php with a small WordPress stub (scratch folder, never committed). Light + dark, English + Amharic, 390px + 1440px. */
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', H = process.env.H; let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const CASES = [
  ['role-none', ['Ride', 'Delivery', 'Driver', 'Etel Pay', 'Etel Gebeya', 'Etel Madeya']],
  ['role-courier', ['Ride', 'Delivery', 'Driver', 'Courier', 'Equb', 'Etel Pay', 'Etel Gebeya', 'Etel Madeya']],
  ['role-admin', ['Ride', 'Delivery', 'Driver', 'Courier', 'Service Giver', 'Agent', 'Equb', 'Investor', 'Etel Pay', 'Etel Gebeya', 'Etel Madeya']],
  ['role-soon', ['Ride', 'Delivery', 'Driver', 'Courier', 'Service Giver', 'Agent', 'Equb', 'Investor', 'Etel Pay', 'Etel Gebeya', 'Etel Madeya']],
];
const AM = { Courier: '\u12a0\u1235\u1228\u12ab\u1262', Equb: '\u12a5\u1241\u1265', 'Service Giver': '\u12a0\u1308\u120d\u130d\u120e\u1275 \u1230\u132a', Agent: '\u12c8\u12aa\u120d', Investor: '\u1263\u1208\u1200\u1265\u1275' };
(async () => {
  const b = await chromium.launch();
  for (const [file, want] of CASES) for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = `${file} ${vn} ${theme} ${lang}: `;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
    await p.route('**/__p.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(H + '/' + file + '.html', 'utf8') }));
    await p.route('**/admin-ajax.php', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true,"data":{}}' }));
    await p.goto(BASE + '/__p.html'); await p.waitForTimeout(900);
    const d = await p.evaluate(() => {
      const row = document.querySelector('.eid-home-apps-row'); const tiles = [...row.querySelectorAll('.eid-app')];
      return { names: tiles.map(a => a.querySelector('span').getAttribute('data-orig') || a.querySelector('span').textContent.trim()), texts: tiles.map(a => a.querySelector('span').textContent.trim()),
        soon: tiles.map(a => a.classList.contains('eid-app-soon')), href: tiles.map(a => a.getAttribute('href')), imgs: tiles.map(a => { const i = a.querySelector('img'); return i.complete && i.naturalWidth > 0; }),
        h: tiles.map(a => Math.round(a.getBoundingClientRect().height)), w: tiles.map(a => Math.round(a.getBoundingClientRect().width)), fs: tiles.map(a => parseFloat(getComputedStyle(a.querySelector('span')).fontSize)),
        ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, rowScroll: row.scrollWidth > row.clientWidth };
    });
    if (lang === 'en') {
      t(d.texts.join('|') === want.join('|'), tag + 'tiles are exactly ' + want.join(', ') + ' (got ' + d.texts.join(', ') + ')');
      t(d.imgs.every(Boolean), tag + 'every app picture loads');
    } else {
      const am = want.filter(x => AM[x]).every(x => d.texts.indexOf(AM[x]) >= 0);
      t(d.texts.length === want.length && am, tag + 'same tiles, role app names in Amharic (' + d.texts.join(', ') + ')');
    }
    t(d.h.every(x => x >= 44) && d.fs.every(x => x >= 13), tag + 'tiles are 44px+ high and the names 13px+');
    t(!d.ox, tag + 'no sideways scroll of the page' + (d.rowScroll ? ' (the app row scrolls by itself)' : ''));
    if (file === 'role-admin' && lang === 'en') t(['Courier', 'Service Giver', 'Agent', 'Equb', 'Investor'].every(n => d.href[d.texts.indexOf(n)] && /^https:\/\/ethelmarket\.com\/delivery\//.test(d.href[d.texts.indexOf(n)])), tag + 'each role app opens its own page of the Delivery site (' + d.href.slice(3, 8).join(' ') + ')');
    if (file === 'role-soon' && lang === 'en') t(d.soon[d.texts.indexOf('Courier')] && d.soon[d.texts.indexOf('Agent')] && !d.soon[d.texts.indexOf('Equb')], tag + 'Courier and Agent are dimmed as Soon, Equb is live');
    t(errs.length === 0, tag + 'no script error ' + JSON.stringify(errs));
    await ctx.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
