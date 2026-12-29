// EtelTrack screen test: an emergency that arrives late shows on the open page, also when newer alerts are open. Run by hand:
//   node EtelTrack/tests/ui_late_alert_test.js
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trklate-ui-'));
const BASE = 'http://127.0.0.1:8157', KEY = 'ui-setup-key-123456';
const env = Object.assign({}, process.env, { TRK_DRIVER: 'sqlite', TRK_SQLITE: path.join(dir, 'u.sqlite'), TRK_SETUP_KEY: KEY, TRK_MAIL_FILE: path.join(dir, 'm') });
let fails = 0, passes = 0;
const check = (n, c, x) => { if (c) { passes++; console.log('  ok   ' + n); } else { fails++; console.log('  FAIL ' + n + ' -> ' + JSON.stringify(x)); } };
(async () => {
  const srv = spawn('php', ['-S', '127.0.0.1:8157', '-t', root], { env: env, stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await new Promise(r => setTimeout(r, 150)); } }
  const api = async (a, d, t) => (await fetch(BASE + '/api/boot.php?action=' + a, { method: 'POST', headers: t ? { 'X-Track-Token': t } : {}, body: JSON.stringify(d || {}) })).json();
  const b = await chromium.launch();
  try {
    await api('setup', { key: KEY, name: 'Admin', email: 'admin@x.et', password: 'a-long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'a-long-password-1' })).data.token;
    const mk = async (p) => { const d = (await api('vehicle_save', { plate: p, speed_limit: 60 }, T)).data; return BASE + '/api/device.php?id=' + d.device_code + '&key=' + d.device_key + '&'; };
    const fast = async (n, p) => { for (let i = 0; i < n; i++) { await fetch(await mk(p + i) + 'lat=7.06&lng=38.47&spd=120&ign=1'); } };
    const car = await mk('LATE-1'); await fast(6, 'OLD-');
    for (const w of [390, 1440]) {
      const ctx = await b.newContext({ viewport: { width: w, height: 844 }, serviceWorkers: 'block' });
      await ctx.route(/tile\.openstreetmap|arcgisonline/, r => r.abort());
      const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
      await page.goto(BASE + '/index.html');
      await page.fill('#lg-email', 'admin@x.et'); await page.fill('#lg-pass', 'a-long-password-1');
      const first = page.waitForResponse(/action=fleet_live/); await page.click('#lg-btn'); await first; await page.waitForTimeout(500);
      await page.evaluate(() => { TRK.beeps = 0; const o = TRK.beep; TRK.beep = function () { TRK.beeps++; return o.apply(this, arguments); }; });
      await fetch(car + 'lat=7.0601&lng=38.4701&sos=1&ts=' + (Math.floor(Date.now() / 1000) - (w === 390 ? 600 : 1200)));
      await fast(6, 'NEW-' + w + '-');
      await page.evaluate(() => TRK.refreshFleet());
      const ok = await page.waitForSelector('.toast.crit', { timeout: 4000 }).then(() => true, () => false);
      const seen = await page.evaluate(() => ({ crit: document.querySelectorAll('.toast.crit').length, all: document.querySelectorAll('.toast').length, beeps: TRK.beeps }));
      check(w + 'px: the late emergency shows once with a sound, with at most 4 others', ok && seen.crit === 1 && seen.beeps === 1 && seen.all <= 5, seen);
      check(w + 'px: no page error', errs.length === 0, errs);
      await ctx.close();
    }
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  await b.close(); srv.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})();
