// EtelTrack TR2 screen test: the Live map and one vehicle. Run by hand:
//   node EtelTrack/tests/ui_tr2_test.js [screenshotDir]
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trk2-ui-'));
const shots = process.argv[2] || path.join(dir, 'shots');
fs.mkdirSync(shots, { recursive: true });
const PORT = 8202, BASE = 'http://127.0.0.1:' + PORT, KEY = 'ui-setup-key-123456';
const env = Object.assign({}, process.env, { TRK_DRIVER: 'sqlite', TRK_SQLITE: path.join(dir, 'u.sqlite'), TRK_SETUP_KEY: KEY });
let fails = 0, passes = 0;
function check(n, c, x) { if (c) { passes++; console.log('  ok   ' + n); } else { fails++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x).slice(0, 400) : '')); } }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const measure = (page, phone) => page.evaluate((phone) => {
  const w = window.innerWidth, app = document.getElementById('app'), v = document.getElementById('view');
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden'; };
  const small = Array.from(app.querySelectorAll('*')).filter(e => !e.closest('svg,.sr') && seen(e) && Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12.9).map(e => e.className + ' ' + e.textContent.trim().slice(0, 20));
  const low = !phone ? [] : Array.from(app.querySelectorAll('button, a.btn, a.icon-btn, a.nav-i, .chip, .inp, .lv-alarm, .vgroup'))
    .filter(e => seen(e) && e.getBoundingClientRect().height < 43.5).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().height));
  // nothing outside the screen (the map itself may hold markers beyond its edge)
  const wide = Array.from(v.querySelectorAll('*')).filter(e => !e.closest('.map') && seen(e) && (e.getBoundingClientRect().right > w + 1 || e.getBoundingClientRect().left < -1)).map(e => e.tagName + '.' + e.className);
  return { wide: wide.slice(0, 4), small: small.slice(0, 4), low: low.slice(0, 4) };
}, phone);
const clean = (m) => !m.wide.length && !m.small.length && !m.low.length;
const onMap = (page) => page.evaluate(() => document.querySelectorAll('.vm').length + Array.from(document.querySelectorAll('.vgroup')).reduce((a, e) => a + Number(e.dataset.n), 0));
const chipN = (page, k) => page.$eval('#lv-chips [data-f=' + k + '] b', e => Number(e.textContent));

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
    await page.waitForSelector('.vrow'); await sleep(900);
    return { ctx, page };
  };
  try {
    await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'a-long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'a-long-password-1' })).data.token;
    await api('demo_start', {}, T);
    // one real tracker, parked, that will press the emergency button later
    const x = (await api('vehicle_save', { plate: 'SOS-1', label: 'Patrol test', speed_limit: 60 }, T)).data;
    const dev = (rest) => fetch(BASE + '/api/device.php?id=' + x.device_code + '&key=' + x.device_key + '&lat=7.0605&lng=38.4778' + rest);
    await dev('&spd=0&ign=0');

    console.log('Computer');
    let { ctx, page } = await open(1440, 900, 'light', 'en');
    check('the numbers are the filters: 13 in all, 1 parked', await chipN(page, 'all') === 13 && await chipN(page, 'parked') === 1 && await chipN(page, 'moving') === 12);
    check('every vehicle is on the map, alone or in a group', await onMap(page) === 13, await onMap(page));
    await page.click('#lv-chips [data-f=parked]'); await sleep(300);
    check('"Parked" shows only the parked one, in the list and on the map', (await page.$$('#lv-list .vrow')).length === 1 && await onMap(page) === 1);
    check('the list says since when it is parked', /Parked, \d+ min/.test(await page.textContent('#lv-list')), await page.textContent('#lv-list'));
    await page.click('#lv-chips [data-f=all]');
    for (let i = 0; i < 6; i++) { await page.click('.leaflet-control-zoom-out'); await sleep(250); }
    const groups = await page.$$eval('.vgroup', g => g.map(e => Number(e.dataset.n)));
    check('zoomed out, vehicles close together are one group with a number', groups.length >= 1 && groups.some(n => n >= 5) && await onMap(page) === 13, groups);
    const z0 = await page.$$eval('.vgroup, .vm', e => e.length);
    await page.click('.vgroup >> nth=0'); await sleep(900);
    check('pressing a group zooms in until it opens', (await page.$$eval('.vgroup, .vm', e => e.length)) > z0);
    await page.click('#lv-list .vrow[data-id="1"]'); await page.waitForFunction(() => { const c = document.getElementById('lv-drawer'); return c && !c.classList.contains('hidden') && /Today/.test(c.textContent) && !/…/.test(c.querySelector('.lv-stats').textContent) && c.querySelector('.lv-driver small'); }, null, { timeout: 8000 });
    const card = await page.textContent('#lv-drawer');
    check('one card: speed, limit, today, driver, licence, Follow, Replay, Share', /km\/h, limit 80|km\/h, limit 50/.test(card) && /Fastest today/.test(card) && /Licence OK|Licence ends|Licence ended/.test(card) && /Follow/.test(card) && /Replay/.test(card) && /Share/.test(card), card);
    check('the phone number is one press to call', (await page.getAttribute('#lv-drawer .lv-driver a', 'href')).indexOf('tel:+251') === 0);
    check('only one gold button', (await page.$$('#view .btn.gold')).length === 1);
    await page.click('#dr-follow'); await sleep(200);
    check('Follow turns on', (await page.getAttribute('#dr-follow', 'aria-pressed')) === 'true' && /Following/.test(await page.textContent('#dr-follow')));
    await page.click('#dr-share'); await page.waitForSelector('#modal #sh-h');
    check('Share opens', true);
    await page.click('#modal [data-close]');
    let m = await measure(page, false);
    check('nothing outside the screen, nothing under 13px', clean(m), m);
    await page.screenshot({ path: shots + '/computer-card.png' });
    await page.click('#dr-x'); await sleep(200);
    check('close: the card goes away', await page.isHidden('#lv-drawer'));

    console.log('Emergency');
    await sleep(1100); await dev('&spd=0&ign=0&sos=1');
    await page.waitForFunction(() => document.querySelector('.vm.sos'), null, { timeout: 12000 });
    // the emergency screen (TR3) comes on top: make it small to look at the map
    await page.waitForSelector('#al-small', { timeout: 12000 }); await page.click('#al-small');
    check('the emergency vehicle is on top of the list, in red words', /SOS-1/.test(await page.textContent('#lv-list .vrow:first-child')) && /Emergency/.test(await page.textContent('#lv-list .vrow:first-child')));
    for (let i = 0; i < 6; i++) { await page.click('.leaflet-control-zoom-out'); await sleep(200); }
    check('zoomed out it is never inside a group', (await page.$$('.vm.sos')).length === 1);
    await page.click('#lv-chips [data-f=moving]'); await sleep(300);
    check('a filter never hides it', (await page.$$('.vm.sos')).length === 1 && /SOS-1/.test(await page.textContent('#lv-list .vrow:first-child')));
    await page.fill('#lv-q', 'ambulance'); await sleep(200);
    check('a search never hides it', /SOS-1/.test(await page.textContent('#lv-list .vrow:first-child')));
    await page.fill('#lv-q', ''); await page.click('#lv-chips [data-f=all]');
    await page.click('#lv-list .vrow.sos'); await page.waitForSelector('.lv-alarm');
    check('its card says the button was pressed and leads to Alerts', (await page.getAttribute('.lv-alarm', 'href')) === '#/alerts');
    await page.screenshot({ path: shots + '/computer-sos.png' });
    await ctx.close();
    // somebody takes it, so the phone part looks at the map itself
    for (const e of (await api('fleet_live', {}, T)).data.emergencies) await api('alert_ack', { id: e.id }, T);

    for (const [w, h] of [[360, 780], [390, 844]]) {
      for (const theme of ['light', 'dark']) {
        for (const lang of ['en', 'am']) {
          const tag = w + '-' + theme + '-' + lang;
          const o = await open(w, h, theme, lang); const p = o.page;
          const bad = [];
          let m = await measure(p, true); if (!clean(m)) bad.push(['map', m]);
          const mapH = await p.$eval('#lv-area', e => e.getBoundingClientRect().height);
          if (theme === 'light' || w === 390) await p.screenshot({ path: shots + '/' + tag + '-map.png' });
          await p.click('#lv-grip'); await sleep(350);
          const mapH2 = await p.$eval('#lv-area', e => e.getBoundingClientRect().height);
          m = await measure(p, true); if (!clean(m)) bad.push(['list up', m]);
          await p.click('#lv-grip'); await sleep(250);
          await p.click('#lv-grip'); await p.click('#lv-list .vrow[data-id="1"]');
          await p.waitForFunction(() => { const c = document.getElementById('lv-drawer'); return !c.classList.contains('hidden') && c.querySelector('.lv-stats') && !/…/.test(c.querySelector('.lv-stats').textContent); }, null, { timeout: 8000 });
          await sleep(500);
          m = await measure(p, true); if (!clean(m)) bad.push(['sheet', m]);
          const sheet = await p.evaluate(() => ({ chips: getComputedStyle(document.getElementById('lv-top')).display, list: getComputedStyle(document.getElementById('lv-sheet')).display, stats: Array.from(document.querySelectorAll('.lv-stats .stat')).filter(e => e.getBoundingClientRect().width > 0).length, follow: Array.from(document.querySelectorAll('.lv-acts .btn')).filter(e => e.getBoundingClientRect().width > 0).every(e => e.getBoundingClientRect().bottom <= window.innerHeight - 56) }));
          if (theme === 'light' || w === 390) await p.screenshot({ path: shots + '/' + tag + '-vehicle.png' });
          const barCut = await p.$eval('#setup-bar', e => e.scrollWidth > e.clientWidth + 1);
          if (barCut) bad.push(['setup warning is cut off']);
          await p.click('#lv-back'); await sleep(250);
          check(tag + ': full map, list pulls up, one sheet with 3 numbers and all 4 buttons in view, Back', mapH > mapH2 + 100 && sheet.chips === 'none' && sheet.list === 'none' && sheet.stats === 3 && sheet.follow && await p.isHidden('#lv-drawer'), [mapH, mapH2, sheet]);
          check(tag + ': nothing outside the screen, under 13px or under 44px', bad.length === 0, bad);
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
