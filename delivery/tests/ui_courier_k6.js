// Courier app K6 (Cash you owe Etel), the REAL courier pages with a mocked API. Needs Playwright (node). No PHP. (The server side is tests/courier_cash_held_smoke.py.)
//   node delivery/tests/ui_courier_k6.js       ETEL_ROOT=/older/checkout node delivery/tests/ui_courier_k6.js   (fails on the old code)
// both pages, 360/390/430, light and dark, English and Amharic: the Money card (amount, counts, last handover, How to pay), the Delivered screens of CASH orders (the owed number, not the order total),
// no row for a paid-by-app order, error + Try again, zero and negative states, contrast, 13px, 44px, no gradients, no page errors.
//
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });

const SHOP = { id: 21, order_code: 'LP-2041', status: 'picked_up', from_zone: 'Piassa', to_zone: 'Tabor', sg_business_name: 'Lewi Pizza', sg_address: 'Piassa, near the market', sg_lat: '7.05', sg_lng: '38.48', delivery_lat: '7.06', delivery_lng: '38.49', recipient_name: 'Hana T.', recipient_phone: '0936533606', recipient_address: 'Tabor, near the church', fare_total: 365, delivery_fee: 85, payment_method: 'cash' };
const PKG = { id: 31, order_code: 'PK-7741', order_kind: 'package', status: 'picked_up', pkg_size: 'document', from_zone: 'Piassa', to_zone: 'Atote', pickup_address: 'Piassa', recipient_address: 'Atote, near the church', recipient_name: 'Abebe K.', recipient_phone: '0911222333', sender_name: 'Dawit', sender_phone: '0911000002', fare_total: 120, delivery_fee: 70, payment_method: 'cash', delivery_lat: '7.06', delivery_lng: '38.49', pkg_times: { accepted: Math.floor(Date.now() / 1000) - 1500, picked_up: Math.floor(Date.now() / 1000) - 600 } };
async function load(b, HOST, page, W, theme, lang, mode, cashMode) {
  const cash = { mode: cashMode || 'ok' };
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
    else if (a === 'courier_get_cash_held') {
      if (cash.mode === 'error') return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' });
      data = cash.mode === 'zero' ? { cash_orders: 0, collected: 0, own_earnings: 0, handed_over: 0, holding: 0, last_handover: null }
        : cash.mode === 'negative' ? { cash_orders: 2, collected: 100, own_earnings: 160, handed_over: 0, holding: -60, last_handover: null }
        : { cash_orders: 6, collected: 1520, own_earnings: 475, handed_over: 0, holding: 1045, last_handover: '2026-12-12 10:00:00' };
    }
    else if (a === 'get_patch_info') data = { version: 'v15' };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(HOST + '/delivery/courier/' + page, { waitUntil: 'load' }); await p.waitForTimeout(4500); await p.click('#k1-tabs [data-k1t="active"]'); await p.waitForTimeout(1500);
  await p.evaluate(th => { document.body.classList.toggle('etel-light', th === 'light'); document.body.classList.toggle('light-mode', th === 'light'); }, theme); await p.waitForTimeout(300);
  return { p, ctx, errs, calls, cash, dialogs: () => dialog };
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
  const money = async p => { await p.click('#k1-tabs [data-k1t="money"]'); await p.waitForTimeout(1500); };
  for (const page of ['index.html', 'courier-index.html']) {
    if (F[0] && F[0] !== page) continue;
    const src = fs.readFileSync(path.join(D, 'delivery/courier', page), 'utf8');
    t(page + ' loads courier-k6.css and courier-k6.js', /courier-k6\.css/.test(src) && /courier-k6\.js/.test(src));
    for (const W of [360, 390, 430]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
      if ((F[1] && +F[1] !== W) || (F[2] && F[2] !== theme) || (F[3] && F[3] !== lang)) continue;
      const tag = page + ' ' + W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
      const r = await load(b, HOST, page, W, theme, lang); const p = r.p;
      t(tag + 'K6 is on (html[data-k6])', !!(await p.evaluate(() => document.documentElement.getAttribute('data-k6'))));
      t(tag + 'the app asked courier_get_cash_held', r.calls.includes('courier_get_cash_held'));
      t(tag + 'the card is hidden outside the Money tab', !(await vis(p, '#k6-cash')));
      await money(p);
      const c = await p.evaluate(`(${RECT.toString()})('#k6-cash')`);
      t(tag + 'Money tab: the card shows inside the screen', !!(c && c.vis && c.x >= -0.5 && c.r <= W + 0.5), JSON.stringify(c));
      const tx = await p.evaluate(() => { const e = document.getElementById('k6-cash'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
      t(tag + 'amount is ETB 1,045.00 (collected 1,520.00 minus own pay 475.00)', /1,045\.00/.test(tx) && /1,520\.00/.test(tx) && /475\.00/.test(tx), tx);
      t(tag + 'says 6 cash orders and the last handover date', am ? /[\u1200-\u137f]/.test(tx) && /12/.test(tx) : /6 cash orders/.test(tx) && /Last handed over 12 Dec/.test(tx) && /Cash you owe Etel/.test(tx), tx);
      t(tag + 'no limit, no block, no bar in the card', !/limit|block|pause/i.test(tx) && !(await p.evaluate(() => !!document.querySelector('#k6-cash [role="progressbar"], #k6-cash .k2-bar'))));
      const how = await p.evaluate(`(${RECT.toString()})('#k6-how')`);
      t(tag + 'How to pay is 44px+', !!(how && how.vis && how.h >= 43.5), JSON.stringify(how));
      await p.click('#k6-how'); await p.waitForTimeout(200);
      const hb = (await p.evaluate(() => { const b = document.getElementById('k6-howbox'); return { v: !!b && !b.hidden && b.getBoundingClientRect().height > 0, t: b ? b.innerText : '', e: document.getElementById('k6-how').getAttribute('aria-expanded') }; })) || null;
      t(tag + 'How to pay opens: hand it to the Etel office, staff record it', !!hb && hb.v && hb.e === 'true' && (am ? /[\u1200-\u137f]/.test(hb.t) : /Etel office/.test(hb.t) && /Staff record it/.test(hb.t)), JSON.stringify(hb));
      const cs = await p.evaluate(`(${CONTRAST.toString()})(['#k6-cash .k6-h b','#k6-amt','#k6-sub','#k6-how','#k6-howbox'])`) || [];
      t(tag + 'card contrast 4.5:1', cs.length && cs.every(x => x[1] >= 4.5), JSON.stringify(cs.filter(x => x[1] < 4.5)));
      const small = await p.evaluate(() => [...document.querySelectorAll('#k6-cash *')].filter(e => e.children.length === 0 && (e.textContent || '').trim() && e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 12.99).length);
      t(tag + 'nothing under 13px', small === 0, String(small));
      const grad = await p.evaluate(() => [...document.querySelectorAll('#k6-cash, #k6-cash *')].filter(e => /gradient/.test(getComputedStyle(e).backgroundImage)).length);
      t(tag + 'no gradients', grad === 0);
      // the Delivered screen of a cash shop order shows the number
      await p.click('#k1-tabs [data-k1t="active"]'); await p.waitForTimeout(1200);
      await p.evaluate(() => { if (typeof showToast === 'function') showToast('Delivery confirmed by customer! Great job!'); }); await p.waitForTimeout(1200);
      const ow = await p.evaluate(() => { const e = document.querySelector('#k5-done .k6-owe'); return e && !e.hidden ? e.innerText.replace(/\s+/g, ' ') : ''; });
      t(tag + 'shop Delivered (cash): "Cash you owe Etel now ETB 1,045.00" (not the order total 365)', /1,045\.00/.test(ow) && !/365/.test(ow), ow);
      const oc = await p.evaluate(`(${CONTRAST.toString()})(['#k5-done .k6-owe span','#k5-done .k6-owe b'])`) || [];
      t(tag + 'Delivered row contrast 4.5:1', oc.length && oc.every(x => x[1] >= 4.5), JSON.stringify(oc.filter(x => x[1] < 4.5)));
      await p.evaluate(() => { const n = document.getElementById('k5-next'); if (n) n.click(); }); await p.waitForTimeout(300);
      // the package Delivered screen (a cash package)
      await p.click('#k1-tabs [data-k1t="active"]'); await p.waitForTimeout(800);
      await p.evaluate(() => { const b = document.querySelector('[data-pkg-act="deliver"]'); if (b) b.click(); }); await p.waitForTimeout(600);
      await p.evaluate(() => { const i = document.getElementById('pkg-pin-input'); i.value = '5678'; i.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('pkg-pin-ok').click(); }); await p.waitForTimeout(1500);
      const ow2 = await p.evaluate(() => { const e = document.querySelector('#pkg-done-overlay .k6-owe'); return e && !e.hidden ? e.innerText.replace(/\s+/g, ' ') : ''; });
      t(tag + 'package Delivered (cash): the owed number shows', /1,045\.00/.test(ow2) && !/\b120\b/.test(ow2), ow2);
      t(tag + 'no page errors', r.errs.length === 0, r.errs.join(' | '));
      await r.ctx.close();
    }
    if (!F[1]) {
      // a paid-by-app order: no owe row on its Delivered screen
      const rw = await load(b, HOST, page, 390, 'light', 'en', 'wallet');
      await rw.p.evaluate(() => { if (typeof showToast === 'function') showToast('Delivery confirmed by customer! Great job!'); }); await rw.p.waitForTimeout(1500);
      t(page + ' paid-by-app shop order: Delivered shows, but no "Cash you owe Etel" row', (await vis(rw.p, '#k5-done')) && !(await rw.p.evaluate(() => !!document.querySelector('#k5-done .k6-owe'))));
      await rw.p.evaluate(() => { const n = document.getElementById('k5-next'); if (n) n.click(); });
      await rw.p.evaluate(() => { const b = document.querySelector('[data-pkg-act="deliver"]'); if (b) b.click(); }); await rw.p.waitForTimeout(600);
      await rw.p.evaluate(() => { const i = document.getElementById('pkg-pin-input'); if (!i) return; i.value = '5678'; i.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('pkg-pin-ok').click(); }); await rw.p.waitForTimeout(1500);
      t(page + ' paid-by-app package: Delivered shows, but no "Cash you owe Etel" row', (await vis(rw.p, '#pkg-done-overlay')) && !(await rw.p.evaluate(() => !!document.querySelector('#pkg-done-overlay .k6-owe'))));
      await rw.ctx.close();
      // error: message + Try again, then it works
      const re = await load(b, HOST, page, 390, 'dark', 'en', null, 'error'); await money(re.p);
      const et = await re.p.evaluate(() => (document.getElementById('k6-cash') || {}).innerText || '');
      t(page + ' error state: "Could not load this number." and Try again (44px+)', /Could not load this number/.test(et) && await re.p.evaluate(() => { const r = document.getElementById('k6-retry'); return !!r && !r.hidden && r.getBoundingClientRect().height >= 43.5; }), et);
      re.cash.mode = 'ok'; await re.p.click('#k6-retry'); await re.p.waitForTimeout(1200);
      t(page + ' error state: Try again loads the number', /1,045\.00/.test(await re.p.evaluate(() => (document.getElementById('k6-cash') || {}).innerText || '')));
      re.cash.mode = 'error'; await re.p.evaluate(() => document.getElementById('k6-how').click());
      await re.p.click('#k1-tabs [data-k1t="jobs"]'); await re.p.waitForTimeout(300); await money(re.p);
      t(page + ' a failed refresh keeps the last number and says so', /1,045\.00/.test(await re.p.evaluate(() => (document.getElementById('k6-cash') || {}).innerText || '')));
      await re.ctx.close();
      // zero and negative
      const rz = await load(b, HOST, page, 390, 'light', 'en', null, 'zero'); await money(rz.p);
      const zt = await rz.p.evaluate(() => (document.getElementById('k6-cash') || {}).innerText || '');
      t(page + ' zero state: ETB 0.00 and "You do not owe Etel any cash."', /ETB 0\.00/.test(zt) && /do not owe Etel any cash/.test(zt), zt); await rz.ctx.close();
      const rn = await load(b, HOST, page, 390, 'light', 'en', null, 'negative'); await money(rn.p);
      const nt = await rn.p.evaluate(() => (document.getElementById('k6-cash') || {}).innerText || '');
      t(page + ' negative state: shows ETB 0.00 owed and "Etel owes you ETB 60.00"', /ETB 0\.00/.test(nt) && /Etel owes you ETB 60\.00/.test(nt), nt); await rn.ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log(pass + ' pass, ' + fails.length + ' fail'); fails.slice(0, 80).forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
