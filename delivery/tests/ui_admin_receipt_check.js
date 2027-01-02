// Admin > Payments: "Check the receipt" in the payment dialog. Real admin.html, mocked API, real clicks.
// Needs Playwright (node).   node delivery/tests/ui_admin_receipt_check.js   (SHOTS=dir saves pictures)
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(''); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
const base = { order_id: 1, customer: 'Test Customer', phone: '0911000001', total: 615, paid: 0, due: 615, says: 615, missing: 0, can_part: 0, created_at: '2027-01-03 10:00:00', waiting_min: 5, checks: [], ref_before: null, ok: 1, receipt: null };
const ROWS = [Object.assign({}, base, { key: 'bank:1', type: 'bank', id: 1, method: 'CBE', order_code: 'ORD-A', reference: 'FT26AAAA0001' }), Object.assign({}, base, { key: 'telebirr:2', type: 'telebirr', id: 2, method: 'Telebirr', order_code: 'ORD-B', reference: 'ETEL123' })];
const REC = { ref: 'FT26AAAA0001', amount: 615, currency: 'ETB', from: 'ABEBE <img src=x onerror=window.HACK=1>', to: 'ETEL', to_account: '1****5236', date: 'Jan 3, 2027, 9:05 AM' };
const ANSWER = { good: { verdict: 'match', problems: [], receipt: REC, open_url: 'https://mbreciept.cbe.com.et/good' }, other: { verdict: 'problem', problems: ['other_account'], receipt: Object.assign({}, REC, { to_account: '1****9999' }), open_url: 'javascript:alert(1)' },
  FT26AAAA0001: { verdict: 'need_link', message: 'CBE does not answer for an FT number alone.' }, DT12AB34CD: { verdict: 'open_page', problems: [], receipt: null, open_url: 'https://transactioninfo.ethiotelecom.et/receipt/DT12AB34CD' } };
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  await Promise.all([{ n: 'desktop', w: 1300, h: 1000 }, { n: 'mobile', w: 390, h: 844 }].map(async mode => {
    const n = mode.n, ctx = await b.newContext({ viewport: { width: mode.w, height: mode.h }, serviceWorkers: 'block', deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
    await ctx.addInitScript(() => { window.ETEL_CAPS = ['*']; try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Owner', role: 'admin' })); } catch (e) {} });
    const p = await ctx.newPage(); const errs = []; const sent = [];
    p.on('pageerror', e => { if (!/admin-home\.js/.test(e.stack || '')) errs.push(e.message); });
    await p.route('**/api/boot.php**', r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = d.action; let data = {};
      if (a === 'admin_get_my_capabilities') data = { capabilities: ['*'], role: 'admin' };
      else if (a === 'admin_payments_page') data = { rows: ROWS, counts: { confirm: 2, cash_count: 0, cash_total: 0, refunds: 0, payouts: 0 } };
      else if (a === 'admin_receipt_check') { sent.push(d); data = ANSWER[d.input] || {}; }
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
    await p.goto(HOST + '/delivery/admin.html', { waitUntil: 'load' }); await p.waitForTimeout(2000);
    await p.evaluate(() => { switchPage('telebirr', document.querySelector('.nav-item[data-page="telebirr"]')); });
    await p.locator('#payp button.ordp-code[data-pay="bank:1"]').click();
    const dlg = p.locator('#payp-dlg'), go = dlg.locator('[data-rc-go]'), inp = dlg.locator('#payp-rc');
    const shot = async x => { if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, n + '-' + x + '.png') }); };
    t(n + ': the customer reference is filled in', await inp.inputValue() === 'FT26AAAA0001');
    await go.click(); await dlg.getByText('does not answer for an FT number alone').waitFor({ timeout: 4000 });
    t(n + ': the link that was asked for is explained', true);
    await inp.fill('other'); await go.click(); await dlg.getByText('The money did not go to our account.').waitFor({ timeout: 4000 });
    t(n + ': an unsafe address is never a link', await dlg.locator('a').count() === 0);
    t(n + ': no line of the lists is cut off', await p.evaluate(() => Array.from(document.querySelectorAll('#payp-dlg .payp-sum')).every(x => x.scrollHeight <= x.clientHeight + 1)));
    await shot('problem');
    await inp.fill('good'); await go.click(); await dlg.getByText('The bank confirms this receipt.').waitFor({ timeout: 4000 });
    t(n + ': the receipt facts are shown', /615\.00/.test(await dlg.innerText()) && /5236/.test(await dlg.innerText()));
    t(n + ': the official receipt opens', await dlg.locator('a').getAttribute('href') === 'https://mbreciept.cbe.com.et/good');
    t(n + ': bank text is not run as HTML', !(await p.evaluate(() => window.HACK)) && /<img/.test(await dlg.innerText()));
    t(n + ': Confirm stays with the person', await dlg.locator('[data-pay-go]').isEnabled());
    t(n + ': nothing runs off the side', await p.evaluate(() => { const x = document.querySelector('#payp-dlg .payp-box'); return x.scrollWidth <= x.clientWidth + 1; }));
    await shot('match');
    await dlg.locator('.po-h [data-pay-close]').click();
    t(n + ': the list shows the result', /Bank confirms/.test(await p.locator('#payp').innerText()));
    await p.locator('#payp button.ordp-code[data-pay="telebirr:2"]').click();
    t(n + ': Telebirr starts empty (our own number is not a receipt)', await inp.inputValue() === '');
    await inp.fill('DT12AB34CD'); await go.click(); await dlg.getByText('Open the official Telebirr page.').waitFor({ timeout: 4000 });
    t(n + ': Telebirr gives the official page', await dlg.locator('a').getAttribute('href') === 'https://transactioninfo.ethiotelecom.et/receipt/DT12AB34CD');
    t(n + ': the right payment was asked about', sent.length === 4 && sent[3].type === 'telebirr' && sent[3].id === 2 && sent[0].type === 'bank' && sent[0].id === 1, JSON.stringify(sent));
    await shot('telebirr');
    t(n + ': no page errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }));
  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(String(e).slice(0, 1500)); process.exit(1); });
