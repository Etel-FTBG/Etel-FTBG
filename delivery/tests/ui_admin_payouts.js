// Admin Ride Payments > "Cash-outs" tab (driver Telebirr / bank requests), real admin-kit.js + admin-ride-payments.js on a bare page with a mocked API. Needs Playwright (node).
//   node delivery/tests/ui_admin_payouts.js        ETEL_ROOT=/older/checkout node delivery/tests/ui_admin_payouts.js   (fails on the old code: no tab)
// The tab is there with the number waiting; a waiting request shows the driver, the amount, the way, the account number and name; Mark paid asks for the transfer
// reference (required) and sends it; Reject asks for a reason (required) and sends it; a decided request has no buttons; a server value never becomes markup.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (q.url === '/page') { r.setHeader('content-type', 'text/html'); return r.end('<!doctype html><html><body><div id="panel"><div id="ridepay-body"></div></div></body></html>'); }
  if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', p.endsWith('.js') ? 'application/javascript' : 'text/css'); r.end(fs.readFileSync(p)); });
const ROWS = [
  { id: 11, user_id: 3, amount: '300.00', method: 'telebirr', account_number: '0911223344', account_name: 'Alem Tadesse', status: 'requested', created_at: '2026-12-28 08:00:00', driver_name: 'Alem Tadesse', driver_phone: '+251911000002' },
  { id: 10, user_id: 4, amount: '150.00', method: 'cbe', account_number: '1000123456789', account_name: '<img src=x onerror="window.__xss=1">', status: 'requested', created_at: '2026-12-28 07:00:00', driver_name: 'Beza K', driver_phone: '+251911000003' },
  { id: 9, user_id: 3, amount: '200.00', method: 'abyssinia', account_number: '123456789', account_name: 'Alem Tadesse', status: 'paid', reference: 'TB778899', created_at: '2026-12-20 10:00:00', driver_name: 'Alem Tadesse', driver_phone: '+251911000002' },
  { id: 8, user_id: 4, amount: '100.00', method: 'telebirr', account_number: '0922334455', account_name: 'Beza K', status: 'rejected', note: 'Name does not match', created_at: '2026-12-19 10:00:00', driver_name: 'Beza K', driver_phone: '+251911000003' }];
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const W of (process.env.ONE ? [390] : [390, 1100])) {
    const tag = W + ': ', ctx = await b.newContext({ viewport: { width: W, height: 900 } }), p = await ctx.newPage(), errs = [], decided = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('**/delivery/api/boot.php', async r => { let bd = {}; try { bd = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const send = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
      if (bd.action === 'admin_ride_payments') return send({ totals: {}, period: {}, by_method: [], trend: [], drivers: [], payouts: [], topups: [], topup_history: [] });
      if (bd.action === 'admin_payout_list') return send({ requests: ROWS.filter(x => !decided.some(d => d.id === x.id && d.decision)), waiting: ROWS.filter(x => x.status === 'requested' && !decided.some(d => d.id === x.id)).length, waiting_amount: 450 });
      if (bd.action === 'admin_payout_decide') { decided.push(bd); return send({ id: bd.id, status: bd.decision }); } send({}); });
    await p.goto(HOST + '/page'); await p.addScriptTag({ url: HOST + '/delivery/js/admin-kit.js' }); await p.addScriptTag({ url: HOST + '/delivery/js/admin-ride-payments.js' });
    await p.evaluate(() => window.ridePaymentsLoad()); await p.waitForSelector('#ridepay-body .rp2-tabs', { timeout: 5000 }).catch(() => {});
    const tabs = await p.evaluate(() => [...document.querySelectorAll('#ridepay-body [data-seg="tab"]')].map(e => e.textContent.replace(/\s+/g, ' ').trim()));
    t(tag + 'a Cash-outs tab with the number waiting (2)', tabs.some(x => /^Cash-outs\s*2$/.test(x)), JSON.stringify(tabs));
    await p.click('#ridepay-body [data-val="cashouts"]'); await p.waitForTimeout(300);
    const s = await p.evaluate(() => ({ cards: [...document.querySelectorAll('#ridepay-body .rp2-tu')].map(e => e.textContent.replace(/\s+/g, ' ').trim()), pay: document.querySelectorAll('[data-pay]').length, nopay: document.querySelectorAll('[data-nopay]').length, xss: window.__xss || 0, head: (document.querySelector('#ridepay-body .rp2-note') || {}).textContent, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    t(tag + 'four requests; the waiting ones show driver, amount, way, account number and name', s.cards.length === 4 && /Alem Tadesse/.test(s.cards[0]) && /ETB 300/.test(s.cards[0]) && /Telebirr/.test(s.cards[0]) && /0911223344/.test(s.cards[0]) && /CBE/.test(s.cards[1]) && /1000123456789/.test(s.cards[1]), JSON.stringify(s.cards));
    t(tag + 'only the 2 waiting ones have Mark paid and Reject; paid shows its reference, rejected its reason', s.pay === 2 && s.nopay === 2 && /TB778899/.test(s.cards[2]) && /Name does not match/.test(s.cards[3]), JSON.stringify([s.pay, s.nopay]));
    t(tag + 'the head line says how many wait and how much to pay by hand', /2 waiting/.test(s.head || '') && /450/.test(s.head || ''), s.head);
    t(tag + 'a server value never becomes markup; no sideways scroll', s.xss === 0 && s.sw <= s.cw + 1, JSON.stringify([s.xss, s.sw, s.cw]));
    // Mark paid needs a reference
    await p.click('[data-pay="11"]'); await p.waitForSelector('.ak-modal [data-reason]');
    const dlg = await p.evaluate(() => ({ title: document.getElementById('ak-cf-title').textContent, text: document.getElementById('ak-cf-text').textContent }));
    t(tag + 'Mark paid says the amount, the way and the account, and asks for the transfer reference', /paid/i.test(dlg.title) && /ETB 300/.test(dlg.text) && /Telebirr 0911223344/.test(dlg.text), JSON.stringify(dlg));
    await p.click('.ak-modal [data-yes]'); await p.waitForTimeout(200);
    t(tag + 'without a reference it does not send', decided.length === 0 && await p.evaluate(() => !!document.querySelector('.ak-modal')), JSON.stringify(decided));
    await p.fill('.ak-modal [data-reason]', 'TB123456'); await p.click('.ak-modal [data-yes]'); await p.waitForTimeout(700);
    t(tag + 'with a reference it sends decision paid + the reference, once', decided.length === 1 && decided[0].id === 11 && decided[0].decision === 'paid' && decided[0].reference === 'TB123456', JSON.stringify(decided));
    // Reject needs a reason
    await p.click('[data-nopay="10"]'); await p.waitForSelector('.ak-modal [data-reason]'); await p.click('.ak-modal [data-yes]'); await p.waitForTimeout(200);
    t(tag + 'Reject without a reason does not send', decided.length === 1 && await p.evaluate(() => !!document.querySelector('.ak-modal')));
    await p.fill('.ak-modal [data-reason]', 'Account number is wrong'); await p.click('.ak-modal [data-yes]'); await p.waitForTimeout(700);
    t(tag + 'with a reason it sends decision rejected + the note', decided.length === 2 && decided[1].id === 10 && decided[1].decision === 'rejected' && decided[1].note === 'Account number is wrong', JSON.stringify(decided));
    t(tag + 'no page errors', errs.length === 0, errs.join(' | ')); await ctx.close();
  }
  await b.close(); srv.close(); console.log(pass + ' pass, ' + fails.length + ' fail'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
