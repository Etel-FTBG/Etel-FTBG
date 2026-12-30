// Driver app D0 (Phase 2 live bugs), the REAL driver page with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_d0.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_d0.js   (fails on the old code)
// At 360/390/430 wide, light and dark, English and Amharic, on Home, Money, Chats and Profile:
//  1 "You owe Etel ETB X / limit" is ALWAYS visible on Home and Money (also when far from the limit); red + "paused" when over; hidden when the rule is off; "Try again" when the server fails
//  2 no fee percent anywhere (no "Platform fee", "Net earnings (95%)", "(5%)", "5% commission")
//  3 no emoji in what the driver sees; 4 only Outfit / Noto Sans Ethiopic (no Sora, Syne, JetBrains Mono requested or used)
//  5 no visible text under 13px; 6 no gradients; 7 the vehicle name starts with a capital; 8 no page errors
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
async function load(b, HOST, W, theme, lang, debt, opts) {
  opts = opts || {}; const ctx = await b.newContext({ viewport: { width: W, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_theme', th);
    localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'driver', roles: ['driver', 'customer'], name: 'Tesfaye M', phone: '0911000218' })); }, [lang, theme]);
  const p = await ctx.newPage(); const errs = [], fonts = []; p.on('pageerror', e => errs.push(e.message)); p.on('request', r => { if (/fonts\.googleapis/.test(r.url())) fonts.push(decodeURIComponent(r.url())); });
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  await p.route('**/api/boot.php**', async r => { const u = new URL(r.request().url()); let a = u.searchParams.get('action'); if (!a) { try { a = JSON.parse(r.request().postData() || '{}').action; } catch (e) {} }
    if (a === 'get_patch_info') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { version: 'v27' } }) });
    if (a === 'driver_get_debt') { if (opts.fail) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' }); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: debt }) }); }
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) }); });
  await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' }); await p.waitForTimeout(opts.wait || 3500);
  await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  return { p, ctx, errs, fonts };
}
const SCAN = () => { const out = { emoji: [], small: [], grad: [], fam: [], pct: [] }; const EM = /\p{Extended_Pictographic}/u;
  const vis = e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0'; };
  document.querySelectorAll('body *').forEach(e => { if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'svg', 'path', 'use'].includes(e.nodeName) || e.closest('svg')) return; if (!vis(e)) return; const s = getComputedStyle(e);
    const own = [...e.childNodes].filter(n => n.nodeType === 3 && n.nodeValue.trim()).map(n => n.nodeValue.trim()).join(' ');
    if (own) { if (EM.test(own)) out.emoji.push(own.slice(0, 30)); if (parseFloat(s.fontSize) > 0 && parseFloat(s.fontSize) < 13) out.small.push(own.slice(0, 24) + ' ' + s.fontSize); if (!/Outfit/.test(s.fontFamily) || /Sora|Syne|JetBrains|Cormorant/i.test(s.fontFamily)) out.fam.push(own.slice(0, 20) + ' ' + s.fontFamily.slice(0, 40));
      if (/Platform fee|Net earnings|\(5%\)|\(95%\)|5% commission|5% of every|5% of each/i.test(own)) out.pct.push(own.slice(0, 40)); }
    if (/gradient/.test(s.backgroundImage)) out.grad.push((e.className || e.nodeName).toString().slice(0, 30)); });
  return out; };
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/driver/index.html'), 'utf8');
  t('driver/index.html loads driver-d0.css and driver-d0.js', /driver-d0\.css/.test(idx) && /driver-d0\.js/.test(idx));
  t('driver/index.html does not ask for Sora / Syne / JetBrains', !/family=(Sora|Syne|JetBrains)/.test(idx));
  for (const W of [360, 390, 430]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
    const r = await load(b, HOST, W, theme, lang, { owed: 180, limit: 500, blocked: false, left: 320 });
    const p = r.p;
    t(tag + 'no Sora / Syne / JetBrains font requested', !r.fonts.some(u => /Sora|Syne|JetBrains/.test(u)), r.fonts.join(' ').slice(0, 120));
    const home = await p.evaluate(() => { const e = document.getElementById('etel-debt-note'); if (!e) return null; const rc = e.getBoundingClientRect(); return { show: !e.hidden && rc.width > 0, text: e.textContent.replace(/\s+/g, ' '), state: e.dataset.state, h: (e.querySelector('button') || {}).offsetHeight }; });
    t(tag + 'Home: "You owe Etel ETB 180 / 500" is always visible (far from the limit)', home && home.show && /180/.test(home.text) && /500/.test(home.text) && /Etel|ኢትኤል/.test(home.text), JSON.stringify(home));
    const ct = await p.evaluate(() => { const P = s => { const m = String(s).match(/rgba?\(([^)]+)\)/); const a = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: a[0], g: a[1], b: a[2], a: a.length > 3 ? a[3] : 1 }; };
      const L = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
      const bgOf = el => { const st = []; for (let e = el; e; e = e.parentElement) { const c = P(getComputedStyle(e).backgroundColor); if (c.a > 0) { st.push(c); if (c.a >= 1) break; } } let base = { r: 255, g: 255, b: 255 }; if (!(st.length && st[st.length - 1].a >= 1)) base = document.body.classList.contains('light-mode') ? base : { r: 8, g: 8, b: 15 }; for (let i = st.length - 1; i >= 0; i--) { const c = st[i]; base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a) }; } return base; };
      return ['#etel-debt-note .d0-debt-pay', '#etel-debt-note .d0-debt-row > span:first-child', '#etel-debt-note .d0-debt-amt', '#etel-debt-note [data-msg]'].map(s => { const e = document.querySelector(s); if (!e || e.hidden) return [s, 99]; const cs = getComputedStyle(e); const f = P(cs.webkitTextFillColor && cs.webkitTextFillColor.indexOf('rgb') === 0 ? cs.webkitTextFillColor : cs.color), g = bgOf(e); const x = L(f), y = L(g); return [s, (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)]; }); });
    t(tag + 'debt card text contrast 4.5:1 (' + ct.map(c => c[1].toFixed(1)).join(',') + ')', ct.every(c => c[1] >= 4.5), JSON.stringify(ct));
    await p.waitForFunction(() => typeof window.switchPage === 'function', null, { timeout: 15000 }).catch(() => {}); await p.evaluate(() => window.switchPage && window.switchPage('money')); await p.waitForTimeout(400);
    const money = await p.evaluate(() => { const e = document.getElementById('etel-debt-note-money'); if (!e) return null; const rc = e.getBoundingClientRect(); return { show: !e.hidden && rc.width > 0 && rc.top >= 0, text: e.textContent.replace(/\s+/g, ' ') }; });
    t(tag + 'Money: the same line is visible', money && money.show && /180/.test(money.text) && /500/.test(money.text), JSON.stringify(money));
    for (const pg of ['requests', 'money', 'chats', 'profile']) {
      await p.evaluate(g => window.switchPage && window.switchPage(g), pg); await p.waitForTimeout(450); const s = await p.evaluate(SCAN);
      t(tag + pg + ': no emoji (' + s.emoji.slice(0, 3).join('|') + ')', s.emoji.length === 0); t(tag + pg + ': no fee percent (' + s.pct.slice(0, 3).join('|') + ')', s.pct.length === 0);
      t(tag + pg + ': Outfit only (' + s.fam.slice(0, 3).join('|') + ')', s.fam.length === 0); t(tag + pg + ': no text under 13px (' + s.small.slice(0, 4).join('|') + ')', s.small.length === 0);
      t(tag + pg + ': no gradients (' + s.grad.slice(0, 3).join('|') + ')', s.grad.length === 0);
    }
    await p.evaluate(() => { const e = document.getElementById('prof-vehicle-name'); if (e) e.textContent = 'bajaj · 1 vehicle'; }); await p.waitForTimeout(300);
    t(tag + 'the vehicle name starts with a capital', await p.evaluate(() => /^[A-Z]/.test((document.getElementById('prof-vehicle-name') || { textContent: '' }).textContent)));
    t(tag + 'no page errors', r.errs.length === 0, r.errs.join('|').slice(0, 200)); await r.ctx.close();
  }
  // the other debt states (390 light)
  let r = await load(b, HOST, 390, 'light', 'en', { owed: 520, limit: 500, blocked: true, left: 0 });
  let d = await r.p.evaluate(() => { const e = document.getElementById('d9-limit-home'), b = e && e.querySelector('.d9-pay'), n = document.getElementById('etel-debt-note'); return e && { text: e.textContent.replace(/\s+/g, ' '), pay: b ? b.offsetHeight : 0, bar: n ? n.offsetHeight : 0 }; });
  t('over the limit: the "Cash trips are paused" card with a Pay button of 44px or more, the plain bar hidden', d && /paused/i.test(d.text) && d.pay >= 44 && d.bar === 0, JSON.stringify(d)); await r.ctx.close();
  r = await load(b, HOST, 390, 'light', 'en', { owed: 5000, limit: 0, blocked: false });
  t('rule switched off (limit 0): nothing shows', await r.p.evaluate(() => { const e = document.getElementById('etel-debt-note'); return !e || e.hidden; })); await r.ctx.close();
  r = await load(b, HOST, 390, 'light', 'en', null, { fail: true });
  d = await r.p.evaluate(() => { const e = document.getElementById('etel-debt-note'); return e && { state: e.dataset.state, text: e.textContent.replace(/\s+/g, ' '), show: !e.hidden }; });
  t('server fails: "Try again" shows, not a wrong amount', d && d.show && d.state === 'error' && /Try again/.test(d.text), JSON.stringify(d)); await r.ctx.close();
  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.slice(0, 60).join('\n') + (fails.length > 60 ? '\n...' + fails.length + ' in all' : '') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
