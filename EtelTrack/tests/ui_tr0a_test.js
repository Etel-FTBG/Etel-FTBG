// EtelTrack TR0a screen test: the "System check" card on My security. Run by hand:
//   node EtelTrack/tests/ui_tr0a_test.js [screenshotDir]
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trk0a-ui-'));
const shots = process.argv[2] || path.join(dir, 'shots');
fs.mkdirSync(shots, { recursive: true });
const PORT = 8132, BASE = 'http://127.0.0.1:' + PORT, KEY = 'ui-setup-key-123456';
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
  try {
    await api('setup', { key: KEY, name: 'Admin', email: 'admin@x.et', password: 'a-long-password-1' });
    for (const ran of [false, true]) {
      if (ran) { execFileSync('php', [path.join(root, 'api', 'cron.php')], { env: Object.assign({}, env, { TRK_CRON_FORCE: '1' }) }); }
      for (const [w, h] of [[360, 780], [390, 844], [1440, 900]]) {
        for (const theme of ['light', 'dark']) {
          for (const lang of ['en', 'am']) {
            const tag = (ran ? 'ok' : 'problem') + '-' + w + '-' + theme + '-' + lang;
            const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', deviceScaleFactor: 1 });
            await ctx.addInitScript(([th, lg]) => { localStorage.setItem('trk_theme', th); localStorage.setItem('trk_lang', lg); }, [theme, lang]);
            const page = await ctx.newPage();
            page.on('pageerror', e => errors.push(tag + ': ' + e.message));
            await page.goto(BASE + '/index.html');
            await page.fill('#lg-email', 'admin@x.et'); await page.fill('#lg-pass', 'a-long-password-1'); await page.click('#lg-btn');
            await page.waitForSelector('#app:not(.hidden)');
            await page.goto(BASE + '/index.html#/security');
            await page.waitForSelector('#se-sys', { timeout: 8000 });
            const m = await page.evaluate(() => {
              const c = document.getElementById('se-sys'), r = c.getBoundingClientRect();
              const small = Array.from(c.querySelectorAll('*')).filter(e => e.childElementCount === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 13).map(e => e.textContent);
              return { text: c.textContent, errs: c.querySelectorAll('.err').length, inside: r.left >= 0 && r.right <= window.innerWidth + 0.5 && c.scrollWidth <= c.clientWidth + 1, small: small };
            });
            const word = lang === 'am' ? (ran ? 'ደህና' : 'ችግር አለ') : (ran ? 'OK' : 'Problem');
            const good = (ran ? m.errs === 0 : m.errs === 2) && m.text.indexOf(word) >= 0 && m.inside && m.small.length === 0;
            check(tag + ': ' + (ran ? 'all good, no red line' : 'two red lines') + ', fits the screen, no text under 13px', good, m);
            if (theme === 'light' || w === 390) { await page.locator('#se-sys').screenshot({ path: shots + '/' + tag + '.png' }); }
            await ctx.close();
          }
        }
      }
    }
    check('no script errors', errors.length === 0, errors);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  await browser.close(); srv.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed. Screenshots: ' + shots);
  process.exit(fails ? 1 : 0);
})();
