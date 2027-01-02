// Screen test of the sign-in page and the helper's signed-out states. Run by hand:
//   node EtelAi/tests/ui_signin.js [folder for screenshots]
// The server answers are pretend. Nothing real is called.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '../..');
const shots = process.argv[2] || '';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };
let fails = 0;
const check = (name, ok, detail) => { if (!ok) { fails++; console.log('  FAIL  ' + name + (detail ? '  -> ' + detail : '')); } };

const measure = require('./ui_measure.js');

(async () => {
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();

  for (const width of [360, 390, 1440]) for (const scheme of ['light', 'dark']) for (const lang of ['en', 'am']) for (const state of ['out', 'in']) {
    const where = `${width} ${scheme} ${lang} signed ${state}`;
    const page = await browser.newPage({ viewport: { width, height: 760 }, colorScheme: scheme, serviceWorkers: 'block' });
    await page.addInitScript(([l, c]) => { localStorage.setItem('etel_lang', l); localStorage.setItem('etelai_theme', c); }, [lang, scheme]);
    await page.route('**/EtelGroup/js/**', r => r.abort());
    await page.route('**/api/auth.php**', r => r.fulfill({ json: { ok: true, data: state === 'in'
      ? { signed_in: true, csrf: 'x', member: { full_name: 'Sample Person', first_name: 'Sample' } } : { signed_in: false } } }));
    await page.goto(base + '/EtelAi/login.html');
    await page.waitForSelector(state === 'in' ? '#signed-in:not([hidden])' : '#signed-out:not([hidden])');
    await page.waitForTimeout(400); // the language button is added by etel-langs.js
    check(where + ': the language button is there', await page.evaluate(() => /EN|አማ|Amharic|English|አማርኛ/.test(document.body.innerText)));
    const m = await page.evaluate(measure);
    check(where + ': nothing wider than the screen', m.wide <= 0, m.wide);
    check(where + ': no text under 13px', !m.small.length, m.small);
    check(where + ': contrast 4.5 or more', !m.low.length, m.low);
    check(where + ': controls 44px or more', !m.touch.length, m.touch);
    check(where + ': no emoji', !m.emoji.length, m.emoji);
    const amharic = /[\u1200-\u137F]/.test(await page.innerText(state === 'in' ? '#signed-in' : '#signed-out'));
    check(where + ': the chosen language', amharic === (lang === 'am'));
    if (shots && width === 390) await page.screenshot({ path: `${shots}/signin-${scheme}-${lang}-${state}.png` });
    await page.close();
  }

  await browser.close();
  server.close();
  console.log(fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
