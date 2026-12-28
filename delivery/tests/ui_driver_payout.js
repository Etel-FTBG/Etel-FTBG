// Driver "Cash out" sheet (Telebirr / CBE / Abyssinia + Etel Pay wallet), the REAL driver page with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_payout.js     ONE=1 = one run (390, light, en; TL=am TH=dark to change)
//   ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_payout.js   (fails on old code: no sheet, the old prompt() box)
// At 360/390/430 wide, light and dark, English and Amharic:
//  the Money tab's Cash out opens a sheet (not a browser prompt): balance, four ways (Etel Pay wallet first), ONE gold main button;
//  wallet = amount only, instant (driver_cashout); Telebirr / CBE / Abyssinia = amount + account number + name, a request (driver_payout_request);
//  bad input is stopped on the phone with a plain line (no server call); a good request shows "Waiting for the office" with Cancel (driver_payout_cancel);
//  a server "already waiting" answer and a failed load have their own lines; history shows paid (with reference) and not paid (with reason);
//  no percent sign, text 13px+, targets 44px+, AA contrast, no gradient, no sideways scroll, Escape closes, no page errors.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
const lum = c => { const m = c.match(/[\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const HIST = [{ id: 5, amount: '300.00', method: 'telebirr', account_number: '0911223344', account_name: 'Alem T', status: 'paid', reference: 'TB778899', note: null, created_at: '2026-12-20 10:00:00' },
  { id: 4, amount: '150.00', method: 'cbe', account_number: '1000123456789', account_name: 'Alem T', status: 'rejected', reference: null, note: 'Account name does not match', created_at: '2026-12-18 09:00:00' }];
async function load(b, HOST, W, theme, lang) {
  const ctx = await b.newContext({ viewport: { width: W, height: 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_theme', th);
    localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'driver', roles: ['driver', 'customer'], name: 'Tesfaye M', phone: '0911000218' })); }, [lang, theme]);
  ctx.setDefaultTimeout(6000); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const S = { available: 540, open: null, calls: [], mode: 'ok', failOptions: false, history: HIST.slice() }; p.__S = S;
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  await p.route('**/api/boot.php**', async r => { const u = new URL(r.request().url()); let bd = {}; try { bd = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = u.searchParams.get('action') || bd.action;
    const send = (d, st) => r.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify({ success: !st, data: d, message: st ? 'x' : undefined }) });
    if (a === 'get_patch_info') return send({ version: 'v27' });
    if (a === 'driver_get_debt') return send({ owed: 180, limit: 500, blocked: false, left: 320 });
    if (a === 'driver_payout_options') { if (S.failOptions) return send({}, 500); return send({ available: S.available, min: 100, ways: [], last: S.last || null, open: S.open, history: (S.open ? [S.open] : []).concat(S.history) }); }
    if (a === 'driver_payout_request') { S.calls.push(bd); if (S.mode === 'open') return send({}, 409); S.available -= bd.amount; S.open = { id: 9, amount: String(bd.amount), method: bd.method, account_number: (d => d.indexOf('251') === 0 && d.length === 12 ? '0' + d.slice(3) : d)(String(bd.account_number).replace(/\D/g, '')), account_name: bd.account_name, status: 'requested', created_at: '2026-12-28 09:00:00' }; return send({ id: 9, held: true }); }
    if (a === 'driver_payout_cancel') { S.calls.push(bd); S.available += parseFloat(S.open.amount); S.open = null; return send({ cancelled: true }); }
    if (a === 'driver_cashout') { S.calls.push(bd); S.available -= bd.amount; return send({ paid: true }); }
    send({}); });
  await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3500);
  await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); try { DRV.availableBalance = 540; } catch (e) {} }, theme);
  await p.evaluate(() => { try { switchPage('money'); } catch (e) {} }); await p.waitForTimeout(1500);
  return { p, ctx, errs, S };
}
const txt = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, sel);
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/driver/index.html'), 'utf8');
  t('driver/index.html loads driver-payout.css and driver-payout.js (after driver-money.js)', /driver-payout\.css/.test(idx) && /driver-payout\.js/.test(idx) && idx.indexOf('driver-payout.js') > idx.indexOf('driver-money.js'));
  for (const W of (process.env.ONE ? [390] : [360, 390, 430])) for (const theme of (process.env.ONE ? [process.env.TH || 'light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? [process.env.TL || 'en'] : ['en', 'am'])) {
    const tag = W + '/' + theme + '/' + lang + ': ', am = lang === 'am', ET = /[\u1200-\u137f]/;
    const r = await load(b, HOST, W, theme, lang); const p = r.p, S = r.S;
    t(tag + 'Cash out is the new sheet (the old browser prompt box is kept aside)', await p.evaluate(() => typeof window.openCashoutModal === 'function' && typeof window.__etelOldCashout === 'function' && window.openCashoutModal !== window.__etelOldCashout));
    await p.evaluate(() => { const r = document.querySelector('#d6-money [data-row="cash"]'); if (r) r.click(); else window.openCashoutModal(); }); await p.waitForTimeout(900);
    t(tag + 'the sheet opens from the Money row (a dialog, not a prompt)', await p.evaluate(() => { const e = document.getElementById('dpo'); return !!e && !e.hidden && e.getAttribute('role') === 'dialog' && e.getAttribute('aria-modal') === 'true'; }));
    const heads = await p.evaluate(() => ({ h: document.querySelector('#dpo h2').textContent.trim(), bal: document.querySelector('#dpo .dpo-bal b').textContent.trim(), ways: [...document.querySelectorAll('#dpo .dpo-way')].map(e => e.querySelector('b').textContent.trim()), on: [...document.querySelectorAll('#dpo .dpo-way.on')].length, fields: [...document.querySelectorAll('#dpo input')].map(e => e.id) }));
    t(tag + 'title and the balance ETB 540', (am ? ET.test(heads.h) : heads.h === 'Cash out') && /540/.test(heads.bal), JSON.stringify(heads));
    t(tag + 'four ways, Etel Pay wallet first and chosen; wallet asks for the amount only', heads.ways.length === 4 && heads.on === 1 && heads.fields.join() === 'dpo-amt' && (am ? ET.test(heads.ways[0]) : heads.ways[0] === 'Etel Pay wallet' && heads.ways[1] === 'Telebirr' && heads.ways[2] === 'CBE' && heads.ways[3] === 'Abyssinia'), JSON.stringify(heads));
    const gold = () => p.evaluate(() => [...document.querySelectorAll('#dpo button')].filter(e => e.offsetParent !== null && (m => m && +m[0] > 200 && +m[1] > 150 && +m[2] < 100)(getComputedStyle(e).backgroundColor.match(/\d+/g))).map(e => e.className));
    t(tag + 'ONE gold main button', (await gold()).length === 1);
    // Telebirr
    await p.click('#dpo [data-way="telebirr"]'); await p.waitForTimeout(300);
    const f2 = await p.evaluate(() => ({ ids: [...document.querySelectorAll('#dpo input')].map(e => e.id), checked: document.querySelector('#dpo .dpo-way.on').getAttribute('data-way'), aria: document.querySelector('#dpo .dpo-way.on').getAttribute('aria-checked'), hint: document.querySelector('#dpo .dpo-hint').textContent.trim() }));
    t(tag + 'Telebirr asks for amount, phone number and name; the smallest amount is shown', f2.ids.join() === 'dpo-amt,dpo-acct,dpo-name' && f2.checked === 'telebirr' && f2.aria === 'true' && /100/.test(f2.hint), JSON.stringify(f2));
    const fill = async (a, c, n) => { await p.fill('#dpo-amt', a); if (c != null) await p.fill('#dpo-acct', c); if (n != null) await p.fill('#dpo-name', n); };
    const goBtn = async () => { await p.click('#dpo .dpo-main'); await p.waitForTimeout(500); return txt(p, '#dpo-msg'); };
    S.calls.length = 0;
    await fill('', '0911223344', 'Alem T'); let m = await goBtn();
    t(tag + 'no amount: a plain line, no server call', m && (am ? ET.test(m) : m === 'Enter an amount.') && S.calls.length === 0, m);
    await fill('50', '0911223344', 'Alem T'); m = await goBtn();
    t(tag + 'under the smallest amount: stopped on the phone', m && (am ? ET.test(m) : /smallest cash-out is ETB 100/.test(m)) && S.calls.length === 0, m);
    await fill('900', '0911223344', 'Alem T'); m = await goBtn();
    t(tag + 'more than the balance: stopped on the phone', m && (am ? ET.test(m) : /more than you can cash out/.test(m)) && S.calls.length === 0, m);
    await fill('200', '12345', 'Alem T'); m = await goBtn();
    t(tag + 'a bad Telebirr number: stopped on the phone', m && (am ? ET.test(m) : /Telebirr phone number/.test(m)) && S.calls.length === 0, m);
    await fill('200', '0911223344', 'A'); m = await goBtn();
    t(tag + 'no account name: stopped on the phone', m && (am ? ET.test(m) : /name on the account/.test(m)) && S.calls.length === 0, m);
    { const bd = await p.evaluate(() => { const e = document.getElementById('dpo-msg'); return { bad: e.classList.contains('bad'), col: getComputedStyle(e).color }; });
      t(tag + 'the problem line is amber/warn, never red', bd.bad && !(+bd.col.match(/\d+/g)[0] > 180 && +bd.col.match(/\d+/g)[1] < 90 && +bd.col.match(/\d+/g)[2] < 90), JSON.stringify(bd)); }
    // design
    const ds = await p.evaluate(() => { const sh = document.querySelector('#dpo .dpo-sheet'), s = getComputedStyle(sh), small = [], tg = [];
      document.querySelectorAll('#dpo *').forEach(e => { if (e.offsetParent === null && e !== sh) return; const c = getComputedStyle(e); if ([...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(c.fontSize) < 13) small.push(e.className + ':' + c.fontSize); if (c.backgroundImage !== 'none' && c.backgroundImage.indexOf('gradient') >= 0) small.push('gradient:' + e.className); });
      document.querySelectorAll('#dpo button, #dpo input').forEach(e => { const r = e.getBoundingClientRect(); if (r.width) tg.push([e.className || e.id, Math.round(r.width), Math.round(r.height)]); });
      const main = document.querySelector('#dpo .dpo-main'), mr = main.getBoundingClientRect(), mc = getComputedStyle(main);
      return { small, tg, left: sh.getBoundingClientRect().left, right: sh.getBoundingClientRect().right, w: innerWidth, mh: Math.round(mr.height), mbg: mc.backgroundColor, mcol: mc.color, mfs: mc.fontSize, bg: s.backgroundColor, col: s.color, pct: /%/.test(sh.innerText), sw: document.documentElement.scrollWidth <= innerWidth + 1 }; });
    t(tag + 'text 13px+, no gradient, targets 44px+, inside the screen, no percent sign, no sideways scroll', ds.small.length === 0 && ds.tg.every(x => x[2] >= 44) && ds.left >= -0.5 && ds.right <= ds.w + 0.5 && !ds.pct && ds.sw, JSON.stringify([ds.small, ds.tg.filter(x => x[2] < 44), ds.pct]));
    t(tag + 'main button 52px, 16px, dark text on gold (AA)', ds.mh >= 52 && ds.mfs === '16px' && ratio(ds.mbg, ds.mcol) >= 4.5, JSON.stringify([ds.mh, ds.mfs, ds.mbg, ds.mcol]));
    t(tag + 'sheet text is AA on its background', ratio(ds.bg, ds.col) >= 4.5, JSON.stringify([ds.bg, ds.col]));
    // good request
    S.calls.length = 0; await fill('200', '+251 911 22 33 44', 'Alem T'); m = await goBtn(); await p.waitForTimeout(700);
    t(tag + 'a good Telebirr request sends driver_payout_request with the right details, once', S.calls.length === 1 && S.calls[0].amount === 200 && S.calls[0].method === 'telebirr' && S.calls[0].account_number === '+251 911 22 33 44' && S.calls[0].account_name === 'Alem T', JSON.stringify(S.calls));
    const w = await p.evaluate(() => ({ card: !!document.querySelector('#dpo .dpo-card'), card_t: (document.querySelector('#dpo .dpo-card') || {}).textContent, cancel: !!document.querySelector('#dpo [data-a="cancel"]'), form: !!document.getElementById('dpo-amt'), bal: document.querySelector('#dpo .dpo-bal b').textContent, msg: document.getElementById('dpo-msg').textContent.trim() }));
    t(tag + 'then "Waiting for the office" with the amount and account, a Cancel button, no form, and a "sent" line', w.card && w.cancel && !w.form && /200/.test(w.card_t) && /0911223344/.test(w.card_t) && w.msg.length > 0, JSON.stringify(w));
    t(tag + 'balance shows 340 after the hold', /340/.test(w.bal), w.bal);
    t(tag + 'the waiting card is gold-outlined and there is still only ONE gold filled button (none: Cancel is plain)', (await gold()).length === 0);
    // history
    const hs = await p.evaluate(() => [...document.querySelectorAll('#dpo .dpo-h')].map(e => e.textContent.replace(/\s+/g, ' ').trim()));
    t(tag + 'history: waiting, paid with reference TB778899, not paid with the reason', hs.length === 3 && /TB778899/.test(hs[1]) && /Account name does not match/.test(hs[2]), JSON.stringify(hs));
    // cancel
    S.calls.length = 0; await p.click('#dpo [data-a="cancel"]'); await p.waitForTimeout(900);
    const c2 = await p.evaluate(() => ({ form: !!document.getElementById('dpo-amt'), bal: document.querySelector('#dpo .dpo-bal b').textContent, msg: document.getElementById('dpo-msg').textContent.trim() }));
    t(tag + 'Cancel sends driver_payout_cancel for this request, the form comes back, balance 540, a line says so', S.calls.length === 1 && S.calls[0].id === 9 && c2.form && /540/.test(c2.bal) && c2.msg.length > 0, JSON.stringify([S.calls, c2]));
    // server says one is already waiting
    S.mode = 'open'; await p.click('#dpo [data-way="cbe"]'); await p.waitForTimeout(200); await fill('200', '1000123456789', 'Alem T'); m = await goBtn();
    t(tag + 'a server "already waiting" answer shows its own plain line', m && (am ? ET.test(m) : /already have a cash-out waiting/.test(m)), m);
    S.mode = 'ok';
    // wallet = instant, existing action
    S.calls.length = 0; await p.click('#dpo [data-way="etelpay"]'); await p.waitForTimeout(200);
    const lbl = await txt(p, '#dpo .dpo-main'); await p.fill('#dpo-amt', '120'); await p.click('#dpo .dpo-main'); await p.waitForTimeout(900);
    t(tag + 'the wallet way says "Cash out now" and sends driver_cashout (the old instant action) with the amount', S.calls.length === 1 && S.calls[0].amount === 120 && (am ? ET.test(lbl) : lbl === 'Cash out now'), JSON.stringify([S.calls, lbl]));
    // Escape and close
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    t(tag + 'Escape closes the sheet', await p.evaluate(() => document.getElementById('dpo').hidden && !document.documentElement.hasAttribute('data-dpo')));
    // failed load
    S.failOptions = true; await p.evaluate(() => window.openCashoutModal()); await p.waitForTimeout(900);
    const fl = await p.evaluate(() => ({ t: document.querySelector('#dpo .dpo-p').textContent.trim(), retry: !!document.querySelector('#dpo [data-a="retry"]') }));
    t(tag + 'a failed load says so and offers Try again', fl.retry && (am ? ET.test(fl.t) : fl.t === 'Could not load. Try again.'), JSON.stringify(fl));
    S.failOptions = false; await p.click('#dpo [data-a="retry"]'); await p.waitForTimeout(800);
    t(tag + 'Try again loads the sheet', await p.evaluate(() => !!document.querySelector('#dpo .dpo-bal')));
    t(tag + 'no page errors', r.errs.length === 0, r.errs.join(' | ')); await r.ctx.close();
  }
  await b.close(); srv.close();
  console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); if (fails.length) { console.log('FAILED:'); fails.forEach(f => console.log(f)); process.exit(1); }
})();
