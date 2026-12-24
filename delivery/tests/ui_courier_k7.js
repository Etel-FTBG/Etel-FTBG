// Courier app K7 (Money), the REAL courier pages with a mocked API. Needs Playwright (node). No PHP. No server change.
//   node delivery/tests/ui_courier_k7.js       ETEL_ROOT=/older/checkout node delivery/tests/ui_courier_k7.js   (fails on the old code)
// both pages, 360/390/430, light and dark, English and Amharic: the Money tab (title + This week, week card with 7 bars, deliveries, tips, streak), the order of the cards, the cash card (K6), today's earnings
// with the goal (restyled), the weekly statement (restyled, 44px buttons, no second gold button), the Fuel log row (opens the profile panel), error / empty / kept-number states, contrast, 13px, no gradients, no page errors.
//
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });

const SHOP = { id: 21, order_code: 'LP-2041', status: 'picked_up', from_zone: 'Piassa', to_zone: 'Tabor', sg_business_name: 'Lewi Pizza', sg_address: 'Piassa, near the market', sg_lat: '7.05', sg_lng: '38.48', delivery_lat: '7.06', delivery_lng: '38.49', recipient_name: 'Hana T.', recipient_phone: '0936533606', recipient_address: 'Tabor, near the church', fare_total: 365, delivery_fee: 85, payment_method: 'cash' };
const PKG = { id: 31, order_code: 'PK-7741', order_kind: 'package', status: 'picked_up', pkg_size: 'document', from_zone: 'Piassa', to_zone: 'Atote', pickup_address: 'Piassa', recipient_address: 'Atote, near the church', recipient_name: 'Abebe K.', recipient_phone: '0911222333', sender_name: 'Dawit', sender_phone: '0911000002', fare_total: 120, delivery_fee: 70, payment_method: 'cash', delivery_lat: '7.06', delivery_lng: '38.49', pkg_times: { accepted: Math.floor(Date.now() / 1000) - 1500, picked_up: Math.floor(Date.now() / 1000) - 600 } };
async function load(b, HOST, page, W, theme, lang, mode, weekMode) {
  const wk = { mode: weekMode || 'ok' };
  const ctx = await b.newContext({ viewport: { width: W, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.04, longitude: 38.47 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'T'); localStorage.setItem('etel_theme', th); localStorage.removeItem('etel_k2_home'); localStorage.removeItem('etel_courier_daily_goal');
    localStorage.setItem('etel_user', JSON.stringify({ id: 9, name: 'Cou', phone: '0911000001', role: 'courier' })); }, [lang, theme]);
  const p = await ctx.newPage(); const errs = [], calls = []; let dialog = 0;
  const oe = p.evaluate.bind(p); p.evaluate = (...a) => oe(...a).catch(() => null);
  const oc = p.click.bind(p); p.click = (s, o) => oc(s, Object.assign({ timeout: 2500 }, o)).catch(() => {});
  p.on('pageerror', e => { if (!/order-chat|reading 'length'/.test(e.message + (e.stack || ''))) errs.push(e.message); }); p.on('dialog', d => { dialog++; if (mode === 'accept') d.accept(); else d.dismiss(); });
  await p.route(/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|maps\.googleapis\.com|maps\.gstatic|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.route(/boot\.php/, r => {
    let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    const a = d.action || ((r.request().url().match(/action=([a-z_]+)/) || [])[1]); calls.push(a); let data = {};
    if (mode === 'error' && (a === 'courier_earnings_summary')) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' });
    if (a === 'get_service_areas') data = { areas: [], enforced: false };
    else if (a === 'order_chat_inbox') data = { chats: [], unread_total: 0 };
    else if (a === 'courier_get_available_orders') data = { orders: [] };
    else if (a === 'courier_get_profile') data = { courier: { id: 22, status: 'online', vehicle_type: 'moto', approval_status: 'approved', active: 1 }, profile: { id: 22, status: 'online', vehicle_type: 'moto', approval_status: 'approved', active: 1 } };
    else if (a === 'courier_get_my_orders') data = { orders: mode === 'wallet' ? [Object.assign({}, SHOP, { payment_method: 'wallet' }), Object.assign({}, PKG, { payment_method: 'wallet' })] : [SHOP, PKG] };
    else if (a === 'courier_earnings_summary') data = { today: { earned: 420, deliveries: 5 }, week: { earned: 900 }, streak_days: 4 };
    else if (a === 'courier_get_kpi_summary') data = { online_hours: 3.33 };
    else if (a === 'courier_package_deliver') data = { message: 'Package delivered' };
    else if (a === 'courier_get_cash_held') data = { cash_orders: 6, collected: 1520, own_earnings: 475, handed_over: 0, holding: 1045, last_handover: '2026-12-12 10:00:00' };
    else if (a === 'courier_get_statement') {
      if (wk.mode === 'error') return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' });
      const now = new Date(), mon = new Date(now); mon.setDate(now.getDate() - ((now.getDay() + 6) % 7)); const days = [];
      (wk.mode === 'empty' ? [0, 0, 0, 0, 0, 0, 0] : [320, 580, 150, 640, 420, 820, 0]).forEach((e, i) => { const d = new Date(mon); d.setDate(mon.getDate() + i); days.push({ date: d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2), deliveries: e ? 3 : 0, earned: e }); });
      data = wk.mode === 'empty' ? { week_start: days[0].date, week_end: days[6].date, totals: { deliveries: 0, pay: 0, tips: 0, earned: 0 }, per_delivery: null, days, orders: [], prev_week: null, next_week: null }
        : { week_start: days[0].date, week_end: days[6].date, totals: { deliveries: 41, pay: 3680, tips: 260, earned: 3940 }, per_delivery: 96.1, days, orders: [{ id: 1, order_code: 'LP-2041', done_at: days[5].date + ' 10:00:00', from: 'Piassa', to: 'Tabor', pay: 85, tip: 15, earned: 100 }], prev_week: null, next_week: null };
    }
    else if (a === 'get_patch_info') data = { version: 'v15' };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(HOST + '/delivery/courier/' + page, { waitUntil: 'load' }); await p.waitForTimeout(4500); await p.click('#k1-tabs [data-k1t="active"]'); await p.waitForTimeout(1500);
  await p.evaluate(th => { document.body.classList.toggle('etel-light', th === 'light'); document.body.classList.toggle('light-mode', th === 'light'); }, theme); await p.waitForTimeout(300);
  return { p, ctx, errs, calls, wk, dialogs: () => dialog };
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
  const money = async p => { await p.click('#k1-tabs [data-k1t="money"]'); await p.waitForTimeout(1800); };
  const txt = (p, s) => p.evaluate(x => { const e = document.querySelector(x); return e ? e.innerText.replace(/\s+/g, ' ') : ''; }, s);
  for (const page of ['index.html', 'courier-index.html']) {
    if (F[0] && F[0] !== page) continue;
    const src = fs.readFileSync(path.join(D, 'delivery/courier', page), 'utf8');
    t(page + ' loads courier-k7.css and courier-k7.js', /courier-k7\.css/.test(src) && /courier-k7\.js/.test(src));
    for (const W of [360, 390, 430]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
      if ((F[1] && +F[1] !== W) || (F[2] && F[2] !== theme) || (F[3] && F[3] !== lang)) continue;
      const tag = page + ' ' + W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
      const r = await load(b, HOST, page, W, theme, lang); const p = r.p;
      t(tag + 'K7 is on (html[data-k7])', !!(await p.evaluate(() => document.documentElement.getAttribute('data-k7'))));
      t(tag + 'the app asked courier_get_statement', r.calls.includes('courier_get_statement'));
      t(tag + 'nothing of K7 shows outside the Money tab', !(await vis(p, '#k7-week')) && !(await vis(p, '#k7-head')) && !(await vis(p, '#k7-fuel')));
      await money(p);
      const hd = await txt(p, '#k7-head');
      t(tag + 'title "Money" and the "This week" chip', am ? /[\u1200-\u137f]/.test(hd) : /Money/.test(hd) && /This week/.test(hd), hd);
      const wk = await p.evaluate(`(${RECT.toString()})('#k7-week')`);
      t(tag + 'week card shows inside the screen', !!(wk && wk.vis && wk.x >= -0.5 && wk.r <= W + 0.5), JSON.stringify(wk));
      const wt = await txt(p, '#k7-week');
      t(tag + 'week card: ETB 3,940.00, 41 deliveries, tips ETB 260.00, 4 day streak', /3,940\.00/.test(wt) && /41/.test(wt) && /260\.00/.test(wt) && /4/.test(wt) && (am ? /[\u1200-\u137f]/.test(wt) : /41 deliveries/.test(wt) && /tips ETB 260\.00/.test(wt) && /4 day streak/.test(wt)), wt);
      const bars = await p.evaluate(() => [...document.querySelectorAll('#k7-bars .k7-col')].map(c => ({ now: c.classList.contains('now'), h: c.querySelector('i').getBoundingClientRect().height, l: c.querySelector('span').textContent })));
      t(tag + 'seven bars, one per day, exactly one is today', bars.length === 7 && bars.filter(x => x.now).length === 1, JSON.stringify(bars));
      t(tag + 'the best day (Saturday) is the tallest and Sunday is flat', bars.length === 7 && bars[5].h >= Math.max.apply(null, bars.map(x => x.h)) - 0.5 && bars[6].h <= 4 && bars[3].h > bars[2].h, JSON.stringify(bars.map(x => Math.round(x.h))));
      t(tag + 'the bars say their values to a screen reader', await p.evaluate(() => (document.getElementById('k7-bars').getAttribute('aria-label') || '').split(',').length === 7));
      if (am) t(tag + 'day letters are Amharic', bars.every(x => /[\u1200-\u137f]/.test(x.l)));
      const ys = await p.evaluate(() => ['#k7-head', '#k7-week', '#k6-cash', '.sidebar .earn-card', '#cst-card', '#k7-fuel'].map(s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top + (document.querySelector('.sidebar').scrollTop || 0) : -1; }));
      t(tag + 'order: title, week, cash you owe, today, weekly statement, fuel log', ys.every((y, i) => y >= 0 && (i === 0 || y > ys[i - 1])), JSON.stringify(ys));
      const cs = await p.evaluate(`(${CONTRAST.toString()})(['#k7-head h2','#k7-head .k7-chip','#k7-week .k7-lab','#k7-amt','#k7-sub','#k7-bars .k7-col span','.earn-card .earn-label','.earn-card .earn-amount span:last-child','.earn-card .ch-goal-row span','.earn-card .ch-edit','.earn-card .ch-stat b','.earn-card .ch-stat span','#cst-card b','#cst-card .cst-btn','#cst-card .cst-sub','#k7-fuel .k7-ft b','#k7-fuel .k7-ft span'])`) || [];
      t(tag + 'contrast 4.5:1 on the whole Money tab', cs.length && cs.every(x => x[1] >= 4.5), JSON.stringify(cs.filter(x => x[1] < 4.5)));
      const small = await p.evaluate(() => [...document.querySelectorAll('#k7-head *, #k7-week *, #k7-fuel *, .sidebar .earn-card *, #cst-card *')].filter(e => e.children.length === 0 && (e.textContent || '').trim() && e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 12.99).length);
      t(tag + 'nothing under 13px on the Money tab', small === 0, String(small));
      const grad = await p.evaluate(() => [...document.querySelectorAll('#k7-head, #k7-head *, #k7-week, #k7-week *, #k7-fuel, #k7-fuel *, .sidebar .earn-card, .sidebar .earn-card *, #cst-card, #cst-card *')].filter(e => /gradient/.test(getComputedStyle(e).backgroundImage)).length);
      t(tag + 'no gradients on the Money tab', grad === 0, String(grad));
      const bh = await p.evaluate(() => ['.earn-card .earn-refresh', '.earn-card .ch-edit', '#cst-card .cst-btn', '#k7-fuel'].map(s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().height : 0; }));
      t(tag + 'refresh, Set goal, Open and Fuel log are 44px+', bh.every(h => h >= 43.5), JSON.stringify(bh));
      const gb = await p.evaluate(() => [...document.querySelectorAll('.sidebar button, .sidebar [role="button"]')].filter(e => e.offsetParent && /rgb\(246, 194, 43\)/.test(getComputedStyle(e).backgroundColor)).length);
      t(tag + 'no gold button on the Money tab (gold is money here)', gb === 0, String(gb));
      // the statement opens and keeps working
      await p.evaluate(() => { const b = document.querySelector('#cst-card [data-cst="toggle"]'); if (b) b.click(); }); await p.waitForTimeout(400);
      const st = await p.evaluate(() => ({ days: document.querySelectorAll('#cst-card .cst-day').length, ord: document.querySelectorAll('#cst-card .cst-ord').length, share: !!document.querySelector('#cst-card [data-cst="share"]'), hs: [...document.querySelectorAll('#cst-card button')].map(e => e.getBoundingClientRect().height) }));
      t(tag + 'the weekly statement opens: 7 day lines, the delivery, Share (every button 44px+)', st.days === 7 && st.ord === 1 && st.share && st.hs.every(h => h >= 43.5), JSON.stringify(st));
      const sg = await p.evaluate(() => [...document.querySelectorAll('#cst-card button')].filter(b => /rgb\(246, 194, 43\)/.test(getComputedStyle(b).backgroundColor)).length);
      t(tag + 'the opened statement has no gold button', sg === 0, String(sg));
      const sc = await p.evaluate(`(${CONTRAST.toString()})(['#cst-card .cst-big','#cst-card .cst-line span','#cst-card .cst-mute','#cst-card .cst-gold'])`) || [];
      t(tag + 'the opened statement keeps 4.5:1 contrast', sc.length && sc.every(x => x[1] >= 4.5), JSON.stringify(sc.filter(x => x[1] < 4.5)));
      await p.evaluate(() => { const b = document.querySelector('#cst-card [data-cst="toggle"]'); if (b) b.click(); });
      // the fuel log opens the real profile panel
      await p.evaluate(() => { const f = document.getElementById('k7-fuel'); if (f) f.click(); }); await p.waitForTimeout(700);
      t(tag + 'Fuel log opens the profile panel (where the fuel log is)', await p.evaluate(() => { const d = document.getElementById('profile-drop'); return !!d && getComputedStyle(d).display !== 'none'; }));
      t(tag + 'no page errors', r.errs.length === 0, r.errs.join(' | '));
      await r.ctx.close();
    }
    if (!F[1]) {
      const rk = await load(b, HOST, page, 390, 'dark', 'en'); await money(rk.p);
      const f = await rk.p.evaluate(() => { const e = document.getElementById('k7-fuel'); return e ? [e.getAttribute('role'), e.tabIndex] : null; });
      t(page + ' Fuel log is a real button for the keyboard (role=button, tabindex 0)', !!f && f[0] === 'button' && f[1] === 0, JSON.stringify(f));
      await rk.p.evaluate(() => document.getElementById('k7-fuel').focus()); await rk.p.keyboard.press('Enter'); await rk.p.waitForTimeout(600);
      t(page + ' Fuel log opens with the Enter key', await rk.p.evaluate(() => { const d = document.getElementById('profile-drop'); return !!d && getComputedStyle(d).display !== 'none'; }));
      await rk.ctx.close();
      const re = await load(b, HOST, page, 390, 'dark', 'en', null, 'error'); await money(re.p);
      const et = await txt(re.p, '#k7-week');
      t(page + ' error state: "Could not load this week." and Try again (44px+)', /Could not load this week/.test(et) && await re.p.evaluate(() => { const r = document.getElementById('k7-retry'); return !!r && !r.hidden && r.getBoundingClientRect().height >= 43.5; }), et);
      re.wk.mode = 'ok'; await re.p.click('#k7-retry'); await re.p.waitForTimeout(1200);
      t(page + ' error state: Try again loads the week', /3,940\.00/.test(await txt(re.p, '#k7-week')));
      re.wk.mode = 'error'; await re.p.click('#k1-tabs [data-k1t="jobs"]'); await re.p.waitForTimeout(300); await money(re.p);
      const kt = await txt(re.p, '#k7-week');
      t(page + ' a failed refresh keeps the last numbers and says so', /3,940\.00/.test(kt) && /Could not load this week/.test(kt), kt);
      await re.ctx.close();
      const rz = await load(b, HOST, page, 390, 'light', 'en', null, 'empty'); await money(rz.p);
      const zt = await txt(rz.p, '#k7-week');
      t(page + ' empty week: ETB 0.00 and "No deliveries this week yet."', /ETB 0\.00/.test(zt) && /No deliveries this week yet/.test(zt) && /0 deliveries/.test(zt), zt);
      t(page + ' empty week: seven flat bars', await rz.p.evaluate(() => [...document.querySelectorAll('#k7-bars .k7-bw i')].length === 7 && [...document.querySelectorAll('#k7-bars .k7-bw i')].every(i => i.getBoundingClientRect().height <= 4)));
      await rz.ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log(pass + ' pass, ' + fails.length + ' fail'); fails.slice(0, 80).forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
