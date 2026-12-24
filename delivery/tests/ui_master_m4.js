// Master page M4: earn, About card, Coming next, contact, footer. 390 and 1440, light/dark, EN/AM. Coming-soon names stay secret.
// node delivery/tests/ui_master_m4.js [shotDir]
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..'); const SHOTS = process.argv[2] || '';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); fs.readFile(path.join(ROOT, u), (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(u)] || 'application/octet-stream'); r.end(d); } }); });
const json = d => ({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
const co = (slug, name, status, extra) => Object.assign({ slug, name, status, url: status === 'live' ? 'https://example.test/' + slug : '', tagline: '', description_short: '', dot_color: '#d4af37' }, extra || {});
const LIST = [co('etel-madeya', 'Etel Madeya', 'live'), co('etel-delivery', 'Etel Delivery', 'live'), co('etel-group', 'Etel ID', 'live'), co('luxline', 'Etel Ride', 'live'),
  co('etel-pay', 'Etel Pay', 'coming_soon'), co('zk1', '', 'coming_soon', { mystery: 1, notify_enabled: 1 }), co('zk2', '', 'coming_soon', { mystery: 1 })];
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(w, h, theme, lang, content) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, lg]) => { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', lg); }, [theme, lang]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(u => !u.href.startsWith(HOST), r => r.abort());
    await p.route(/etel-ai-widget|etel-help-fab/, r => r.abort());
    await p.route(/\.php/, r => r.fulfill(json({})));
    await p.route(/list_companies/, r => r.fulfill(json({ companies: LIST })));
    await p.route(/get_site_content/, r => r.fulfill(json({ content: content || {} })));
    await p.goto(HOST + '/EtelGroup/index.html', { waitUntil: 'load' }); await p.waitForTimeout(1800);
    return { p, ctx, errs };
  }
  const probe = () => {
    if (!document.getElementById('earn')) return null;
    const vis = e => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    const $$ = s => [...document.querySelectorAll(s)];
    return { earn: $$('#earn a.eg-wk').filter(vis).length, facts: $$('#about-card .eg-fact b').map(e => e.textContent), founder: vis(document.querySelector('.eg-founder')),
      soon: document.querySelector('#soon ul').textContent.replace(/\s+/g, ' ').trim(), notify: $$('#soon .co-notify-btn').length,
      tg: vis(document.querySelector('#contact .eg-row-tg')), phone: vis(document.querySelector('#contact .eg-row-phone')), dead: $$('.social-btn').filter(vis).filter(a => a.getAttribute('href') === '#').length,
      tall: $$('#earn a, #contact summary, footer a, .eg-apps-all summary, #soon button').filter(vis).filter(e => e.getBoundingClientRect().height < 44).map(e => e.textContent.trim().slice(0, 20)),
      small: $$('#earn *, #about-card *, #soon *, #contact *, footer *').filter(e => vis(e) && e.childElementCount === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 13).map(e => e.textContent.trim().slice(0, 20)),
      over: document.documentElement.scrollWidth - innerWidth, height: document.body.scrollHeight, order: $$('body section').map(s => s.id).slice(0, 6).join() };
  };
  for (const [w, h] of [[390, 844], [1440, 900]]) for (const theme of ['dark', 'light']) for (const lang of ['en', 'am']) {
    const n = w + ' ' + theme + ' ' + lang + ': '; const { p, ctx, errs } = await open(w, h, theme, lang);
    const d = await p.evaluate(probe);
    if (!d) { t(n + 'new sections are there', false); await ctx.close(); continue; }
    t(n + 'new page order', d.order === 'hero,services,earn,about-card,soon,contact', d.order);
    t(n + '4 ways to earn', d.earn === 4);
    t(n + 'numbers from the list: 4 live, 3 coming', d.facts.join() === '4,3', d.facts.join());
    t(n + 'founder hidden until a name is saved', !d.founder);
    t(n + 'coming next: the named one, then + 2 surprises', /Etel Pay/.test(d.soon) && /\+ 2/.test(d.soon), d.soon);
    t(n + 'one Notify me for the surprises', d.notify === 1, String(d.notify));
    t(n + 'no empty Telegram or phone row, no dead social buttons', !d.tg && !d.phone && d.dead === 0);
    t(n + 'touch targets 44px', d.tall.length === 0, d.tall.join('|'));
    t(n + 'no text under 13px', d.small.length === 0, d.small.join('|'));
    const foot = await p.evaluate(() => { const f = document.querySelector('footer'); return [getComputedStyle(f).backgroundColor, getComputedStyle(f.querySelector('.eg-cols h3')).color]; });
    t(n + 'footer is navy with white titles', foot[0] === 'rgb(6, 18, 48)' && foot[1] === 'rgb(255, 255, 255)', foot.join(' '));
    t(n + 'no sideways scroll', d.over <= 0, String(d.over));
    await p.click('#soon .co-notify-btn'); t(n + 'Notify me opens', await p.locator('.eg-notify').count() === 1); await p.keyboard.press('Escape');
    await p.click('#contact summary'); t(n + 'the message form opens', await p.locator('#etel-contact-form').isVisible());
    await p.click('.eg-apps-all summary'); t(n + 'the app list opens', await p.locator('#egap-footer .egap-card').first().isVisible());
    t(n + 'no script errors', errs.length === 0, errs.join('; '));
    console.log(n + 'page ' + d.height + 'px = ' + (d.height / h).toFixed(1) + ' screens (old sections still on it)');
    await ctx.close();
  }
  const x = await open(390, 844, 'dark', 'en', { social_telegram: { en: 'https://t.me/x', am: '' }, contact_phone: { en: '+251 900 000 000', am: '' }, lead1_name: { en: 'Test Name', am: '' } });
  const d = await x.p.evaluate(probe);
  t('saved Telegram, phone and founder name appear', d && d.tg && d.phone && d.founder, JSON.stringify(d && [d.tg, d.phone, d.founder]));
  t('phone row dials the number', d && await x.p.getAttribute('#contact .eg-row-phone', 'href') === 'tel:+251900000000'); await x.ctx.close();
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); if (fails.length) { console.log(fails.join('\n')); process.exit(1); }
})();
