// Checkout: the receipt is looked up right after the customer sends it (js/customer-receipt.js). Real customer.html, mocked API.
// Needs Playwright (node).   node delivery/tests/ui_customer_receipt.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(''); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Test', role: 'customer' })); } catch (e) {} });
  const p = await ctx.newPage(); const errs = []; const sent = []; let answer = 'confirmed';
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/api/boot.php**', r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (!d.action) d.action = new URL(r.request().url()).searchParams.get('action'); sent.push(d.action); let data = {};
    if (d.action === 'confirm_bank_payment') data = { payment_id: 55, status: 'pending' };
    else if (d.action === 'customer_receipt_check') { data = { result: answer }; }
    else if (d.action === 'customer_get_items') data = { items: [], count: 0 };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(HOST + '/delivery/customer.html', { waitUntil: 'load' }); await p.waitForTimeout(2000);
  await p.evaluate(() => { window.__toasts = []; const o = window.showToast; window.showToast = function (m) { window.__toasts.push(String(m)); return o && o.apply(this, arguments); }; });
  const r = await p.evaluate(async () => { const x = await api('confirm_bank_payment', { order_id: 1, bank: 'cbe', amount: 10, reference_no: 'abc' }); await new Promise(z => setTimeout(z, 600)); return x; });
  t('the checkout still gets its own answer', r && r.data && r.data.payment_id === 55);
  t('the receipt is then checked', sent.includes('customer_receipt_check'));
  t('the customer is told the bank confirms it', (await p.evaluate(() => window.__toasts)).some(m => /bank confirms your receipt/i.test(m)));
  answer = 'team_will_check';
  await p.evaluate(async () => { window.__toasts = []; await api('confirm_bank_payment', { order_id: 1, bank: 'cbe', amount: 10, reference_no: 'abc' }); await new Promise(z => setTimeout(z, 600)); });
  t('otherwise nothing extra is said', (await p.evaluate(() => window.__toasts)).length === 0);
  const hint = await p.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<div id="bank-form"><input id="bank-ref"></div>'); updateBankForm('cbe'); return [document.getElementById('bank-ref').placeholder, (document.getElementById('bank-ref-tip') || {}).textContent]; });
  t('CBE asks for the receipt link', /receipt link/i.test(hint[0]) && /receipt link from the CBE app/i.test(hint[1]), JSON.stringify(hint));
  t('no page errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(String(e).slice(0, 1500)); process.exit(1); });
