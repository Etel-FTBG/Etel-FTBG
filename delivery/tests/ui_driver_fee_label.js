// The driver's fee label shows NO percent (Dagi, 14 Dec 2026). Real label markup from driver/index.html and the REAL js/driver-fee-label.js; the API answer is faked.
//   node delivery/tests/ui_driver_fee_label.js          (needs playwright; not part of CI)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const SCRIPT = fs.readFileSync(path.join(ROOT, 'delivery/js/driver-fee-label.js'), 'utf8');
const m = fs.readFileSync(path.join(ROOT, 'delivery/driver/index.html'), 'utf8').match(/<div class="money-card-row"><div class="money-card-lbl">[^<]*Etel share[\s\S]*?id="kpi-fee"[^>]*>[^<]*<\/div><\/div>/);
(async () => {
  t('the Earnings card has the "Etel share" row', !!m);
  const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); let asked = 0;
  await p.route('http://etel.test/', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body>' + (m ? m[0] : '') + '<script>localStorage.setItem("etel_token","tk")</scr' + 'ipt><script>' + SCRIPT + '</scr' + 'ipt></body>' }));
  await p.route('**/api/boot.php', r => { asked++; r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { rate: 0.05, standard_rate: 0.05 } }) }); });
  await p.goto('http://etel.test/'); await p.evaluate(() => { document.getElementById('kpi-fee-pct').textContent = ' (5%)'; }); await p.waitForTimeout(3500);
  const tx = await p.evaluate(() => document.querySelector('.money-card-lbl').textContent.replace(/\s+/g, ' ').trim());
  t('the label has no percent, even when an old script wrote one', !/%/.test(tx) && /Etel share/.test(tx), tx);
  t('the script does not ask the server for the rate', asked === 0, asked); await b.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
