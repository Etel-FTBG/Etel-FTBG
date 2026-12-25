// ETEL Pay Y3: Send, Confirm with PIN and Receipt in a real browser (fake API, made-up sample data).
// NODE_PATH=/opt/node22/lib/node_modules node Etel.Pay/tests/ui_pay_y3.js [shots-folder]     ROOT=<other copy> proves it fails on old code.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..', '..'); const SHOTS = process.argv[2];
let pass = 0; const fails = []; const t = (n, c) => { if (c) pass++; else if (!fails.includes(n)) fails.push(n); };
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); if (/\/wallet\/[a-z-]+$/.test(p)) p += '.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(d); }); });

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
      const no = (message, code, status) => r.fulfill({ status: status || 400, contentType: 'application/json', body: JSON.stringify({ success: false, data: { message, code } }) });
      if (a === 'etel_pay_get_balance') return ok({ etb: 2450, balance_etb: 2450, phone: '+251911223344' });
      if (a === 'ep_home_status') return ok({ has_pin: o.haspin !== false, level: 2, fee: o.fee || 0 });
      if (a === 'etel_pay_get_history') return ok({ transactions: [{ type: 'send', amount: '10', receiver_name: 'Sara T', receiver_phone: '+251911000005', created_at: '2026-12-01 10:00:00' }] });
      if (a === 'ep_resolve_recipient') {
        if (/000009/.test(body.identifier)) return no('No active ETEL Pay wallet for this number.', '', 404);
        if (/^e/i.test(body.identifier)) return ok({ kind: 'code', code: 'E1616', name: 'Dagi Test' });
        if (o.old) return ok({ kind: 'phone', phone: '+251911000002' });
        return ok({ kind: 'phone', phone: '+251911000002', name: 'Abel <b>M</b>', source: 'etelid' });
      }
      if (a === 'etel_pay_send') {
        if (o.netfail) return r.abort();
        if (o.slow) await new Promise(x => setTimeout(x, 1500));
        if (body.pin !== '1234') return no('Incorrect PIN. 4 attempts left before a lock.', 'pin_wrong', 403);
        return ok({ tx_ref: 'EP-TEST-123', amount: body.amount, currency: 'ETB', receiver_name: 'Abel M', receiver_phone: '+251911000002', note: body.note });
      }
      ok({});
    });
    const pg = await ctx.newPage(); const errors = []; pg.on('pageerror', e => errors.push(e.message));
    await pg.goto(HOST + '/Etel.Pay/wallet/send.html' + (o.q || ''), { waitUntil: 'load' }); await pg.waitForTimeout(1200);
    const sends = () => calls.filter(c => c.ep_action === 'etel_pay_send');
    return { pg, ctx, calls, sends, errors };
  }
  const click = async (pg, s) => { try { await pg.click(s, { timeout: 2000 }); return true; } catch (e) { return false; } };
  const fill = async (pg, s, v) => { try { await pg.fill(s, v, { timeout: 2000 }); } catch (e) {} };
  const text = async (pg, s) => (await pg.locator(s).count()) ? (await pg.textContent(s, { timeout: 2000 })).replace(/\s+/g, ' ').trim() : '';
  const vis = async (pg, s) => (await pg.locator(s).count()) > 0 && pg.isVisible(s);
  const keys = async (pg, pad, s) => { for (const c of s) await click(pg, `${pad} [data-k="${c}"]`); };
  async function who(pg, v) { await fill(pg, '#to', v); await click(pg, '#to-check'); await pg.waitForTimeout(500); }
  async function toSheet(pg, amount) { await who(pg, '0911000002'); await keys(pg, '#pad', amount); await click(pg, '#go'); await pg.waitForTimeout(300); }
  const shot = async (pg, name, o) => { if (SHOTS) await pg.screenshot({ path: `${SHOTS}/${name}-${o.w}-${o.theme}-${o.lang}.png` }); };

  for (const w of [390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const c = { w, theme, lang }, id = ` [${w} ${theme} ${lang}]`; const o = await open(c); const pg = o.pg;
    await who(pg, '0911000002');
    t('the name shows before paying' + id, (await vis(pg, '#who')) && (await text(pg, '#who-name')) === 'Abel <b>M</b>' && /Etel-ID/.test(await text(pg, '#who-sub')));
    await keys(pg, '#pad', '350');
    t('the big amount' + id, (await text(pg, '#amt')) === '350');
    t('fee from the real setting' + id, /0\.00/.test(await text(pg, '#fee')));
    await shot(pg, 'send', c);
    await click(pg, '#go'); await pg.waitForTimeout(300);
    t('confirm: who, amount, total' + id, (await vis(pg, '#sheet')) && /Abel/.test(await text(pg, '#c-to')) && /350\.00/.test(await text(pg, '#c-total')));
    t('nothing is sent before the PIN' + id, o.sends().length === 0 && (await pg.locator('#pay[disabled]').count()) === 1);
    await keys(pg, '#pinpad', '1234');
    t('typing the PIN alone sends nothing' + id, o.sends().length === 0 && (await pg.locator('#pin-dots i.f').count()) === 4);
    await shot(pg, 'pin', c);
    await click(pg, '#pay'); await pg.waitForTimeout(700);
    const s = o.sends()[0];
    t('one payment, with the checked number, amount and PIN' + id, o.sends().length === 1 && !!s && s.receiver === '+251911000002' && Number(s.amount) === 350 && s.pin === '1234');
    t('receipt with the reference and Share' + id, (await vis(pg, '#receipt')) && (await text(pg, '#rc-ref')) === 'EP-TEST-123' && (await vis(pg, '#rc-share')));
    await shot(pg, 'receipt', c);
    t('no script error' + id, o.errors.length === 0);
    t('no sideways scroll, nothing under 13px' + id, await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && Array.from(document.querySelectorAll('.send *, #receipt *')).filter(e => e.childElementCount === 0 && e.textContent.trim() && e.getBoundingClientRect().width && !e.closest('#etel-lang-btn')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13)));
    await o.ctx.close();
  }

  let o = await open({}); let pg = o.pg;
  t('recent people from history, one tap', /Sara/.test(await text(pg, '#recent')));
  await click(pg, '#recent button'); await pg.waitForTimeout(500);
  t('... and the name is checked for them too', o.calls.some(c => c.ep_action === 'ep_resolve_recipient' && c.identifier === '+251911000005') && await vis(pg, '#who'));
  await fill(pg, '#to', '0911000007');
  t('changing the number removes the checked name', !(await vis(pg, '#who')) && (await pg.locator('#go[disabled]').count()) === 1);
  await who(pg, '0911000009'); await keys(pg, '#pad', '5');
  t('no wallet: said, and Continue stays off', /No active ETEL Pay wallet/.test(await text(pg, '#to-err')) && (await pg.locator('#go[disabled]').count()) === 1);
  await who(pg, 'E1616');
  t('an Etel Code shows its owner', (await text(pg, '#who-name')) === 'Dagi Test');
  await who(pg, '0911000002');
  await keys(pg, '#pad', '<<<'); await click(pg, '#pad [data-k="del"]'); await click(pg, '#pad [data-k="del"]');
  await keys(pg, '#pad', '9999');
  t('more than the balance: said, Continue off', /balance/i.test(await text(pg, '#amt-err')) && (await pg.locator('#go[disabled]').count()) === 1);
  for (let i = 0; i < 6; i++) await click(pg, '#pad [data-k="del"]');
  await keys(pg, '#pad', '1.239');
  t('two decimals at most', (await text(pg, '#amt')) === '1.23');
  await o.ctx.close();

  o = await open({}); pg = o.pg; await toSheet(pg, '50'); await keys(pg, '#pinpad', '9999'); await click(pg, '#pay'); await pg.waitForTimeout(600);
  t('wrong PIN: the server message, dots emptied, no receipt', /Incorrect PIN/.test(await text(pg, '#pin-err')) && (await pg.locator('#pin-dots i.f').count()) === 0 && !(await vis(pg, '#receipt')));
  await o.ctx.close();

  o = await open({ slow: true }); pg = o.pg; await toSheet(pg, '50'); await keys(pg, '#pinpad', '1234'); await click(pg, '#pay'); await click(pg, '#pay'); await pg.keyboard.press('Enter'); await pg.waitForTimeout(2300);
  t('tapping Pay twice sends only once', o.sends().length === 1);
  await o.ctx.close();

  o = await open({ netfail: true }); pg = o.pg; await toSheet(pg, '50'); await keys(pg, '#pinpad', '1234'); await click(pg, '#pay'); await pg.waitForTimeout(900);
  t('lost connection: says to check History first, and does not send again by itself', /History/.test(await text(pg, '#pin-err')) && o.sends().length === 1 && (await pg.locator('#pay[disabled]').count()) === 1);
  await o.ctx.close();

  o = await open({ haspin: false }); pg = o.pg; await toSheet(pg, '50');
  t('no PIN yet: create one first, nothing sent', (await vis(pg, '#newpin')) && !(await vis(pg, '#pinpad')) && o.sends().length === 0);
  await o.ctx.close();

  o = await open({ fee: 2 }); pg = o.pg; await who(pg, '0911000002');
  t('a fee setting that is not charged is not shown', !(await vis(pg, '#fee')));
  await o.ctx.close();

  o = await open({ old: true }); pg = o.pg; await who(pg, '0911000002'); await keys(pg, '#pad', '5');
  t('an older server: the number is shown, marked "name not checked"', /not checked/i.test(await text(pg, '#who-sub')) && (await pg.locator('#go:not([disabled])').count()) === 1);
  await o.ctx.close();

  o = await open({ q: '?to=0911000002' }); pg = o.pg;
  t('a link with ?to= fills and checks the number', /Abel/.test(await text(pg, '#who-name')) && o.sends().length === 0);
  await o.ctx.close();

  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
