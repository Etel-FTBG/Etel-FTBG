// Master page M2: the hero. Real page and files, fake API. 390px phone and 1440px desktop, light and dark, EN and AM.
// node delivery/tests/ui_master_m2.js [shotDir]
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..'); const SHOTS = process.argv[2] || '';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); if (u.startsWith('/delivery/apk/')) { r.setHeader('content-length', 1000); return r.end(q.method === 'HEAD' ? undefined : Buffer.alloc(1000)); } fs.readFile(path.join(ROOT, u), (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(u)] || 'application/octet-stream'); r.end(d); } }); });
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
    await p.route(/list_companies/, r => r.fulfill(json({ companies: [] })));
    await p.route(/get_site_content/, r => r.fulfill(json({ content: content || {} })));
    await p.goto(HOST + '/EtelGroup/index.html', { waitUntil: 'load' }); await p.waitForTimeout(1800);
    return { p, ctx, errs };
  }
  for (const [w, h] of [[390, 844], [1440, 900]]) for (const theme of ['dark', 'light']) for (const lang of ['en', 'am']) {
    const n = w + ' ' + theme + ' ' + lang + ': '; const { p, ctx, errs } = await open(w, h, theme, lang);
    const d = await p.evaluate(() => {
      const $ = s => document.querySelector(s), box = e => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height, r: r.right, b: r.bottom + scrollY }; };
      const hero = $('#hero'); if (!hero || !$('.eg-coin')) return null;
      const coin = $('.eg-coin'), gold = [...hero.querySelectorAll('.eg-btn-gold')], line = hero.querySelector('.eg-btn-line'), h1 = hero.querySelector('h1'), em = h1.querySelector('.accent'), c = box(coin);
      const top = document.elementFromPoint(c.x + c.w / 2, c.y + c.h - 12 - scrollY), mid = document.elementFromPoint(c.x + c.w / 2, c.y + c.h / 2 - scrollY);
      return { coins: [...hero.querySelectorAll('img')].filter(i => i.src.includes('etel-group-master')).length, coin: c, h1: box(h1), h1Text: h1.textContent.trim(), em: getComputedStyle(em).color, emBg: getComputedStyle(em).backgroundImage,
        bg: getComputedStyle(hero).backgroundColor, gold: gold.map(g => ({ bg: getComputedStyle(g).backgroundColor, ...box(g) })), line: box(line), href: gold[0].getAttribute('href'),
        trust: [...hero.querySelectorAll('.eg-trust-item')].map(e => e.textContent.trim()), phones: [...hero.querySelectorAll('.eg-phone')].map(e => ({ ...box(e), loaded: e.querySelector('img').naturalWidth > 0, tilt: getComputedStyle(e).transform !== 'none' })),
        coinClear: (top === coin || top === null) && mid === coin, over: document.documentElement.scrollWidth - innerWidth, height: document.body.scrollHeight, heroH: box(hero).h, strip: !!document.getElementById('egap-hero') };
    });
    if (!d) { t(n + 'new hero is there', false); await ctx.close(); continue; }
    t(n + 'one coin in the hero', d.coins === 1);
    t(n + 'headline', lang === 'am' ? d.h1Text.includes('በአንድ መተግበሪያ') : d.h1Text === 'Everything you need in Hawassa, in one app.', d.h1Text);
    t(n + 'gold words, no gradient', d.em === 'rgb(246, 194, 43)' && d.emBg === 'none', d.em + ' ' + d.emBg);
    t(n + 'hero is navy', d.bg === 'rgb(6, 18, 48)', d.bg);
    t(n + 'one gold button, 44px+, downloads the ETEL app', d.gold.length === 1 && d.gold[0].bg === 'rgb(246, 194, 43)' && d.gold[0].h >= 44 && d.href === '/delivery/apk/%E1%8A%A2E_Etel.apk', JSON.stringify(d.gold));
    t(n + 'open in browser button 44px+', d.line && d.line.h >= 44);
    t(n + '4 trust points', d.trust.length === 4 && d.trust.every(Boolean), d.trust.join('|'));
    t(n + 'two tilted app pictures', d.phones.length === 2 && d.phones.every(x => x.tilt), JSON.stringify(d.phones));
    t(n + 'coin face fully visible', d.coinClear);
    if (w === 390) t(n + 'phone: coin above the headline, small enough', d.coin.b <= d.h1.y && d.coin.w >= 150 && d.coin.w <= 200, JSON.stringify([d.coin, d.h1]));
    else t(n + 'desktop: big coin on the right, phones below it', d.coin.x > d.h1.r && d.coin.w >= 340 && d.phones.every(x => x.y >= d.coin.b - 1), JSON.stringify([d.coin, d.h1.r, d.phones.map(x => x.y)]));
    t(n + 'old app chips gone', !d.strip);
    t(n + 'no sideways scroll', d.over <= 0, String(d.over));
    t(n + 'no script errors', errs.length === 0, errs.join('; '));
    console.log(n + 'hero ' + Math.round(d.heroH) + 'px, page ' + d.height + 'px = ' + (d.height / h).toFixed(1) + ' screens');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `hero-${w}-${theme}-${lang}.png`), fullPage: false });
    if (SHOTS && theme === 'dark') await p.locator('#hero').screenshot({ path: path.join(SHOTS, `full-${w}-${lang}.png`) });
    await ctx.close();
  }
  const { p, ctx } = await open(390, 844, 'dark', 'en', { hero_h1_a: { en: 'All of Hawassa in', am: '' }, hero_h1_b: { en: 'one place.', am: '' }, hero_eyebrow: { en: 'Open now', am: '' } });
  const s = await p.evaluate(() => ({ h: document.querySelector('#hero h1').textContent.trim(), a: (document.querySelector('#hero h1 .accent') || {}).textContent, e: document.querySelector('[data-sc="hero_eyebrow"]').textContent.trim() }));
  t('Admin headline and small line still apply', s.h === 'All of Hawassa in one place.' && s.a === 'one place.' && s.e === 'Open now', JSON.stringify(s));
  await ctx.close(); await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); if (fails.length) { console.log(fails.join('\n')); process.exit(1); }
})();
