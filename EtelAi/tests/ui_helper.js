// Screen test of the small helper inside other apps (etel-ai-widget.js). Run by hand:
//   node EtelAi/tests/ui_helper.js [folder for screenshots]
// The pages and the server answers are pretend. Nothing real is called.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const measure = require('./ui_measure.js');
const root = path.resolve(__dirname, '../..');
const shots = process.argv[2] || '';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
let fails = 0;
const check = (name, ok, detail) => { if (!ok) { fails++; console.log('  FAIL  ' + name + (detail !== undefined ? '  -> ' + JSON.stringify(detail).slice(0, 300) : '')); } };

// A pretend shop page. What is at the bottom depends on ?case=
const host = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;font-family:sans-serif;min-height:1600px}.bar{position:fixed;left:0;right:0;bottom:0;height:72px;background:#eee;display:flex;align-items:center;padding:0 12px}
.gold{height:48px;width:100%;background:#F6C22B;border:0}.trip{position:fixed;left:8px;right:8px;bottom:8px;height:230px;background:#dde;border-radius:12px}
.cover{position:fixed;inset:0;background:rgba(0,0,0,.5)}.low{position:fixed;right:8px;bottom:8px;width:90px;height:50px}</style></head><body><p>Shop</p><div id="x"></div>
<button id="menu" data-etelai-open hidden>ETEL AI</button>
<script>var c = new URLSearchParams(location.search).get('case'), x = document.getElementById('x');
if (c === 'bar') x.innerHTML = '<div class="bar"><button class="gold">Order</button></div>';
if (c === 'button') x.innerHTML = '<button class="low">Pay</button>';
if (c === 'trip') x.innerHTML = '<div class="trip">Your trip</div>';
if (c === 'cover') x.innerHTML = '<div class="cover"></div>';
var s = document.createElement('script'); s.src = '/EtelAi/etel-ai-widget.js?v=3'; s.dataset.project = 'gebeya';
if (c === 'menu') s.dataset.fab = 'off'; document.body.appendChild(s);</script></body></html>`;

(async () => {
  const server = http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (url === '/host.html') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end(host); }
    const file = path.join(root, decodeURIComponent(url));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();

  async function open(width, theme, lang, query) {
    const page = await browser.newPage({ viewport: { width, height: width > 1000 ? 900 : 740 }, serviceWorkers: 'block' });
    const seen = { app: 0, api: 0, chats: [], errors: [] };
    page.on('pageerror', e => seen.errors.push(e.message));
    page.on('request', r => { const u = r.url(); if (u.includes('/EtelAi/index.html')) seen.app++; if (u.includes('/EtelAi/api/')) seen.api++; });
    await page.addInitScript(([l, c]) => { localStorage.setItem('etel_lang', l); localStorage.setItem('etelai_theme', c); }, [lang, theme]);
    await page.route('**/EtelGroup/js/**', r => r.abort());
    await page.route('**/EtelAi/api/**', r => {
      const u = r.request().url(), body = r.request().postData() ? JSON.parse(r.request().postData()) : null;
      const ok = data => r.fulfill({ json: { ok: true, data } });
      if (u.includes('auth.php')) return ok({ signed_in: true, csrf: 'x', member: { first_name: 'Sample', full_name: 'Sample Person', companies: [] } });
      if (u.includes('chat.php') && body) { seen.chats.push(body); return ok({ reply: 'Here it is.', cards: [], conversation_id: 1 }); }
      if (u.includes('card.php')) return ok({ trip: null, order: null });
      return ok({ conversations: [] });
    });
    await page.goto(base + '/host.html?' + query);
    await page.waitForFunction(() => window.EtelAI);
    await page.waitForTimeout(500);
    return { page, seen };
  }
  const box = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, shown: getComputedStyle(e).visibility !== 'hidden' && r.width > 0 }; }, sel);
  const apart = (a, b) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

  // Where the button sits.
  for (const width of [360, 390, 1440]) {
    for (const [c, thing] of [['bar', '.bar'], ['button', '.low'], ['trip', '.trip'], ['none', null]]) {
      const { page, seen } = await open(width, 'light', 'en', 'case=' + c);
      const b = await box(page, '#etelai-bubble');
      check(`${width} ${c}: the button is there, 44px or more`, b && b.shown && b.w >= 44 && b.h >= 44, b);
      if (thing && b && b.shown) { const o = await box(page, thing); if (!(width > 1000 && c === 'x')) check(`${width} ${c}: it covers nothing`, apart(b, o), [b, o]); }
      check(`${width} ${c}: nothing of ETEL AI is loaded before a tap`, seen.app === 0 && seen.api === 0, seen);
      check(`${width} ${c}: no emoji on it`, !/\p{Extended_Pictographic}/u.test(await page.innerText('body')));
      await page.close();
    }
    const { page } = await open(width, 'light', 'en', 'case=cover');
    check(`${width}: hidden while a popup covers the page`, !(await box(page, '#etelai-bubble')).shown);
    await page.close();
  }

  // Coming Soon: a tap loads and calls nothing.
  for (const lang of ['en', 'am']) {
    const { page, seen } = await open(390, 'light', lang, 'case=none');
    await page.click('#etelai-bubble');
    check(lang + ' soon: says Coming Soon', (await page.innerText('#etelai-soon')).includes('Coming Soon'));
    check(lang + ' soon: nothing loaded, nothing called', seen.app === 0 && seen.api === 0, seen);
    if (shots) await page.screenshot({ path: `${shots}/soon-${lang}.png` });
    await page.click('#etelai-soon button');
    check(lang + ' soon: closes', !(await page.isVisible('#etelai-soon')));
    await page.close();
  }

  // The page's own menu row (data-fab="off").
  {
    const { page } = await open(390, 'light', 'en', 'case=menu&etelai=live');
    check('menu: no floating button', !(await box(page, '#etelai-bubble')));
    await page.click('#menu');
    await page.waitForSelector('#etelai-sheet iframe');
    check('menu: the page\'s own row opens it', true);
    await page.close();
  }

  // Open: the app in a sheet.
  for (const width of [360, 390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = `${width} ${theme} ${lang}`;
    const { page, seen } = await open(width, theme, lang, 'case=bar&etelai=live');
    await page.click('#etelai-bubble');
    await page.waitForSelector('#etelai-wait', { state: 'detached' });
    const f = page.frames().find(x => x.url().includes('/EtelAi/index.html'));
    await f.waitForSelector('#embed-close');
    await f.waitForTimeout(500);
    const m = await f.evaluate(measure);
    check(tag + ': nothing wider than the sheet', m.wide <= 0, m.wide);
    check(tag + ': no text under 13px', !m.small.length, m.small);
    check(tag + ': contrast 4.5 or more', !m.low.length, m.low);
    check(tag + ': controls 44px or more', !m.touch.length, m.touch);
    check(tag + ': no emoji', !m.emoji.length, m.emoji);
    check(tag + ': nothing on top of something else or cut', !m.over.length, m.over);
    check(tag + ': the "helping you in" line is not cut', await f.evaluate(() => { const e = document.querySelector('.bar .title small'); return e.scrollWidth <= e.clientWidth + 1; }));
    check(tag + ': it says where it is helping', (await f.innerText('.bar')).includes('EtelGebeya'));
    await f.fill('#msg', 'black shoes');
    await f.click('#send');
    await f.waitForSelector('text=Here it is.');
    check(tag + ': the question says which app, and asks for cards', seen.chats[0] && seen.chats[0].project === 'gebeya' && seen.chats[0].cards === 1, seen.chats[0]);
    if (shots) await page.screenshot({ path: `${shots}/sheet-${width}-${theme}-${lang}.png` });
    await f.click('#embed-close');
    await page.waitForSelector('#etelai-shade', { state: 'hidden' });
    await page.click('#etelai-bubble');
    check(tag + ': closing keeps the chat', await f.locator('text=Here it is.').isVisible() && seen.app === 1, seen.app);
    await page.keyboard.press('Escape');
    check(tag + ': no script errors', !seen.errors.length, seen.errors);
    await page.close();
  }
  await browser.close();
  server.close();
  console.log(fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
