// ETEL Pay Y4: Top up in a real browser (fake API, made-up sample accounts), and the Admin account boxes.
// NODE_PATH=/opt/node22/lib/node_modules node Etel.Pay/tests/ui_pay_y4.js [shots-folder]     ROOT=<other copy> proves it fails on old code.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..', '..'); const SHOTS = process.argv[2];
let pass = 0; const fails = []; const t = (n, c) => { if (c) pass++; else if (!fails.includes(n)) fails.push(n); };
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); if (/\/wallet\/[a-z-]+$/.test(p)) p += '.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(d); }); });
const ALL = { telebirr: '0900 111 222', cbe: '0900 333 444', bank_name: 'Sample <b>Bank</b>', bank_account: '000111222', bank_holder: 'Sample Holder', telebirr_online: false };
const NONE = { telebirr: '', cbe: '', bank_name: '', bank_account: '', bank_holder: '', telebirr_online: false };

(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch();
  async function open(o) {
    const ctx = await b.newContext({ viewport: { width: o.w || 390, height: (o.w || 390) < 500 ? 844 : 900 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([theme, lang]) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
      localStorage.setItem('ep_token', 'x'); localStorage.setItem('ep_phone', '+251911223344');
      localStorage.setItem('etelpay_theme', theme); localStorage.setItem('ep_lang', lang); localStorage.setItem('etel_lang', lang); }, [o.theme || 'light', o.lang || 'en']);
    const calls = [];
    await ctx.route(/v2_verify\.php/, async r => {
      if (r.request().method() !== 'POST') return r.fulfill({ contentType: 'application/json', body: '{"nonce":"n"}' });
      let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      const a = body.ep_action; calls.push(body);
      const ok = data => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
      if (a === 'ep_topup_options') return ok(o.old ? { chapa: false } : { chapa: false, accounts: o.accounts || ALL });
      if (a === 'ep_topup_initiate') { if (o.slow) await new Promise(x => setTimeout(x, 1200)); return ok({ ref: 'TU-SAMPLE01', amount: body.amount, method: body.method, status: 'pending' }); }
      if (a === 'ep_admin_settings') return ok({ platform_name: 'ETEL Pay', pay_telebirr: '0900 111 222', pay_bank_name: 'Sample Bank' });
      ok({});
    });
    const pg = await ctx.newPage(); const errors = []; pg.on('pageerror', e => errors.push(e.message));
    await pg.goto(HOST + '/Etel.Pay/wallet/' + (o.page || 'topup') + '.html', { waitUntil: 'load' }); await pg.waitForTimeout(1300);
    return { pg, ctx, calls, errors, of: a => calls.filter(c => c.ep_action === a) };
  }
  const click = async (pg, s) => { try { await pg.click(s, { timeout: 2000 }); return true; } catch (e) { return false; } };
  const fill = async (pg, s, v) => { try { await pg.fill(s, v, { timeout: 2000 }); } catch (e) {} };
  const text = async (pg, s) => (await pg.locator(s).count()) ? (await pg.textContent(s, { timeout: 2000 })).replace(/\s+/g, ' ').trim() : '';
  const vis = async (pg, s) => (await pg.locator(s).count()) > 0 && pg.isVisible(s);

  for (const w of [390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const id = ` [${w} ${theme} ${lang}]`; const o = await open({ w, theme, lang }); const pg = o.pg;
    t('every way with an account can be chosen' + id, await pg.evaluate(() => ['telebirr', 'cbe', 'bank', 'etelpay'].every(x => { const e = document.querySelector('#m-' + x); return e && e.getAttribute('aria-disabled') !== 'true'; })));
    t('Chapa is Coming soon' + id, (await pg.locator('#m-chapa[aria-disabled="true"]').count()) === 1 && await vis(pg, '#chapa-badge'));
    await fill(pg, '#tu-amount', '1000'); await click(pg, '#m-bank');
    t('the button shows the amount' + id, /1,000\.00/.test(await text(pg, '#tu-btn')));
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/topup-${w}-${theme}-${lang}.png` });
    await click(pg, '#tu-btn'); await pg.waitForTimeout(500);
    const c = o.of('ep_topup_initiate')[0];
    t('one request, with the amount and way' + id, o.of('ep_topup_initiate').length === 1 && !!c && Number(c.amount) === 1000 && c.method === 'bank');
    const steps = await text(pg, '#tu-instructions');
    t('steps show the account from Admin, as text' + id, /000111222/.test(steps) && /Sample <b>Bank<\/b>/.test(steps) && /Sample Holder/.test(steps) && !/1000123456789|XXXX/.test(steps));
    t('the reference is shown' + id, (await text(pg, '#ref-text')) === 'TU-SAMPLE01');
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/steps-${w}-${theme}-${lang}.png` });
    await click(pg, '#confirm-btn'); await pg.waitForTimeout(500);
    t('"sent" tells the server and says it waits for a check' + id, o.of('ep_topup_confirm').length === 1 && o.of('ep_topup_confirm')[0].ref === 'TU-SAMPLE01' && await vis(pg, '#tu-success') && !/minute|instant/i.test(await text(pg, '#tu-success')));
    t('no script error, no sideways scroll, nothing under 13px' + id, o.errors.length === 0 && await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && Array.from(document.querySelectorAll('.send *, #tu-success *')).filter(e => e.childElementCount === 0 && e.textContent.trim() && e.getBoundingClientRect().width && !e.closest('#etel-lang-btn')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13)));
    await o.ctx.close();
  }

  let o = await open({ accounts: NONE }); let pg = o.pg;
  t('no account set: telebirr, CBE and bank cannot be chosen', await pg.evaluate(() => ['telebirr', 'cbe', 'bank'].every(x => { const e = document.querySelector('#m-' + x); return e && e.getAttribute('aria-disabled') === 'true'; })));
  t('... and cash at an agent is chosen for you', (await pg.locator('#m-etelpay.active').count()) === 1);
  await click(pg, '#m-bank'); await fill(pg, '#tu-amount', '50'); await click(pg, '#tu-btn'); await pg.waitForTimeout(500);
  t('... a tap on an unready way does not choose it', o.of('ep_topup_initiate').length === 1 && o.of('ep_topup_initiate')[0].method === 'etelpay');
  await o.ctx.close();

  o = await open({ old: true }); pg = o.pg;
  t('an older server: no account is invented, only cash', (await pg.locator('#m-bank[aria-disabled="true"]').count()) === 1 && (await pg.locator('#m-etelpay.active').count()) === 1);
  await o.ctx.close();

  o = await open({ slow: true }); pg = o.pg;
  await fill(pg, '#tu-amount', '5');
  t('under 10 Birr: Continue stays off', (await pg.locator('#tu-btn[disabled]').count()) === 1);
  await click(pg, '[data-q="500"]'); await click(pg, '#tu-btn'); await click(pg, '#tu-btn'); await pg.waitForTimeout(2000);
  t('a double tap makes one request', o.of('ep_topup_initiate').length === 1);
  await o.ctx.close();

  o = await open({ page: 'admin', w: 1440 }); pg = o.pg;
  await click(pg, '.admin-tab:has-text("Settings")'); await pg.waitForTimeout(900);
  t('Admin > Settings has the account boxes, filled', (await pg.locator('#acc-pay_telebirr').count()) === 1 && (await pg.inputValue('#acc-pay_telebirr', { timeout: 1000 }).catch(() => '')) === '0900 111 222');
  await fill(pg, '#acc-pay_bank_account', '000999'); await click(pg, '#acc-save'); await pg.waitForTimeout(500);
  const s = o.of('ep_admin_save_settings')[0];
  t('saving sends the five account fields', !!s && s.pay_bank_account === '000999' && s.pay_telebirr === '0900 111 222' && 'pay_cbebirr' in s && 'pay_bank_name' in s && 'pay_bank_holder' in s);
  if (SHOTS) await pg.screenshot({ path: `${SHOTS}/admin.png`, fullPage: true });
  await o.ctx.close();

  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
