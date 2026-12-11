// Audit C1: Admin > Payments > Confirmations shows the order total, warns when the amount is too low or the order is already paid,
// and does not let the admin press Confirm on those rows. Real admin.html, mocked API.
// Needs Playwright (node).   node delivery/tests/ui_admin_manual_pay.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(''); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
const BANK = [
  { id: 11, order_id: 1, bank: 'cbe', amount: '100.00', order_total: 300, amount_low: 1, order_payment_status: 'pending', reference_no: 'LOWREF', order_code: 'ORD-LOW', customer_name: 'Low Payer', created_at: '2026-12-11 10:00:00' },
  { id: 12, order_id: 2, bank: 'cbe', amount: '300.00', order_total: 300, amount_low: 0, order_payment_status: 'pending', reference_no: 'GOODREF', order_code: 'ORD-GOOD', customer_name: 'Good Payer', created_at: '2026-12-11 10:01:00' },
  { id: 13, order_id: 3, bank: 'abysinia', amount: '150.00', order_total: 150, amount_low: 0, order_payment_status: 'paid', reference_no: 'PAIDREF', order_code: 'ORD-PAID', customer_name: 'Paid Already', created_at: '2026-12-11 10:02:00' }
];
const TB = [{ id: 21, order_id: 4, phone: '+251911000099', amount: '100.00', order_total: 300, amount_low: 1, order_payment_status: 'pending', order_code: 'ORD-TB', customer_name: 'Tb Payer', created_at: '2026-12-11 10:03:00' }];
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const mode of [{ n: 'desktop', w: 1300, h: 900 }, { n: 'mobile', w: 390, h: 844 }]) {
    const ctx = await b.newContext({ viewport: { width: mode.w, height: mode.h }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { window.ETEL_CAPS = ['*']; try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Owner', role: 'admin' })); } catch (e) {} });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => { if (!/admin-home\.js/.test(e.stack || '')) errs.push(e.message); });
    await p.route('**/api/boot.php**', r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = d.action; let data = {};
      if (a === 'admin_get_my_capabilities') data = { capabilities: ['*'], role: 'admin' };
      else if (a === 'admin_list_bank_payments') data = { payments: BANK };
      else if (a === 'admin_list_telebirr_payments') data = { payments: TB };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
    await p.goto(HOST + '/delivery/admin.html', { waitUntil: 'load' }); await p.waitForTimeout(2300);
    const n = mode.n;
    await p.evaluate(() => { switchPage('telebirr', document.querySelector('.nav-item[data-page="telebirr"]')); }); await p.waitForTimeout(1200);
    await p.locator('#pay-hub [data-seg="tab"][data-val="confirm"]').click(); await p.waitForTimeout(500);
    const hub = p.locator('#pay-hub'); const txt = await hub.innerText();
    t(n + ': the list shows the order total next to the amount sent', /ORD-LOW/.test(txt) && /100/.test(txt) && /300/.test(txt), txt.slice(0, 300));
    t(n + ': a low amount has a red note in words', /less than the order total/i.test(txt));
    t(n + ': an already paid order has a red note in words', /already paid/i.test(txt));
    const dis = async (sel) => p.locator('#pay-hub ' + sel).isDisabled();
    t(n + ': Confirm is off for the low bank amount', await dis('[data-bk-ok="11"]'));
    t(n + ': Confirm is on for the full bank amount', !(await dis('[data-bk-ok="12"]')));
    t(n + ': Confirm is off for the already paid order', await dis('[data-bk-ok="13"]'));
    t(n + ': Confirm is off for the low Telebirr amount', await dis('[data-tb-ok="21"]'));
    t(n + ': Reject stays on for a low row', !(await dis('[data-bk-no="11"]')));
    t(n + ': no page errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
