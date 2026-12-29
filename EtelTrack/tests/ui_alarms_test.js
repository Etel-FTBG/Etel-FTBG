// EtelTrack alarms screen test. Run by hand:  node EtelTrack/tests/ui_alarms_test.js [screenshotDir]
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trka-ui-'));
const shots = process.argv[2] || path.join(dir, 'shots');
fs.mkdirSync(shots, { recursive: true });
const PORT = 8262, BASE = 'http://127.0.0.1:' + PORT, KEY = 'ui-setup-key-123456';
const env = Object.assign({}, process.env, { TRK_DRIVER: 'sqlite', TRK_SQLITE: path.join(dir, 'u.sqlite'), TRK_SETUP_KEY: KEY });
let fails = 0, passes = 0;
function check(n, c, x) { if (c) { passes++; console.log('  ok   ' + n); } else { fails++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x).slice(0, 400) : '')); } }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const sql = (s, args) => execFileSync('php', ['-r', 'require "' + path.join(root, 'api', 'lib', 'core.php') + '"; $a = json_decode($argv[1], true); q($a[0], $a[1]);', JSON.stringify([s, args || []])], { env: env });
const cron = () => execFileSync('php', [path.join(root, 'api', 'cron.php')], { env: env });
const measure = (page, sel, phone) => page.evaluate(([sel, phone]) => {
  const w = window.innerWidth, root = document.querySelector(sel);
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden'; };
  const all = Array.from(root.querySelectorAll('*'));
  const small = all.filter(e => !e.closest('svg,.sr') && seen(e) && Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12.9).map(e => e.className + ' ' + e.textContent.trim().slice(0, 20));
  const low = !phone ? [] : all.filter(e => e.matches('button, a.btn, select') && seen(e) && !e.closest('.leaflet-control-container') && e.getBoundingClientRect().height < 43.5).map(e => e.id + ' ' + e.className + ' ' + Math.round(e.getBoundingClientRect().height));
  const wide = all.filter(e => !e.closest('.map,.al-map') && seen(e) && (e.getBoundingClientRect().right > w + 1 || e.getBoundingClientRect().left < -1)).map(e => e.tagName + '.' + e.className);
  return { wide: wide.slice(0, 4), small: small.slice(0, 4), low: low.slice(0, 4) };
}, [sel, phone]);
const clean = (m) => !m.wide.length && !m.small.length && !m.low.length;

(async () => {
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: env, stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
  const api = async (a, d, t) => (await (await fetch(BASE + '/api/boot.php?action=' + a, { method: 'POST', headers: t ? { 'X-Track-Token': t } : {}, body: JSON.stringify(d || {}) })).json());
  const browser = await chromium.launch();
  const errors = [];
  const open = async (w, h, theme, lang) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', deviceScaleFactor: 1, hasTouch: w < 900, isMobile: w < 900 });
    await ctx.route(/tile\.openstreetmap|arcgisonline/, r => r.abort());
    await ctx.addInitScript(([th, lg]) => { localStorage.setItem('trk_theme', th); localStorage.setItem('trk_lang', lg); }, [theme, lang]);
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(w + ': ' + e.message));
    await page.goto(BASE + '/index.html');
    await page.fill('#lg-email', 'admin@x.et'); await page.fill('#lg-pass', 'a-long-password-1'); await page.click('#lg-btn');
    await page.waitForSelector('#app:not(.hidden)'); await sleep(500);
    return { ctx, page };
  };
  try {
    await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'a-long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'a-long-password-1' })).data.token;
    const v = (await api('vehicle_save', { plate: 'CAR-1', label: 'Patrol 01' }, T)).data;
    const dev = async (lat) => { await (await fetch(BASE + '/api/device.php?id=' + v.device_code + '&key=' + v.device_key + '&lat=' + lat + '&lng=38.47&spd=20&ign=1')).text(); await sleep(1100); };

    let { ctx, page } = await open(1440, 900, 'light', 'en');
    await page.goto(BASE + '/index.html#/zones'); await page.waitForSelector('#zn-c'); await page.click('#zn-c');
    await page.fill('#zd-name', 'Work area'); await page.selectOption('#zd-rule', 'enter');
    check('a "restricted" zone has no "come back" choice', await page.isHidden('#zd-esc-box'));
    await page.selectOption('#zd-rule', 'exit'); await page.selectOption('#zd-esc', '5');
    await page.mouse.click(900, 450); await page.click('#zd-save'); await page.waitForFunction(() => /Warns again after 5/.test(document.getElementById('zn-panel').textContent));
    check('drawn and saved with the real buttons: "Warns again after 5 minutes"', (await api('geo_list', {}, T)).data.zones[0].escalate_min === 5);
    await page.goto(BASE + '/index.html#/vehicle?id=1'); await page.waitForSelector('#va-mode');
    await page.selectOption('#va-mode', '2'); await page.selectOption('#va-from', '20'); await page.selectOption('#va-to', '6'); await page.click('#va-save'); await sleep(900);
    const pv = (await api('vehicle_profile', { id: v.id }, T)).data.vehicle;
    check('the engine alarm is set with the real Save button', pv.engine_alarm === 2 && pv.engine_from === 20 && pv.engine_to === 6, [pv.engine_alarm, pv.engine_from, pv.engine_to]);
    await page.screenshot({ path: shots + '/computer-vehicle.png' });
    // the vehicle leaves its area and does not come back
    const z = (await api('geo_list', {}, T)).data.zones[0];
    await api('geo_save', { id: z.id, name: z.name, shape: 'circle', data: { lat: 7.0, lng: 38.47, r: 500 }, rule: 'exit' }, T);
    await dev(7.0); await dev(7.02);
    for (const m of [6, 11]) { sql('UPDATE trk_gf_state SET out_since = ?', [Math.floor(Date.now() / 1000) - m * 60]); cron(); }
    await page.waitForSelector('#alarm', { timeout: 12000 });
    const text = await page.textContent('#alarm');
    check('the alarm screen says it is out of its area (not an emergency button)', /Out of its area/.test(text) && /CAR-1/.test(text) && !/Button pressed/.test(text), text);
    await page.screenshot({ path: shots + '/computer-alarm.png' });
    await page.click('#al-small');
    check('the red bar says OUT OF AREA', /OUT OF AREA CAR-1/.test(await page.textContent('#alarm-bar')));
    await page.goto(BASE + '/index.html#/alerts'); await page.waitForSelector('.al-card');
    check('Alerts shows it as a card with "I am handling it"', /Out of its area/.test(await page.textContent('.al-card')) && (await page.$('.al-card [data-take]')) !== null);
    await dev(7.001);
    await page.waitForSelector('#alarm-bar', { state: 'hidden', timeout: 12000 });
    await page.waitForFunction(() => /back in its area/.test(document.getElementById('toasts').textContent), null, { timeout: 8000 });
    check('it comes back: the alarm stops by itself and the screen says why', true);
    await ctx.close();

    for (const [w, h] of [[360, 780], [390, 844]]) {
      for (const theme of ['light', 'dark']) {
        for (const lang of ['en', 'am']) {
          const tag = w + '-' + theme + '-' + lang;
          const o = await open(w, h, theme, lang), p = o.page;
          await p.goto(BASE + '/index.html#/vehicle?id=1'); await p.waitForSelector('#va-mode'); await sleep(400);
          let m = await measure(p, '#vp-alarm', true);
          await (await p.$('#vp-alarm')).scrollIntoViewIfNeeded();
          if (w === 390) await p.screenshot({ path: shots + '/' + tag + '-engine.png' });
          await p.goto(BASE + '/index.html#/zones'); await p.waitForSelector('#zn-panel [data-e]'); await p.click('#zn-panel [data-e]'); await p.waitForSelector('#ze-esc');
          const m2 = await measure(p, '#modal', true);
          if (w === 390) await p.screenshot({ path: shots + '/' + tag + '-zone.png' });
          check(tag + ': engine card and zone choice fit, 44px, 13px', clean(m) && clean(m2), [m, m2]);
          await o.ctx.close();
        }
      }
    }
    check('no script errors', errors.length === 0, errors);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  await browser.close(); srv.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed. Screenshots: ' + shots);
  process.exit(fails ? 1 : 0);
})();
