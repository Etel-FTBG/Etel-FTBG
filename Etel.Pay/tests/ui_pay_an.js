// ETEL Pay Analytics: periods, totals, days, admin view. Fake API, sample data.
// NODE_PATH=/opt/node22/lib/node_modules node Etel.Pay/tests/ui_pay_an.js [shots-folder]     ROOT=<other copy> proves it fails on old code.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..', '..'); const SHOTS = process.argv[2];
let pass = 0; const fails = []; const t = (n, c) => { if (c) pass++; else if (!fails.includes(n)) fails.push(n); };
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); if (/\/wallet\/[a-z-]+$/.test(p)) p += '.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(d); }); });
const DAYS = [{ d: '2026-12-27', type: 'send', vol: '100' }, { d: '2026-12-28', type: 'send', vol: '40' }, { d: '2026-12-28', type: 'payment', vol: '10' }];
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const W = HOST + '/Etel.Pay/wallet/';
  const b = await chromium.launch();
  async function open(o) {
    const ctx = await b.newContext({ viewport: { width: o.w || 390, height: (o.w || 390) < 500 ? 844 : 900 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([theme, lang]) => { localStorage.setItem('ep_token', 'x'); localStorage.setItem('ep_phone', '+251911223344'); localStorage.setItem('etelpay_theme', theme); localStorage.setItem('ep_lang', lang); localStorage.setItem('etel_lang', lang); }, [o.theme || 'light', o.lang || 'en']);
    const calls = [], outside = [];
    await ctx.route('**/*', r => { const u = r.request().url(); if (u.startsWith(HOST)) return r.continue(); outside.push(u); return r.abort(); });
    await ctx.route(/v2_verify\.php/, r => {
      if (r.request().method() !== 'POST') return r.fulfill({ contentType: 'application/json', body: '{"nonce":"n"}' });
      let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      calls.push(body); const a = body.ep_action;
      const ok = data => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
      if (a === 'etel_pay_get_balance') return ok({ etb: 10, is_admin: !!o.admin });
      if (o.down) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' });
      if (a === 'ep_my_analytics') return ok({ period: body.period, sent: { amount: body.period === '7d' ? 150 : 900, count: 3 }, received: { amount: 500, count: 2 }, daily: o.empty ? [] : DAYS });
      if (a === 'ep_analytics') return ok({ period: body.period, users: { total: 12, new_in_period: 2, kyc_verified: 5 }, transactions: { count: 40, volume_etb: 5000, by_type: [{ type: 'send<i>', cnt: 30, vol: '4000' }] }, daily: [{ d: '2026-12-28', cnt: 3, vol: '75' }], total_wallet_balance_etb: 9000 });
      ok({});
    });
    const pg = await ctx.newPage(); const errors = []; pg.on('pageerror', e => errors.push(e.message));
    await pg.goto(W + 'analytics.html', { waitUntil: 'load' }); await pg.waitForTimeout(1200);
    return { pg, ctx, calls, outside, errors };
  }
  const click = async (pg, s) => { try { await pg.click(s, { timeout: 2000 }); return true; } catch (e) { return false; } };
  const text = async (pg, s) => (await pg.locator(s).count()) ? (await pg.locator(s).first().textContent({ timeout: 2000 })).replace(/\s+/g, ' ').trim() : '';
  const vis = async (pg, s) => (await pg.locator(s).count()) > 0 && pg.locator(s).first().isVisible();
  for (const w of [390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const id = ` [${w} ${theme} ${lang}]`;
    const o = await open({ w, theme, lang }); const pg = o.pg;
    t('money out and in with counts' + id, /900\.00/.test(await text(pg, '#an-totals')) && /500\.00/.test(await text(pg, '#an-totals')));
    t('one row per day, newest first, the two kinds added together' + id, (await pg.locator('#an-days .day-row').count()) === 2 && /50\.00/.test(await text(pg, '#an-days .day-row')));
    t('no script error, nothing from other sites, no sideways scroll, nothing under 13px' + id, o.errors.length === 0 && o.outside.length === 0 && await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && Array.from(document.querySelectorAll('.send *')).filter(e => e.childElementCount === 0 && e.textContent.trim() && e.getBoundingClientRect().width && !e.closest('#etel-lang-btn')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13)));
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/analytics-${w}-${theme}-${lang}.png` });
    await o.ctx.close();
  }
  let o = await open({}); let pg = o.pg;
  await click(pg, '#p-7d'); await pg.waitForTimeout(500);
  t('7 days asks the server for 7 days', o.calls.some(c => c.ep_action === 'ep_my_analytics' && c.period === '7d') && /150\.00/.test(await text(pg, '#an-totals'))); await o.ctx.close();
  o = await open({ admin: true }); t('admin: all wallets, types as plain text', /12/.test(await text(o.pg, '#an-totals')) && /9,000\.00/.test(await text(o.pg, '#an-totals')) && /send<i>/.test(await text(o.pg, '#an-types'))); if (SHOTS) await o.pg.screenshot({ path: `${SHOTS}/admin.png` }); await o.ctx.close();
  o = await open({ empty: true }); t('no days yet: says so', await vis(o.pg, '#an-days .empty')); await o.ctx.close();
  o = await open({ down: true }); t('server down: error with Try again, no numbers', await vis(o.pg, '#load-err') && !/\d/.test(await text(o.pg, '#an-totals'))); await o.ctx.close();
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
