// Admin alerts: sound, pop-up cards, desktop notification. Needs Playwright (node). The API is a mock.
//   (cd <repo root> && python3 -m http.server 8098 &)   then   node delivery/tests/ui_admin_alerts.js
const { chromium } = require('playwright');
const HOST = process.env.ETEL_HOST || 'http://127.0.0.1:8098'; const SHOTS = process.env.ETEL_SHOTS || '/tmp';
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); console.log((c ? '  PASS  ' : '  FAIL  ') + n); };
const it = (key, title, detail, page, sev) => ({ key, tab: 'rides', severity: sev || 'info', title, detail, ts: '2027-01-02 10:00:00', page });
(async () => {
  const b = await chromium.launch();
  for (const mode of [{ n: 'desktop', w: 1360, h: 900, th: 'light' }, { n: 'mobile', w: 390, h: 844, th: 'dark' }]) {
    const ctx = await b.newContext({ viewport: { width: mode.w, height: mode.h }, serviceWorkers: 'block' });
    await ctx.addInitScript(th => {
      try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Owner', role: 'admin', phone: '0900000000' })); localStorage.setItem('theme', th); } catch (e) {}
      window.ETEL_CAPS = ['*']; window.ETEL_ALERT_POLL_MS = 400; window.ETEL_ALERT_REPEAT_MS = 700;
      window.__beeps = 0; window.__notes = []; window.__hidden = false;
      const node = () => ({ connect() {}, start() { window.__beeps++; }, stop() {}, frequency: { value: 0 }, type: '', gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} } });
      window.AudioContext = window.webkitAudioContext = function () { return { state: 'running', currentTime: 0, destination: {}, createOscillator: node, createGain: node, resume() { return Promise.resolve(); } }; };
      window.Notification = function (title, o) { window.__notes.push(title + ' | ' + (o && o.body)); }; window.Notification.permission = 'granted'; window.Notification.requestPermission = () => Promise.resolve('granted');
      Object.defineProperty(document, 'hidden', { get: () => window.__hidden });
    }, mode.th);
    const p = await ctx.newPage(); p.setDefaultTimeout(2500); p.setDefaultNavigationTimeout(30000);
    const items = [it('courier:5', 'Courier waiting for approval', 'Abel', 'couriers')]; const marks = []; const errs = []; const phone = []; let phoneOn = 0;
    p.on('pageerror', e => { if (/admin-alerts|admin-notifications/.test(e.stack || '')) errs.push(e.message); });
    await p.route('**/api/boot.php**', r => {
      let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} let data = {};
      if (d.action === 'admin_get_my_capabilities') data = { capabilities: ['*'], role: 'admin' };
      else if (d.action === 'admin_notifications') data = { items: items.map(i => Object.assign({ read: marks.includes(i.key) ? 1 : 0 }, i)), counts: { total: items.length, unread: items.length, unread_critical: 0, tabs: {} } };
      else if (d.action === 'admin_push_alerts') { if ('on' in d) { phone.push(d.on); phoneOn = d.on; } data = { on: phoneOn, devices: 1 }; }
      else if (d.action === 'admin_notifications_mark') { marks.push(...(d.keys || [])); data = {}; }
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
    });
    const beeps = () => p.evaluate(() => window.__beeps); const cards = () => p.locator('.al-pop').count();
    const wait = ms => p.waitForTimeout(ms);
    const step = async (n, f) => { try { await f(); } catch (e) { t(mode.n + ': ' + n, false, e.message.split('\n')[0]); } };
    await p.goto(HOST + '/delivery/admin.html', { waitUntil: 'load' }); await wait(1800);
    await step('old items are quiet', async () => t(mode.n + ': what was already waiting does not ring', (await cards()) === 0 && (await beeps()) === 0));
    items.unshift(it('order:88', 'New order', 'ETL-88 - 240 ETB', 'orders')); await wait(1200);
    await step('a new order', async () => { t(mode.n + ': a new order shows a card', (await cards()) === 1 && /New order/.test(await p.innerText('.al-pop'))); t(mode.n + ': it rings', (await beeps()) > 0); });
    const b1 = await beeps(); await wait(1600);
    await step('keeps ringing', async () => t(mode.n + ': it keeps ringing until answered', (await beeps()) > b1));
    await step('dismiss', async () => { await p.click('.al-pop [data-al=dismiss]'); await wait(300); const b2 = await beeps(); await wait(1600); t(mode.n + ': Dismiss closes the card and stops the ringing', (await cards()) === 0 && (await beeps()) === b2); });
    items.unshift(it('driverapp:12', 'New driver request', 'Car - waiting for approval', 'ridedrivers')); await wait(1200);
    await step('view', async () => {
      await p.screenshot({ path: SHOTS + '/alerts_' + mode.n + '.png' });
      await p.click('.al-pop [data-al=view]'); await wait(900);
      t(mode.n + ': View closes the card and marks it read', (await cards()) === 0 && marks.includes('driverapp:12'));
    });
    await step('sound off', async () => {
      await p.click('#al-btn'); await p.click('#al-sound'); await p.click('#al-btn');
      const b3 = await beeps(); items.unshift(it('ride:7', 'New ride request', 'Piassa to Tabor', 'rides')); await wait(1200);
      t(mode.n + ': with sound off the card shows and nothing rings', (await cards()) === 1 && (await beeps()) === b3);
      await p.click('#al-btn'); await p.screenshot({ path: SHOTS + '/alerts_settings_' + mode.n + '.png' }); await p.click('#al-sound'); await p.click('#al-btn');
      await p.click('.al-pop [data-al=dismiss]');
    });
    await step('phone alerts', async () => {
      await p.click('#al-btn'); await wait(300);
      await p.click('#al-phone'); await wait(600);
      t(mode.n + ': phone alerts can be turned on', phone.join() === '1' && /off/i.test(await p.innerText('#al-phone')), phone.join() + ' ' + await p.innerText('#al-phone'));
      await p.screenshot({ path: SHOTS + '/alerts_phone_' + mode.n + '.png' });
      await p.click('#al-phone'); await wait(600);
      t(mode.n + ': and off again', phone.join() === '1,0');
      await p.click('#al-btn');
    });
    await step('hidden', async () => {
      await p.evaluate(() => { window.__hidden = true; }); items.unshift(it('agentapp:3', 'New agent application', 'Beti', 'agents')); await wait(1200);
      const n = await p.evaluate(() => window.__notes);
      t(mode.n + ': in another tab a desktop notification is sent', n.some(x => /New agent application/.test(x)), n.join(';'));
      await p.evaluate(() => { window.__hidden = false; }); await p.click('.al-pop [data-al=dismiss]');
    });
    await step('sos and noise', async () => {
      const b4 = await beeps(); items.unshift(it('clienterr:1', 'App error (driver)', 'x', 'rides')); items.unshift(it('sos:9', 'SOS alert', 'From a driver', 'rides', 'critical')); await wait(1200);
      t(mode.n + ': SOS gets a red card, app errors do not pop up', (await cards()) === 1 && (await p.locator('.al-pop.k-sos').count()) === 1);
    });
    t(mode.n + ': no script errors', errs.length === 0, errs.join(';'));
    await ctx.close();
  }
  await b.close();
  console.log('ui_admin_alerts: ' + pass + ' passed, ' + fails.length + ' failed'); if (fails.length) { console.log(fails.join('\n')); process.exit(1); }
})();
