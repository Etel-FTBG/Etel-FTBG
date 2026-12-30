// EtelTrack TR7 screen test: sign in, "stay signed in", the shared link, Amharic on every page.
// Run by hand:  node EtelTrack/tests/ui_tr7_test.js [screenshotDir]
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const root = process.env.TRK_ROOT || path.join(__dirname, '..');
const scan = require('./ui_tr7_scan.js'), DATA = require('./ui_tr7_data.js');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trk7-ui-'));
const shots = process.argv[2] || path.join(dir, 'shots');
fs.mkdirSync(shots, { recursive: true });
const PORT = 8332, BASE = 'http://127.0.0.1:' + PORT, KEY = 'ui-setup-key-123456';
const env = Object.assign({}, process.env, { TRK_DRIVER: 'sqlite', TRK_SQLITE: path.join(dir, 'u.sqlite'), TRK_SETUP_KEY: KEY,
  TRK_ETELID_KEY: 'test-etelid-key-0123456789abcd', TRK_ETELID_BASE: 'http://127.0.0.1:8333/service/' });
let fails = 0, passes = 0;
function check(n, c, x) { if (c) { passes++; console.log('  ok   ' + n); } else { fails++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x).slice(0, 600) : '')); } }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const measure = (page, sel, phone) => page.evaluate(([sel, phone]) => {
  const w = window.innerWidth, root = document.querySelector(sel);
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden'; };
  const all = Array.from(root.querySelectorAll('*')).filter(e => !e.closest('svg,.sr,.leaflet-pane,.leaflet-control-attribution'));
  const name = (e) => e.tagName + '#' + e.id + '.' + e.className + ' ' + e.textContent.trim().slice(0, 18);
  const small = all.filter(e => seen(e) && Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12.9).map(name);
  const low = !phone ? [] : all.filter(e => e.matches('button, a.lg-setup, a.btn, input:not([type=checkbox]), label.lg-stay') && seen(e) && e.getBoundingClientRect().height < 43.5).map(name);
  const wide = all.filter(e => seen(e) && !e.closest('.login-art') && (e.getBoundingClientRect().right > w + 1 || e.getBoundingClientRect().left < -1)).map(name);
  return { wide: wide.slice(0, 3), small: small.slice(0, 3), low: low.slice(0, 3), gold: Array.from(root.querySelectorAll('.btn.gold')).filter(seen).length };
}, [sel, phone]);
const clean = (m) => !m.wide.length && !m.small.length && !m.low.length && m.gold <= 1;
const english = async (page) => (await scan(page)).filter(s => /[A-Za-z]{2,}/.test(s.replace(/^@/, '').replace(DATA, '')) && !/[\u1200-\u137F]/.test(s));

(async () => {
  const mock = spawn('php', ['-S', '127.0.0.1:8333', path.join(__dirname, 'mock_etelid.php')], { stdio: 'ignore' });
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: env, stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
  const api = async (a, d, t) => (await (await fetch(BASE + '/api/boot.php?action=' + a, { method: 'POST', headers: t ? { 'X-Track-Token': t } : {}, body: JSON.stringify(d || {}) })).json());
  const browser = await chromium.launch();
  const errors = [];
  const context = async (w, h, theme, lang) => {
    const ctx = await browser.newContext({ timezoneId: 'Africa/Addis_Ababa', viewport: { width: w, height: h }, serviceWorkers: 'block', hasTouch: w < 900, isMobile: w < 900 });
    await ctx.route(/tile\.openstreetmap|arcgisonline/, r => r.abort());
    await ctx.addInitScript(([th, lg]) => { try { if (!localStorage.getItem('trk_theme')) { localStorage.setItem('trk_theme', th); localStorage.setItem('trk_lang', lg); } } catch (e) { } }, [theme, lang]);
    ctx.on('page', p => p.on('pageerror', e => errors.push(e.message)));
    return ctx;
  };
  const signIn = async (page) => {
    if (await page.$eval('#lg-email', e => e.type !== 'email')) { await page.click('#lg-mode'); }
    await page.fill('#lg-email', 'admin@x.et'); await page.fill('#lg-pass', 'a-long-password-1'); await page.click('#lg-btn');
    await page.waitForSelector('#app:not(.hidden)'); await sleep(400);
  };
  const open = async (ctx) => { const p = await ctx.newPage(); await p.goto(BASE + '/index.html'); await p.waitForSelector('#login:not(.hidden), #app:not(.hidden)'); await sleep(600); return p; };
  const atLogin = (p) => p.isVisible('#login');
  try {
    await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'a-long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'a-long-password-1' })).data.token;
    await api('demo_start', {}, T);
    const veh = (await api('fleet_live', {}, T)).data.vehicles[0];
    const driver = (await api('drivers_list', {}, T)).data.drivers[0].id;

    console.log('Sign in');
    let ctx = await context(1440, 900, 'light', 'en'), p = await open(ctx);
    check('EtelID first: its box and "Continue with EtelID" in gold, email second', /EtelID/.test(await p.textContent('#lg-id-label')) && /Continue with EtelID/.test(await p.textContent('#lg-btn')) && /Sign in with email/.test(await p.textContent('#lg-mode')));
    check('the promise on the left, no big claims', /Know where every vehicle is/.test(await p.textContent('.login-art')) && !/second by second/i.test(await p.textContent('#login')));
    check('"Stay signed in" is there and ticked, with a word for shared computers', await p.isChecked('#lg-stay') && /shared computer/.test(await p.textContent('#lg-stay-box')));
    let m = await measure(p, '#login', false); check('sign in fits, one gold button', clean(m) && m.gold === 1, m);
    await p.screenshot({ path: shots + '/signin-computer.png' });
    await signIn(p); await p.close();
    p = await open(ctx);
    check('stay signed in: the page is closed and opened again, still signed in', !(await atLogin(p)) && await p.isVisible('#app'));
    await p.click('#nav-out'); await p.waitForSelector('#login:not(.hidden)'); await p.close();
    p = await open(ctx);
    check('after "Sign out": signed out, also after closing', await atLogin(p));
    check('the chosen way (email) is remembered', /Email/.test(await p.textContent('#lg-id-label')));
    await p.uncheck('#lg-stay'); await signIn(p);
    await p.reload(); await sleep(900);
    check('not ticked: reload keeps the sign-in', await p.isVisible('#app'));
    await p.close(); p = await open(ctx);
    check('not ticked: closing the page signs out, as before', await atLogin(p));
    check('the choice is remembered', !(await p.isChecked('#lg-stay')));
    await ctx.close();

    for (const [w, h] of [[360, 780], [390, 844]]) {
      for (const [theme, lang] of [['light', 'en'], ['light', 'am'], ['dark', 'am'], ['dark', 'en']]) {
        const c = await context(w, h, theme, lang), q = await open(c);
        const x = await measure(q, '#login', true); check(w + ' ' + theme + ' ' + lang + ': sign in fits, 44px, 13px', clean(x), x);
        if (lang === 'am') { const left = await english(q); check(w + ' ' + theme + ' am: no English on sign in', left.length === 0, left); }
        if (w === 390) await q.screenshot({ path: shots + '/signin-' + theme + '-' + lang + '.png', fullPage: true });
        await c.close();
      }
    }

    console.log('Shared link');
    const share = (await api('share_create', { vehicle_id: veh.id, hours: 2 }, T)).data.token;
    for (const [w, h, lang] of [[390, 844, 'en'], [360, 780, 'am'], [1440, 900, 'en']]) {
      const c = await context(w, h, 'light', lang), q = await c.newPage();
      await q.goto(BASE + '/share.html?t=' + share); await q.waitForFunction(() => document.getElementById('plate').textContent !== '...'); await sleep(500);
      const text = await q.textContent('body');
      check('shared ' + w + ' ' + lang + ': plate, speed, time left, and what is not shown', text.indexOf(veh.plate) >= 0 && /km\/h/.test(text) && (lang === 'am' ? /ተጋርቶልዎታል/ : /Shared with you for 1 h \d+ min more|Shared with you for 2 h 0 min more/).test(text) && (lang === 'am' ? /አይታይም/ : /name and phone are not shown/).test(text), text.slice(0, 200));
      check('shared ' + w + ': no driver name, no phone', text.indexOf(veh.driver_name) < 0 && text.indexOf('+2519') < 0);
      const x = await measure(q, 'body', w < 900); check('shared ' + w + ' ' + lang + ': fits, 44px, 13px', clean(x), x);
      await q.screenshot({ path: shots + '/shared-' + w + '-' + lang + '.png' });
      if (w === 390) { await q.click('#lang'); check('shared: the language button changes to Amharic', /ተጋርቶልዎታል/.test(await q.textContent('body'))); }
      await c.close();
    }
    const c0 = await context(390, 844, 'light', 'en'), q0 = await c0.newPage();
    await q0.goto(BASE + '/share.html?t=' + 'a'.repeat(32)); await sleep(900);
    check('a wrong link says so and shows no map', /not valid/.test(await q0.textContent('#msg')) && !(await q0.isVisible('#map')));
    await c0.close();

    console.log('Amharic on every page');
    ctx = await context(1440, 1000, 'light', 'am'); p = await open(ctx); await signIn(p);
    const v = veh.id, bad = {};
    const note = async (where) => { const left = await english(p); if (left.length) bad[where] = left.slice(0, 5); };
    for (const pg of ['live', 'live?id=' + v, 'alerts', 'fleet', 'vehicles', 'vehicle?id=' + v, 'drivers', 'driver?id=' + driver, 'zones', 'team', 'notify', 'security', 'integrations', 'manage', 'more', 'replay?id=' + v, 'reports']) {
      await p.goto(BASE + '/index.html#/' + pg); await sleep(1300); await note(pg.replace(/\?.*/, ''));
    }
    for (const [pg, btn] of [['vehicles', '#vh-add'], ['drivers', '#dl-add'], ['team', '#tm-add'], ['team', '#tm-ag'], ['vehicle?id=' + v, '#dc-add'], ['vehicle?id=' + v, '#vp-edit'], ['vehicle?id=' + v, '#vp-share'], ['vehicle?id=' + v, '#mt-add'], ['vehicles', '#vh-tc'], ['integrations', '#ak-add'], ['integrations', '#hk-add'], ['security', '#se-on'], ['reports', '[data-p="c"]'], ['live', '#btn-me']]) {
      await p.goto(BASE + '/index.html#/fleet'); await p.evaluate(() => window.TRK.closeModal()); await p.goto(BASE + '/index.html#/' + pg); await sleep(900);
      const el = await p.$(btn); if (!el || !(await el.isVisible())) { bad[pg + ' ' + btn] = 'no button'; continue; }
      await el.click(); await sleep(600); await note(pg.replace(/\?.*/, '') + ' ' + btn);
    }
    check('no English words left (names, plates and product names stay)', Object.keys(bad).length === 0, bad);
    await p.goto(BASE + '/index.html#/fleet'); await p.evaluate(() => window.TRK.closeModal()); await p.goto(BASE + '/index.html#/vehicles'); await p.waitForSelector('#vh-tbl table');
    await p.click('#vh-add'); await sleep(300);
    await p.fill('#vf-plate', 'AM-1'); await p.selectOption('#vf-type', 'truck'); await p.click('#vf-save'); await sleep(900);
    const saved = (await api('fleet_live', {}, T)).data.vehicles.find(x => x.plate === 'AM-1');
    check('a form filled in Amharic saves the same values as in English', saved && saved.vtype === 'truck', saved);
    await p.evaluate(() => window.TRK.closeModal()); await p.goto(BASE + '/index.html#/vehicles'); await sleep(900);
    await p.screenshot({ path: shots + '/am-vehicles.png' });
    await ctx.close();
    check('no script errors', errors.length === 0, errors.slice(0, 3));
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  await browser.close(); srv.kill(); mock.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed. Screenshots: ' + shots);
  process.exit(fails ? 1 : 0);
})();
