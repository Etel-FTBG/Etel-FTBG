// Master page: the small bottom join card. 390 and 1440, light/dark, EN/AM.
// node delivery/tests/ui_master_join.js [shotDir]
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..'); const SHOTS = process.argv[2] || '';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); fs.readFile(path.join(ROOT, u), (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(u)] || 'application/octet-stream'); r.end(d); } }); });
const json = d => ({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
const LIST = ['etel-madeya', 'etel-delivery', 'etel-group', 'luxline'].map(s => ({ slug: s, name: s, status: 'live', url: '/x' })).concat([1, 2, 3, 4, 5, 6, 7].map(i => ({ slug: 'z' + i, name: '', status: 'coming_soon', mystery: 1 })));
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(w, h, theme, lang, extra) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, lg, ex]) => { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', lg); for (const k in ex) if (!sessionStorage.getItem('seeded')) localStorage.setItem(k, ex[k]); sessionStorage.setItem('seeded', '1'); }, [theme, lang, extra || {}]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(u => !u.href.startsWith(HOST), r => r.abort());
    await p.route(/\.php/, r => r.fulfill(json({})));
    await p.route(/list_companies/, r => r.fulfill(json({ companies: LIST })));
    await p.goto(HOST + '/EtelGroup/index.html', { waitUntil: 'load' }); await p.waitForTimeout(1200);
    return { p, ctx, errs };
  }
  const shown = p => p.evaluate(() => { const c = document.getElementById('eg-join'); return !!c && c.getClientRects().length > 0; });
  const scroll = async (p, y) => { await p.evaluate(v => window.scrollTo({ top: v, behavior: 'instant' }), y); await p.waitForTimeout(500); };
  for (const [w, h] of [[390, 844], [1440, 900]]) for (const theme of ['dark', 'light']) for (const lang of ['en', 'am']) {
    const n = w + ' ' + theme + ' ' + lang + ': '; const { p, ctx, errs } = await open(w, h, theme, lang);
    t(n + 'not shown at first opening', !(await shown(p)));
    await scroll(p, 400);
    if (!(await shown(p))) { t(n + 'shown after a scroll', false); await ctx.close(); continue; }
    t(n + 'shown after a scroll', true);
    const d = await p.evaluate(() => { const c = document.getElementById('eg-join'), r = c.getBoundingClientRect(); const top = s => { const e = document.querySelector(s); if (!e) return false; const q = e.getBoundingClientRect(); const x = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2); return !!x && (e === x || e.contains(x)); };
      return { text: c.innerText, h: r.height, w: r.width, left: r.left, right: r.right, bottom: r.bottom, links: [...c.querySelectorAll('a')].map(a => a.getAttribute('href')), tall: [...c.querySelectorAll('a,button')].every(e => e.getBoundingClientRect().height >= 44), clickable: top('#eg-join .eg-join-go') && top('#eg-join .eg-join-x') && top('#eg-join .eg-join-in a'), over: document.documentElement.scrollWidth - innerWidth }; });
    t(n + 'right words', lang === 'am' ? /ይግቡ/.test(d.text) && /ይፍጠሩ/.test(d.text) : /Create your Etel-ID/.test(d.text) && /Log in/.test(d.text), d.text);
    t(n + 'apply and portal links', d.links.join() === '/EtelId/etel-id/apply/,/EtelId/etel-id/portal/', d.links.join());
    t(n + 'small and inside the screen', d.h < h * 0.4 && d.left >= 0 && d.right <= w && d.bottom <= h && (w < 1000 || d.w <= 400), JSON.stringify(d));
    t(n + 'touch targets, nothing on top of it', d.tall && d.clickable);
    t(n + 'no sideways scroll, no script errors', d.over <= 0 && errs.length === 0, errs.join(';'));
    if (SHOTS && theme === 'light') await p.screenshot({ path: path.join(SHOTS, `join-${w}-${lang}.png`) });
    await p.click('#eg-join .eg-join-x'); t(n + 'close works', !(await shown(p)));
    await scroll(p, 900); t(n + 'stays closed', !(await shown(p)));
    await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(800); await scroll(p, 500); t(n + 'stays closed after reload', !(await shown(p)));
    await ctx.close();
  }
  const day = 864e5;
  for (const [name, extra, want] of [['a logged-in member does not see it', { etel_sso: '{"token":"x"}' }, false], ['closed 6 days ago: hidden', { eg_join_closed: String(Date.now() - 6 * day) }, false], ['closed 8 days ago: back', { eg_join_closed: String(Date.now() - 8 * day) }, true]]) {
    const { p, ctx } = await open(390, 844, 'light', 'en', extra); await scroll(p, 400); t(name, (await shown(p)) === want); await ctx.close();
  }
  { const { p, ctx } = await open(390, 844, 'light', 'en'); await scroll(p, 400); await p.keyboard.press('Escape'); t('Escape closes', !(await shown(p))); await ctx.close(); }
  { const { p, ctx } = await open(390, 844, 'light', 'en'); await scroll(p, 400); await p.click('#hamburger'); await p.waitForTimeout(600); t('not on top of the open menu', await p.evaluate(() => { const x = document.elementFromPoint(195, 800); return !x || !x.closest('#eg-join'); })); await ctx.close(); }
  { const { p, ctx } = await open(390, 844, 'light', 'en'); await scroll(p, 400); await p.evaluate(() => { document.querySelector('.eg-msg').open = true; document.querySelector('#etel-contact-form input').focus(); }); await p.waitForTimeout(300); t('hides while the visitor types', !(await shown(p))); await ctx.close(); }
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); if (fails.length) { console.log(fails.join('\n')); process.exit(1); }
})();
