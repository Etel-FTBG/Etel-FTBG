// Master page M3: service tiles from the company list + the one-account block. 390 and 1440, light/dark, EN/AM.
// node delivery/tests/ui_master_m3.js [shotDir]
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..'); const SHOTS = process.argv[2] || '';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); fs.readFile(path.join(ROOT, u), (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(u)] || 'application/octet-stream'); r.end(d); } }); });
const json = d => ({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
const co = (slug, name, status, url) => ({ slug, name, status, url: status === 'live' ? url : '', tagline: 't', description_short: 'd', dot_color: '#d4af37' });
const LIST = st => [co('etel-madeya', 'Etel Madeya', st.madeya || 'live', 'https://example.test/madeya'), co('etel-delivery', 'Etel Delivery', 'live', 'https://example.test/delivery'),
  co('etel-group', 'Etel ID', 'live', 'https://example.test/id'), co('luxline', 'Etel Ride', 'live', 'https://example.test/ride'), co('zk1', '', 'coming_soon', ''), co('zk2', '', 'coming_soon', '')];
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(w, h, theme, lang, list) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, lg]) => { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', lg); }, [theme, lang]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(u => !u.href.startsWith(HOST), r => r.abort());
    await p.route(/etel-ai-widget|etel-help-fab/, r => r.abort());
    await p.route(/\.php/, r => r.fulfill(json({})));
    await p.route(/list_companies/, r => list ? r.fulfill(json({ companies: list })) : r.abort());
    await p.goto(HOST + '/EtelGroup/index.html', { waitUntil: 'load' }); await p.waitForTimeout(1800);
    return { p, ctx, errs };
  }
  const probe = () => {
    const sec = document.querySelector('#services'); const acc = document.querySelector('#account'); if (!acc || !sec) return null;
    const vis = e => e.getClientRects().length > 0;
    return { h2: sec.querySelector('h2').textContent.trim(), tiles: [...sec.querySelectorAll('[data-svc]')].filter(vis).map(a => { const r = a.getBoundingClientRect(); return { k: a.dataset.svc, href: a.getAttribute('href'), w: r.width, h: r.height, x: r.left, y: r.top, bg: getComputedStyle(a).backgroundColor, text: a.textContent.trim(), img: a.querySelector('img') ? a.querySelector('img').getAttribute('src') : '' }; }),
      chips: [...acc.querySelectorAll('.eg-chip')].filter(vis).map(c => c.textContent.trim()), acc: acc.textContent, btn: (r => r.height)(acc.querySelector('a.eg-btn').getBoundingClientRect()), over: document.documentElement.scrollWidth - innerWidth, height: document.body.scrollHeight,
      small: [...sec.querySelectorAll('[data-svc] *, #account *')].filter(e => vis(e) && e.childElementCount === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 13).length, soon: sec.querySelectorAll('#companies-grid-soon .co-card').length };
  };
  for (const [w, h] of [[390, 844], [1440, 900]]) for (const theme of ['dark', 'light']) for (const lang of ['en', 'am']) {
    const n = w + ' ' + theme + ' ' + lang + ': '; const { p, ctx, errs } = await open(w, h, theme, lang, LIST({}));
    const d = await p.evaluate(probe);
    if (!d) { t(n + 'new blocks are there', false); await ctx.close(); continue; }
    t(n + 'heading', lang === 'am' ? /ምን/.test(d.h2) : d.h2 === 'What do you need now?', d.h2);
    t(n + '4 tiles with the list links', d.tiles.map(x => x.k + '=' + x.href).join() === 'ride=https://example.test/ride,food=https://example.test/delivery,package=https://example.test/delivery,gas=https://example.test/madeya', JSON.stringify(d.tiles.map(x => x.href)));
    t(n + 'ride tile is navy with the real Bajaj', d.tiles[0].bg === 'rgb(6, 18, 48)' && /bajaj\.webp/.test(d.tiles[0].img), d.tiles[0].bg);
    t(n + 'tiles are big enough', d.tiles.every(x => x.h >= 100 && x.w >= 140), JSON.stringify(d.tiles.map(x => [x.w, x.h])));
    if (w === 390) t(n + '2 by 2 on a phone', d.tiles.length === 4 && d.tiles[0].y === d.tiles[1].y && d.tiles[2].y > d.tiles[0].y);
    else t(n + 'one row on desktop', d.tiles.length === 4 && d.tiles.every(x => x.y === d.tiles[0].y));
    t(n + 'Etel-ID live, EtelPay coming soon', d.chips.length === 2 && d.chips[0].startsWith('Etel-ID') && d.chips[1].startsWith('EtelPay'), d.chips.join('|'));
    t(n + 'button 44px+', d.btn >= 44);
    t(n + 'coming-soon cards still there', d.soon === 2);
    t(n + 'no text under 13px', d.small === 0, String(d.small));
    t(n + 'no sideways scroll', d.over <= 0, String(d.over));
    t(n + 'no script errors', errs.length === 0, errs.join('; '));
    console.log(n + 'page ' + d.height + 'px = ' + (d.height / h).toFixed(1) + ' screens');
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, 900); }); await p.waitForTimeout(600);
    const bar = await p.evaluate(() => [getComputedStyle(document.getElementById('nav')).backgroundColor, getComputedStyle(document.querySelector('.eg-tile-main > span:not(.eg-go)')).color]);
    t(n + 'top bar stays navy after scrolling', bar[0] === 'rgb(6, 18, 48)', bar[0]);
    t(n + 'ride tile text is readable', bar[1] === 'rgb(201, 208, 224)', bar[1]);
    if (SHOTS && theme === 'dark') { await p.addStyleTag({ content: '*{animation:none!important;transition:none!important}.js-reveal{opacity:1!important;transform:none!important}#nav{visibility:hidden}' }); await p.locator('#services .eg-need').screenshot({ path: path.join(SHOTS, `m3-${w}-${lang}.png`) }); }
    await ctx.close();
  }
  let x = await open(390, 844, 'dark', 'en', LIST({ madeya: 'coming_soon' })); let d = await x.p.evaluate(probe);
  t('a company that is not live has no tile', d && d.tiles.map(y => y.k).join() === 'ride,food,package', d && d.tiles.map(y => y.k).join()); await x.ctx.close();
  x = await open(390, 844, 'dark', 'en', null); d = await x.p.evaluate(probe);
  t('list not reachable: tiles keep their built-in links', d && d.tiles.length === 4 && d.tiles.every(y => y.href.startsWith('/')), d && JSON.stringify(d.tiles.map(y => y.href))); await x.ctx.close();
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); if (fails.length) { console.log(fails.join('\n')); process.exit(1); }
})();
