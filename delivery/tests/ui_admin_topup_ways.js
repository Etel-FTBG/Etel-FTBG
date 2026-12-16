// Admin "Top-up ways" card (Ride Payments page), real admin-kit.js + admin-topup-ways.js on a bare page with a mocked API. Needs Playwright (node).
//   node delivery/tests/ui_admin_topup_ways.js        ETEL_ROOT=/older/checkout node delivery/tests/ui_admin_topup_ways.js   (fails on the old code)
// The card lists the four ways with their switch and text, tells the admin why an enabled way is not shown yet, sends exactly what was typed,
// never lets a server value become markup, and keeps the Ride Payments loader working.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (q.url === '/page') { r.setHeader('content-type', 'text/html'); return r.end('<!doctype html><html><body><div id="panel"><div id="ridepay-body"></div></div></body></html>'); }
  if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', p.endsWith('.js') ? 'application/javascript' : 'text/css'); r.end(fs.readFileSync(p)); });
const WAYS = [{ key: 'etelpay', enabled: 1, details: '', blocked: '' }, { key: 'chapa', enabled: 1, details: '', blocked: 'Chapa has no secret key yet (Admin, Payments and banks).' },
  { key: 'bank', enabled: 0, details: '<img src=x onerror="window.__xss=1">', blocked: '' }, { key: 'cash', enabled: 0, details: '', blocked: 'Write the office or agent text first.' }];
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const W of (process.env.ONE ? [390] : [390, 1100])) {
    const tag = W + ': ', ctx = await b.newContext({ viewport: { width: W, height: 800 } }), p = await ctx.newPage(), errs = [], saved = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('**/delivery/api/boot.php', async r => { let bd = {}; try { bd = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const send = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
      if (bd.action === 'admin_topup_ways_get') return send({ ways: WAYS, banks: 2 }); if (bd.action === 'admin_topup_ways_save') { saved.push(bd); return send({ saved: 4, message: 'Saved.' }); } send({}); });
    await p.goto(HOST + '/page'); await p.evaluate(() => { window.__loads = 0; window.ridePaymentsLoad = function () { window.__loads++; }; });
    await p.addScriptTag({ url: HOST + '/delivery/js/admin-kit.js' }); await p.addScriptTag({ url: HOST + '/delivery/js/admin-topup-ways.js' }).catch(() => {});
    await p.evaluate(() => window.ridePaymentsLoad()); await p.waitForSelector('#ridepay-ways .tw-row', { timeout: 4000 }).catch(() => {});
    const s = await p.evaluate(() => ({ rows: [...document.querySelectorAll('#ridepay-ways .tw-row')].map(e => [e.getAttribute('data-key'), e.querySelector('[data-en]').checked, e.querySelector('.tw-warn') ? e.querySelector('.tw-warn').textContent : '']),
      before: document.getElementById('ridepay-ways') && document.getElementById('ridepay-ways').nextElementSibling && document.getElementById('ridepay-ways').nextElementSibling.id, loads: window.__loads, xss: window.__xss || 0, ta: document.querySelector('[data-tx="bank"]') && document.querySelector('[data-tx="bank"]').value, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    t(tag + 'four ways, the right ones switched on', s.rows.map(x => x[0]).join() === 'etelpay,chapa,bank,cash' && s.rows.map(x => x[1]).join() === 'true,true,false,false', JSON.stringify(s.rows));
    t(tag + 'an enabled way that cannot show says why; a switched-off one stays quiet', /Chapa has no secret key/.test(s.rows[1][2]) && s.rows[3][2] === '', JSON.stringify(s.rows.map(x => x[2])));
    t(tag + 'the card sits above the Ride Payments body and the old loader still runs', s.before === 'ridepay-body' && s.loads === 1, JSON.stringify([s.before, s.loads]));
    t(tag + 'a server value never becomes markup', s.xss === 0 && /<img/.test(s.ta || ''), JSON.stringify([s.xss, s.ta]));
    t(tag + 'no sideways scroll', s.sw <= s.cw + 1, s.sw + '>' + s.cw);
    await p.evaluate(() => { document.querySelector('[data-en="cash"]').click(); document.querySelector('[data-tx="cash"]').value = 'Etel office, Piassa'; });
    await p.evaluate(() => document.querySelector('[data-save]').click()); await p.waitForTimeout(500);
    const b1 = saved[0] && saved[0].ways;
    t(tag + 'Save sends all four ways with what was typed', b1 && b1.cash && b1.cash.enabled === 1 && b1.cash.details === 'Etel office, Piassa' && b1.etelpay.enabled === 1 && b1.bank.enabled === 0, JSON.stringify(saved[0]));
    t(tag + 'no page errors', errs.length === 0, errs.join(' | ')); await ctx.close();
  }
  await b.close(); srv.close(); console.log(pass + ' pass, ' + fails.length + ' fail'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
