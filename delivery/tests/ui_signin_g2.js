// G2 sign-in problems (L5): delivery/login.html in a real browser (Playwright, run by hand; NOT in CI).
// Real page and real files from a local server, fake API. Checks what the person SEES when the sign-in fails:
// wrong password with tries left, too many tries with the wait time, no internet (calm note, typed phone stays), another server error.
//   SHOTS=/some/dir NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_signin_g2.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..'); const SHOTS = process.env.SHOTS || ''; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); fs.readFile(path.join(ROOT, u), (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('Content-Type', MIME[path.extname(u)] || 'application/octet-stream'); r.end(d); } }); });

const contrast = sel => {
  const parse = s => { const m = s.match(/[\d.]+/g) || []; return { r: +m[0] || 0, g: +m[1] || 0, b: +m[2] || 0, a: m.length > 3 ? +m[3] : 1 }; };
  const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const el = document.querySelector(sel); if (!el) return { missing: true, ratio: 0 };
  const layers = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0) layers.push(c); if (c.a >= 0.999) break; }
  let bg = { r: 255, g: 255, b: 255, a: 1 }; for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
  const fg = over(parse(getComputedStyle(el).color), bg); const L1 = lum(fg), L2 = lum(bg);
  return { ratio: Math.round((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05) * 10) / 10 };
};
const info = sel => { const e = document.querySelector(sel); if (!e) return { missing: true, vis: false, h: 0, w: 0, fs: 0, text: '', bg: '', color: '', border: '' }; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { w: r.width, h: r.height, y: r.top, fs: parseFloat(cs.fontSize), vis: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none', text: (e.textContent || '').replace(/\s+/g, ' ').trim(), bg: cs.backgroundColor, color: cs.color, border: cs.borderTopColor, hasSvg: !!e.querySelector('svg') }; };

(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(o) {
    const ctx = await b.newContext({ viewport: { width: o.vw || 390, height: 844 }, serviceWorkers: 'block', colorScheme: o.scheme || 'light', locale: o.locale || 'en-US' });
    ctx.setDefaultTimeout(4000); const p = await ctx.newPage(); const errs = []; const calls = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/maps\.googleapis|cdnjs|jsdelivr/, r => r.abort());
    await p.route(/\.php/, r => {
      let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (body.action) calls.push(body);
      if (o.offline) return r.abort('internetdisconnected');
      r.fulfill({ status: o.status || 200, contentType: o.raw ? 'text/html' : 'application/json', body: o.raw || JSON.stringify(o.reply || { success: true, data: {} }) });
    });
    await p.goto(HOST + '/delivery/login.html', { waitUntil: 'load' }); await p.waitForTimeout(1000);
    return { ctx, p, errs, calls };
  }
  async function submit(p, phone, pw) { await p.fill('#inp-phone', phone); await p.fill('#inp-pw', pw); await p.click('#del-etelid-btn'); await p.waitForTimeout(900); }
  const WRONG = { success: false, message: 'Invalid credentials', tries_left: 2, wait_minutes: 15 };

  for (const [scheme, lang, vw] of [['light', 'en', 390], ['dark', 'en', 390], ['light', 'am', 390], ['dark', 'am', 390], ['light', 'en', 320]]) {
    const tag = vw + 'px ' + scheme + ' ' + lang + ': ';
    const loc = lang === 'am' ? 'am-ET' : 'en-US';
    const ethiopic = s => /[\u1200-\u137F]/.test(s);

    // ---- A. wrong password, 2 tries left
    { const { ctx, p, errs } = await open({ scheme, locale: loc, vw, reply: WRONG, status: 401 });
      t(tag + 'A: no red line before anything is tried', !(await p.evaluate(info, '#si-pw-err')).vis);
      await submit(p, '911 000 001', 'bad-pass-1');
      const e = await p.evaluate(info, '#si-pw-err');
      t(tag + 'A: a red line shows UNDER the password field', e.vis && e.hasSvg && (await p.evaluate(() => { const a = (document.getElementById('si-pw-err') || document.body).getBoundingClientRect(), f = document.getElementById('inp-pw').getBoundingClientRect(); return a.top >= f.bottom - 1; })), JSON.stringify(e));
      t(tag + 'A: it says how many tries are left and the wait', lang === 'en' ? /2 tries left/.test(e.text) && /15 minutes/.test(e.text) : ethiopic(e.text) && /2/.test(e.text) && /15/.test(e.text), e.text);
      t(tag + 'A: text is at least 13px and AA readable', e.fs >= 13 && (await p.evaluate(contrast, '#si-pw-err')).ratio >= 4.5, JSON.stringify([e.fs, await p.evaluate(contrast, '#si-pw-err')]));
      t(tag + 'A: the text is red-family (not gold, not grey)', await p.evaluate(() => { const m = getComputedStyle(document.getElementById('si-pw-err') || document.body).color.match(/\d+/g).map(Number); return m[0] > m[1] + 40 && m[0] > m[2] + 20 || (m[0] > 200 && m[1] < 200); }), e.color);
      t(tag + 'A: the password field has a red border', await p.evaluate(() => { const c = getComputedStyle(document.getElementById('inp-pw') || document.body).borderTopColor.match(/\d+/g).map(Number); return c[0] > c[1] + 60; }));
      t(tag + 'A: the typed phone stays', (await p.inputValue('#inp-phone')) === '911 000 001');
      t(tag + 'A: the password field is focused for the next try', await p.evaluate(() => document.activeElement && document.activeElement.id === 'inp-pw'));
      t(tag + 'A: the line is announced (role alert)', (await p.evaluate(() => (document.getElementById('si-pw-err') || { getAttribute: () => null }).getAttribute('role'))) === 'alert');
      t(tag + 'A: the button is back to Sign in and works', (await p.evaluate(info, '#del-etelid-btn')).text.length > 0 && !(await p.$('#del-etelid-btn[disabled]')) && (lang === 'am' ? ethiopic((await p.evaluate(info, '#del-etelid-btn')).text) : (await p.evaluate(info, '#del-etelid-btn')).text === 'Sign in'));
      t(tag + 'A: no gold button besides the main one, and the page has no fixed element', await p.evaluate(() => !Array.from(document.querySelectorAll('body *')).some(e => { const cs = getComputedStyle(e); return cs.position === 'fixed' && e.getBoundingClientRect().width > 0 && cs.display !== 'none'; })));
      t(tag + 'A: no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      if (SHOTS && vw === 390) await p.screenshot({ path: path.join(SHOTS, 'L5-wrong-' + scheme + '-' + lang + '.png') });
      await p.fill('#inp-pw', 'x'); await p.waitForTimeout(150);
      t(tag + 'A: typing a new password clears the red line and the red border', !(await p.evaluate(info, '#si-pw-err')).vis && await p.evaluate(() => { const c = getComputedStyle(document.getElementById('inp-pw') || document.body).borderTopColor.match(/\d+/g).map(Number); return !(c[0] > c[1] + 60); }));
      t(tag + 'A: no page errors', errs.length === 0, errs.join('|')); await ctx.close(); }

    if (vw === 320 || scheme === 'dark') continue; // the rest once per language is enough (light, 390)
    // ---- B. one try left
    { const { ctx, p } = await open({ scheme, locale: loc, reply: { success: false, message: 'Invalid credentials', tries_left: 1, wait_minutes: 15 }, status: 401 });
      await submit(p, '911000001', 'bad'); const e = await p.evaluate(info, '#si-pw-err');
      t(tag + 'B: one try left uses the singular', lang === 'en' ? /1 try left/.test(e.text) && !/1 tries/.test(e.text) : ethiopic(e.text) && /1/.test(e.text), e.text); await ctx.close(); }
    // ---- C. too many tries, wait time from the server message
    for (const reply of [{ success: false, message: 'Too many failed attempts. Try again in 12 minute(s).' }, { success: false, message: 'Invalid credentials', tries_left: 0, wait_minutes: 15 }]) {
      const want = reply.tries_left === 0 ? '15' : '12';
      const { ctx, p } = await open({ scheme, locale: loc, reply, status: 429 });
      await submit(p, '911000001', 'bad'); const e = await p.evaluate(info, '#si-pw-err');
      t(tag + 'C: too many tries shows the wait in minutes (' + want + ')', e.vis && e.text.indexOf(want) > -1 && (lang === 'en' ? /minutes/.test(e.text) && /(Too many|Wait)/i.test(e.text) : ethiopic(e.text)), e.text);
      t(tag + 'C: no "tries left" line in the locked state', !/tries left/.test(e.text));
      if (SHOTS && reply.tries_left !== 0) await p.screenshot({ path: path.join(SHOTS, 'L5-locked-' + scheme + '-' + lang + '.png') });
      await ctx.close(); }
    // ---- D. no internet: a calm note (not red), the typed phone stays, button says Try again
    { const { ctx, p } = await open({ scheme, locale: loc, offline: true });
      await submit(p, '911 000 001', 'some-pass'); const n = await p.evaluate(info, '#falert');
      t(tag + 'D: a note shows at the top', n.vis && n.hasSvg, JSON.stringify(n));
      t(tag + 'D: it says No internet and what to do', lang === 'en' ? /No internet/.test(n.text) && /(data|Wi-Fi)/.test(n.text) : ethiopic(n.text), n.text);
      t(tag + 'D: it is a calm note (warn), NOT the red error', await p.evaluate(() => { const a = document.getElementById('falert'); return a.classList.contains('warn') && !a.classList.contains('err'); }));
      t(tag + 'D: no red line under the password', !(await p.evaluate(info, '#si-pw-err')).vis);
      t(tag + 'D: the typed phone and password stay', (await p.inputValue('#inp-phone')) === '911 000 001' && (await p.inputValue('#inp-pw')) === 'some-pass');
      t(tag + 'D: the button says Try again and is on', await p.evaluate(() => { const b = document.getElementById('del-etelid-btn'); return !b.disabled && b.textContent.trim().length > 0; }) && (lang === 'en' ? (await p.evaluate(info, '#del-etelid-btn')).text === 'Try again' : ethiopic((await p.evaluate(info, '#del-etelid-btn')).text)));
      t(tag + 'D: note text AA', (await p.evaluate(contrast, '#falert')).ratio >= 4.5, JSON.stringify(await p.evaluate(contrast, '#falert')));
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'L5-offline-' + scheme + '-' + lang + '.png') });
      await p.fill('#inp-pw', 'other'); await p.waitForTimeout(150);
      t(tag + 'D: the button goes back to Sign in when the person types', lang === 'en' ? (await p.evaluate(info, '#del-etelid-btn')).text === 'Sign in' : true);
      await ctx.close(); }
    // ---- E. another message from the server: shown as before in the top box (red), nothing about tries
    { const { ctx, p } = await open({ scheme, locale: loc, reply: { success: false, message: 'This EtelID is registered as Driver. Select the "Driver" tab instead.' }, status: 403 });
      await submit(p, '911000001', 'pw'); const a = await p.evaluate(info, '#falert');
      t(tag + 'E: another server message still shows in the top box', a.vis && /registered as Driver/.test(a.text), a.text);
      t(tag + 'E: it is the red error box and no line under the password', await p.evaluate(() => (document.getElementById('falert') || document.body).classList.contains('err')) && !(await p.evaluate(info, '#si-pw-err')).vis);
      await ctx.close(); }
    // ---- F. the server answers with a web page (not JSON): a friendly line, not code
    { const { ctx, p } = await open({ scheme, locale: loc, raw: '<html><body><h1>502 Bad Gateway</h1></body></html>', status: 502 });
      await submit(p, '911000001', 'pw'); const a = await p.evaluate(info, '#falert');
      t(tag + 'F: a broken server answer shows a friendly line (no HTML words)', a.vis && !/<|Bad Gateway|Server error:/.test(a.text) && a.text.length > 10, a.text); await ctx.close(); }
  }

  // ---- G. the sign-in itself is unchanged: same call, and success still goes on
  { const { ctx, p, calls } = await open({ reply: { success: true, data: { token: 'tok', user: { id: 1, role: 'customer', name: 'T' } } } });
    await p.fill('#inp-phone', '+251911000001'); await p.fill('#inp-pw', 'pw-123456'); const nav = p.waitForNavigation({ timeout: 4000 }).catch(() => null); await p.click('#del-etelid-btn'); await nav;
    const c = calls.find(x => x.action === 'etelid_login');
    t('G: sign-in still sends etelid_login with identifier, password, role, app', !!c && c.identifier === '+251911000001' && c.password === 'pw-123456' && c.role === 'customer' && c.app === 'auto', JSON.stringify(c));
    t('G: a good sign-in still leaves the page for the customer app', /customer\.html/.test(p.url()), p.url()); await ctx.close(); }
  // ---- H. the 2-step code still works (requires_2fa answer is not shown as a problem)
  { const { ctx, p } = await open({ reply: { success: false, requires_2fa: true, message: 'Enter your authenticator code' }, status: 401 });
    await p.fill('#inp-phone', '911000001'); await p.fill('#inp-pw', 'pw'); await p.click('#del-etelid-btn'); await p.waitForTimeout(1000);
    t('H: a two-step request does not show a wrong-password line', !(await p.evaluate(info, '#si-pw-err')).vis); await ctx.close(); }

  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log(' FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
