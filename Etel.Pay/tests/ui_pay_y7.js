// ETEL Pay Y7: Limits and safety, PIN, Report a problem. Fake API, sample data.
// NODE_PATH=/opt/node22/lib/node_modules node Etel.Pay/tests/ui_pay_y7.js [shots-folder]     ROOT=<other copy> proves it fails on old code.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..', '..'); const SHOTS = process.argv[2];
let pass = 0; const fails = []; const t = (n, c) => { if (c) pass++; else if (!fails.includes(n)) fails.push(n); };
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); if (/\/wallet\/[a-z-]+$/.test(p)) p += '.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(d); }); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const W = HOST + '/Etel.Pay/wallet/';
  const b = await chromium.launch();
  async function open(o) {
    const ctx = await b.newContext({ viewport: { width: o.w || 390, height: (o.w || 390) < 500 ? 844 : 900 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([theme, lang]) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
      localStorage.setItem('ep_token', 'x'); localStorage.setItem('ep_phone', '+251911223344'); localStorage.setItem('etelpay_theme', theme); localStorage.setItem('ep_lang', lang); localStorage.setItem('etel_lang', lang); }, [o.theme || 'light', o.lang || 'en']);
    const calls = [], outside = [];
    await ctx.route('**/*', r => { const u = r.request().url(); if (u.startsWith(HOST)) return r.continue(); outside.push(u); return r.abort(); });
    await ctx.route(/v2_verify\.php/, r => {
      if (r.request().method() !== 'POST') return r.fulfill({ contentType: 'application/json', body: '{"nonce":"n"}' });
      let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      calls.push(body); const a = body.ep_action;
      const ok = data => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
      const no = (message, extra) => r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ success: false, data: Object.assign({ message }, extra || {}) }) });
      if (a === 'ep_home_status') return o.down ? no('down') : ok({ has_pin: !o.nopin, level: o.level === undefined ? 2 : o.level, daily_limit: o.limit === undefined ? 1000 : o.limit, sent_today: 470 });
      if (a === 'etel_pay_get_balance') return ok({ etb: 10, kyc_status: 'verified' });
      if (a === 'ep_change_pin') return body.old_pin === '1111' ? ok(null) : no('Incorrect PIN.');
      if (a === 'ep_set_wallet_pin') { if (!body.totp_code) return no('Enter the 6-digit code', { requires_2fa: true }); return ok(null); }
      ok({});
    });
    const pg = await ctx.newPage(); const errors = []; pg.on('pageerror', e => errors.push(e.message));
    await pg.goto(W + (o.page || 'safety.html'), { waitUntil: 'load' }); await pg.waitForTimeout(1200);
    return { pg, ctx, calls, outside, errors, of: a => calls.filter(c => c.ep_action === a) };
  }
  const click = async (pg, s) => { try { await pg.click(s, { timeout: 2000 }); return true; } catch (e) { return false; } };
  const fill = async (pg, s, v) => { try { await pg.fill(s, v, { timeout: 2000 }); } catch (e) {} };
  const text = async (pg, s) => (await pg.locator(s).count()) ? (await pg.locator(s).first().textContent({ timeout: 2000 })).replace(/\s+/g, ' ').trim() : '';
  const vis = async (pg, s) => (await pg.locator(s).count()) > 0 && pg.locator(s).first().isVisible();

  for (const w of [390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const id = ` [${w} ${theme} ${lang}]`;
    const o = await open({ w, theme, lang }); const pg = o.pg;
    t('level, sent today and the real limit' + id, /2/.test(await text(pg, '#level')) && /470\.00/.test(await text(pg, '#sent')) && /1,000\.00/.test(await text(pg, '#limit')) && (await pg.getAttribute('#bar', 'aria-valuenow').catch(() => '')) === '47');
    t('PIN is On, two-step points to Etel-ID without a made-up state' + id, (await vis(pg, '#pin-state')) && /id\.etel\.et/.test((await pg.getAttribute('#two-step', 'href').catch(() => '')) || ''));
    t('no script error, nothing from other sites, no sideways scroll, nothing under 13px' + id, o.errors.length === 0 && o.outside.length === 0 && await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && Array.from(document.querySelectorAll('.send *')).filter(e => e.childElementCount === 0 && e.textContent.trim() && e.getBoundingClientRect().width && !e.closest('#etel-lang-btn')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13)));
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/safety-${w}-${theme}-${lang}.png` });
    await click(pg, '#report-row'); await pg.waitForTimeout(150);
    t('Report a problem opens' + id, await vis(pg, '#report'));
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/report-${w}-${theme}-${lang}.png` });
    await o.ctx.close();
  }

  let o = await open({}); let pg = o.pg;
  await click(pg, '#pin-row'); await fill(pg, '#old-pin', '2222'); await fill(pg, '#new-pin', '3333'); await fill(pg, '#rep-pin', '4444'); await click(pg, '#pin-go');
  t('two different new PINs are not sent', o.of('ep_change_pin').length === 0);
  await fill(pg, '#rep-pin', '3333'); await click(pg, '#pin-go'); await pg.waitForTimeout(400);
  t('a wrong old PIN shows the server message and stays', /Incorrect PIN/.test(await text(pg, '#pin-err')) && /safety/.test(pg.url()));
  await fill(pg, '#old-pin', '1111'); await fill(pg, '#new-pin', '3333'); await fill(pg, '#rep-pin', '3333'); await click(pg, '#pin-go'); await pg.waitForTimeout(2200);
  t('PIN changed: signed out, to Sign in', /login/.test(pg.url()) && !(await pg.evaluate(() => localStorage.getItem('ep_token'))));
  await o.ctx.close();

  o = await open({ nopin: true }); pg = o.pg;
  await click(pg, '#pin-row');
  t('no PIN: asks the Etel-ID password, not an old PIN', await vis(pg, '#id-pass') && !(await vis(pg, '#old-pin')));
  await fill(pg, '#id-pass', 'secret'); await fill(pg, '#new-pin', '5555'); await fill(pg, '#rep-pin', '5555'); await click(pg, '#pin-go'); await pg.waitForTimeout(400);
  t('two-step account: the code box appears', await vis(pg, '#code'));
  await fill(pg, '#code', '123456'); await click(pg, '#pin-go'); await pg.waitForTimeout(400);
  t('PIN saved', o.of('ep_set_wallet_pin').length === 2 && o.of('ep_set_wallet_pin')[1].totp_code === '123456' && !(await vis(pg, '#pin-form')));
  await o.ctx.close();

  o = await open({ limit: 0 }); pg = o.pg;
  t('no limit set: says so, no bar', /No daily limit/.test(await text(pg, '#limit')) && !(await vis(pg, '#bar'))); await o.ctx.close();
  o = await open({ down: true }); t('server down: an error with Try again, no numbers', await vis(o.pg, '#load-err') && !/\d/.test(await text(o.pg, '#sent'))); await o.ctx.close();
  o = await open({}); pg = o.pg;
  await click(pg, '#report-row'); await click(pg, '#lost-btn');
  t('lost phone: how to lock it, and Change PIN', /signed out/i.test(await text(pg, '#lost-text')) && await vis(pg, '#lost-pin'));
  t('wrong payment goes to History, the rest to Help', /history/.test((await pg.getAttribute('#wrong-pay', 'href').catch(() => '')) || '') && /help/.test((await pg.getAttribute('#other', 'href').catch(() => '')) || ''));
  await o.ctx.close();

  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
