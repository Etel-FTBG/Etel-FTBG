// EtelTrack TR0b screen test: vehicle types on Zones, and the setup.html warning. Run by hand:
//   node EtelTrack/tests/ui_tr0b_test.js [screenshotDir]
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trk0b-ui-'));
const shots = process.argv[2] || path.join(dir, 'shots');
fs.mkdirSync(shots, { recursive: true });
const PORT = 8152, BASE = 'http://127.0.0.1:' + PORT, KEY = 'ui-setup-key-123456';
const env = Object.assign({}, process.env, { TRK_DRIVER: 'sqlite', TRK_SQLITE: path.join(dir, 'u.sqlite'), TRK_SETUP_KEY: KEY });
let fails = 0, passes = 0;
function check(n, c, x) { if (c) { passes++; console.log('  ok   ' + n); } else { fails++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); } }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

(async () => {
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: env, stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
  const api = async (a, d, t) => (await (await fetch(BASE + '/api/boot.php?action=' + a, { method: 'POST', headers: t ? { 'X-Track-Token': t } : {}, body: JSON.stringify(d || {}) })).json());
  const browser = await chromium.launch();
  const errors = [];
  // text size and button size of one part of the page
  const measure = (page, sel) => page.evaluate((sel) => {
    const c = document.querySelector(sel), r = c.getBoundingClientRect();
    const small = Array.from(c.querySelectorAll('*')).concat(c).filter(e => e.childElementCount === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 13).map(e => e.textContent);
    const low = Array.from(c.querySelectorAll('.zn-types label')).filter(e => e.getBoundingClientRect().height < 44).length;
    return { inside: r.left >= -0.5 && r.right <= window.innerWidth + 0.5 && c.scrollWidth <= c.clientWidth + 1, small: small, low: low };
  }, sel);
  try {
    await api('setup', { key: KEY, name: 'Admin', email: 'admin@x.et', password: 'a-long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'a-long-password-1' })).data.token;
    await api('geo_save', { name: 'City centre', shape: 'circle', data: { lat: 7.06, lng: 38.47, r: 900 }, rule: 'enter' }, T);
    for (const [w, h] of [[360, 780], [390, 844], [1440, 900]]) {
      for (const theme of ['light', 'dark']) {
        for (const lang of ['en', 'am']) {
          const tag = w + '-' + theme + '-' + lang;
          const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', deviceScaleFactor: 1 });
          await ctx.route(/tile\.openstreetmap|arcgisonline/, r => r.abort());
          await ctx.addInitScript(([th, lg]) => { localStorage.setItem('trk_theme', th); localStorage.setItem('trk_lang', lg); }, [theme, lang]);
          const page = await ctx.newPage();
          page.on('pageerror', e => errors.push(tag + ': ' + e.message));
          await page.goto(BASE + '/index.html');
          await page.fill('#lg-email', 'admin@x.et'); await page.fill('#lg-pass', 'a-long-password-1'); await page.click('#lg-btn');
          await page.waitForSelector('#setup-bar:not(.hidden)', { timeout: 8000 });
          let m = await measure(page, '#setup-bar');
          const barText = await page.textContent('#setup-bar');
          check(tag + ': red setup.html warning', /setup\.html/.test(barText) && /cPanel/.test(barText) && m.inside && m.small.length === 0, [barText, m]);
          await page.goto(BASE + '/index.html#/zones');
          await page.waitForSelector('.zn-for');
          await page.click('#zn-panel [data-e]'); await page.waitForSelector('#ze-save');
          m = await measure(page, '.zn-types');
          check(tag + ': vehicle types fit, 44px, 13px', m.inside && m.low === 0 && m.small.length === 0, m);
          await page.check('.zn-types [data-vt=truck]');
          if (theme === 'light' || w === 390) { await page.screenshot({ path: shots + '/' + tag + '-edit.png' }); }
          await page.click('#ze-save');
          const word = lang === 'am' ? 'የጭነት መኪና' : 'Truck';
          await page.waitForFunction((x) => { const e = document.querySelector('.zn-for'); return e && e.textContent.indexOf(x) >= 0; }, word, { timeout: 5000 });
          if (theme === 'light' || w === 390) { await page.screenshot({ path: shots + '/' + tag + '-list.png' }); }
          const z = (await api('geo_list', {}, T)).data.zones[0];
          check(tag + ': the real Save button stores "truck"', JSON.stringify(z.vtypes) === '["truck"]', z.vtypes);
          await api('geo_save', { id: z.id, name: z.name, shape: z.shape, data: z.data, rule: z.rule, vtypes: [] }, T);
          await ctx.close();
        }
      }
    }
    check('no script errors', errors.length === 0, errors);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  await browser.close(); srv.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed. Screenshots: ' + shots);
  process.exit(fails ? 1 : 0);
})();
