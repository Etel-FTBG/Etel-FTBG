// ETEL Pay Y5: Receive QR, Scan/Pay, payment links and the page that pays a link (fake API, sample data).
// NODE_PATH=/opt/node22/lib/node_modules node Etel.Pay/tests/ui_pay_y5.js [shots-folder]     ROOT=<other copy> proves it fails on old code.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..', '..'); const SHOTS = process.argv[2];
let pass = 0; const fails = []; const t = (n, c) => { if (c) pass++; else if (!fails.includes(n)) fails.push(n); };
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); if (/\/wallet\/[a-z-]+$/.test(p)) p += '.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(d); }); });

(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const W = HOST + '/Etel.Pay/wallet/';
  const b = await chromium.launch();
  async function open(o) {
    const ctx = await b.newContext({ viewport: { width: o.w || 390, height: (o.w || 390) < 500 ? 844 : 900 }, serviceWorkers: 'block', acceptDownloads: true });
    await ctx.addInitScript(([theme, lang, out]) => { window.__shared = []; navigator.share = d => { window.__shared.push(d); return Promise.resolve(); };
      if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
      if (!out) { localStorage.setItem('ep_token', 'x'); localStorage.setItem('ep_phone', '+251911223344'); }
      localStorage.setItem('etelpay_theme', theme); localStorage.setItem('ep_lang', lang); localStorage.setItem('etel_lang', lang); }, [o.theme || 'light', o.lang || 'en', !!o.out]);
    const calls = [], outside = [];
    await ctx.route('**/*', r => { const u = r.request().url(); if (u.startsWith(HOST)) return r.continue(); outside.push(u); return r.abort(); });
    await ctx.route(/v2_verify\.php/, async r => {
      if (r.request().method() !== 'POST') return r.fulfill({ contentType: 'application/json', body: '{"nonce":"n"}' });
      let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      const a = body.ep_action; calls.push(body);
      const ok = data => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
      const no = (message, code) => r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ success: false, data: { message, code } }) });
      if (a === 'etel_pay_qr_generate') { if (o.noqr) return no('down'); return ok({ token: 'abc123', qr_data: 'etel-pay://pay?token=abc123' + (body.amount ? '&amount=' + body.amount : '') + '&phone=%2B251911223344' }); }
      if (a === 'ep_get_profile') return ok({ full_name: 'Hana <b>B</b>', phone: '+251911223344' });
      if (a === 'etel_pay_get_balance') return ok({ etb: 2450, balance_etb: 2450, phone: '+251911223344' });
      if (a === 'etel_pay_qr_process') { if (body.pin !== '1234') return no('Incorrect PIN.', 'pin_wrong'); return ok({ tx_ref: 'QR-1', amount: body.amount || 75 }); }
      if (a === 'ep_paylink_list') return ok({ links: o.empty ? [] : [{ code: 'aaaa1111', label: 'Rent <i>x</i>', amount: '150.00', status: 'active', times_used: 2, expires_at: null }] });
      if (a === 'ep_paylink_create') return ok({ code: 'bbbb2222', label: body.label, pay_url: 'https://old.example/Etel.Pay/pay/bbbb2222' });
      if (a === 'ep_paylink_info') { if (body.code !== 'aaaa1111') return no('Payment link not found'); return ok({ code: 'aaaa1111', label: 'Coffee', amount: o.open ? null : '75.00', note: '', recipient: { phone: '+251911000002', name: 'Abel <b>M</b>' } }); }
      if (a === 'ep_paylink_pay') { if (body.pin !== '1234') return no('Incorrect PIN.', 'pin_wrong'); return ok({ ref: 'LK-9', amount: body.amount }); }
      ok({ transactions: [] });
    });
    const pg = await ctx.newPage(); const errors = []; pg.on('pageerror', e => errors.push(e.message));
    await pg.goto(W + o.page, { waitUntil: 'load' }); await pg.waitForTimeout(1400);
    return { pg, ctx, calls, outside, errors, of: a => calls.filter(c => c.ep_action === a) };
  }
  const click = async (pg, s) => { try { await pg.click(s, { timeout: 2000 }); return true; } catch (e) { return false; } };
  const fill = async (pg, s, v) => { try { await pg.fill(s, v, { timeout: 2000 }); } catch (e) {} };
  const text = async (pg, s) => (await pg.locator(s).count()) ? (await pg.textContent(s, { timeout: 2000 })).replace(/\s+/g, ' ').trim() : '';
  const vis = async (pg, s) => (await pg.locator(s).count()) > 0 && pg.isVisible(s);
  const pin = async (pg, s) => { for (const c of s) await click(pg, `#pinpad [data-k="${c}"]`); };
  const clean = async (o, id) => t('no script error, nothing from other sites, no sideways scroll, nothing under 13px' + id, o.errors.length === 0 && o.outside.length === 0 && await o.pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && Array.from(document.querySelectorAll('.send *')).filter(e => e.childElementCount === 0 && e.textContent.trim() && e.getBoundingClientRect().width && !e.closest('#etel-lang-btn')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13)));
  const shot = async (pg, n, c) => { if (SHOTS) await pg.screenshot({ path: `${SHOTS}/${n}-${c.w}-${c.theme}-${c.lang}.png` }); };

  for (const w of [390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const c = { w, theme, lang }, id = ` [${w} ${theme} ${lang}]`;
    let o = await open({ ...c, page: 'qr.html' }); let pg = o.pg;
    t('receive: QR drawn with the E badge' + id, await vis(pg, '#qr-box img') && await vis(pg, '#qr-badge'));
    t('receive: name as text and short number' + id, (await text(pg, '#me-name')) === 'Hana <b>B</b>' && (await text(pg, '#me-phone')) === '+251 91 *** 3344');
    await shot(pg, 'receive', c); await clean(o, ' receive' + id); await o.ctx.close();
    o = await open({ ...c, page: 'pay-links.html' }); pg = o.pg;
    t('links: listed, words as text, the right address' + id, /Rent <i>x<\/i>/.test(await text(pg, '#links-list')) && /150\.00/.test(await text(pg, '#links-list')));
    await shot(pg, 'links', c); await clean(o, ' links' + id); await o.ctx.close();
    o = await open({ ...c, page: 'pay.html?code=aaaa1111' }); pg = o.pg;
    t('pay a link: who and how much' + id, (await text(pg, '#pay-name')) === 'Abel <b>M</b>' && /75\.00/.test(await text(pg, '#pay-amt')) && /\*\*\*/.test(await text(pg, '#pay-phone')));
    await shot(pg, 'pay', c); await clean(o, ' pay' + id); await o.ctx.close();
  }

  let o = await open({ page: 'qr.html' }); let pg = o.pg;
  await click(pg, '#share-link');
  const shared = await pg.evaluate(() => window.__shared[0] || {});
  t('Share link opens Send with my number', /send\.html\?to=%2B251911223344$/.test(shared.url || ''));
  const dl = pg.waitForEvent('download', { timeout: 3000 }).then(d => d.suggestedFilename()).catch(() => '');
  await click(pg, '#save-pic');
  t('Save picture downloads a PNG', /\.png$/.test(await dl));
  await click(pg, '#ask-btn'); await fill(pg, '#ask-amount', '150'); await fill(pg, '#ask-label', 'Lunch'); await click(pg, '#ask-go'); await pg.waitForTimeout(600);
  const g = o.of('etel_pay_qr_generate').find(x => x.type === 'dynamic');
  t('Ask for an amount makes a one-time code', !!g && Number(g.amount) === 150 && g.label === 'Lunch' && /150\.00/.test(await text(pg, '#qr-amount')));
  await click(pg, '#tab-scan-btn'); await fill(pg, '#scan-token', 'etel-pay://pay?token=zzz999&amount=75'); await click(pg, '#scan-go'); await pg.waitForTimeout(400);
  t('pay by code: the PIN sheet opens and nothing is sent yet', await vis(pg, '#sheet') && o.of('etel_pay_qr_process').length === 0);
  await pin(pg, '1234');
  t('typing the PIN alone sends nothing', o.of('etel_pay_qr_process').length === 0);
  await click(pg, '#pay'); await pg.waitForTimeout(700);
  const q = o.of('etel_pay_qr_process')[0];
  t('one payment with the token and PIN', o.of('etel_pay_qr_process').length === 1 && !!q && q.token === 'zzz999' && q.pin === '1234' && await vis(pg, '#paid'));
  await o.ctx.close();

  o = await open({ page: 'qr.html#scan' }); pg = o.pg;
  t('the Pay button on Home lands on Scan', await vis(pg, '#scan-token'));
  await o.ctx.close();
  o = await open({ page: 'qr.html', noqr: true }); pg = o.pg;
  t('no QR from the server: said, with Try again, no fake code', await vis(pg, '#qr-err') && !(await vis(pg, '#qr-box canvas')));
  await o.ctx.close();

  o = await open({ page: 'pay-links.html' }); pg = o.pg;
  await click(pg, '.pl-share');
  t('a shared link uses the address that works', /\/wallet\/pay\.html\?code=aaaa1111$/.test((await pg.evaluate(() => (window.__shared[0] || {}).url || ''))));
  await click(pg, '#new-btn'); await click(pg, '#pl-go');
  t('a link needs a name', o.of('ep_paylink_create').length === 0 && await vis(pg, '#pl-err'));
  await fill(pg, '#pl-label', 'Fee'); await fill(pg, '#pl-amount', '20'); await click(pg, '#pl-go'); await pg.waitForTimeout(600);
  const n = o.of('ep_paylink_create')[0];
  t('create sends name, amount and time', !!n && n.label === 'Fee' && Number(n.amount) === 20 && Number(n.expires_hours) === 72);
  t('... and shares the working address, not the old one', /\/wallet\/pay\.html\?code=bbbb2222$/.test((await pg.evaluate(() => (window.__shared[window.__shared.length - 1] || {}).url || ''))));
  await o.ctx.close();

  o = await open({ page: 'pay.html?code=aaaa1111' }); pg = o.pg;
  await click(pg, '#pay-go'); await pg.waitForTimeout(300);
  t('pay a link: PIN sheet first, nothing sent', await vis(pg, '#sheet') && o.of('ep_paylink_pay').length === 0);
  await pin(pg, '9999'); await click(pg, '#pay'); await pg.waitForTimeout(600);
  t('wrong PIN: the server message, not paid', /Incorrect PIN/.test(await text(pg, '#pin-err')) && !(await vis(pg, '#paid')));
  await pin(pg, '1234'); await click(pg, '#pay'); await pg.waitForTimeout(700);
  const p = o.of('ep_paylink_pay').pop();
  t('paid once with the right PIN, reference shown', o.of('ep_paylink_pay').length === 2 && !!p && p.code === 'aaaa1111' && Number(p.amount) === 75 && /LK-9/.test(await text(pg, '#paid')));
  await o.ctx.close();

  o = await open({ page: 'pay.html?code=aaaa1111', open: true }); pg = o.pg;
  t('open amount: Pay stays off until an amount', (await pg.locator('#pay-go[disabled]').count()) === 1);
  await fill(pg, '#pay-input', '30');
  t('... then on', (await pg.locator('#pay-go:not([disabled])').count()) === 1);
  await o.ctx.close();

  o = await open({ page: 'pay.html?code=aaaa1111', out: true }); pg = o.pg;
  t('not signed in: sign in to pay, no PIN pad', await vis(pg, '#guest') && !(await vis(pg, '#pay-go')));
  await click(pg, '#guest-signin'); await pg.waitForTimeout(800);
  t('... goes to sign in and remembers the link', /login/.test(pg.url()) && (await pg.evaluate(() => sessionStorage.getItem('ep_return'))) === 'pay.html?code=aaaa1111');
  await pg.evaluate(() => { localStorage.setItem('ep_token', 'x'); }); await pg.goto(W + 'wallet.html', { waitUntil: 'load' }); await pg.waitForTimeout(1200);
  t('... and comes back to it after sign-in, once', /pay\.html\?code=aaaa1111/.test(pg.url()) && (await pg.evaluate(() => sessionStorage.getItem('ep_return'))) === null);
  await o.ctx.close();

  o = await open({ page: 'pay.html?code=nothing' }); pg = o.pg;
  t('a dead link says so', await vis(pg, '#pay-error'));
  await o.ctx.close();

  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
