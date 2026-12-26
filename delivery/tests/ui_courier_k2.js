// Courier app K2 (Home + Jobs), the REAL courier pages with a mocked API. Needs Playwright (node). No PHP.
//   node delivery/tests/ui_courier_k2.js       ETEL_ROOT=/older/checkout node delivery/tests/ui_courier_k2.js   (fails on the old code)
// both pages, 360/390/430, light and dark, English and Amharic: Home shows the numbers (earned, goal %, deliveries, hours, streak), one gold button, Change goal opens the old sheet,
// Go online -> jobs head + chips + rows, delivery fee shown (never the order total), chips filter, a row opens the old card, Accept sends no browser dialog,
// error state with Try again, empty state, contrast, nothing under 13px, no gradients, 44px targets, no page errors.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });

const J = [
  { id: 7, order_code: 'LP-2041', status: 'pending', from_zone: 'Piassa', to_zone: 'Tabor', sg_business_name: 'Lewi Pizza', fare_total: 250, delivery_fee: 85, payment_method: 'wallet', package_type: 'food', placed_at: '2026-12-19 10:00:00' },
  { id: 8, order_code: 'PK-77', order_kind: 'package', pkg_size: 'small', pickup_address: 'Piassa', recipient_address: 'Atote', to_zone: 'Atote', from_zone: 'Piassa', fare_total: 300, delivery_fee: 70, payment_method: 'cash', placed_at: '2026-12-19 10:05:00' },
  { id: 9, order_code: 'BP-9', status: 'pending', from_zone: 'Bete', to_zone: 'Tula', sg_business_name: 'Bete Pharmacy', fare_total: 120, delivery_fee: 95, payment_method: 'cash', package_type: 'food', placed_at: '2026-12-19 10:07:00' }];
async function load(b, HOST, page, W, theme, lang, mode) {
  const ctx = await b.newContext({ viewport: { width: W, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.04, longitude: 38.47 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'T'); localStorage.setItem('etel_theme', th); localStorage.removeItem('etel_k2_home'); localStorage.removeItem('etel_courier_daily_goal');
    localStorage.setItem('etel_user', JSON.stringify({ id: 9, name: 'Cou', phone: '0911000001', role: 'courier' })); }, [lang, theme]);
  const p = await ctx.newPage(); const errs = [], calls = []; let on = false, dialog = 0;
  const oe = p.evaluate.bind(p); p.evaluate = (...a) => oe(...a).catch(() => null);
  const oc = p.click.bind(p); p.click = (s, o) => oc(s, Object.assign({ timeout: 2500 }, o)).catch(() => {});
  p.on('pageerror', e => { if (!/order-chat|reading 'length'/.test(e.message + (e.stack || ''))) errs.push(e.message); }); p.on('dialog', d => { dialog++; d.dismiss(); });
  await p.route(/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|maps\.googleapis\.com|maps\.gstatic|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.route(/boot\.php/, r => {
    let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    const a = d.action || ((r.request().url().match(/action=([a-z_]+)/) || [])[1]); calls.push(a); let data = {};
    if (mode === 'error' && (a === 'courier_earnings_summary')) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' });
    if (a === 'get_service_areas') data = { areas: [], enforced: false };
    else if (a === 'order_chat_inbox') data = { chats: [], unread_total: 0 };
    else if (a === 'courier_get_available_orders') data = { orders: mode === 'empty' ? [] : J };
    else if (a === 'courier_get_profile') data = { courier: { id: 22, status: on ? 'online' : 'offline', vehicle_type: 'moto', approval_status: 'approved', active: 1 }, profile: { id: 22, status: on ? 'online' : 'offline', vehicle_type: 'moto', approval_status: 'approved', active: 1 } };
    else if (a === 'courier_go_online') on = true;
    else if (a === 'courier_get_my_orders') data = { orders: [] };
    else if (a === 'courier_earnings_summary') data = { today: { earned: 420, deliveries: 5 }, week: { earned: 900 }, streak_days: 4 };
    else if (a === 'courier_get_demand') data = { areas: mode === 'quiet' ? [{ area: 'Stadium', level: 'low', requests: 1 }] : [{ area: 'Stadium', level: 'high', requests: 3, waiting: 2 }], hexes: [] };
    else if (a === 'courier_get_kpi_summary') data = { online_hours: 3.33, completed_deliveries: 5, earnings: 420 };
    else if (a === 'get_patch_info') data = { version: 'v15' };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(HOST + '/delivery/courier/' + page, { waitUntil: 'load' }); await p.waitForTimeout(4500);
  await p.evaluate(th => { document.body.classList.toggle('etel-light', th === 'light'); document.body.classList.toggle('light-mode', th === 'light'); }, theme); await p.waitForTimeout(300);
  return { p, ctx, errs, calls, dialogs: () => dialog };
}
const RECT = s => document.querySelector(s) && (() => { const e = document.querySelector(s), r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom, vis: r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' }; })();
const CONTRAST = (sels) => { const P = s => { const m = String(s).match(/rgba?\(([^)]+)\)/); const a = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: a[0], g: a[1], b: a[2], a: a.length > 3 ? a[3] : 1 }; };
  const L = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bgOf = el => { const st = []; for (let e = el; e; e = e.parentElement) { const c = P(getComputedStyle(e).backgroundColor); if (c.a > 0) { st.push(c); if (c.a >= 1) break; } } let base = { r: 255, g: 255, b: 255 }; for (let i = st.length - 1; i >= 0; i--) { const c = st[i]; base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a) }; } return base; };
  return sels.map(s => { const e = document.querySelector(s); if (!e) return [s, 99]; const cs = getComputedStyle(e); const f = P(cs.webkitTextFillColor && cs.webkitTextFillColor.indexOf('rgb') === 0 ? cs.webkitTextFillColor : cs.color), g = bgOf(e); const x = L(f), y = L(g); return [s, (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)]; }); };
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const F = (process.env.ONLY || '').split(':');
  for (const page of ['index.html', 'courier-index.html']) {
    if (F[0] && F[0] !== page) continue;
    const src = fs.readFileSync(path.join(D, 'delivery/courier', page), 'utf8');
    t(page + ' loads courier-k2.css and courier-k2.js', /courier-k2\.css/.test(src) && /courier-k2\.js/.test(src));
    for (const W of [360, 390, 430]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
      if ((F[1] && +F[1] !== W) || (F[2] && F[2] !== theme) || (F[3] && F[3] !== lang)) continue;
      const tag = page + ' ' + W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
      const r = await load(b, HOST, page, W, theme, lang); const p = r.p;
      t(tag + 'K2 is on (html[data-k2])', !!(await p.evaluate(() => document.documentElement.getAttribute('data-k2'))));
      // Home
      const home = await p.evaluate(`(${RECT.toString()})('#k2-home')`);
      t(tag + 'Home is shown when offline', !!(home && home.vis && home.r <= W + 0.5 && home.x >= -0.5), JSON.stringify(home));
      const jobsHidden = await p.evaluate(() => { const e = document.querySelector('#jobs'); return !e || getComputedStyle(e).display === 'none'; });
      t(tag + 'the jobs list is hidden while offline', jobsHidden);
      const txt = await p.evaluate(() => (document.getElementById('k2-home') || {}).innerText || '');
      t(tag + 'Home shows ETB 420 (or Amharic word) and 42%', /420/.test(txt) && /42%/.test(txt), txt.slice(0, 160));
      t(tag + 'Home shows deliveries 5, hours 3 h 20, streak 4', /\b5\b/.test(txt) && /3 h 20/.test(txt) && /4/.test(txt), txt.slice(0, 200));
      if (am) t(tag + 'Home text is Amharic', /[\u1200-\u137f]/.test(txt));
      const bz = await p.evaluate(() => { const e = document.getElementById('k2-busy'); return e && !e.hidden ? e.innerText.replace(/\s+/g, ' ') : ''; });
      t(tag + 'Busy now chip shows the busiest area (Stadium)', /Stadium/.test(bz) && (am ? /[\u1200-\u137f]/.test(bz) : /Busy now: Stadium/.test(bz)), bz);
      const bcs = await p.evaluate(`(${CONTRAST.toString()})(['#k2-busyt'])`) || [];
      t(tag + 'Busy now chip contrast 4.5:1 and 13px+', bcs.length && bcs.every(x => x[1] >= 4.5) && await p.evaluate(() => parseFloat(getComputedStyle(document.getElementById('k2-busyt')).fontSize) >= 13), JSON.stringify(bcs));
      const go = await p.evaluate(`(${RECT.toString()})('#k2-go')`);
      t(tag + 'one gold Go online button, 52px+, inside the screen', go && go.vis && go.h >= 51.5 && go.r <= W + 0.5, JSON.stringify(go));
      const gold = await p.evaluate(() => [...document.querySelectorAll('#k2-home button')].filter(b => { const c = getComputedStyle(b).backgroundColor; return /rgb\(246, 194, 43\)/.test(c); }).length);
      t(tag + 'exactly one gold button in Home', gold === 1, String(gold));
      const small = await p.evaluate(() => [...document.querySelectorAll('#k2-home *, #k2-head *')].filter(e => e.children.length === 0 && (e.textContent || '').trim() && parseFloat(getComputedStyle(e).fontSize) < 12.99).length);
      t(tag + 'nothing under 13px in Home', small === 0, String(small));
      const bad = await p.evaluate(() => [...document.querySelectorAll('#k2-home, #k2-home *')].filter(e => /gradient/.test(getComputedStyle(e).backgroundImage)).length);
      t(tag + 'no gradients in Home', bad === 0);
      const cs = await p.evaluate(`(${CONTRAST.toString()})(['#k2-amt','#k2-pct','#k2-go','#k2-goal','#k2-dl'])`) || [];
      t(tag + 'Home text contrast 4.5:1', cs.length && cs.every(x => x[1] >= 4.5), JSON.stringify(cs.filter(x => x[1] < 4.5)));
      // Change goal
      await p.click('#k2-goal'); await p.waitForTimeout(400);
      const sheet = await p.evaluate(() => { const e = document.getElementById('ch-sheet'); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0; });
      t(tag + 'Change goal opens the old goal sheet', sheet);
      await p.evaluate(() => { const e = document.getElementById('ch-sheet'); const c = e && e.querySelector('.ch-cancel, button'); if (c) c.click(); if (e) e.style.display = 'none'; });
      // Go online
      await p.click('#k2-go'); await p.waitForTimeout(3500);
      t(tag + 'Go online asked the server', r.calls.includes('courier_go_online'));
      const head = await p.evaluate(`(${RECT.toString()})('#k2-head')`);
      t(tag + 'jobs head is shown when online', head && head.vis, JSON.stringify(head));
      const homeGone = await p.evaluate(() => { const e = document.getElementById('k2-home'); return !e || getComputedStyle(e).display === 'none'; });
      t(tag + 'Home is hidden when online', homeGone);
      const title = await p.evaluate(() => (document.getElementById('k2-title') || {}).textContent || '');
      t(tag + 'title counts 3 jobs', /3/.test(title), title);
      const rows = await p.evaluate(() => [...document.querySelectorAll('.k2-job')].map(e => { const r = e.getBoundingClientRect(); return { t: e.innerText.replace(/\s+/g, ' '), h: r.height, r: r.right, x: r.left, v: r.width > 0 }; }));
      t(tag + 'three job rows', rows.length === 3, String(rows.length));
      t(tag + 'rows are 44px+ and inside the screen', rows.every(x => x.v && x.h >= 43.5 && x.r <= W + 0.5 && x.x >= -0.5), JSON.stringify(rows.map(x => [x.h, x.r])));
      const all = rows.map(x => x.t).join(' | ');
      t(tag + 'rows show the delivery fee (85, 70, 95) and never the order total (250, 300, 120)', /85/.test(all) && /70/.test(all) && /95/.test(all) && !/\b(250|300|120)\b/.test(all), all);
      t(tag + 'rows show From -> To', /Piassa/.test(all) && /Atote/.test(all) && /Lewi Pizza/.test(all));
      // chips
      const chips = await p.evaluate(() => [...document.querySelectorAll('#k2-chips button')].map(e => ({ f: e.dataset.f, h: e.getBoundingClientRect().height, p: e.getAttribute('aria-pressed') })));
      t(tag + 'four chips, 44px+, All pressed', chips.length === 4 && chips.every(c => c.h >= 43.5) && chips[0].p === 'true', JSON.stringify(chips));
      const vis = () => p.evaluate(() => [...document.querySelectorAll('.k2-item')].filter(e => !e.hidden).length);
      await p.click('#k2-chips [data-f="pkg"]'); await p.waitForTimeout(200); t(tag + 'Packages chip shows 1', (await vis()) === 1);
      await p.click('#k2-chips [data-f="shop"]'); await p.waitForTimeout(200); t(tag + 'Shop orders chip shows 2', (await vis()) === 2);
      await p.click('#k2-chips [data-f="best"]'); await p.waitForTimeout(200);
      const first = await p.evaluate(() => { const l = [...document.querySelectorAll('.k2-item')].filter(e => !e.hidden).sort((a, b) => (+a.style.order) - (+b.style.order)); return l[0] && l[0].innerText; });
      t(tag + 'Best pay puts the highest fee (95) first', /95/.test(first || ''), first);
      await p.click('#k2-chips [data-f="all"]'); await p.waitForTimeout(200);
      // refresh
      const n0 = r.calls.filter(x => x === 'courier_get_available_orders').length;
      await p.click('#k2-refresh'); await p.waitForTimeout(900);
      t(tag + 'Refresh asks for jobs again', r.calls.filter(x => x === 'courier_get_available_orders').length > n0);
      // open row -> old card -> Accept without a browser dialog
      await p.click('.k2-job >> nth=0'); await p.waitForTimeout(400);
      t(tag + 'tapping a row opens the offer sheet (K3)', await p.evaluate(() => { const e = document.getElementById('k3-sheet'); return !!e && !e.hidden; }));
      await p.click('#k3-acc'); await p.waitForTimeout(800);
      t(tag + 'Accept sends courier_accept_order and shows no browser dialog', r.calls.includes('courier_accept_order') && r.dialogs() === 0, 'dialogs=' + r.dialogs());
      const cs2 = await p.evaluate(`(${CONTRAST.toString()})(['#k2-title','#k2-refresh','.k2-job b','.k2-money'])`) || [];
      t(tag + 'jobs text contrast 4.5:1', cs2.length && cs2.every(x => x[1] >= 4.5), JSON.stringify(cs2.filter(x => x[1] < 4.5)));
      const small2 = await p.evaluate(() => [...document.querySelectorAll('#k2-head *, .k2-job *')].filter(e => e.children.length === 0 && (e.textContent || '').trim() && parseFloat(getComputedStyle(e).fontSize) < 12.99).length);
      t(tag + 'nothing under 13px in the jobs list', small2 === 0, String(small2));
      t(tag + 'no page errors', r.errs.length === 0, r.errs.join(' | '));
      await r.ctx.close();
    }
  }
  // states (one width, dark, English): error with Try again, empty list
  for (const page of ['index.html', 'courier-index.html']) {
    if (F[0] && F[0] !== page) continue;
    const q1 = await load(b, HOST, page, 390, 'dark', 'en', 'quiet'); await q1.p.waitForTimeout(500);
    t(page + ' quiet: no Busy now chip when the busiest area is only low', await q1.p.evaluate(() => { const e = document.getElementById('k2-busy'); return !e || e.hidden || e.getBoundingClientRect().height === 0; }));
    await q1.ctx.close();
    const e1 = await load(b, HOST, page, 390, 'dark', 'en', 'error'); const eb = await e1.p.evaluate(() => { const e = document.getElementById('k2-err'); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0; });
    t(page + ' error state: the message and Try again show when the numbers fail', eb);
    const rt = await e1.p.evaluate(() => { const e = document.getElementById('k2-retry'); return !!e && e.getBoundingClientRect().height >= 43.5; }); t(page + ' error state: Try again is 44px+', rt);
    await e1.ctx.close();
    const e2 = await load(b, HOST, page, 390, 'dark', 'en', 'empty'); await e2.p.click('#k2-go'); await e2.p.waitForTimeout(3500);
    const tt = await e2.p.evaluate(() => (document.getElementById('k2-title') || {}).textContent || ''); t(page + ' empty state: "No jobs near you right now"', /No jobs near you/.test(tt), tt);
    await e2.ctx.close();
  }
  await b.close(); srv.close();
  console.log(pass + ' pass, ' + fails.length + ' fail'); fails.slice(0, 80).forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
