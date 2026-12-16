// Driver Top up (Phase 2 Money), the REAL driver page with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_topup.js        ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_topup.js   (fails on the old code)
// At 360/390/430 wide, light and dark, English and Amharic:
//  the two old Top Up buttons open ONE chooser that lists only the ways the server sent (Etel Pay, Chapa, Bank, Cash), nothing when none are on;
//  each way has its own form; empty fields are refused with a clear line; the right server action is called with the right fields;
//  text 13px+, targets 44px+, text contrast AA in light and dark, no sideways scroll, no page errors; other modals lose the top-up look
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });

const WAYS = [{ key: 'etelpay', phone: '0911000001', details: '' }, { key: 'chapa', details: '' },
  { key: 'bank', banks: [{ display_name: 'Abyssinia', account_name: 'ETEL Hawassa', account_number: '1234567890' }, { display_name: 'CBE', account_name: 'ETEL Hawassa', account_number: '9876543210' }], details: '' },
  { key: 'cash', details: 'Etel office, Piassa, Hawassa. Phone 0911000000. Open 8 to 5.' }];
async function load(b, HOST, W, theme, lang, ways, query) {
  const ctx = await b.newContext({ viewport: { width: W, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_theme', th);
    localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'driver', roles: ['driver', 'customer'], name: 'Tesfaye M', phone: '0911000218' })); }, [lang, theme]);
  ctx.setDefaultTimeout(6000); const p = await ctx.newPage(); const errs = [], seen = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  await p.route('**/blank-chapa', r => r.fulfill({ contentType: 'text/html', body: '<p>chapa</p>' }));
  await p.route('**/api/boot.php**', async r => { const u = new URL(r.request().url()); let bd = {}; try { bd = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = u.searchParams.get('action') || bd.action;
    const send = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
    if (a === 'get_patch_info') return send({ version: 'v27' });
    if (a === 'driver_get_commission') return send({ rate: 0.05, phase: 'standard', ends_on: '', standard_rate: 0.05 });
    if (a === 'driver_get_debt') return send({ owed: 180, limit: 500, blocked: false, left: 320 });
    if (/^driver_topup|^driver_submit_manual_topup/.test(a || '')) seen.push(bd);
    if (a === 'driver_topup_ways') return send({ ways });
    if (a === 'driver_topup_chapa_init') return send({ checkout_url: HOST + '/blank-chapa', tx_ref: 'EDU-7-X', amount: bd.amount });
    if (a === 'driver_topup_cash_request') return send({ id: 1, status: 'pending', message: 'Your cash top-up is saved.' });
    if (a === 'driver_topup_etel_money') return send({ status: 'pending', message: 'Payment verified. Pending approval.' });
    send({}); });
  await p.goto(HOST + '/delivery/driver/index.html' + (query || ''), { waitUntil: 'load' }); await p.waitForTimeout(3500);
  await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  return { p, ctx, errs, seen };
}
const inter = (a, b) => a && b && !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top || b.bottom <= a.top);
const R = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0) return null; return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; }, sel);



const lum = c => { const m = c.match(/[\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const ETH = /[ሀ-፿]/;
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/driver/index.html'), 'utf8');
  t('driver/index.html loads driver-topup.css and driver-topup.js', /driver-topup\.css/.test(idx) && /driver-topup\.js/.test(idx));
  for (const W of (process.env.ONE ? [390] : [360, 390, 430])) for (const theme of (process.env.ONE ? ['light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? ['en'] : ['en', 'am'])) {
    const tag = W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
    const r = await load(b, HOST, W, theme, lang, WAYS); const p = r.p;
    try {
    await p.waitForFunction(() => window.openDriverModal && window.drvApi, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(600);
    t(tag + 'both old buttons are taken over', await p.evaluate(() => /driver_topup_ways/.test(String(window.openEtelMoneyTopup)) && /driver_topup_ways/.test(String(window.openManualTopupModal))));
    await p.evaluate(() => document.querySelector('.etel-money-btn').click());
    await p.waitForSelector('#drv-modal-box.tw-on .tw-row', { timeout: 5000 }).catch(() => {});
    const L = await p.evaluate(() => { const bx = document.getElementById('drv-modal-box'); return { open: document.getElementById('drv-modal-bg').classList.contains('open'), on: bx.classList.contains('tw-on'),
      rows: [...bx.querySelectorAll('.tw-row')].map(e => [e.getAttribute('data-way'), e.textContent.replace(/\s+/g, ' ').trim()]), title: document.getElementById('drv-modal-title').textContent }; });
    t(tag + 'the chooser opens in the themed modal', L.open && L.on, JSON.stringify(L));
    t(tag + 'four ways, in order, all named', L.rows.map(x => x[0]).join() === 'etelpay,chapa,bank,cash' && L.rows.every(x => x[1].length > 6), JSON.stringify(L.rows));
    t(tag + (am ? 'Amharic words' : 'English words'), am ? L.rows.every(x => ETH.test(x[1])) && ETH.test(L.title) : /Etel Pay/.test(L.rows[0][1]) && /Chapa|Card/.test(L.rows[1][1]) && /Bank/.test(L.rows[2][1]) && /Cash/.test(L.rows[3][1]) && L.title === 'Top up', JSON.stringify([L.title, L.rows[0]]));
    const audit = async (label) => { const q = await p.evaluate(() => { const box = document.getElementById('drv-modal-box'); const bgOf = e => { for (let n = e; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; const m = c.match(/[\d.]+/g); if (m && (m.length < 4 || +m[3] > 0.95)) return c; } return 'rgb(255,255,255)'; };
      const out = [], small = [], tg = []; const vis = e => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden';
      box.querySelectorAll('*').forEach(e => { if (!vis(e)) return; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); const cs = getComputedStyle(e);
        if (own) { if (parseFloat(cs.fontSize) < 13) small.push(e.className + ':' + cs.fontSize); out.push([e.className || e.tagName, cs.color, bgOf(e)]); }
        if ((e.tagName === 'BUTTON' || e.tagName === 'INPUT') && e.type !== 'file') { const rc = e.getBoundingClientRect(); if (rc.height < 43.5 || rc.width < 43.5) tg.push(e.className + ':' + Math.round(rc.height) + 'x' + Math.round(rc.width)); } });
      return { out, small, tg, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }; });
      const low = q.out.filter(x => ratio(x[1], x[2]) < 4.5).map(x => x[0] + ' ' + x[1] + ' on ' + x[2]);
      t(tag + label + ': text contrast AA', low.length === 0, low.join(' | ')); t(tag + label + ': text 13px+', q.small.length === 0, q.small.join()); t(tag + label + ': buttons and fields 44px+', q.tg.length === 0, q.tg.join());
      t(tag + label + ': no sideways scroll', q.sw <= q.cw + 1, q.sw + '>' + q.cw); };
    await audit('chooser');
    const open = async (k) => { await p.evaluate(k => document.querySelector('[data-way="' + k + '"]').click(), k); await p.waitForSelector('#tw-go', { timeout: 4000 }).catch(() => {}); };
    const back = async () => { await p.evaluate(() => document.querySelector('[data-act="back"]').click()); await p.waitForSelector('.tw-row', { timeout: 4000 }).catch(() => {}); };
    const txt = () => p.evaluate(() => document.getElementById('drv-modal-body').textContent.replace(/\s+/g, ' '));
    const click = (s) => p.evaluate(s => document.querySelector(s).click(), s);
    // Etel Pay
    await open('etelpay'); let s = await txt();
    t(tag + 'Etel Pay shows the number and amount + reference fields', /0911000001/.test(s) && await p.evaluate(() => !!document.getElementById('tw-amt') && !!document.getElementById('tw-ref')), s.slice(0, 120));
    t(tag + 'ONE gold button on the form', await p.evaluate(() => [...document.querySelectorAll('#drv-modal-body button')].filter(e => { const m = getComputedStyle(e).backgroundColor.match(/\d+/g); return m && +m[0] > 200 && +m[1] > 150 && +m[2] < 100; }).length === 1));
    await audit('Etel Pay form');
    await click('#tw-go'); await p.waitForTimeout(150); s = await txt(); t(tag + 'empty amount is refused with a line', am ? ETH.test(await p.evaluate(() => document.getElementById('tw-msg').textContent)) : /Type the amount first/.test(s), s.slice(-90));
    await p.fill('#tw-amt', '200'); await click('#tw-go'); await p.waitForTimeout(150); s = await txt(); t(tag + 'missing reference is refused', am ? ETH.test(await p.evaluate(() => document.getElementById('tw-msg').textContent)) : /Type the Etel Pay reference/.test(s), s.slice(-90));
    await p.fill('#tw-ref', 'TX-ABC123'); await click('#tw-go'); await p.waitForTimeout(900);
    t(tag + 'driver_topup_etel_money called with amount and reference', r.seen.some(x => x.action === 'driver_topup_etel_money' && x.amount === 200 && x.tx_ref === 'TX-ABC123'), JSON.stringify(r.seen));
    s = await txt(); t(tag + 'the saved line shows', /Pending approval|saved|ተቀምጧል|Payment verified/.test(s), s.slice(0, 120));
    await p.evaluate(() => document.querySelector('[data-act="close"]').click());
    // Bank
    await p.evaluate(() => document.querySelector('.etel-money-btn.ghost').click()); await p.waitForSelector('.tw-row', { timeout: 4000 }).catch(() => {});
    await open('bank'); s = await txt(); t(tag + 'Bank shows both accounts and a receipt photo button', /1234567890/.test(s) && /9876543210/.test(s) && await p.evaluate(() => !!document.getElementById('tw-photo')), s.slice(0, 160));
    await audit('Bank form');
    await p.fill('#tw-amt', '300'); await click('#tw-go'); await p.waitForTimeout(150); s = await txt(); t(tag + 'bank without a photo is refused and nothing is sent', !r.seen.some(x => x.receipt_image_url !== undefined && x.amount === 300), JSON.stringify(r.seen.slice(-1)));
    await back();
    // Cash
    await open('cash'); s = await txt(); t(tag + 'Cash shows the office text', /Piassa/.test(s), s.slice(0, 120));
    await audit('Cash form');
    await p.fill('#tw-amt', '250'); await click('#tw-go'); await p.waitForTimeout(900);
    t(tag + 'driver_topup_cash_request called with the amount', r.seen.some(x => x.action === 'driver_topup_cash_request' && x.amount === 250), JSON.stringify(r.seen.slice(-2)));
    await p.evaluate(() => document.querySelector('[data-act="close"]').click());
    // Chapa
    await p.evaluate(() => window.openEtelMoneyTopup()); await p.waitForSelector('.tw-row', { timeout: 4000 }).catch(() => {});
    await open('chapa'); await audit('Chapa form'); await p.fill('#tw-amt', '120'); await click('#tw-go'); await p.waitForTimeout(1500);
    t(tag + 'driver_topup_chapa_init called, then the page goes to the Chapa address', r.seen.some(x => x.action === 'driver_topup_chapa_init' && x.amount === 120) && /blank-chapa/.test(p.url()), p.url());
    } catch (e) { t(tag + 'no crash', false, String(e && e.message).slice(0, 200)); }
    t(tag + 'no page errors', r.errs.length === 0, r.errs.join(' | ').slice(0, 200));
    await r.ctx.close();
  }
  // nothing on, one way on, other modals, Chapa return
  { const r = await load(b, HOST, 390, 'light', 'en', []); const p = r.p; await p.waitForFunction(() => window.openDriverModal && window.drvApi, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(600);
    await p.evaluate(() => window.openEtelMoneyTopup()); await p.waitForTimeout(900); const s = await p.evaluate(() => document.getElementById('drv-modal-body').textContent);
    t('no ways on: the empty line, no rows', /No top-up ways are open now/.test(s) && (await p.evaluate(() => document.querySelectorAll('.tw-row').length)) === 0, s.slice(0, 100));
    await p.evaluate(() => window.openDriverModal('Other', '<p>hello</p>')); t('another modal loses the top-up look', await p.evaluate(() => !document.getElementById('drv-modal-box').classList.contains('tw-on')));
    await r.ctx.close(); }
  { const r = await load(b, HOST, 390, 'light', 'en', [WAYS[3]]); const p = r.p; await p.waitForFunction(() => window.openDriverModal && window.drvApi, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(600);
    await p.evaluate(() => window.openEtelMoneyTopup()); await p.waitForTimeout(900); const n = await p.evaluate(() => [...document.querySelectorAll('.tw-row')].map(e => e.getAttribute('data-way')).join());
    t('only cash on: only the cash row', n === 'cash', n); await r.ctx.close(); }
  { const r = await load(b, HOST, 390, 'light', 'en', WAYS, '?chapa=completed&tx_ref=EDU-7-ABC'); const p = r.p; await p.waitForTimeout(2500); const s = await p.evaluate(() => (document.getElementById('drv-modal-body') || {}).textContent || '');
    t('back from Chapa: "Payment received" shows once and the marks leave the address', /Payment received/.test(s) && !/chapa=/.test(p.url()), s.slice(0, 80) + ' ' + p.url()); await r.ctx.close(); }
  await b.close(); srv.close(); console.log(pass + ' pass, ' + fails.length + ' fail'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
