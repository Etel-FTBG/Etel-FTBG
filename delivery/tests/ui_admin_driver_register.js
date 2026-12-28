// Admin "Register a driver" wizard: the Licence step asks for the licence END date (real admin-kit.js + admin-driver-register.js on a bare page, mocked API).
// Needs Playwright (node).   node delivery/tests/ui_admin_driver_register.js     ETEL_ROOT=/older/checkout node delivery/tests/ui_admin_driver_register.js  (fails on old code)
// Step 4 shows "Licence valid until" (a date, not in the past, marked required); with licence details but no end date, or a past one, Next stays on the step with a plain line;
// a good date moves on; the Review list has "Licence end date" (not done until filled) and the driver cannot be switched on without it; Register sends license_expiry_date.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (q.url === '/page') { r.setHeader('content-type', 'text/html'); return r.end('<!doctype html><html><head><meta charset="utf-8"></head><body><div id="panel"></div></body></html>'); }
  if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', p.endsWith('.js') ? 'application/javascript' : 'text/css'); r.end(fs.readFileSync(p)); });
const setv = (p, sel, v) => p.evaluate(([s, v]) => { const e = document.querySelector(s); e.removeAttribute('readonly'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, [sel, v]);
const iso = off => { const d = new Date(); d.setDate(d.getDate() + off); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const W of (process.env.ONE ? [390] : [390, 1100])) {
    const tag = W + ': ', ctx = await b.newContext({ viewport: { width: W, height: 900 } }), p = await ctx.newPage(), errs = [], sent = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('**/delivery/api/boot.php', async r => { let bd = {}; try { bd = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const send = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
      if (bd.action === 'ride_get_vehicle_types') return send({ vehicle_types: ['bajaj', 'car'], base_fares: {} });
      if (bd.action === 'admin_register_driver') { sent.push(bd); return send({ user_id: 9, activated: false, identity_check: 'not_checked', missing: [], message: 'ok' }); } send({}); });
    await p.goto(HOST + '/page'); await p.addScriptTag({ url: HOST + '/delivery/js/admin-kit.js' }); await p.addScriptTag({ url: HOST + '/delivery/js/admin-driver-register.js' });
    await p.evaluate(() => window.EtelDriverRegister.open()); await p.waitForSelector('.ak-drv #dv-body', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(500);
    const next = async () => { await p.click('.ak-drv [data-next]'); await p.waitForTimeout(250); };
    const msg = () => p.evaluate(() => { const bad = document.querySelector('.ak-drv [data-f].bad small'); return bad ? bad.textContent.trim() : ''; });
    const stepNow = () => p.evaluate(() => (document.querySelector('.ak-drv .dv-h') || {}).textContent);
    // jump to the Licence step (the step list is clickable)
    await p.click('.ak-drv [data-step="3"]'); await p.waitForTimeout(300);
    const s3 = await p.evaluate(() => { const e = document.getElementById('dv-lexp'); const f = e && e.closest('[data-f]'); return e ? { type: e.type, min: e.min, label: f.querySelector('span').textContent.replace(/\s+/g, ' ').trim(), req: !!f.querySelector('em'), hint: f.querySelector('small').textContent } : null; });
    t(tag + 'the Licence step has "Licence valid until": a date, not before today, marked required, with a hint', s3 && s3.type === 'date' && s3.min === iso(0) && /^Licence valid until/.test(s3.label) && s3.req && /printed on the licence/.test(s3.hint), JSON.stringify(s3));
    await setv(p, '#dv-lname', 'Alem Tadesse'); await setv(p, '#dv-lnum', 'DL-123'); await setv(p, '#dv-ldob', '1990-05-17');
    await next(); let m = await msg();
    t(tag + 'licence details but NO end date: Next stays here and asks for it', (await stepNow()) === 'Driving licence' && /valid until/.test(m), JSON.stringify([await stepNow(), m]));
    await setv(p, '#dv-lexp', iso(-3)); await next(); m = await msg();
    t(tag + 'an end date in the past: refused with "already ended"', (await stepNow()) === 'Driving licence' && /already ended/.test(m), JSON.stringify([await stepNow(), m]));
    await setv(p, '#dv-lexp', iso(400)); await next();
    t(tag + 'a good end date lets Next go on (Selfie)', (await stepNow()) === 'Selfie', await stepNow());
    // Review list
    await p.click('.ak-drv [data-step="6"]'); await p.waitForTimeout(300);
    const rv = await p.evaluate(() => [...document.querySelectorAll('.ak-drv .dv-ck')].map(e => [e.querySelector('span').textContent.replace(/\s+/g, ' ').trim(), e.querySelector('u').textContent.trim()]));
    const row = rv.find(x => /Licence end date/.test(x[0]));
    t(tag + 'the Review list has "Licence end date", ticked now', !!row && row[1] === '✅', JSON.stringify(rv));
    // fill the rest and register
    await p.click('.ak-drv [data-step="0"]'); await p.waitForTimeout(200); await setv(p, '#dv-name', 'Alem Tadesse'); await setv(p, '#dv-phone', '0911223344'); await setv(p, '#dv-pw', 'longpass123');
    await p.click('.ak-drv [data-step="1"]'); await p.waitForTimeout(200); await p.click('.ak-drv [data-vt="bajaj"]'); await p.waitForTimeout(200);
    await p.click('.ak-drv [data-step="2"]'); await p.waitForTimeout(200); await setv(p, '#dv-plate', 'ET 1234');
    await p.click('.ak-drv [data-step="6"]'); await p.waitForTimeout(300);
    await p.click('.ak-drv [data-next]'); await p.waitForTimeout(800);
    t(tag + 'Register sends license_expiry_date with the licence details, once', sent.length === 1 && sent[0].license_expiry_date === iso(400) && sent[0].license_number === 'DL-123' && sent[0].license_dob === '1990-05-17', JSON.stringify(sent.map(x => [x.license_expiry_date, x.license_number, x.license_dob])));
    t(tag + 'no page errors', errs.length === 0, errs.join(' | ')); await ctx.close();
  }
  // the end date is not asked when the licence step is left empty (saved for review): details and date go together
  { const ctx = await b.newContext({ viewport: { width: 1100, height: 900 } }), p = await ctx.newPage(), sent = [];
    await p.route('**/delivery/api/boot.php', async r => { let bd = {}; try { bd = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const send = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
      if (bd.action === 'admin_register_driver') { sent.push(bd); return send({ user_id: 9, activated: false, missing: ['licence end date'] }); } send({ vehicle_types: ['bajaj'] }); });
    await p.goto(HOST + '/page'); await p.addScriptTag({ url: HOST + '/delivery/js/admin-kit.js' }); await p.addScriptTag({ url: HOST + '/delivery/js/admin-driver-register.js' });
    await p.evaluate(() => window.EtelDriverRegister.open()); await p.waitForSelector('.ak-drv #dv-body'); await p.waitForTimeout(400);
    await p.click('.ak-drv [data-step="0"]'); await setv(p, '#dv-name', 'Beza K'); await setv(p, '#dv-phone', '0922334455'); await setv(p, '#dv-pw', 'longpass123');
    await p.click('.ak-drv [data-step="1"]'); await p.waitForTimeout(200); await p.click('.ak-drv [data-vt="bajaj"]'); await p.waitForTimeout(200); await p.click('.ak-drv [data-step="2"]'); await p.waitForTimeout(200); await setv(p, '#dv-plate', 'ET 9');
    await p.click('.ak-drv [data-step="6"]'); await p.waitForTimeout(300);
    const act = await p.evaluate(() => { const o = document.querySelector('.ak-drv [data-opt="activate"]'); return o ? o.classList.contains('off') : null; });
    t('without the licence details and end date the driver cannot be switched on now', act === true, String(act));
    await p.click('.ak-drv [data-next]'); await p.waitForTimeout(700);
    t('saving for review without a licence sends an empty end date (the server lists it as missing)', sent.length === 1 && !sent[0].license_expiry_date, JSON.stringify(sent)); await ctx.close(); }
  await b.close(); srv.close(); console.log(pass + ' pass, ' + fails.length + ' fail'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})().catch(e => { console.log('CRASH', e); process.exit(2); });
