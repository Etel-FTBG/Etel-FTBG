// EtelTrack TR1 screen test: fonts, menu, phone tabs, More / Manage / Fleet, every old address, sizes. Run by hand:
//   node EtelTrack/tests/ui_tr1_test.js [screenshotDir]
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trk1-ui-'));
const shots = process.argv[2] || path.join(dir, 'shots');
fs.mkdirSync(shots, { recursive: true });
const PORT = 8182, BASE = 'http://127.0.0.1:' + PORT, KEY = 'ui-setup-key-123456';
const env = Object.assign({}, process.env, { TRK_DRIVER: 'sqlite', TRK_SQLITE: path.join(dir, 'u.sqlite'), TRK_SETUP_KEY: KEY });
let fails = 0, passes = 0;
function check(n, c, x) { if (c) { passes++; console.log('  ok   ' + n); } else { fails++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x).slice(0, 400) : '')); } }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const PAGES = ['live', 'alerts', 'fleet', 'replay', 'reports', 'manage', 'more', 'zones', 'drivers', 'notify', 'security', 'vehicles', 'team', 'integrations', 'audit', 'vehicle?id=1', 'driver?id=1'];

// what is too wide, too small to touch, or too small to read on this page
const measure = (page, phone) => page.evaluate((phone) => {
  const w = window.innerWidth, v = document.getElementById('view');
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
  const app = document.getElementById('app');
  const small = Array.from(app.querySelectorAll('*')).filter(e => !e.closest('svg') && seen(e) && Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12.9).map(e => e.tagName + '.' + e.className + ' ' + e.textContent.trim().slice(0, 20));
  const low = !phone ? [] : Array.from(app.querySelectorAll('button, a.btn, a.nav-i, a.hub-row, .fleet-tabs a, .chip, .inp, select, .field input:not([type=checkbox]):not([type=radio]):not([type=range]), .leaflet-bar a'))
    .filter(e => seen(e) && e.getBoundingClientRect().height < 43.5).map(e => e.tagName + '.' + e.className + ' ' + Math.round(e.getBoundingClientRect().height));
  return { side: Math.max(v.scrollWidth - v.clientWidth, document.documentElement.scrollWidth - w), small: small.slice(0, 4), low: low.slice(0, 4) };
}, phone);

(async () => {
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: env, stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
  const api = async (a, d, t) => (await (await fetch(BASE + '/api/boot.php?action=' + a, { method: 'POST', headers: t ? { 'X-Track-Token': t } : {}, body: JSON.stringify(d || {}) })).json());
  const browser = await chromium.launch();
  const errors = [];
  const open = async (email, w, h, theme, lang) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', deviceScaleFactor: 1, hasTouch: w < 900, isMobile: w < 900 });
    await ctx.route(/tile\.openstreetmap|arcgisonline/, r => r.abort());
    await ctx.addInitScript(([th, lg]) => { localStorage.setItem('trk_theme', th); localStorage.setItem('trk_lang', lg); }, [theme, lang]);
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(email + ' ' + w + ': ' + e.message));
    await page.goto(BASE + '/index.html');
    await page.fill('#lg-email', email); await page.fill('#lg-pass', 'a-long-password-1'); await page.click('#lg-btn');
    await page.waitForSelector('.vrow');
    return { ctx, page };
  };
  const tabs = (page) => page.$$eval('#side a.nav-i', a => a.filter(e => e.getBoundingClientRect().width > 0).map(e => e.getAttribute('data-nav') + ':' + Array.from(e.querySelectorAll('span.t')).filter(s => s.getBoundingClientRect().width > 0).map(s => s.textContent).join('')));
  try {
    await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'a-long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'a-long-password-1' })).data.token;
    await api('demo_start', {}, T);
    const ag = (await api('agencies_list', {}, T)).data.agencies[0].id;
    await api('user_save', { name: 'Viewer', email: 'viewer@x.et', role: 'viewer', agency_id: ag, password: 'a-long-password-1' }, T);
    await api('user_save', { name: 'Agency Admin', email: 'aa@x.et', role: 'admin', agency_id: ag, password: 'a-long-password-1' }, T);

    for (const [w, h] of [[360, 780], [390, 844], [1440, 900]]) {
      const phone = w < 900;
      for (const theme of ['light', 'dark']) {
        for (const lang of ['en', 'am']) {
          const tag = w + '-' + theme + '-' + lang;
          const { ctx, page } = await open('admin@x.et', w, h, theme, lang);
          const t = await tabs(page);
          const want = phone ? (lang === 'en' ? 'live:Map,alerts:Alerts,fleet:Fleet,reports:Reports,more:More' : 5) : (lang === 'en' ? 'live:Live map,alerts:Alerts,fleet:Fleet,replay:Replay,reports:Reports,manage:Manage' : 6);
          check(tag + ': menu has its names', typeof want === 'string' ? t.join() === want : t.length === want && t.every(x => /[ሀ-፿]/.test(x)), t);
          const bad = [];
          for (const hash of PAGES) {
            await page.goto(BASE + '/index.html#/' + hash); await sleep(phone ? 700 : 500);
            const m = await measure(page, phone);
            const at = await page.evaluate(() => location.hash);
            if (at !== '#/' + hash || m.side > 1 || m.small.length || m.low.length) bad.push(Object.assign({ hash: hash, at: at }, m));
            if ((theme === 'light' && lang === 'en') || (w === 390 && theme === 'dark' && lang === 'am')) { if (['live', 'fleet', 'more', 'manage', 'alerts', 'reports'].includes(hash)) await page.screenshot({ path: shots + '/' + tag + '-' + hash + '.png' }); }
          }
          check(tag + ': every address opens; nothing sideways, under 13px' + (phone ? ' or under 44px' : ''), bad.length === 0, bad);
          await ctx.close();
        }
      }
    }

    console.log('Fonts, name, System check');
    let { ctx, page } = await open('admin@x.et', 1440, 900, 'light', 'en');
    await page.evaluate(() => document.fonts.ready);
    check('Outfit is loaded from this site', await page.evaluate(() => Array.from(document.fonts).some(f => /Outfit/.test(f.family) && f.status === 'loaded')));
    check('the name on screen is Etel Track', (await page.textContent('#side .brand')).trim() === 'Etel Track');
    await page.waitForSelector('#sys-box:not(.hidden)');
    check('System check in the menu says the truth before any job ran', /not being sent/.test(await page.textContent('#sys-box')) && /No backup/.test(await page.textContent('#sys-box')), await page.textContent('#sys-box'));
    await page.click('[data-nav=fleet]'); await page.waitForSelector('#fl-list [data-veh]');
    check('Fleet lists the 12 vehicles with a word for the status', (await page.$$('#fl-list [data-veh]')).length === 12 && (await page.$$eval('#fl-list .hub-chip', e => e.every(x => x.textContent.trim().length > 2))));
    await page.fill('#fl-q', 'DEMO-A01');
    check('Fleet search', (await page.$$('#fl-list [data-veh]')).length === 1);
    await page.click('#fl-list [data-veh]'); await page.waitForSelector('.prof-head');
    check('a vehicle opens its page, Fleet stays marked', (await page.getAttribute('[data-nav=fleet]', 'class')).indexOf(' on') >= 0);
    await page.click('[data-nav=manage]'); await page.click('[data-go=zones]'); await page.waitForSelector('#zn-c');
    check('Manage > Zones', (await page.getAttribute('[data-nav=manage]', 'class')).indexOf(' on') >= 0);
    await ctx.close();

    console.log('Contrast of the chosen tab and of links');
    // WCAG contrast of the text of an element against its own (or nearest) background
    const contrast = (p, sel) => p.$eval(sel, (e) => {
      const rgb = (c) => c.match(/[\d.]+/g).map(Number);
      let b = e; while (b && (rgb(getComputedStyle(b).backgroundColor)[3] === 0)) { b = b.parentElement; }
      const lum = (c) => { const v = c.slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const a = lum(rgb(getComputedStyle(e).color)), z = lum(rgb(getComputedStyle(b || document.body).backgroundColor));
      return Math.round((Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05) * 10) / 10;
    });
    for (const theme of ['light', 'dark']) {
      const o = await open('admin@x.et', 390, 844, theme, 'en');
      await o.page.goto(BASE + '/index.html#/fleet'); await o.page.waitForSelector('.fleet-tabs a.on');
      const tab = await contrast(o.page, '.fleet-tabs a.on');
      await o.page.goto(BASE + '/index.html#/alerts'); await o.page.waitForSelector('.al-row a');
      const link = await contrast(o.page, '.al-row > div > a'), chip = await contrast(o.page, '.seg button.on');
      await o.page.goto(BASE + '/index.html#/live'); await o.page.waitForSelector('.leaflet-control-zoom-in');
      const zoom = await contrast(o.page, '.leaflet-control-zoom-in');
      check(theme + ': chosen tab, chosen button, plate link and map zoom are readable (4.5 or more)', tab >= 4.5 && link >= 4.5 && chip >= 4.5 && zoom >= 4.5, { tab: tab, link: link, chip: chip, zoom: zoom });
      await o.ctx.close();
    }

    console.log('Roles');
    for (const [email, has, hasNot] of [['viewer@x.et', ['zones', 'notify', 'security'], ['vehicles', 'team', 'integrations', 'audit']], ['aa@x.et', ['vehicles', 'team', 'integrations'], ['audit']]]) {
      const o = await open(email, 390, 844, 'light', 'en');
      await o.page.click('[data-nav=more]'); await o.page.waitForSelector('[data-go=zones]');
      const go = await o.page.$$eval('[data-go]', e => e.map(x => x.getAttribute('data-go')));
      check(email + ': More shows only what the role may open', has.every(x => go.includes(x)) && hasNot.every(x => !go.includes(x)), go);
      check(email + ': no System check', (await o.page.$('#hb-sys .card')) === null);
      await o.page.goto(BASE + '/index.html#/audit'); await sleep(400);
      check(email + ': the audit address does not open', (await o.page.evaluate(() => location.hash)) === '#/live');
      await o.page.click('[data-nav=more]'); await o.page.click('#hb-out'); await o.page.waitForSelector('#login:not(.hidden)');
      check(email + ': Sign out from More', true);
      await o.ctx.close();
    }
    console.log('Two-step login required (a second server)');
    const srv2 = spawn('php', ['-S', '127.0.0.1:8183', '-t', root], { env: Object.assign({}, env, { TRK_REQUIRE_2FA: 'all' }), stdio: 'ignore' });
    await sleep(800);
    const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const p2 = await c2.newPage();
    p2.on('pageerror', e => errors.push('2fa: ' + e.message));
    await p2.goto('http://127.0.0.1:8183/index.html');
    await p2.fill('#lg-email', 'viewer@x.et'); await p2.fill('#lg-pass', 'a-long-password-1'); await p2.click('#lg-btn');
    await p2.waitForSelector('#se-on');
    await p2.click('[data-nav=more]'); await p2.waitForSelector('#hb-out'); await sleep(800);
    check('a person who must set up two-step login can still open More', (await p2.evaluate(() => location.hash)) === '#/more');
    await p2.click('#hb-out'); await p2.waitForSelector('#login:not(.hidden)');
    check('and sign out from there', true);
    await c2.close(); srv2.kill();
    check('no script errors', errors.length === 0, errors);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  await browser.close(); srv.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed. Screenshots: ' + shots);
  process.exit(fails ? 1 : 0);
})();
