// ETEL Pay Y8: the wallet on a computer (side menu, two columns, theme button), phones unchanged. Fake API.
// NODE_PATH=/opt/node22/lib/node_modules node Etel.Pay/tests/ui_pay_y8.js [shots-folder]     ROOT=<other copy> proves it fails on old code.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..', '..'); const SHOTS = process.argv[2];
let pass = 0; const fails = []; const t = (n, c) => { if (c) pass++; else if (!fails.includes(n)) fails.push(n); };
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); if (/\/wallet\/[a-z-]+$/.test(p)) p += '.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(d); }); });
const today = new Date().toISOString().slice(0, 10);
const TX = [{ tx_ref: 'R1', type: 'receive', amount: '500', currency: 'ETB', status: 'completed', sender_ep_id: 2, sender_name: 'Abel M.', sender_phone: '+251911000002', created_at: today + ' 10:20:00' }];
// two boxes are side by side
const SIDE = { wallet: ['.cols > .col >> nth=0', '.cols > .col >> nth=1'], send: ['.to-row', '#pad'], topup: ['#amt-box, .amt', '#ways'], qr: ['.qr-card', '.link-row'], 'pay-links': ['#new-btn', '#links-list'], history: ['.sums', '#list'], safety: ['.lim-card', '#pin-row'] };
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const W = HOST + '/Etel.Pay/wallet/';
  const b = await chromium.launch();
  async function open(o) {
    const ctx = await b.newContext({ viewport: { width: o.w, height: o.w < 500 ? 844 : 900 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([theme, lang]) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
      localStorage.setItem('ep_token', 'x'); localStorage.setItem('ep_phone', '+251911223344'); localStorage.setItem('etelpay_theme', theme); localStorage.setItem('ep_lang', lang); localStorage.setItem('etel_lang', lang); }, [o.theme || 'light', o.lang || 'en']);
    const calls = [], outside = [];
    await ctx.route('**/*', r => { const u = r.request().url(); if (u.startsWith(HOST)) return r.continue(); outside.push(u); return r.abort(); });
    await ctx.route(/v2_verify\.php/, r => {
      if (r.request().method() !== 'POST') return r.fulfill({ contentType: 'application/json', body: '{"nonce":"n"}' });
      let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      calls.push(body); const a = body.ep_action;
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { etb: 2450, balance_etb: 2450, phone: '+251911223344', full_name: 'Hana Bekele', name: 'Sara T.', kyc_status: 'verified', has_pin: true, level: 2, daily_limit: 1000, sent_today: 470, tx_ref: 'T1', amount: 25,
        transactions: a === 'etel_pay_get_history' ? TX : [], links: [], requests: [], accounts: {}, token: 'abc', qr_data: 'etel-pay://pay?token=abc' } }) });
    });
    const pg = await ctx.newPage(); const errors = []; pg.on('pageerror', e => errors.push(e.message));
    await pg.goto(W + o.page, { waitUntil: 'load' }); await pg.waitForTimeout(1200);
    return { pg, ctx, calls, outside, errors };
  }
  const box = async (pg, s) => { try { return await pg.locator(s).first().boundingBox({ timeout: 2000 }); } catch (e) { return null; } };
  const click = async (pg, s) => { try { await pg.click(s, { timeout: 2000 }); return true; } catch (e) { return false; } };
  const vis = async (pg, s) => (await pg.locator(s).count()) > 0 && pg.locator(s).first().isVisible();
  const clean = async (o, id) => t('no script error, nothing from other sites, no sideways scroll, nothing under 13px' + id, o.errors.length === 0 && o.outside.length === 0 && await o.pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && Array.from(document.querySelectorAll('.ed-side *, .send *, .home *')).filter(e => e.childElementCount === 0 && e.textContent.trim() && e.getBoundingClientRect().width && !e.closest('#etel-lang-btn')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13)));

  for (const page of Object.keys(SIDE)) for (const [w, theme, lang] of [[1440, 'light', 'en'], [1440, 'dark', 'am'], [1024, 'light', 'am']]) {
    const id = ` [${page} ${w} ${theme} ${lang}]`;
    const o = await open({ page: page + '.html', w, theme, lang }); const pg = o.pg;
    t('side menu, no bottom menu' + id, await vis(pg, '.ed-side') && !(await vis(pg, '.ep-nav')) && (await pg.locator('.ed-side nav a').count()) === 9 && (await pg.locator('.ed-side nav a[aria-current="page"]').count()) === 1);
    const a = await box(pg, SIDE[page][0]), c = await box(pg, SIDE[page][1]), side = await box(pg, '.ed-side');
    t('two columns, right of the menu' + id, !!a && !!c && !!side && a.x >= side.width && c.x >= a.x + a.width - 2);
    await clean(o, id);
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/${page}-${w}-${theme}-${lang}.png` });
    await o.ctx.close();
  }

  let o = await open({ page: 'wallet.html', w: 1440 }); let pg = o.pg;
  t('theme and text size are in the side menu', await vis(pg, '.ed-side #ep-theme-btn'));
  await click(pg, '.ed-side #ep-theme-btn');
  t('the whole theme menu can be seen and clicked', await pg.evaluate(() => { const all = Array.from(document.querySelectorAll('#ep-theme-pop button')); return all.length === 5 && all.every(b => { const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!e && (e === b || b.contains(e)); }); }));
  await click(pg, '[data-theme-set="dark"]');
  t('dark can be chosen', (await pg.getAttribute('html', 'data-theme')) === 'dark'); await o.ctx.close();

  o = await open({ page: 'send.html', w: 1440 }); pg = o.pg;
  await pg.fill('#to', '0911000003'); await pg.press('#to', 'Enter'); await pg.waitForTimeout(500); await pg.locator('#to').blur();
  await pg.keyboard.type('25'); await click(pg, '#go'); await pg.waitForTimeout(300);
  await pg.keyboard.type('1234'); await pg.waitForTimeout(200);
  t('sending on a computer still waits for Pay', o.calls.filter(c => c.ep_action === 'etel_pay_send').length === 0);
  await click(pg, '#pay'); await pg.waitForTimeout(600);
  const s = o.calls.filter(c => c.ep_action === 'etel_pay_send');
  t('one payment, with the PIN', s.length === 1 && s[0].pin === '1234' && Number(s[0].amount) === 25); await o.ctx.close();

  o = await open({ page: 'history.html', w: 1440 }); pg = o.pg;
  await click(pg, '#list .tx'); const sheet = await box(pg, '#receipt .sheet');
  t('the receipt opens at the right side', !!sheet && sheet.x + sheet.width >= 1430 && sheet.height >= 880); await o.ctx.close();

  for (const page of Object.keys(SIDE)) {
    o = await open({ page: page + '.html', w: 390 }); pg = o.pg;
    const a = await box(pg, SIDE[page][0]), c = await box(pg, SIDE[page][1]);
    t(`phone: no side menu, one column [${page}]`, !(await vis(pg, '.ed-side')) && !!a && !!c && c.y >= a.y + a.height - 2 && (await pg.locator('.ed-cols').count()) === 0);
    await o.ctx.close();
  }
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
