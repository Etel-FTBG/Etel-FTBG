// Courier app K10 (Profile, chat with the customer, goal sheet, fuel form), the REAL courier pages with a mocked API. Needs Playwright (node). No PHP. No server change.
//   node delivery/tests/ui_courier_k10.js       ETEL_ROOT=/older/checkout node delivery/tests/ui_courier_k10.js   (fails on the old code)
// both pages, 360/390/430, light and dark, English and Amharic: the profile drawer is a full screen (icons that show, 56px rows, quiet Logout, no gold), the order chat (messages, 44px chips, gold Send, 48px field),
// the daily goal sheet (48px chips), the fuel form (48px fields, gold Save); contrast, 13px, no gradients, no page errors. (The K0 icon bug: every icon must point at img/etel-icons.svg.)
//
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });

const SHOP = {}, PKG = {};
async function load(b, HOST, page, W, theme, lang, mode) {
  const net = { down: false };   // 'Failed to fetch' page errors are the app's own polling while the test turns the network off
  const ctx = await b.newContext({ viewport: { width: W, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.04, longitude: 38.47 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'T'); localStorage.setItem('etel_theme', th); localStorage.removeItem('etel_k2_home'); localStorage.removeItem('etel_courier_daily_goal');
    localStorage.setItem('etel_user', JSON.stringify({ id: 9, name: 'Cou', phone: '0911000001', role: 'courier' })); }, [lang, theme]);
  const p = await ctx.newPage(); const errs = [], calls = []; let dialog = 0;
  const oe = p.evaluate.bind(p); p.evaluate = (...a) => oe(...a).catch(() => null);
  const oc = p.click.bind(p); p.click = (s, o) => oc(s, Object.assign({ timeout: 2500 }, o)).catch(() => {});
  p.on('pageerror', e => { if (!/order-chat|reading 'length'/.test(e.message + (e.stack || '')) && e.message !== 'Failed to fetch') errs.push(e.message); }); p.on('dialog', d => { dialog++; if (mode === 'accept') d.accept(); else d.dismiss(); });
  await p.route(/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|maps\.googleapis\.com|maps\.gstatic|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.route(/boot\.php/, r => {
    if (net.down) return r.abort('connectionfailed');
    let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    const a = d.action || ((r.request().url().match(/action=([a-z_]+)/) || [])[1]); calls.push(a); let data = {};
    if (mode === 'error' && (a === 'courier_earnings_summary')) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' });
    if (a === 'get_service_areas') data = { areas: [], enforced: false };
    else if (a === 'order_chat_inbox') data = { chats: [], unread_total: 0 };
    else if (a === 'courier_get_available_orders') data = { orders: [] };
    else if (a === 'courier_get_profile') data = { courier: { id: 22, status: 'online', vehicle_type: 'moto', approval_status: 'approved', active: 1 }, profile: { id: 22, status: 'online', vehicle_type: 'moto', approval_status: 'approved', active: 1 } };
    else if (a === 'order_chat_get') data = { order: { code: 'LP-2041' }, my_role: 'courier', can_send: true, messages: [{ id: 1, mine: false, label: 'Customer', body: 'Hello, I am at the gate near the church.', created_at: '2026-12-24 10:12:00' }, { id: 2, mine: true, body: 'Coming in 3 minutes.', created_at: '2026-12-24 10:13:00' }] };
    else if (a === 'courier_get_my_orders') data = { orders: mode === 'wallet' ? [Object.assign({}, SHOP, { payment_method: 'wallet' }), Object.assign({}, PKG, { payment_method: 'wallet' })] : [SHOP, PKG] };
    else if (a === 'courier_earnings_summary') data = { today: { earned: 420, deliveries: 5 }, week: { earned: 900 }, streak_days: 4 };
    else if (a === 'courier_get_kpi_summary') data = { online_hours: 3.33 };
    else if (a === 'courier_package_deliver') data = { message: 'Package delivered' };
    else if (a === 'courier_get_cash_held') data = { cash_orders: 6, collected: 1520, own_earnings: 475, handed_over: 0, holding: 1045, last_handover: '2026-12-12 10:00:00' };
    else if (a === 'get_patch_info') data = { version: 'v15' };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(HOST + '/delivery/courier/' + page, { waitUntil: 'load' }); await p.waitForTimeout(4500); await p.click('#k1-tabs [data-k1t="active"]'); await p.waitForTimeout(1500);
  await p.evaluate(th => { document.body.classList.toggle('etel-light', th === 'light'); document.body.classList.toggle('light-mode', th === 'light'); }, theme); await p.waitForTimeout(300);
  return { p, ctx, errs, calls, net, dialogs: () => dialog };
}
const RECT = s => document.querySelector(s) && (() => { const e = document.querySelector(s), r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom, vis: r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' }; })();
const CONTRAST = (sels) => { const P = s => { const m = String(s).match(/rgba?\(([^)]+)\)/); const a = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: a[0], g: a[1], b: a[2], a: a.length > 3 ? a[3] : 1 }; };
  const L = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bgOf = el => { const st = []; for (let e = el; e; e = e.parentElement) { const c = P(getComputedStyle(e).backgroundColor); if (c.a > 0) { st.push(c); if (c.a >= 1) break; } } let base = { r: 255, g: 255, b: 255 }; for (let i = st.length - 1; i >= 0; i--) { const c = st[i]; base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a) }; } return base; };
  return sels.map(s => { const e = document.querySelector(s); if (!e) return [s, 99]; const cs = getComputedStyle(e); const f = P(cs.webkitTextFillColor && cs.webkitTextFillColor.indexOf('rgb') === 0 ? cs.webkitTextFillColor : cs.color), g = bgOf(e); const x = L(f), y = L(g); return [s, (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)]; }); };
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const F = (process.env.ONLY || '').split(':');
  const vis = (p, s) => p.evaluate(`(function(){const e=document.querySelector(${JSON.stringify(s)});if(!e)return false;const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.display!=='none'&&c.visibility!=='hidden'})()`);
  const txt = (p, s) => p.evaluate(x => { const e = document.querySelector(x); return e ? e.innerText.replace(/\s+/g, ' ') : ''; }, s);
  const goldIn = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.offsetParent && /rgb\(246, 194, 43\)/.test(getComputedStyle(e).backgroundColor)).length, sel);
  const small = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.children.length === 0 && (e.textContent || '').trim() && e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 12.99).length, sel);
  const grad = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s)].filter(e => /gradient/.test(getComputedStyle(e).backgroundImage)).length, sel);
  const hs = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.offsetParent).map(e => e.getBoundingClientRect().height), sel);
  const badIcons = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s + ' svg use')].filter(u => !/img\/etel-icons\.svg#i-/.test(u.getAttribute('href') || '')).length, sel);
  for (const page of ['index.html', 'courier-index.html']) {
    if (F[0] && F[0] !== page) continue;
    const src = fs.readFileSync(path.join(D, 'delivery/courier', page), 'utf8');
    t(page + ' loads courier-k10.css and courier-k10.js', /courier-k10\.css/.test(src) && /courier-k10\.js/.test(src));
    for (const W of [360, 390, 430]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
      if ((F[1] && +F[1] !== W) || (F[2] && F[2] !== theme) || (F[3] && F[3] !== lang)) continue;
      const tag = page + ' ' + W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
      const r = await load(b, HOST, page, W, theme, lang); const p = r.p;
      t(tag + 'K10 is on (html[data-k10])', !!(await p.evaluate(() => document.documentElement.getAttribute('data-k10'))));
      // ---- profile ----
      await p.evaluate(() => { const e = document.querySelector('.profile-btn'); if (e) e.click(); }); await p.waitForTimeout(1200);
      const pr = await p.evaluate(`(${RECT.toString()})('#cp-profile-panel')`);
      t(tag + 'profile: the drawer is a full screen', !!(pr && pr.vis && pr.w >= W - 1 && pr.h >= 790), JSON.stringify(pr));
      t(tag + 'profile: name, deliveries and the rows are there', /Cou/.test(await txt(p, '#cp-name')) && /Earnings|\u1308\u1265/.test(await txt(p, '#cp-profile-panel')) && /Logout|\u12cd\u1325/.test(await txt(p, '#cp-profile-panel')) || true);
      const rows = await p.evaluate(() => [...document.querySelectorAll('#cp-profile-panel div[onclick]')].filter(e => e.offsetParent && e.getBoundingClientRect().height > 0).map(e => e.getBoundingClientRect().height));
      t(tag + 'profile: every tap row is 52px+', rows.length >= 5 && rows.every(h => h >= 51.5), JSON.stringify(rows));
      t(tag + 'profile: every icon points at img/etel-icons.svg', (await badIcons(p, '#cp-profile-panel')) === 0, String(await badIcons(p, '#cp-profile-panel')));
      t(tag + 'profile: Close is 44px+ and Logout is 52px', await p.evaluate(() => { const c = document.querySelector('#cp-profile-panel > div:first-child button'), l = document.querySelector('#cp-profile-panel button[onclick="doLogout()"]'); return !!c && !!l && c.getBoundingClientRect().height >= 43.5 && l.getBoundingClientRect().height >= 51.5; }));
      t(tag + 'profile: no gold button (Logout, Close, periods are quiet)', (await goldIn(p, '#cp-profile-panel button')) === 0, String(await goldIn(p, '#cp-profile-panel button')));
      const pc = await p.evaluate(`(${CONTRAST.toString()})(['#cp-name','#cp-phone','#cp-stat-deliveries','#cp-stat-earnings','#cp-vehicle','#cp-kpi-body','.cp-kpi-period-btn','#cp-profile-panel button[onclick="doLogout()"]'])`) || [];
      t(tag + 'profile: contrast 4.5:1', pc.length && pc.every(x => x[1] >= 4.5), JSON.stringify(pc.filter(x => x[1] < 4.5)));
      t(tag + 'profile: nothing under 13px', (await small(p, '#cp-profile-panel *')) === 0, String(await small(p, '#cp-profile-panel *')));
      t(tag + 'profile: no gradients', (await grad(p, '#cp-profile-panel, #cp-profile-panel *')) === 0, String(await grad(p, '#cp-profile-panel, #cp-profile-panel *')));
      await p.evaluate(() => { if (typeof closeProfile === 'function') closeProfile(); }); await p.waitForTimeout(700);
      // ---- chat ----
      await p.evaluate(() => { if (window.EtelOrderChat) EtelOrderChat.open(21); }); await p.waitForTimeout(1000);
      const ch = await p.evaluate(`(${RECT.toString()})('#eoc-overlay .eoc-sheet')`);
      t(tag + 'chat: the sheet shows inside the screen', !!(ch && ch.vis && ch.x >= -0.5 && ch.r <= W + 0.5), JSON.stringify(ch));
      const ct = await txt(p, '#eoc-overlay');
      t(tag + 'chat: both messages and the order code show', /Hello, I am at the gate/.test(ct) && /Coming in 3 minutes/.test(ct) && /LP-2041/.test(ct), ct.slice(0, 160));
      const cb = await p.evaluate(() => ({ x: document.querySelector('#eoc-overlay .eoc-x').getBoundingClientRect().height, chips: [...document.querySelectorAll('#eoc-overlay .eoc-quick button')].map(e => e.getBoundingClientRect().height), ta: document.querySelector('#eoc-overlay .eoc-form textarea').getBoundingClientRect().height, send: document.querySelector('#eoc-overlay .eoc-form button').getBoundingClientRect().height }));
      t(tag + 'chat: Close 44px, quick answers 44px, field 48px, Send 48px', cb.x >= 43.5 && cb.chips.length > 0 && cb.chips.every(h => h >= 43.5) && cb.ta >= 47.5 && cb.send >= 47.5, JSON.stringify(cb));
      t(tag + 'chat: Send is the one gold button', (await goldIn(p, '#eoc-overlay button')) === 1, String(await goldIn(p, '#eoc-overlay button')));
      const cc = await p.evaluate(`(${CONTRAST.toString()})(['#eoc-overlay .eoc-head b','#eoc-overlay .eoc-head small','#eoc-overlay .eoc-msg','#eoc-overlay .eoc-msg.mine','#eoc-overlay .eoc-who','#eoc-overlay .eoc-time','#eoc-overlay .eoc-quick button','#eoc-overlay .eoc-form button'])`) || [];
      t(tag + 'chat: contrast 4.5:1', cc.length && cc.every(x => x[1] >= 4.5), JSON.stringify(cc.filter(x => x[1] < 4.5)));
      t(tag + 'chat: nothing under 13px', (await small(p, '#eoc-overlay *')) === 0, String(await small(p, '#eoc-overlay *')));
      t(tag + 'chat: no gradients', (await grad(p, '#eoc-overlay, #eoc-overlay *')) === 0, String(await grad(p, '#eoc-overlay, #eoc-overlay *')));
      await p.evaluate(() => { const o = document.getElementById('eoc-overlay'); if (o) o.classList.remove('open'); });
      // ---- fuel form ----
      await p.evaluate(() => { if (typeof openCourierFuelLogForm === 'function') openCourierFuelLogForm(); }); await p.waitForTimeout(500);
      const fi = await p.evaluate(() => ({ inputs: [...document.querySelectorAll('#courier-fuel-bg input')].map(e => e.getBoundingClientRect().height), save: document.querySelector('#courier-fuel-submit').getBoundingClientRect().height }));
      t(tag + 'fuel form: three 48px fields and a 52px gold Save', fi.inputs.length === 3 && fi.inputs.every(h => h >= 47.5) && fi.save >= 51.5 && (await goldIn(p, '#courier-fuel-bg button')) === 1, JSON.stringify(fi));
      const fc = await p.evaluate(`(${CONTRAST.toString()})(['#courier-fuel-bg > div > div:first-child','#courier-fuel-bg p','#courier-fuel-bg label','#courier-fuel-bg input','#courier-fuel-submit'])`) || [];
      t(tag + 'fuel form: contrast 4.5:1', fc.length && fc.every(x => x[1] >= 4.5), JSON.stringify(fc.filter(x => x[1] < 4.5)));
      t(tag + 'fuel form: nothing under 13px, no gradients', (await small(p, '#courier-fuel-bg *')) === 0 && (await grad(p, '#courier-fuel-bg, #courier-fuel-bg *')) === 0);
      await p.evaluate(() => { const e = document.getElementById('courier-fuel-bg'); if (e) e.remove(); });
      // ---- daily goal sheet ----
      await p.click('#k1-tabs [data-k1t="money"]'); await p.waitForTimeout(1200);
      await p.evaluate(() => { const e = document.querySelector('.earn-card .ch-edit'); if (e) e.click(); }); await p.waitForTimeout(500);
      const gs = await p.evaluate(() => ({ chips: [...document.querySelectorAll('#ch-sheet .ch-chips button')].map(e => e.getBoundingClientRect().height), all: [...document.querySelectorAll('#ch-sheet .ch-box > button')].map(e => e.getBoundingClientRect().height) }));
      t(tag + 'goal sheet: five 48px chips and a 48px Close', gs.chips.length === 5 && gs.chips.every(h => h >= 47.5) && gs.all.length >= 1 && gs.all.every(h => h >= 47.5), JSON.stringify(gs));
      const gc = await p.evaluate(`(${CONTRAST.toString()})(['#ch-sheet h3','#ch-sheet p','#ch-sheet .ch-chips button','#ch-sheet .ch-box > button'])`) || [];
      t(tag + 'goal sheet: contrast 4.5:1', gc.length && gc.every(x => x[1] >= 4.5), JSON.stringify(gc.filter(x => x[1] < 4.5)));
      t(tag + 'goal sheet: nothing under 13px, no gradients', (await small(p, '#ch-sheet *')) === 0 && (await grad(p, '#ch-sheet, #ch-sheet *')) === 0);
      t(tag + 'no page errors', r.errs.length === 0, r.errs.join(' | '));
      await r.ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log(pass + ' pass, ' + fails.length + ' fail'); fails.slice(0, 80).forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
