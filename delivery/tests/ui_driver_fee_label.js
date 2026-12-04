// The driver's "Platform fee" label shows the rate the driver really pays today (driver_get_commission), never a fixed "(5%)".
// Uses the REAL label markup cut out of delivery/driver/index.html and the REAL js/driver-fee-label.js; the API answer is faked.
//   node delivery/tests/ui_driver_fee_label.js          (needs playwright; not part of CI)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const SCRIPT = fs.readFileSync(path.join(ROOT, 'delivery/js/driver-fee-label.js'), 'utf8');
const rowOf = (html) => { const m = html.match(/<div class="money-card-row"><div class="money-card-lbl">[^<]*Platform fee[\s\S]*?id="kpi-fee"[^>]*>[^<]*<\/div><\/div>/); return m ? m[0] : ''; };
const NEW_ROW = rowOf(fs.readFileSync(path.join(ROOT, 'delivery/driver/index.html'), 'utf8'));
let OLD_ROW = ''; try { OLD_ROW = rowOf(execSync('git show HEAD:delivery/driver/index.html', { cwd: ROOT, maxBuffer: 1 << 26 }).toString('utf8')); } catch (e) { /* no git history: skip the old-file proof */ }
const labelText = (p) => p.evaluate(() => document.querySelector('.money-card-lbl').textContent.replace(/\s+/g, ' ').trim());
const run = async (b, row, api, token) => {
  const c = await b.newContext(); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setContent('<!doctype html><html><body><div class="money-card">' + row + '</div></body></html>');
  await p.evaluate((a) => {
    window.__calls = [];
    window.fetch = function (url, o) { window.__calls.push(JSON.parse(o.body).action); return a.api === 'fail' ? Promise.reject(new Error('net')) : Promise.resolve({ json: function () { return Promise.resolve(a.api); } }); };
    if (a.token) window.Auth = { getToken: function () { return 'tok'; } };
  }, { api, token });
  await p.addScriptTag({ content: SCRIPT });
  await p.waitForTimeout(2200);
  const out = { label: await labelText(p), title: await p.evaluate(() => (document.getElementById('kpi-fee-pct') || {}).title || ''), calls: await p.evaluate(() => window.__calls), errs };
  await c.close(); return out;
};
(async () => {
  const b = await chromium.launch();
  t('the real label markup was found in driver/index.html', NEW_ROW.indexOf('kpi-fee-pct') > 0, NEW_ROW.slice(0, 120));
  t('the page no longer hard-codes (5%)', NEW_ROW.indexOf('(5%)') < 0);
  // 1 standard 5%
  let r = await run(b, NEW_ROW, { success: true, data: { rate: 0.05, phase: 'standard', ends_on: '', standard_rate: 0.05 } }, true);
  t('standard rate 5%: label is "Platform fee (5%)"', /Platform fee \(5%\)$/.test(r.label), r.label);
  t('it asked the API for driver_get_commission once', r.calls.length === 1 && r.calls[0] === 'driver_get_commission', JSON.stringify(r.calls));
  // 2 launch holiday 0%
  r = await run(b, NEW_ROW, { success: true, data: { rate: 0, phase: 'holiday', ends_on: '2027-02-01', standard_rate: 0.05 } }, true);
  t('launch holiday 0%: label shows (0%)', /Platform fee \(0%\)$/.test(r.label), r.label);
  t('the tooltip names the standard rate', /standard rate is 5%/.test(r.title), r.title);
  // 3 step 2% and an owner-changed standard of 7.5%
  r = await run(b, NEW_ROW, { success: true, data: { rate: 0.02, phase: 'step', ends_on: '2027-03-01', standard_rate: 0.075 } }, true);
  t('step rate 2%: label shows (2%)', /Platform fee \(2%\)$/.test(r.label), r.label);
  r = await run(b, NEW_ROW, { success: true, data: { rate: 0.075, phase: 'standard', ends_on: '', standard_rate: 0.075 } }, true);
  t('owner changed the standard rate to 7.5%: label shows (7.5%)', /Platform fee \(7\.5%\)$/.test(r.label), r.label);
  // 4 15% (what the terms page says) comes through as it is
  r = await run(b, NEW_ROW, { success: true, data: { rate: 0.15, phase: 'standard', ends_on: '', standard_rate: 0.15 } }, true);
  t('a 15% rate shows (15%)', /Platform fee \(15%\)$/.test(r.label), r.label);
  // 5 failures never show a wrong number
  r = await run(b, NEW_ROW, 'fail', true);
  t('API down: label is just "Platform fee"', r.label === '🧾 Platform fee' || r.label === 'Platform fee', r.label);
  r = await run(b, NEW_ROW, { success: false, error: 'x' }, true);
  t('API says no: label is just "Platform fee"', /Platform fee$/.test(r.label) && r.label.indexOf('%') < 0, r.label);
  r = await run(b, NEW_ROW, { success: true, data: { rate: 0.05, standard_rate: 0.05 } }, false);
  t('not signed in: no request, no number', r.calls.length === 0 && r.label.indexOf('%') < 0, JSON.stringify(r));
  t('no page errors', r.errs.length === 0, r.errs.join('|'));
  // 6 proof on the OLD page: it said (5%) whatever the API said
  if (OLD_ROW) {
    r = await run(b, OLD_ROW, { success: true, data: { rate: 0.15, phase: 'standard', ends_on: '', standard_rate: 0.15 } }, true);
    t('OLD page (proof the test can fail): still says (5%) when the rate is 15%', /\(5%\)/.test(r.label) && !/\(15%\)/.test(r.label), r.label);
  }
  await b.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log(' FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
