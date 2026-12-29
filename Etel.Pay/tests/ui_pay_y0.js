// ETEL Pay Y0 in a real browser (fake API, no database).  NODE_PATH=/opt/node22/lib/node_modules node Etel.Pay/tests/ui_pay_y0.js [shots-folder]
// ROOT can point at another copy of the repo (to prove the test fails on the old code).
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..', '..'); const SHOTS = process.argv[2];
let pass = 0; const fails = []; const t = (n, c) => { if (c) pass++; else if (!fails.includes(n)) fails.push(n); };
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(d); }); });

(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port + '/Etel.Pay/wallet/';
  const b = await chromium.launch();
  async function open(page, o) {
    const ctx = await b.newContext({ viewport: { width: o.w, height: o.w < 500 ? 844 : 900 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([theme, lang, signedIn]) => {
      if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
      if (signedIn) { localStorage.setItem('ep_token', 'x'); localStorage.setItem('ep_phone', '+251900000000'); }
      localStorage.setItem('etelpay_theme', theme); localStorage.setItem('ep_lang', lang); localStorage.setItem('etel_lang', lang);
    }, [o.theme, o.lang, page !== 'login']);
    await ctx.route('**/api/**', r => {
      let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      const data = { etb: 1234.5, balance_etb: 1234.5, id: 1, phone: '+251900000000', full_name: 'Test User', kyc_status: 'verified', status: 'active', transactions: [], rates: [], chapa: !!o.chapa };
      if (o.failRates && /rates/.test(body.ep_action || '')) return r.fulfill({ status: 500, body: 'x' });
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
    });
    const pg = await ctx.newPage(); await pg.goto(HOST + page + '.html', { waitUntil: 'load' }); await pg.waitForTimeout(1600);
    pg.done = async () => { if (SHOTS) await pg.screenshot({ path: `${SHOTS}/${page}-${o.w}-${o.theme}-${o.lang}.png` }); await ctx.close(); };
    return pg;
  }
  const shown = (pg, sel) => pg.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden'; }, sel);

  for (const w of [390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const id = ` [${w} ${theme} ${lang}]`; const o = { w, theme, lang, failRates: true };
    let pg = await open('wallet', o);
    t('home: no LIVE badge' + id, !(await shown(pg, '#live-dot')));
    t('home: no emoji in the greeting' + id, !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(await pg.textContent('#greet-name')));
    t('home: the title says ETEL Pay' + id, (await pg.title()).startsWith('ETEL Pay'));
    t('home: no floating error-count badge' + id, !(await shown(pg, '#ep-dev-badge')));
    if (w < 1024) {
      t('home: no floating theme button' + id, !(await shown(pg, '#ep-theme-btn')));
      t('home: the AI button does not sit on the bottom menu' + id, await pg.evaluate(() => { const a = document.querySelector('#etelai-bubble'), n = document.querySelector('.ep-nav'); return !a || !n || a.getBoundingClientRect().bottom <= n.getBoundingClientRect().top; }));
    } else t('computer: the theme button is in the side menu, not floating' + id, await shown(pg, '.ed-side #ep-theme-btn'));
    await pg.done();

    for (const page of ['profile', 'login']) {
      pg = await open(page, o);
      const ok = await shown(pg, '#ep-theme-btn');
      t(page + ': the theme button can be seen' + id, ok);
      if (ok) {
        await pg.addStyleTag({ content: '#etel-apps-btn,#etel-help-fab,#etelai-bubble{display:none!important}' });
        await pg.evaluate(() => document.querySelector('#ep-theme-btn').scrollIntoView({ block: 'center' })); await pg.click('#ep-theme-btn');
        const other = theme === 'light' ? 'dark' : 'light';
        const inside = await pg.evaluate(() => { const r = document.querySelector('#ep-theme-pop').getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth + 1; });
        t(page + ': the theme menu fits the screen' + id, inside);
        const reach = await pg.evaluate(() => Array.from(document.querySelectorAll('#ep-theme-pop button')).every(b => { const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && (e === b || b.contains(e)); }));
        t(page + ': every choice in the theme menu can be seen and tapped' + id, reach);
        await pg.click(`#ep-theme-pop [data-theme-set="${other}"]`, { timeout: 3000 }).catch(() => {});
        t(page + ': the theme changes' + id, (await pg.getAttribute('html', 'data-theme')) === other);
      }
      await pg.done();
    }

    pg = await open('topup', o);
    t('top up: Chapa is Coming soon' + id, (await pg.getAttribute('#m-chapa', 'aria-disabled')) === 'true' && await shown(pg, '#chapa-badge'));
    await pg.click('#m-chapa', { force: true });   // a tap on a greyed row still arrives
    t('top up: Chapa cannot be chosen' + id, !(await pg.getAttribute('#m-chapa', 'class')).includes('active'));
    await pg.done();
  }
  const pg = await open('topup', { w: 390, theme: 'light', lang: 'en', chapa: true });
  await pg.click('#m-chapa', { force: true });   // a tap on a greyed row still arrives
  t('top up: when the server says Chapa is live it can be chosen', (await pg.getAttribute('#m-chapa', 'class')).includes('active') && !(await shown(pg, '#chapa-badge')));
  await pg.done();

  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
