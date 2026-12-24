// Master page M0: counts come from the company list, no invented bars/places, leader cards only with a saved name.
// Real page and files, fake API. 390px phone and 1440px desktop, light and dark, EN and AM.   node delivery/tests/ui_master_m0.js [shotDir]
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..'); const SHOTS = process.argv[2] || '';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); fs.readFile(path.join(ROOT, u), (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(u)] || 'application/octet-stream'); r.end(d); } }); });
const co = (i, name, status) => ({ slug: 's' + i, name: status === 'live' ? name : '', tagline: 'Tagline', tagline_am: 'AM', description_short: 'Line.', url: status === 'live' ? 'https://example.com/' + i : '', icon_key: 'generic', dot_color: '#C8922A', tags: 'One', status, logo_path: null, launch_text: '', notify_enabled: 0 });
const LIST = ['Etel Madeya', 'Etel Delivery', 'Etel ID', 'Etel Ride'].map((n, i) => co(i, n, 'live')).concat([4, 5, 6, 7, 8, 9, 10].map(i => co(i, '', 'coming_soon')));
const json = d => ({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(w, h, theme, lang, content) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, lg]) => { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', lg); }, [theme, lang]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(u => !u.href.startsWith(HOST), r => r.abort());
    await p.route(/etel-ai-widget|etel-help-fab/, r => r.abort());
    await p.route(/\.php/, r => r.fulfill(json({})));
    await p.route(/action=list_companies/, r => r.fulfill(json({ companies: LIST, notify_bot: '' })));
    await p.route(/action=member_count/, r => r.fulfill(json({ count: 4 })));
    await p.route(/action=get_site_content/, r => r.fulfill(json({ content: content || {} })));
    await p.goto(HOST + '/EtelGroup/index.html', { waitUntil: 'load' }); await p.waitForTimeout(1200);
    await p.evaluate(th => document.documentElement.setAttribute('data-theme', th), theme);
    for (let y = 0; y < 40000; y += h) { await p.evaluate(v => window.scrollTo({ top: v, behavior: 'instant' }), y); await p.waitForTimeout(40); if (y > await p.evaluate(() => document.body.scrollHeight)) break; }
    await p.waitForTimeout(3000);
    return { p, ctx, errs };
  }
  for (const [w, h] of [[390, 844], [1440, 900]]) for (const theme of ['dark', 'light']) for (const lang of ['en', 'am']) {
    const n = w + ' ' + theme + ' ' + lang + ': '; const { p, ctx, errs } = await open(w, h, theme, lang);
    const d = await p.evaluate(() => ({ text: document.body.innerText, total: [...document.querySelectorAll('[data-co-count="soon"]')].map(e => e.textContent), live: [...document.querySelectorAll('[data-co-count="live"]')].map(e => e.textContent), bars: document.querySelectorAll('.bar-item').length, leaders: [...document.querySelectorAll('.ldr-card')].filter(e => e.offsetParent).length, over: document.documentElement.scrollWidth - innerWidth, height: document.body.scrollHeight }));
    t(n + 'coming count comes from the list', d.total.length > 0 && d.total.every(x => x === String(LIST.filter(c => c.status !== 'live').length)), JSON.stringify(d.total));
    t(n + 'live count is 4 from the list', d.live.length > 0 && d.live.every(x => x === '4'), JSON.stringify(d.live));
    t(n + 'no typed counts or claims', !/\b(eight|six)\b|3 Active|ስምንት|ስድስት|most ambitious|Africa-Scale|Serving Africa|ትልቁ ኩባንያ/i.test(d.text), (d.text.match(/.{0,30}(\beight\b|\bsix\b|3 Active|ስምንት|ስድስት|ambitious|Africa).{0,20}/i) || [])[0]);
    t(n + 'no other cities', !/Addis Ababa|Dire Dawa|Bahir Dar|Mekelle|Jimma|East Africa/i.test(d.text));
    t(n + 'no progress bars', d.bars === 0, String(d.bars));
    t(n + 'no empty leader cards', d.leaders === 0 && !/Profile coming soon/i.test(d.text), String(d.leaders));
    t(n + 'no sideways scroll', d.over <= 0, String(d.over));
    t(n + 'no script errors', errs.length === 0, errs.join('; '));
    console.log(n + 'page height ' + d.height + 'px = ' + (d.height / h).toFixed(1) + ' screens');
    if (SHOTS && theme === 'dark') await p.screenshot({ path: path.join(SHOTS, w + '-' + lang + '.png'), fullPage: true });
    await ctx.close();
  }
  const { p, ctx } = await open(390, 844, 'dark', 'en', { lead1_name: { en: 'Test Person', am: '' } });
  await p.goto(HOST + '/EtelGroup/about.html', { waitUntil: 'load' }); await p.waitForTimeout(1200);   // M5: the leader cards are on the About page
  const lead = await p.evaluate(() => [...document.querySelectorAll('.ldr-card')].filter(e => e.offsetParent).map(e => e.querySelector('.ldr-name').textContent));
  t('a saved leader name shows that one card', lead.length === 1 && lead[0] === 'Test Person', JSON.stringify(lead));
  await ctx.close(); await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); if (fails.length) { console.log(fails.join('\n')); process.exit(1); }
})();
