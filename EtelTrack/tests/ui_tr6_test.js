// EtelTrack TR6 screen test: the Fleet and Manage pages. Run by hand:  node EtelTrack/tests/ui_tr6_test.js [screenshotDir]
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const root = process.env.TRK_ROOT || path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trk6-ui-'));
const shots = process.argv[2] || path.join(dir, 'shots');
fs.mkdirSync(shots, { recursive: true });
const PORT = Number(process.env.TRK_PORT || 8302), BASE = 'http://127.0.0.1:' + PORT, KEY = 'ui-setup-key-123456';
const env = Object.assign({}, process.env, { TRK_DRIVER: 'sqlite', TRK_SQLITE: path.join(dir, 'u.sqlite'), TRK_SETUP_KEY: KEY });
let fails = 0, passes = 0;
function check(n, c, x) { if (c) { passes++; console.log('  ok   ' + n); } else { fails++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x).slice(0, 500) : '')); } }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const measure = (page, phone) => page.evaluate((phone) => {
  const w = window.innerWidth, root = document.getElementById('modal') || document.getElementById('view');
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden'; };
  const inScroll = (e) => { for (let p = e.parentElement; p && p !== root; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if ((o === 'auto' || o === 'scroll') && p.getBoundingClientRect().right <= w + 1) return true; } return false; };
  const all = Array.from(root.querySelectorAll('*')).filter(e => !e.closest('svg,.sr,.leaflet-container'));
  const name = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().replace(/\s+/g, '.') : '') + ' "' + e.textContent.trim().slice(0, 18) + '"';
  const small = all.filter(e => seen(e) && Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12.9).map(name);
  const tap = 'button, a.btn, a.icon-btn, .fleet-tabs a, a.hub-row, select, textarea, input:not([type=hidden]):not([type=file]):not([type=checkbox]):not([type=radio]):not([type=range])';
  const low = !phone ? [] : all.filter(e => e.matches(tap) && seen(e) && (e.getBoundingClientRect().height < 43.5 || e.getBoundingClientRect().width < 43.5)).map(e => name(e) + ' ' + Math.round(e.getBoundingClientRect().height));
  const boxes = !phone ? [] : all.filter(e => e.matches('input[type=checkbox], input[type=radio]') && seen(e) && !(e.closest('label') && e.closest('label').getBoundingClientRect().height >= 43.5)).map(name);
  const wide = all.filter(e => seen(e) && !inScroll(e) && (e.getBoundingClientRect().right > w + 1 || e.getBoundingClientRect().left < -1)).map(name);
  const gold = Array.from(root.querySelectorAll('.btn.gold')).filter(seen).length;
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(root.innerText);
  return { wide: wide.slice(0, 3), small: small.slice(0, 3), low: low.concat(boxes).slice(0, 4), gold, emoji };
}, phone);
// words that cannot be read: text against what is really behind it (AA: 4.5, large text 3)
const faint = (page, sel) => page.evaluate((sel) => {
  const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d', { willReadFrequently: true });
  const rgba = (s) => { g.clearRect(0, 0, 1, 1); g.fillStyle = '#000'; g.fillStyle = s; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (t, b) => [0, 1, 2].map(i => t[i] * t[3] + b[i] * (1 - t[3])).concat(1);
  const behind = (e) => { const stack = []; for (let p = e; p; p = p.parentElement) { const v = rgba(getComputedStyle(p).backgroundColor); if (v[3] > 0) stack.push(v); if (v[3] > 0.99) break; } return stack.reverse().reduce((b, t) => over(t, b), [255, 255, 255, 1]); };
  const lum = (v) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(v[0]) + 0.7152 * f(v[1]) + 0.0722 * f(v[2]); };
  const root = document.getElementById('modal') || document.getElementById('view'), out = [];
  root.querySelectorAll(sel || '*').forEach((e) => {
    if (e.closest('svg,.sr,.leaflet-container,[disabled]')) return;
    const r = e.getBoundingClientRect(), st = getComputedStyle(e);
    const words = Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()), icon = e.matches('button,a.btn') && !e.textContent.trim();
    if (r.width < 2 || st.visibility === 'hidden' || !(words || icon)) return;
    const bg = behind(e), fg = over(rgba(st.color), bg), a = lum(fg), b = lum(bg), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const large = parseFloat(st.fontSize) >= 24 || (parseFloat(st.fontSize) >= 18.6 && Number(st.fontWeight) >= 700);
    if (ratio < (icon || large ? 3 : 4.5)) out.push((e.id || e.className || e.tagName) + ' "' + e.textContent.trim().slice(0, 16) + '" ' + ratio.toFixed(1));
  });
  return out.slice(0, 3);
}, sel);
const clean = (m) => !m.wide.length && !m.small.length && !m.low.length && m.gold <= 1 && !m.emoji && !(m.faint || []).length;

(async () => {
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: env, stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
  const api = async (a, d, t) => (await (await fetch(BASE + '/api/boot.php?action=' + a, { method: 'POST', headers: t ? { 'X-Track-Token': t } : {}, body: JSON.stringify(d || {}) })).json());
  const browser = await chromium.launch();
  const errors = [];
  try {
    await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'a-long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'a-long-password-1' })).data.token;
    await api('demo_start', {}, T);
    const v = (await api('fleet_live', {}, T)).data.vehicles[0].id;
    const d = (await api('drivers_list', {}, T)).data.drivers[0].id;
    const PAGES = ['fleet', 'vehicles', 'vehicle?id=' + v, 'drivers', 'driver?id=' + d, 'zones', 'team', 'notify', 'security', 'integrations', 'audit', 'manage', 'more'];
    const MODALS = [['vehicles', '#vh-add'], ['drivers', '#dl-add'], ['team', '#tm-add'], ['vehicle?id=' + v, '#dc-add']];
    const go = async (page, p) => {
      await page.goto(BASE + '/index.html#/live'); await page.goto(BASE + '/index.html#/' + p);
      await page.waitForLoadState('networkidle').catch(() => {}); await sleep(350);
      await page.evaluate(() => { const t = document.getElementById('toasts'); if (t) t.innerHTML = ''; });
    };
    for (const [w, h, theme, lang] of [[360, 780, 'light', 'en'], [390, 844, 'dark', 'am'], [390, 844, 'light', 'am'], [360, 780, 'dark', 'en'], [1440, 900, 'light', 'en'], [1440, 900, 'dark', 'am']]) {
      const tag = w + '-' + theme + '-' + lang, phone = w < 900;
      const ctx = await browser.newContext({ timezoneId: 'Africa/Addis_Ababa', viewport: { width: w, height: h }, serviceWorkers: 'block', hasTouch: phone, isMobile: phone });
      await ctx.route(/tile\.openstreetmap|arcgisonline/, r => r.abort());
      await ctx.addInitScript(([th, lg]) => { localStorage.setItem('trk_theme', th); localStorage.setItem('trk_lang', lg); }, [theme, lang]);
      const page = await ctx.newPage();
      page.on('pageerror', e => errors.push(tag + ': ' + e.message));
      await page.goto(BASE + '/index.html');
      await page.fill('#lg-email', 'admin@x.et'); await page.fill('#lg-pass', 'a-long-password-1'); await page.click('#lg-btn');
      await page.waitForSelector('#app:not(.hidden)'); await sleep(500);
      console.log(tag);
      const bad = {};
      for (const p of PAGES) {
        await go(page, p);
        const m = await measure(page, phone); m.faint = await faint(page); if (!clean(m)) bad[p] = m;
        if (/^(vehicle|driver)\?/.test(p)) {
          for (const b of await page.$$('#view .prof-head .btn')) { await b.hover(); await sleep(250); const f = await faint(page, '.prof-head .btn:hover'); if (f.length) bad[p + ' under the finger'] = f; }
          await page.mouse.move(0, 0);
        }
        await page.screenshot({ path: shots + '/' + tag + '-' + p.replace(/\?.*/, '') + '.png' });
      }
      for (const [p, btn] of MODALS) {
        await go(page, p);
        if (!(await page.$(btn))) { bad[p + ' ' + btn] = 'no button'; continue; }
        await page.click(btn); await sleep(250);
        const m = await measure(page, phone); m.faint = await faint(page); if (!clean(m)) bad[p + ' ' + btn] = m;
        await page.evaluate(() => { location.hash = '#/fleet'; }); await sleep(250);
        if (await page.$('#modal')) { if (!bad['form stays open']) bad['form stays open'] = 'after going to another page'; await page.evaluate(() => window.TRK.closeModal()); }
      }
      for (const k of Object.keys(bad)) check(tag + ' ' + k.replace(/\?id=\d+/, ''), false, bad[k]);
      check(tag + ': all pages and forms fit, big enough to read and touch, one gold button', Object.keys(bad).length === 0, Object.keys(bad));
      await ctx.close();
    }

    console.log('No connection');
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    const page = await ctx.newPage();
    await page.goto(BASE + '/index.html');
    await page.fill('#lg-email', 'admin@x.et'); await page.fill('#lg-pass', 'a-long-password-1'); await page.click('#lg-btn');
    await page.waitForSelector('#app:not(.hidden)'); await sleep(600);
    for (const p of ['vehicles', 'vehicle?id=' + v, 'drivers', 'driver?id=' + d, 'zones', 'team', 'notify', 'security', 'integrations', 'audit']) {
      await page.goto(BASE + '/index.html#/live'); await sleep(200);
      await ctx.route(/api\/boot\.php/, r => r.abort());
      await page.evaluate((h) => { location.hash = '#/' + h; }, p); await sleep(700);
      const text = await page.textContent('#view');
      if (p === 'team') await page.screenshot({ path: shots + '/no-connection.png' });
      check(p.replace(/\?id=\d+/, '') + ': says there is no connection and offers "Try again"', /No connection/.test(text) && (await page.$('#view [data-retry]')) !== null, text.trim().slice(0, 80));
      await ctx.unroute(/api\/boot\.php/);
      const retry = await page.$('#view [data-retry]');
      if (retry) { await retry.click(); await sleep(600); check(p.replace(/\?id=\d+/, '') + ': Try again works', !/No connection/.test(await page.textContent('#view'))); }
    }
    await ctx.close();
    console.log('One-time key');
    const c2 = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
    const p2 = await c2.newPage();
    await p2.goto(BASE + '/index.html');
    await p2.fill('#lg-email', 'admin@x.et'); await p2.fill('#lg-pass', 'a-long-password-1'); await p2.click('#lg-btn');
    await p2.waitForSelector('#app:not(.hidden)'); await sleep(500);
    await p2.goto(BASE + '/index.html#/vehicles'); await p2.waitForSelector('#vh-tbl table');
    await p2.click('#vh-add'); await p2.fill('#vf-plate', 'NEW-1'); await p2.click('#vf-save'); await p2.waitForSelector('#modal .keybox');
    await p2.evaluate(() => { location.hash = '#/fleet'; }); await sleep(300);
    check('a tracker key that is shown only once stays until "Done"', (await p2.$('#modal .keybox')) !== null);
    await c2.close();
    check('no script errors', errors.length === 0, errors.slice(0, 3));
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  await browser.close(); srv.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed. Screenshots: ' + shots);
  process.exit(fails ? 1 : 0);
})();
