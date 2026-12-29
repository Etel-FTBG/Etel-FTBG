// EtelTrack TR5 screen test: Reports. Run by hand:  node EtelTrack/tests/ui_tr5_test.js [screenshotDir]
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trk5-ui-'));
const shots = process.argv[2] || path.join(dir, 'shots');
fs.mkdirSync(shots, { recursive: true });
const PORT = 8282, BASE = 'http://127.0.0.1:' + PORT, KEY = 'ui-setup-key-123456';
const env = Object.assign({}, process.env, { TRK_DRIVER: 'sqlite', TRK_SQLITE: path.join(dir, 'u.sqlite'), TRK_SETUP_KEY: KEY });
let fails = 0, passes = 0;
function check(n, c, x) { if (c) { passes++; console.log('  ok   ' + n); } else { fails++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x).slice(0, 400) : '')); } }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const php = (code, arg) => execFileSync('php', ['-r', 'require "' + path.join(root, 'api', 'lib', 'core.php') + '"; $a = json_decode($argv[1], true); ' + code, JSON.stringify(arg || [])], { env: env }).toString();
const day0 = Math.floor((Math.floor(Date.now() / 1000) + 10800) / 86400) * 86400 - 10800;
const drive = (vid, ts, n) => php('$p = db(); $p->beginTransaction(); for ($i = 0; $i < $a[2]; $i++) { q("INSERT INTO trk_positions (vehicle_id, ts, lat, lng, speed, heading, ign, bat) VALUES (?,?,?,38.47,12,0,1,-1)", array($a[0], $a[1] + $i * 30, 7 + $i * 0.0009)); } $p->commit();', [vid, ts, n]);
const measure = (page, phone) => page.evaluate((phone) => {
  const w = window.innerWidth, root = document.getElementById('modal') || document.getElementById('view');
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden'; };
  const all = Array.from(root.querySelectorAll('*'));
  const small = all.filter(e => !e.closest('svg,.sr') && seen(e) && Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12.9).map(e => e.className + ' ' + e.textContent.trim().slice(0, 20));
  const low = !phone ? [] : all.filter(e => e.matches('button, a.btn, a.rep-item, input') && seen(e) && e.getBoundingClientRect().height < 43.5).map(e => e.id + ' ' + e.className + ' ' + Math.round(e.getBoundingClientRect().height));
  const wide = all.filter(e => seen(e) && !e.closest('.sr') && (e.getBoundingClientRect().right > w + 1 || e.getBoundingClientRect().left < -1)).map(e => e.tagName + '.' + e.className);
  return { wide: wide.slice(0, 4), small: small.slice(0, 4), low: low.slice(0, 4) };
}, phone);
const clean = (m) => !m.wide.length && !m.small.length && !m.low.length;

(async () => {
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: env, stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
  const api = async (a, d, t) => (await (await fetch(BASE + '/api/boot.php?action=' + a, { method: 'POST', headers: t ? { 'X-Track-Token': t } : {}, body: JSON.stringify(d || {}) })).json());
  const browser = await chromium.launch();
  const errors = [];
  const open = async (w, h, theme, lang) => {
    const ctx = await browser.newContext({ timezoneId: 'Africa/Addis_Ababa', viewport: { width: w, height: h }, serviceWorkers: 'block', deviceScaleFactor: 1, hasTouch: w < 900, isMobile: w < 900, acceptDownloads: true });
    await ctx.route(/tile\.openstreetmap|arcgisonline/, r => r.abort());
    await ctx.addInitScript(([th, lg]) => { localStorage.setItem('trk_theme', th); localStorage.setItem('trk_lang', lg); }, [theme, lang]);
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(w + ': ' + e.message));
    await page.goto(BASE + '/index.html');
    await page.fill('#lg-email', 'admin@x.et'); await page.fill('#lg-pass', 'a-long-password-1'); await page.click('#lg-btn');
    await page.waitForSelector('#app:not(.hidden)'); await sleep(400);
    await page.goto(BASE + '/index.html#/reports'); await page.waitForSelector('#rp-tbl table');
    return { ctx, page };
  };
  try {
    await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'a-long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'a-long-password-1' })).data.token;
    const a = (await api('vehicle_save', { plate: 'AAA-1', label: 'Ambulance 01', vtype: 'ambulance', speed_limit: 60 }, T)).data.id;
    const b = (await api('vehicle_save', { plate: 'BBB-1', label: 'Water truck', vtype: 'truck' }, T)).data.id;
    drive(a, day0 - 2 * 86400 + 3600, 201); drive(a, day0 - 86400 + 3600, 101); drive(b, day0 - 86400 + 7200, 61);
    await api('doc_save', { owner_type: 'vehicle', owner_id: b, doc_type: 'insurance', expiry: Math.floor(Date.now() / 1000) - 5 * 86400 }, T);

    console.log('Computer');
    let { ctx, page } = await open(1440, 900, 'light', 'en');
    const ans = await page.textContent('#rp-answer');
    check('the answer in words first', /Your 2 vehicles drove [\d.]+ km in the last 7 days\./.test(ans) && /1 vehicle needs attention/.test(ans), ans);
    check('no "less than last week" without a full earlier week', !/week before/.test(ans), ans);
    check('7 days of bars; a day without data is a dash, not 0', (await page.$$('.rep-bar')).length === 7 && (await page.textContent('.rep-bar >> nth=0')).indexOf('–') === 0);
    check('needs attention: the ended insurance, and it opens the vehicle', /BBB-1/.test(await page.textContent('#rp-attn')) && /Insurance ended 5 days ago/.test(await page.textContent('#rp-attn')) && (await page.getAttribute('.rep-item', 'href')) === '#/vehicle?id=' + b, await page.textContent('#rp-attn'));
    const rows = await page.$$eval('#rp-tbl tbody tr', r => r.map(x => x.textContent));
    check('the table: most distance first, with driving score', rows.length === 2 && /AAA-1/.test(rows[0]) && /\d+ (Very good|Good|Fair|Take care)/.test(rows[0]), rows);
    check('one gold button (PDF)', (await page.$$('#view .btn.gold')).length === 1);
    let [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('#rp-pdf')]);
    check('PDF downloads', /\.pdf$/.test(dl.suggestedFilename()));
    [dl] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('#rp-csv')]);
    const csv = fs.readFileSync(await dl.path(), 'utf8');
    check('CSV has the trips and the score', /\.csv$/.test(dl.suggestedFilename()) && /"Trips"/.test(csv) && /"Driving score"/.test(csv) && /AAA-1/.test(csv));
    let m = await measure(page, false); check('nothing outside, nothing under 13px', clean(m), m);
    await page.screenshot({ path: shots + '/computer.png', fullPage: true });
    drive(a, day0 - 8 * 86400 + 3600, 401); drive(a, day0 - 13 * 86400, 3); drive(b, day0 - 13 * 86400, 3);
    await page.click('[data-p="0"]'); await page.waitForFunction(() => /today/.test(document.getElementById('rp-answer').textContent));
    check('a day with nothing says so', /No GPS data today/.test(await page.textContent('#rp-answer')) && await page.isHidden('#rp-days'));
    await page.click('[data-p="7"]'); await page.waitForFunction(() => /week before/.test(document.getElementById('rp-answer').textContent), null, { timeout: 8000 });
    check('with a full earlier week: compared with the week before, in per cent', /\d+% (less|more) than the week before/.test(await page.textContent('#rp-answer')), await page.textContent('#rp-answer'));
    await page.click('[data-p="30"]'); await page.waitForFunction(() => document.querySelectorAll('.rep-bar').length === 30);
    check('30 days', /last 30 days/.test(await page.textContent('#rp-answer')));
    await page.click('[data-p="c"]'); await page.waitForSelector('#rp-from');
    const iso = (ts) => new Date(ts * 1000).toISOString().slice(0, 10);
    await page.fill('#rp-from', iso(day0 - 40 * 86400)); await page.fill('#rp-to', iso(day0)); await page.click('#rp-go');
    check('more than 31 days is refused in words', /31 days/.test(await page.textContent('#rp-err')));
    await page.fill('#rp-from', iso(day0 - 2 * 86400 + 43200)); await page.fill('#rp-to', iso(day0 - 86400 + 43200)); await page.click('#rp-go'); await page.waitForFunction(() => document.querySelectorAll('.rep-bar').length === 2);
    check('choose dates works', true);
    await ctx.close();

    for (const [w, h] of [[360, 780], [390, 844]]) {
      for (const theme of ['light', 'dark']) {
        for (const lang of ['en', 'am']) {
          const tag = w + '-' + theme + '-' + lang;
          const o = await open(w, h, theme, lang), p = o.page;
          let m = await measure(p, true);
          if (theme === 'light' || w === 390) await p.screenshot({ path: shots + '/' + tag + '.png' });
          await p.click('[data-p="c"]'); await p.waitForSelector('#rp-from'); const m2 = await measure(p, true);
          check(tag + ': report and date choice: nothing outside, under 13px or 44px', clean(m) && clean(m2), [m, m2]);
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
