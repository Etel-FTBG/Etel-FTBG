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
      // count the tones of the siren (the test browser has no loudspeaker)
      await ctx.addInitScript(() => {
        window.tones = 0;
        const node = () => ({ connect: () => {}, start: () => { window.tones++; }, stop: () => {}, frequency: { setValueAtTime: () => {}, value: 0 }, gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {}, linearRampToValueAtTime: () => {}, value: 0 } });
        window.AudioContext = window.webkitAudioContext = function () { this.state = 'running'; this.currentTime = 0; this.destination = {}; this.resume = () => Promise.resolve(); this.createOscillator = node; this.createGain = node; };
      });
      const page = await ctx.newPage(), errs = []; page.on('pageerror', e => errs.push(e.message));
      await page.goto(BASE + '/index.html');
      await page.fill('#lg-email', 'admin@x.et'); await page.fill('#lg-pass', 'a-long-password-1');
      const first = page.waitForResponse(/action=fleet_live/); await page.click('#lg-btn'); await first; await page.waitForTimeout(500);
      await fetch(car + 'lat=7.0601&lng=38.4701&sos=1&ts=' + (Math.floor(Date.now() / 1000) - (w === 390 ? 600 : 1200)));
      await fast(6, 'NEW-' + w + '-');
      await page.evaluate(() => TRK.refreshFleet());
      const ok = await page.waitForSelector('#alarm', { timeout: 6000 }).then(() => true, () => false);
      await page.waitForTimeout(1500);
      const seen = await page.evaluate(() => ({ text: (document.getElementById('alarm') || {}).textContent || '', toasts: document.querySelectorAll('.toast').length, tones: window.tones }));
      check(w + 'px: the late emergency is on the red screen with a sound, with at most 4 small messages', ok && /LATE-1/.test(seen.text) && seen.tones > 0 && seen.toasts <= 4, seen);
      check(w + 'px: no page error', errs.length === 0, errs);
      await ctx.close();
    }
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  await b.close(); srv.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
})();
