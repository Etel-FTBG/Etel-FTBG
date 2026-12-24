// Master page M1: own fonts, no text under 13px, navy top bar. Real page and files, fake API.
// 390px phone and 1440px desktop, light and dark, EN and AM.   node delivery/tests/ui_master_m1.js [shotDir]
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..'); const SHOTS = process.argv[2] || '';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); fs.readFile(path.join(ROOT, u), (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(u)] || 'application/octet-stream'); r.end(d); } }); });
const names = ['Etel Madeya', 'Etel Delivery', 'Etel ID', 'Etel Ride'];
const LIST = Array.from({ length: 11 }, (_, i) => ({ slug: 's' + i, name: names[i] || '', tagline: 'Tagline', url: i < 4 ? 'https://example.com/' : '', icon_key: 'generic', dot_color: '#C8922A', tags: 'One', status: i < 4 ? 'live' : 'coming_soon', description_short: 'Line.', launch_text: '', notify_enabled: 0 }));
const json = d => ({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const [w, h] of [[390, 844], [1440, 900]]) for (const theme of ['dark', 'light']) for (const lang of ['en', 'am']) {
    const n = w + ' ' + theme + ' ' + lang + ': ';
    const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, lg]) => { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', lg); }, [theme, lang]);
    const p = await ctx.newPage(); const errs = [], google = []; p.on('pageerror', e => errs.push(e.message));
    p.on('request', r => { if (/fonts\.(googleapis|gstatic)/.test(r.url())) google.push(r.url()); });
    await p.route(u => !u.href.startsWith(HOST), r => r.abort());
    await p.route(/etel-ai-widget|etel-help-fab/, r => r.abort());
    await p.route(/\.php/, r => r.fulfill(json({})));
    await p.route(/list_companies/, r => r.fulfill(json({ companies: LIST, notify_bot: '' })));
    await p.route(/member_count/, r => r.fulfill(json({ count: 4 })));
    await p.goto(HOST + '/EtelGroup/index.html', { waitUntil: 'load' }); await p.waitForTimeout(2200);
    const d = await p.evaluate(() => {
      const small = [], fonts = new Set();
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let x; (x = walk.nextNode());) {
        const el = x.parentElement; if (!x.textContent.trim() || /SCRIPT|STYLE|NOSCRIPT/.test(el.tagName) || el.closest('#etel-lang-sheet')) continue;
        const cs = getComputedStyle(el); if (!el.getClientRects().length || cs.visibility === 'hidden') continue;
        if (parseFloat(cs.fontSize) < 13) small.push((el.className || el.tagName) + ' ' + cs.fontSize + ' "' + x.textContent.trim().slice(0, 20) + '"');
        fonts.add(cs.fontFamily.split(',')[0].replace(/"/g, ''));
      }
      const vis = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
      const nav = document.getElementById('nav'), get = document.getElementById('egap-nav-btn'), ham = document.getElementById('hamburger'), lg = document.querySelector('#nav #etel-lang-btn');
      const sz = e => e ? Math.round(Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height)) : 0;
      return { small: small.slice(0, 12), nsmall: small.length, fonts: [...fonts], bg: getComputedStyle(nav).backgroundColor, navH: nav.getBoundingClientRect().height,
        links: [...document.querySelectorAll('#nav .nav-links a')].filter(vis).map(a => a.textContent.trim()), get: vis(get), getBg: get && getComputedStyle(get).backgroundColor, ham: vis(ham), hamSz: sz(ham), lang: vis(lg), langSz: sz(lg), getSz: sz(get),
        right: Math.max(...[lg, get, ham].filter(vis).map(e => e.getBoundingClientRect().right)), over: document.documentElement.scrollWidth - innerWidth, height: document.body.scrollHeight,
        loaded: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '')) };
    });
    t(n + 'no visible text under 13px', d.nsmall === 0, d.nsmall + ': ' + d.small.join(' | '));
    t(n + 'only Outfit or Noto Sans Ethiopic', d.fonts.every(f => f === 'Outfit' || f === 'Noto Sans Ethiopic'), d.fonts.join(', '));
    t(n + 'own font files load', d.loaded.includes('Outfit') && d.loaded.includes('Noto Sans Ethiopic'), [...new Set(d.loaded)].join(', '));
    t(n + 'no Google Fonts request', google.length === 0, google[0]);
    t(n + 'top bar is navy, 64px', d.bg === 'rgb(6, 18, 48)' && d.navH === 64, d.bg + ' ' + d.navH);
    t(n + 'language button is in the bar, 44px', d.lang && d.langSz >= 44, d.lang + ' ' + d.langSz);
    t(n + 'nothing in the bar is cut off', d.right <= w, String(d.right));
    if (w === 390) t(n + 'phone bar: language + menu only', !d.links.length && !d.get && d.ham && d.hamSz >= 44, JSON.stringify([d.links, d.get, d.ham, d.hamSz]));
    else {
      t(n + 'five links', d.links.length === 5 && (lang === 'am' ? d.links[0] === 'አገልግሎቶች' : d.links.join('|') === 'Services|Etel-ID|Work with us|About|Contact'), d.links.join('|'));
      t(n + 'gold "Get the app", 44px, no menu button', d.get && d.getBg === 'rgb(246, 194, 43)' && d.getSz >= 44 && !d.ham, JSON.stringify([d.get, d.getBg, d.getSz, d.ham]));
    }
    t(n + 'no sideways scroll', d.over <= 0, String(d.over));
    console.log(n + 'page height ' + d.height + 'px = ' + (d.height / h).toFixed(1) + ' screens');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, w + '-' + theme + '-' + lang + '.png') });
    if (w === 390) {
      await p.click('#hamburger'); await p.waitForTimeout(700);
      const m = await p.evaluate(() => [...document.querySelectorAll('#mobile-menu .mob-nav-link')].map(a => a.getAttribute('href')));
      t(n + 'menu has the five links', m.join(' ') === '#services #account #contact #about-card #contact', m.join(' '));
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, w + '-' + theme + '-' + lang + '-menu.png') });
    } else {
      await p.click('#egap-nav-btn'); await p.waitForTimeout(500);
      t(n + '"Get the app" opens the app list', await p.evaluate(() => document.getElementById('egap-panel').classList.contains('open')));
    }
    t(n + 'no script errors', errs.length === 0, errs.join('; '));
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); if (fails.length) { console.log(fails.join('\n')); process.exit(1); }
})();
