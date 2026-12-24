// Master page M5: the About page, and the home page height. 390 and 1440, light/dark, EN/AM.
// node delivery/tests/ui_master_m5.js [shotDir]
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..'); const SHOTS = process.argv[2] || '';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); fs.readFile(path.join(ROOT, u), (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(u)] || 'application/octet-stream'); r.end(d); } }); });
const json = d => ({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
const LIST = ['etel-madeya', 'etel-delivery', 'etel-group', 'luxline'].map(s => ({ slug: s, name: s, status: 'live', url: '/x' })).concat([1, 2, 3, 4, 5, 6, 7].map(i => ({ slug: 'z' + i, name: '', status: 'coming_soon', mystery: 1 })));
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(page, w, h, theme, lang, content) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, lg]) => { if (!localStorage.getItem('theme')) localStorage.setItem('theme', th); localStorage.setItem('etel_lang', lg); }, [theme, lang]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); const missing = []; p.on('response', r => { if (r.status() === 404 && r.url().startsWith(HOST)) missing.push(r.url()); });
    await p.route(u => !u.href.startsWith(HOST), r => r.abort());
    await p.route(/etel-ai-widget|etel-help-fab/, r => r.abort());
    await p.route(/\.php/, r => r.fulfill(json({})));
    await p.route(/list_companies/, r => r.fulfill(json({ companies: LIST })));
    await p.route(/get_site_content/, r => r.fulfill(json({ content: content || {} })));
    await p.goto(HOST + '/EtelGroup/' + page, { waitUntil: 'load' }); await p.waitForTimeout(1500);
    return { p, ctx, errs, missing };
  }
  const probe = () => {
    if (!document.getElementById('leadership')) return null;
    const vis = e => !!e && e.getClientRects().length > 0; const $$ = s => [...document.querySelectorAll(s)];
    return { h1: document.querySelector('h1').textContent.trim(), sections: $$('section').map(s => s.id).join(), leads: $$('.ldr-card').filter(vis).length, gov: $$('.ldr-value').length, tl: $$('.tl-item').filter(vis).length,
      tier: document.getElementById('card-tier-display').textContent.trim(), font: getComputedStyle(document.body).fontFamily,
      small: $$('body *').filter(e => vis(e) && e.childElementCount === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 13).map(e => e.textContent.trim().slice(0, 20)),
      tall: $$('a, button').filter(vis).filter(e => e.getBoundingClientRect().height < 44).map(e => e.textContent.trim().slice(0, 20)), over: document.documentElement.scrollWidth - innerWidth };
  };
  for (const [w, h] of [[390, 844], [1440, 900]]) for (const theme of ['dark', 'light']) for (const lang of ['en', 'am']) {
    const n = w + ' ' + theme + ' ' + lang + ': '; const { p, ctx, errs, missing } = await open('about.html', w, h, theme, lang);
    const d = await p.evaluate(probe);
    if (!d) { t(n + 'About page is there', false); await ctx.close(); continue; }
    t(n + 'three sections', d.sections === 'about,leadership,etel-id', d.sections);
    t(n + 'title', lang === 'am' ? /ታሪካችን/.test(d.h1) : d.h1 === 'Our story and leadership', d.h1);
    t(n + 'timeline and governance', d.tl === 5 && d.gov === 4);
    t(n + 'leader cards hidden until a name is saved', d.leads === 0);
    t(n + 'the legend is complete and upright', await p.evaluate(() => /God is with me/.test(document.querySelector('blockquote').textContent) && getComputedStyle(document.querySelector('#leadership h2')).fontStyle === 'normal' && !document.querySelector('em h2, em section, em ul')));
    t(n + 'Outfit font', /Outfit/.test(d.font));
    t(n + 'no text under 13px', d.small.length === 0, d.small.join('|'));
    t(n + 'touch targets 44px', d.tall.length === 0, d.tall.join('|'));
    t(n + 'no sideways scroll', d.over <= 0, String(d.over));
    await p.click('.eid-tier-btn[data-tier="platinum"]');
    t(n + 'card tier changes', /Platinum|ፕላቲኒየም/.test(await p.textContent('#card-tier-display')) && await p.getAttribute('#eid-card-visual', 'data-tier') === 'platinum');
    t(n + 'no script errors, nothing missing', errs.length === 0 && missing.length === 0, errs.concat(missing).join('; '));
    if (SHOTS && theme === 'light') await p.screenshot({ path: path.join(SHOTS, `about-${w}-${lang}.png`), fullPage: true });
    await ctx.close();
  }
  const x = await open('about.html', 390, 844, 'dark', 'en', { lead1_name: { en: 'Test Name', am: '' }, gov1: { en: 'Saved principle', am: '' }, press_body: { en: 'Saved press line', am: '' } });
  t('Admin texts apply on the About page', await x.p.evaluate(() => { const c = document.querySelector('[data-lead="1"]'); return !!c && !c.hidden && c.textContent.includes('Test Name') && document.body.textContent.includes('Saved principle') && document.body.textContent.includes('Saved press line'); }));
  await x.p.click('.eg-lang [data-l="am"]'); t('language button switches', /ታሪካችን/.test(await x.p.textContent('h1'))); await x.ctx.close();
  for (const [w, h] of [[390, 844], [1440, 900]]) {
    const { p, ctx } = await open('index.html', w, h, 'dark', 'en');
    const d = await p.evaluate(() => ({ h: document.body.scrollHeight, link: !!document.querySelector('#about-card a[href="/EtelGroup/about.html"]') }));
    console.log('home ' + w + 'px: ' + d.h + 'px = ' + (d.h / h).toFixed(1) + ' screens');
    if (w === 390) t('home page is about 5 phone screens or less', d.h / h <= 5.6, (d.h / h).toFixed(1));
    t(w + ': home links to About', d.link); await ctx.close();
  }
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); if (fails.length) { console.log(fails.join('\n')); process.exit(1); }
})();
