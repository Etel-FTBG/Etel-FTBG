// EtelTrack TR3 screen test: the emergency screen and the Alerts page. Run by hand:
//   node EtelTrack/tests/ui_tr3_test.js [screenshotDir]
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trk3-ui-'));
const shots = process.argv[2] || path.join(dir, 'shots');
fs.mkdirSync(shots, { recursive: true });
const PORT = 8222, BASE = 'http://127.0.0.1:' + PORT, KEY = 'ui-setup-key-123456';
const env = Object.assign({}, process.env, { TRK_DRIVER: 'sqlite', TRK_SQLITE: path.join(dir, 'u.sqlite'), TRK_SETUP_KEY: KEY, PHP_CLI_SERVER_WORKERS: '4' });
let fails = 0, passes = 0;
function check(n, c, x) { if (c) { passes++; console.log('  ok   ' + n); } else { fails++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x).slice(0, 400) : '')); } }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const sql = (s, args) => execFileSync('php', ['-r', 'require "' + path.join(root, 'api', 'lib', 'core.php') + '"; $a = json_decode($argv[1], true); q($a[0], $a[1]);', JSON.stringify([s, args || []])], { env: env });

// a pretend speaker: silent until a real touch, and it counts the beeps
const SPEAKER = () => {
  window.__beeps = 0;
  window.AudioContext = class { constructor() { this.state = 'suspended'; this.currentTime = 0; this.destination = {}; }
    resume() { if (navigator.userActivation && navigator.userActivation.isActive) { this.state = 'running'; } return Promise.resolve(); }
    createOscillator() { return { frequency: {}, connect() { }, start() { window.__beeps++; }, stop() { } }; }
    createGain() { return { gain: {}, connect() { } }; } close() { } };
};
const measure = (page, sel, phone) => page.evaluate(([sel, phone]) => {
  const w = window.innerWidth, root = document.querySelector(sel);
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden'; };
  const all = Array.from(root.querySelectorAll('*')).concat(root);
  const small = all.filter(e => !e.closest('svg,.sr') && seen(e) && Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12.9).map(e => e.className + ' ' + e.textContent.trim().slice(0, 20));
  const low = !phone ? [] : all.filter(e => e.matches('button, a.btn, a.icon-btn, select') && seen(e) && !e.closest('.leaflet-control-container') && e.getBoundingClientRect().height < 43.5).map(e => e.className + ' ' + Math.round(e.getBoundingClientRect().height));
  const wide = all.filter(e => !e.closest('.al-map') && seen(e) && (e.getBoundingClientRect().right > w + 1 || e.getBoundingClientRect().left < -1)).map(e => e.tagName + '.' + e.className);
  return { wide: wide.slice(0, 4), small: small.slice(0, 4), low: low.slice(0, 4) };
}, [sel, phone]);
const clean = (m) => !m.wide.length && !m.small.length && !m.low.length;

(async () => {
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: env, stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
  const api = async (a, d, t) => (await (await fetch(BASE + '/api/boot.php?action=' + a, { method: 'POST', headers: t ? { 'X-Track-Token': t } : {}, body: JSON.stringify(d || {}) })).json());
  const browser = await chromium.launch();
  const errors = [];
  const open = async (email, w, h, theme, lang) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', deviceScaleFactor: 1, hasTouch: w < 900, isMobile: w < 900 });
    await ctx.route(/tile\.openstreetmap|arcgisonline/, r => r.abort());
    await ctx.addInitScript(([th, lg]) => { localStorage.setItem('trk_theme', th); localStorage.setItem('trk_lang', lg); }, [theme || 'light', lang || 'en']);
    await ctx.addInitScript(SPEAKER);
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(email + ': ' + e.message));
    await page.goto(BASE + '/index.html');
    await page.fill('#lg-email', email); await page.fill('#lg-pass', 'a-long-password-1'); await page.click('#lg-btn');
    await page.waitForSelector('#app:not(.hidden)'); await sleep(600);
    return { ctx, page };
  };
  try {
    await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'a-long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'a-long-password-1' })).data.token;
    for (const [n, e, r] of [['Officer Abel', 'o@x.et', 'officer'], ['Viewer Sara', 'v@x.et', 'viewer']]) await api('user_save', { name: n, email: e, role: r, agency_id: 0, password: 'a-long-password-1' }, T);
    const mk = async (plate, label) => (await api('vehicle_save', { plate: plate, label: label, speed_limit: 60 }, T)).data;
    const a = await mk('SOS-1', 'Patrol 02'), b = await mk('SOS-2', 'Patrol 03'), c = await mk('HELP-1', 'Ambulance 01');
    const dev = (v, rest) => fetch(BASE + '/api/device.php?id=' + v.device_code + '&key=' + v.device_key + rest);
    await dev(a, '&lat=7.0600&lng=38.4700&spd=0&ign=1'); await dev(c, '&lat=7.0690&lng=38.4700&spd=30&ign=1'); await dev(b, '&lat=7.0500&lng=38.4700&spd=0&ign=1');

    const officer = await open('o@x.et', 1440, 900), admin = await open('admin@x.et', 390, 844), viewer = await open('v@x.et', 390, 844);
    const P = officer.page;
    await P.goto(BASE + '/index.html#/reports'); await sleep(800);
    check('no emergency: no screen and no red bar', (await P.$('#alarm')) === null && await P.isHidden('#alarm-bar'));
    await sleep(1100); await dev(a, '&lat=7.0600&lng=38.4700&spd=0&ign=1&sos=1');
    await P.waitForSelector('#alarm', { timeout: 12000 });
    let text = await P.textContent('#alarm');
    check('the emergency screen comes on top of another page: who, how long ago, where, who is near', /Emergency/.test(text) && /Button pressed \d+ s ago|Button pressed 1 min/.test(text) && /SOS-1/.test(text) && /HELP-1/.test(text) && /1\.0 km/.test(text), text);
    await sleep(2500);
    check('it makes a sound', await P.evaluate(() => window.__beeps) > 0, await P.evaluate(() => window.__beeps));
    await P.keyboard.press('Escape'); await P.mouse.click(20, 20); await sleep(300);
    check('Escape or a click beside it does not close it', (await P.$('#alarm')) !== null);
    await P.screenshot({ path: shots + '/computer-emergency.png' });
    await P.reload(); await P.waitForSelector('#alarm', { timeout: 12000 }); await sleep(300);
    check('after a reload with no touch it says the sound is off and offers the button', await P.isVisible('#al-nosound') && /Turn on sound/.test(await P.textContent('#al-sound')));
    await P.click('#al-sound'); await sleep(2000);
    check('one press turns the sound on', await P.isHidden('#al-nosound') && await P.evaluate(() => window.__beeps) > 0);
    await P.click('#al-small'); await sleep(200);
    check('made small: a red bar stays', (await P.$('#alarm')) === null && /EMERGENCY SOS-1/.test(await P.textContent('#alarm-bar')));
    await P.goto(BASE + '/index.html#/fleet'); await sleep(600);
    check('the bar is on other pages too', await P.isVisible('#alarm-bar'));
    await P.goto(BASE + '/index.html#/alerts'); await P.waitForSelector('.al-card');
    check('Alerts: the emergency is a card on top with "I am handling it" and who is near', /waiting for an answer/.test(await P.textContent('.al-card')) && (await P.$('.al-card [data-take]')) !== null && /HELP-1/.test(await P.textContent('#al-side')));
    await P.screenshot({ path: shots + '/computer-alerts.png' });
    await P.click('#alarm-bar button'); await P.waitForSelector('#alarm');
    check('the bar opens the screen again', true);

    await viewer.page.waitForSelector('#alarm', { timeout: 12000 });
    check('a viewer sees it but cannot take it', (await viewer.page.$('#al-take')) === null && /officer or administrator/.test(await viewer.page.textContent('#alarm')));
    await admin.page.waitForSelector('#al-take', { timeout: 12000 });
    await P.click('#al-take');
    await P.waitForSelector('#alarm', { state: 'detached', timeout: 8000 });
    check('"I am handling it": the screen goes away', await P.isHidden('#alarm-bar'));
    // the second person presses just after
    if (await admin.page.$('#al-take')) { await admin.page.click('#al-take'); }
    await admin.page.waitForSelector('#alarm', { state: 'detached', timeout: 12000 });
    await admin.page.waitForFunction(() => /Officer Abel/.test(document.getElementById('toasts').textContent), null, { timeout: 8000 });
    check('the second person is told who took it', true);
    await viewer.page.waitForSelector('#alarm', { state: 'detached', timeout: 12000 });
    check('and the viewer too', true);

    await sleep(1100); await dev(b, '&lat=7.0500&lng=38.4700&spd=0&ign=1&sos=1');
    await P.waitForSelector('#alarm', { timeout: 12000 });
    await P.click('#al-small'); await sleep(1200); await dev(c, '&lat=0&lng=0&sos=1');
    await P.waitForSelector('#alarm', { timeout: 12000 });
    check('a new emergency opens again although one was made small', /HELP-1/.test(await P.textContent('#alarm .lv-head')) && /2 emergencies/.test(await P.textContent('#alarm')), await P.textContent('#alarm'));
    for (const id of [b, c]) { const em = (await api('fleet_live', {}, T)).data.emergencies.find(x => x.vehicle_id === id.id); await api('alert_ack', { id: em.id }, T); }
    await P.waitForSelector('#alarm', { state: 'detached', timeout: 12000 });

    // many small alerts
    const now = Math.floor(Date.now() / 1000);
    for (let i = 0; i < 4; i++) sql('INSERT INTO trk_alerts (vehicle_id, type, severity, message, lat, lng, ts) VALUES (?,?,?,?,7.06,38.47,?)', [a.id, 'speed', 'warning', 'SOS-1 at 7' + i + ' km/h (limit 60)', now - 40 + i]);
    await P.goto(BASE + '/index.html#/live'); await P.goto(BASE + '/index.html#/alerts'); await P.waitForSelector('[data-ack]');
    check('4 speeding alerts of one day are one line', /4 times/.test(await P.textContent('#al-list')) && (await P.$$('#al-list .al-row')).length === 1, await P.textContent('#al-list'));
    await P.click('#al-status [data-s=all]'); await sleep(600);
    check('"All" shows who handled the emergencies', /handled by Officer Abel/.test(await P.textContent('#al-list')));
    await P.click('#al-status [data-s=open]'); await sleep(600);
    await P.click('[data-ack]'); await sleep(900);
    check('"Mark as seen" marks all four', (await api('alerts_list', { status: 'open', type: 'speed' }, T)).data.alerts.length === 0);
    await officer.ctx.close(); await admin.ctx.close(); await viewer.ctx.close();

    console.log('Sizes');
    sql('DELETE FROM trk_alerts WHERE type = ?', ['sos']);   // the same button within 60 s would be the same press
    await sleep(1100); await dev(a, '&lat=7.0600&lng=38.4700&spd=0&ign=1&sos=1');
    sql('UPDATE trk_alerts SET ack_ts = 0, ack_by = ? WHERE type = ?', ['', 'speed']);
    for (const [w, h] of [[360, 780], [390, 844]]) {
      for (const theme of ['light', 'dark']) {
        for (const lang of ['en', 'am']) {
          const tag = w + '-' + theme + '-' + lang;
          const o = await open('o@x.et', w, h, theme, lang), p = o.page;
          await p.waitForSelector('#alarm', { timeout: 12000 }); await sleep(500);
          const inView = await p.$eval('#al-take', e => e.getBoundingClientRect().bottom <= window.innerHeight);
          let m = await measure(p, '#alarm', true);
          check(tag + ': emergency screen fills the phone, the button is in view', inView && clean(m), [inView, m]);
          check(tag + ': the take button is red', (await p.$eval('#al-take', e => getComputedStyle(e).backgroundColor)) === 'rgb(179, 38, 30)');
          if (theme === 'light' || w === 390) await p.screenshot({ path: shots + '/' + tag + '-emergency.png' });
          await p.click('#al-small'); await p.goto(BASE + '/index.html#/alerts'); await p.waitForSelector('.al-card'); await p.waitForSelector('#al-list .al-row'); await sleep(300);
          m = await measure(p, '#app', true);
          check(tag + ': Alerts page and red bar: nothing outside, under 13px or under 44px', clean(m), m);
          if (theme === 'light' || w === 390) await p.screenshot({ path: shots + '/' + tag + '-alerts.png' });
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
