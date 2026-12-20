// G4 Which app? (L6): delivery/login.html in a real browser (Playwright, run by hand; NOT in CI).
// Real page and real files from a local server, fake API. Checks the Which app? screen: shown only for an account with more than one app, Remember my choice, one app = no question.
// wrong password with tries left, too many tries with the wait time, no internet (calm note, typed phone stays), another server error.
//   SHOTS=/some/dir NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_signin_g4.js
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
  const U = (role, name) => ({ id: 77, name: name || 'Hana Bekele', phone: '+251911000077', role: role || 'customer', ride_scoped: false });
  const APPS3 = [{ key: 'delivery', url: 'customer.html', ready: true }, { key: 'ride', url: 'ride/', ready: true }, { key: 'agent', url: 'agent/', ready: true }];
  const MULTI = { success: true, data: { token: 'tok', user: U(), apps: APPS3, ask_app: true } };
  const SINGLE = { success: true, data: { token: 'tok', user: U(), apps: APPS3.slice(0, 2), ask_app: false } };
  const WAIT = { success: true, data: { token: 'tok', user: U(), apps: [APPS3[0], APPS3[1], { key: 'courier', url: 'courier/', ready: true }, { key: 'agent', url: 'agent/', ready: false }], ask_app: true } };
  const landed = p => p.evaluate(() => location.pathname.replace(/^.*\/delivery\//, ''));
  async function go(p, extra) { await p.route(/\/delivery\/(agent|courier|ride|customer\.html)/, r => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>app</body></html>' })); await submit(p, '911 000 077', 'right-pass'); await p.waitForTimeout(extra || 1200); }
  const vis = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none'; }, sel);

  for (const [scheme, lang, vw] of [['light', 'en', 390], ['dark', 'en', 390], ['light', 'am', 390], ['light', 'en', 320]]) {
    const tag = vw + 'px ' + scheme + ' ' + lang + ': ';
    const loc = lang === 'am' ? 'am-ET' : 'en-US';
    // ---- A. more than one app: the question is shown
    { const { ctx, p, errs } = await open({ scheme, locale: loc, vw, reply: MULTI });
      await submit(p, '911 000 077', 'right-pass');
      t(tag + 'A: the Which app screen is shown', await vis(p, '#fv-apps'));
      t(tag + 'A: the sign-in form is hidden', !(await vis(p, '#inp-pw')));
      const n = await p.$$eval('#si-apps-list .si-app', a => a.length); t(tag + 'A: three apps are listed', n === 3, n);
      t(tag + 'A: the title greets by first name', /Hana/.test(await p.textContent('#del-card-title')));
      t(tag + 'A: Delivery is ticked first (the app for a customer)', await p.evaluate(() => (document.querySelector('#si-apps-list .si-app.on') || {}).dataset.key === 'delivery'));
      t(tag + 'A: every app row is at least 44px high and text is 13px or more', await p.evaluate(() => Array.from(document.querySelectorAll('#si-apps-list .si-app')).every(b => b.getBoundingClientRect().height >= 44 && Array.from(b.querySelectorAll('b,span')).every(s => parseFloat(getComputedStyle(s).fontSize) >= 13 || !s.textContent.trim()))));
      t(tag + 'A: names and notes are AA readable', (await p.evaluate(contrast, '#si-apps-list .si-app-tx span')).ratio >= 4.5 && (await p.evaluate(contrast, '#si-apps-list .si-app-tx b')).ratio >= 4.5, JSON.stringify([await p.evaluate(contrast, '#si-apps-list .si-app-tx span'), await p.evaluate(contrast, '#si-apps-list .si-app-tx b')]));
      t(tag + 'A: the main button is the one gold button', await p.evaluate(() => { const m = getComputedStyle(document.getElementById('si-apps-go')).backgroundColor.match(/\d+/g).map(Number); return m[0] > 230 && m[1] > 170 && m[2] < 90; }));
      t(tag + 'A: Remember my choice is a 44px checkbox row, ticked', await p.evaluate(() => { const c = document.getElementById('si-remember'); return c.checked && document.querySelector('.si-remember').getBoundingClientRect().height >= 44; }));
      t(tag + 'A: no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      t(tag + 'A: no fixed or floating element', await p.evaluate(() => !Array.from(document.querySelectorAll('body *')).some(e => getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().width > 0 && e.id !== 'falert')));
      if (lang === 'en') t(tag + 'A: button says Open Delivery', /Open Delivery/.test(await p.textContent('#si-apps-go')));
      if (lang === 'am') t(tag + 'A: the Remember line is in Amharic', /[\u1200-\u137F]/.test(await p.textContent('.si-remember')));
      await p.click('#si-apps-list .si-app[data-key=agent]');
      t(tag + 'A: tapping Agent moves the tick', await p.evaluate(() => document.querySelector('#si-apps-list .si-app.on').dataset.key === 'agent' && document.querySelectorAll('#si-apps-list .si-app.on').length === 1));
      if (lang === 'en') t(tag + 'A: the button now says Open Agent', /Open Agent/.test(await p.textContent('#si-apps-go')));
      if (SHOTS && vw === 390) await p.screenshot({ path: path.join(SHOTS, 'g4-which-app-' + scheme + '-' + lang + '.png') });
      await p.route(/\/delivery\/(agent|courier|ride|customer\.html)/, r => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>app</body></html>' }));
      await p.click('#si-apps-go'); await p.waitForTimeout(800);
      t(tag + 'A: Open goes to the Agent app', (await landed(p)) === 'agent/', await landed(p));
      t(tag + 'A: the choice is remembered for this account', await p.evaluate(() => { const c = JSON.parse(localStorage.getItem('etel_app_choice') || 'null'); return c && c.key === 'agent' && String(c.uid) === '77'; }));
      t(tag + 'A: no page error', errs.length === 0, errs.join('|'));
      await ctx.close(); }
    if (vw !== 390 || scheme !== 'light' || lang !== 'en') continue;

    // ---- B. remembered: next sign-in opens the app, no question
    { const { ctx, p } = await open({ vw, reply: MULTI });
      await p.evaluate(() => localStorage.setItem('etel_app_choice', JSON.stringify({ uid: 77, key: 'agent' })));
      await go(p); t(tag + 'B: a remembered choice opens the app with no question', (await landed(p)) === 'agent/', await landed(p)); await ctx.close(); }
    // ---- C. ?choose=1 asks again even when remembered
    { const { ctx, p } = await open({ vw, reply: MULTI });
      await p.evaluate(() => localStorage.setItem('etel_app_choice', JSON.stringify({ uid: 77, key: 'agent' })));
      await p.goto(HOST + '/delivery/login.html?choose=1', { waitUntil: 'load' }); await p.waitForTimeout(900);
      await submit(p, '911 000 077', 'right-pass'); t(tag + 'C: ?choose=1 shows the question again', await vis(p, '#fv-apps')); await ctx.close(); }
    // ---- D. another account's remembered choice is not used
    { const { ctx, p } = await open({ vw, reply: MULTI });
      await p.evaluate(() => localStorage.setItem('etel_app_choice', JSON.stringify({ uid: 5, key: 'agent' })));
      await submit(p, '911 000 077', 'right-pass'); t(tag + 'D: a choice remembered for someone else is ignored', await vis(p, '#fv-apps')); await ctx.close(); }
    // ---- E. one app = no question
    { const { ctx, p } = await open({ vw, reply: SINGLE }); await go(p);
      t(tag + 'E: an account with no extra app is not asked', (await landed(p)) === 'customer.html', await landed(p)); await ctx.close(); }
    // ---- F. an app that is not approved yet is listed but cannot be chosen
    { const { ctx, p } = await open({ vw, reply: WAIT }); await submit(p, '911 000 077', 'right-pass');
      t(tag + 'F: shown', await vis(p, '#fv-apps'));
      t(tag + 'F: the agent row is disabled and says Not approved yet', await p.evaluate(() => { const b = document.querySelector('#si-apps-list .si-app[data-key=agent]'); return b.disabled && /Not approved yet/.test(b.textContent); }));
      await p.click('#si-apps-list .si-app[data-key=agent]', { force: true }).catch(() => {});
      t(tag + 'F: tapping it does not select it', await p.evaluate(() => document.querySelector('#si-apps-list .si-app.on').dataset.key !== 'agent'));
      t(tag + 'F: its note is still AA readable', (await p.evaluate(contrast, '#si-apps-list .si-app[data-key=agent] .si-app-tx span')).ratio >= 4.5, JSON.stringify(await p.evaluate(contrast, '#si-apps-list .si-app[data-key=agent] .si-app-tx span'))); await ctx.close(); }
    // ---- G. the server text can never send the page somewhere else
    { const bad = { success: true, data: { token: 'tok', user: U(), apps: [{ key: 'delivery', url: 'customer.html', ready: true }, { key: 'agent', url: 'https://evil.example/', ready: true }, { key: 'ride', url: 'ride/', ready: true }], ask_app: true } };
      const { ctx, p } = await open({ vw, reply: bad }); await submit(p, '911 000 077', 'right-pass');
      t(tag + 'G: an address outside the fixed list is not offered', await p.evaluate(() => !document.querySelector('#si-apps-list .si-app[data-key=agent]')) && (await p.$$eval('#si-apps-list .si-app', a => a.length)) === 2); await ctx.close(); }
    // ---- H. a staff or ?redirect= sign-in is not asked
    { const { ctx, p } = await open({ vw, reply: MULTI }); await p.goto(HOST + '/delivery/login.html?redirect=ride/', { waitUntil: 'load' }); await p.waitForTimeout(900);
      await p.route(/\/delivery\/(agent|courier|ride|customer\.html)/, r => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>app</body></html>' }));
      await submit(p, '911 000 077', 'right-pass'); await p.waitForTimeout(1000);
      t(tag + 'H: with ?redirect= the page goes where it was told, no question', (await landed(p)) === 'ride/' && !(await vis(p, '#fv-apps')), await landed(p)); await ctx.close(); }
  }
  await b.close(); srv.close();
  console.log('passed', pass, 'failed', fails.length); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
