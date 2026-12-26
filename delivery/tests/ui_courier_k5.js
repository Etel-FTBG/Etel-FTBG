// Courier app K5 (to the customer, package PIN, Delivered), the REAL courier pages with a mocked API. Needs Playwright (node). No PHP.
//   node delivery/tests/ui_courier_k5.js       ETEL_ROOT=/older/checkout node delivery/tests/ui_courier_k5.js   (fails on the old code)
// both pages, 360/390/430, light and dark, English and Amharic: a shop order on its way (steps, Deliver to, cash to collect = the order total, ONE gold 'I am at the door' = the real Show Delivery QR,
// Open route / Call / Message / Ask the customer), the delivery QR screen, the Delivered screen (pay = delivery fee only), a package card (gold PIN button first), the PIN screen and the package Delivered screen.
//
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });

const SHOP = { id: 21, order_code: 'LP-2041', status: 'picked_up', from_zone: 'Piassa', to_zone: 'Tabor', sg_business_name: 'Lewi Pizza', sg_address: 'Piassa, near the market', sg_lat: '7.05', sg_lng: '38.48', delivery_lat: '7.06', delivery_lng: '38.49', recipient_name: 'Hana T.', recipient_phone: '0936533606', recipient_address: 'Tabor, near the church', courier_accepted_at: '2026-12-24 10:00:00', delivered_at: '2026-12-24 10:22:00', fare_total: 365, courier_pay: 85, courier_tip: 15, delivery_fee: 100, payment_method: 'cash' };
const PKG = { id: 31, order_code: 'PK-7741', order_kind: 'package', status: 'picked_up', pkg_size: 'document', from_zone: 'Piassa', to_zone: 'Atote', pickup_address: 'Piassa', recipient_address: 'Atote, near the church', recipient_name: 'Abebe K.', recipient_phone: '0911222333', sender_name: 'Dawit', sender_phone: '0911000002', courier_accepted_at: '2026-12-24 10:00:00', delivered_at: '2026-12-24 10:25:00', fare_total: 120, courier_pay: 60, courier_tip: 10, delivery_fee: 70, payment_method: 'cash', delivery_lat: '7.06', delivery_lng: '38.49', pkg_times: { accepted: Math.floor(Date.now() / 1000) - 1500, picked_up: Math.floor(Date.now() / 1000) - 600 } };
async function load(b, HOST, page, W, theme, lang, mode) {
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
    else if (a === 'courier_get_my_orders') data = { orders: [SHOP, PKG] };
    else if (a === 'courier_earnings_summary') data = { today: { earned: 420, deliveries: 5 }, week: { earned: 900 }, streak_days: 4 };
    else if (a === 'courier_get_kpi_summary') data = { online_hours: 3.33 };
    else if (a === 'courier_package_deliver') data = { message: 'Package delivered' };
    else if (a === 'get_patch_info') data = { version: 'v15' };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(HOST + '/delivery/courier/' + page, { waitUntil: 'load' }); await p.waitForTimeout(4500); await p.click('#k1-tabs [data-k1t="active"]'); await p.waitForTimeout(1500);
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
  const vis = (p, s) => p.evaluate(`(function(){const e=document.querySelector(${JSON.stringify(s)});if(!e)return false;const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.display!=='none'&&c.visibility!=='hidden'})()`);
  const GOLD = /rgb\(246, 194, 43\)/;
  for (const page of ['index.html', 'courier-index.html']) {
    if (F[0] && F[0] !== page) continue;
    const src = fs.readFileSync(path.join(D, 'delivery/courier', page), 'utf8');
    t(page + ' loads courier-k5.css and courier-k5.js', /courier-k5\.css/.test(src) && /courier-k5\.js/.test(src));
    for (const W of [360, 390, 430]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
      if ((F[1] && +F[1] !== W) || (F[2] && F[2] !== theme) || (F[3] && F[3] !== lang)) continue;
      const tag = page + ' ' + W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
      const r = await load(b, HOST, page, W, theme, lang); const p = r.p;
      t(tag + 'K5 is on (html[data-k5])', !!(await p.evaluate(() => document.documentElement.getAttribute('data-k5'))));
      // ---- shop order on its way to the customer ----
      const head = await p.evaluate(() => { const h = document.querySelector('#active-content .k5-head'); return h ? h.innerText.replace(/\s+/g, ' ') : ''; });
      t(tag + 'shop card: steps, "Deliver to Hana T.", order code, address', /Hana T\./.test(head) && /LP-2041/.test(head) && /Tabor/.test(head) && (am ? /[\u1200-\u137f]/.test(head) : /Deliver to/.test(head) && /On the way/.test(head)), head);
      const cash = await p.evaluate(() => { const c = document.querySelector('#active-content .k5-cash'); return c ? c.innerText.replace(/\s+/g, ' ') : ''; });
      t(tag + 'shop card: cash to collect is the order total ETB 365.00 (not the pay 85)', /365\.00/.test(cash) && !/85\.00/.test(cash), cash);
      const gold = await p.evaluate(`(${RECT.toString()})('#active-content .job-card[data-k5] .k5-gold')`);
      t(tag + 'shop card: ONE gold "I am at the door", 52px+, inside the screen', !!(gold && gold.vis && gold.h >= 51.5 && gold.r <= W + 0.5 && gold.x >= -0.5), JSON.stringify(gold));
      const ng = await p.evaluate(() => [...document.querySelectorAll('#active-content .job-card[data-k5] button, #active-content .job-card[data-k5] a')].filter(b => /rgb\(246, 194, 43\)/.test(getComputedStyle(b).backgroundColor)).length);
      t(tag + 'shop card: exactly one gold button', ng === 1, String(ng));
      const bh = await p.evaluate(() => [...document.querySelectorAll('#active-content .job-card[data-k5] .k5-acts button, #active-content .job-card[data-k5] .k5-acts a')].map(e => e.getBoundingClientRect().height));
      t(tag + 'shop card: gold, Open route, Call, Message, Ask are all there and 44px+', !!bh && bh.length === 5 && bh.every(h => h >= 43.5), JSON.stringify(bh));
      t(tag + 'shop card: Call is a real tel: link', await p.evaluate(() => { const a = document.querySelector('#active-content .job-card[data-k5] a.k5-tile'); return !!a && /^tel:0936533606$/.test(a.getAttribute('href')); }));
      const small = await p.evaluate(() => [...document.querySelectorAll('#active-content .job-card[data-k5], #active-content .job-card[data-k5] *')].filter(e => e.children.length === 0 && (e.textContent || '').trim() && e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 12.99).length);
      t(tag + 'shop card: nothing under 13px', small === 0, String(small));
      const grad = await p.evaluate(() => [...document.querySelectorAll('#active-content .job-card[data-k5], #active-content .job-card[data-k5] *')].filter(e => /gradient/.test(getComputedStyle(e).backgroundImage)).length);
      t(tag + 'shop card: no gradients', grad === 0, String(grad));
      const cs = await p.evaluate(`(${CONTRAST.toString()})(['.k5-head h2','.k5-sub','.k5-cash div b','.k5-money','.k5-gold','.k5-tile','.k5-quiet'])`) || [];
      t(tag + 'shop card: contrast 4.5:1', cs.length && cs.every(x => x[1] >= 4.5), JSON.stringify(cs.filter(x => x[1] < 4.5)));
      // gold -> the delivery QR screen
      await p.evaluate(() => { const b = document.querySelector('#active-content .job-card[data-k5] .k5-gold'); if (b) b.click(); }); await p.waitForTimeout(700);
      const qt = await p.evaluate(() => { const o = document.getElementById('order-qr-overlay'); return o && getComputedStyle(o).display !== 'none' ? o.innerText.replace(/\s+/g, ' ') : ''; });
      t(tag + 'delivery QR screen: title, customer name, order code, waiting note, ask button', /LP-2041/.test(qt) && /Hana T\./.test(qt) && (await vis(p, '#k4-qnote')) && (await vis(p, '#k4-qask')) && (am ? /[\u1200-\u137f]/.test(qt) : /Deliver LP-2041/.test(qt) && /Waiting for the customer/.test(qt) && /Ask the customer/.test(qt)), qt);
      await p.press('body', 'Escape').catch(() => {}); await p.waitForTimeout(300);
      t(tag + 'Escape closes the delivery QR screen', !(await vis(p, '#order-qr-overlay')));
      // ask the customer -> the real confirm
      await p.evaluate(() => { const b = document.querySelector('#active-content .job-card[data-k5] .k5-quiet'); if (b) b.click(); }); await p.waitForTimeout(600);
      t(tag + 'Ask the customer presses the real Request Customer Confirmation (its in-app confirm shows)', await vis(p, '.ed-wrap .ed-yes'));
      await p.evaluate(() => { const n = document.querySelector('.ed-wrap .ed-no'); if (n) n.click(); });
      // ---- package card ----
      const pg = await p.evaluate(`(${RECT.toString()})('#active-content .job-card.pk7 .pk7-pin')`), pn = await p.evaluate(`(${RECT.toString()})('#active-content .job-card.pk7 .pk7-nav')`);
      t(tag + 'package card: ONE gold PIN button, 52px+, ABOVE Navigate', !!(pg && pn && pg.vis && pg.h >= 51.5 && pg.b <= pn.y + 1), JSON.stringify([pg, pn]));
      const pgold = await p.evaluate(() => [...document.querySelectorAll('#active-content .job-card.pk7 button, #active-content .job-card.pk7 a')].filter(b => /rgb\(246, 194, 43\)/.test(getComputedStyle(b).backgroundColor)).length);
      t(tag + 'package card: exactly one gold button', pgold === 1, String(pgold));
      const ph = await p.evaluate(() => [...document.querySelectorAll('#active-content .job-card.pk7 .pk7-nav, #active-content .job-card.pk7 .pk7-call')].map(e => e.getBoundingClientRect().height));
      t(tag + 'package card: Navigate and Call are 44px+', !!ph && ph.length === 2 && ph.every(h => h >= 43.5), JSON.stringify(ph));
      const pgr = await p.evaluate(() => [...document.querySelectorAll('#active-content .job-card.pk7, #active-content .job-card.pk7 *')].filter(e => /gradient/.test(getComputedStyle(e).backgroundImage)).length);
      t(tag + 'package card: no gradients', pgr === 0, String(pgr));
      const psmall = await p.evaluate(() => [...document.querySelectorAll('#active-content .job-card.pk7 *')].filter(e => e.children.length === 0 && (e.textContent || '').trim() && e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 12.99).length);
      t(tag + 'package card: nothing under 13px', psmall === 0, String(psmall));
      const pc = await p.evaluate(`(${CONTRAST.toString()})(['.pk7-code','.pk7-pill','.pk7-pin','.pk7-nav','.pk7-hint','.pk7-earn b','.pk7-clock-v'])`) || [];
      t(tag + 'package card: contrast 4.5:1', pc.length && pc.every(x => x[1] >= 4.5), JSON.stringify(pc.filter(x => x[1] < 4.5)));
      // ---- the PIN screen ----
      await p.evaluate(() => { const b = document.querySelector('[data-pkg-act="deliver"]'); if (b) b.click(); }); await p.waitForTimeout(700);
      const ov = await p.evaluate(`(${RECT.toString()})('#pkg-pin-overlay')`);
      t(tag + 'PIN screen fills the phone', !!(ov && ov.vis && ov.w >= W - 1 && ov.h >= 790), JSON.stringify(ov));
      const pt = await p.evaluate(() => { const o = document.getElementById('pkg-pin-overlay'); return o ? o.innerText.replace(/\s+/g, ' ') : ''; });
      t(tag + 'PIN screen: steps and "Ask Abebe K. for the delivery PIN" with the code and cash', /Abebe K\./.test(pt) && /PK-7741/.test(pt) && (am ? /[\u1200-\u137f]/.test(pt) : /Ask Abebe K\. for the delivery PIN/.test(pt) && /On the way/.test(pt) && /120\.00/.test(pt)), pt);
      const dg = await p.evaluate(() => [...document.querySelectorAll('#pkg-pin-overlay .pk7-digit')].map(e => { const r = e.getBoundingClientRect(); return [r.width, r.height]; }));
      t(tag + 'PIN screen: four big boxes (56x64)', dg.length === 4 && dg.every(x => x[0] >= 55 && x[1] >= 63), JSON.stringify(dg));
      const pb = await p.evaluate(() => ['#pkg-pin-ok', '#pkg-pin-cancel'].map(s => document.querySelector(s).getBoundingClientRect().height));
      t(tag + 'PIN screen: Confirm and Cancel 52px', pb.every(h => h >= 51.5), JSON.stringify(pb));
      const pg2 = await p.evaluate(() => [...document.querySelectorAll('#pkg-pin-overlay button')].filter(b => /rgb\(246, 194, 43\)/.test(getComputedStyle(b).backgroundColor)).length);
      t(tag + 'PIN screen: exactly one gold button', pg2 === 1, String(pg2));
      const pcs = await p.evaluate(`(${CONTRAST.toString()})(['#pkg-pin-overlay > div > div:nth-child(1)','#pkg-pin-overlay > div > div:nth-child(2)','#pkg-pin-ok','#pkg-pin-cancel'])`) || [];
      t(tag + 'PIN screen: contrast 4.5:1', pcs.length && pcs.every(x => x[1] >= 4.5), JSON.stringify(pcs.filter(x => x[1] < 4.5)));
      await p.evaluate(() => { const i = document.getElementById('pkg-pin-input'); i.value = '5678'; i.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('pkg-pin-ok').click(); }); await p.waitForTimeout(900);
      t(tag + 'a right PIN sends courier_package_deliver', r.calls.includes('courier_package_deliver'));
      const dn = await p.evaluate(`(${RECT.toString()})('#pkg-done-overlay')`);
      t(tag + 'package Delivered screen fills the phone', !!(dn && dn.vis && dn.w >= W - 1 && dn.h >= 790), JSON.stringify(dn));
      const dt = await p.evaluate(() => { const o = document.getElementById('pkg-done-overlay'); return o ? o.innerText.replace(/\s+/g, ' ') : ''; });
      const pk = await p.evaluate(() => { const e = document.querySelector('#pkg-done-overlay .k5-pkrows'); return e ? e.innerText.replace(/\s+/g, ' ') : ''; });
      t(tag + 'package Delivered screen: the tip rows show delivery pay 60.00, tip 10.00, you earned 70.00', /60\.00/.test(pk) && /10\.00/.test(pk) && /70\.00/.test(pk) && /25/.test(pk), pk);
      t(tag + 'package Delivered screen: shows the pay 70.00 (not 120) and Next job', /70\.00/.test(dt) && !/120/.test(dt) && (am ? /[\u1200-\u137f]/.test(dt) : /Next job/.test(dt)), dt);
      const ok = await p.evaluate(`(${RECT.toString()})('#pkg-done-ok')`);
      t(tag + 'package Delivered screen: gold Next job 52px+', !!(ok && ok.vis && ok.h >= 51.5), JSON.stringify(ok));
      const dcs = await p.evaluate(`(${CONTRAST.toString()})(['#pkg-done-overlay > div > div:nth-child(2)','#pkg-done-ok'])`) || [];
      t(tag + 'package Delivered screen: contrast 4.5:1', dcs.length && dcs.every(x => x[1] >= 4.5), JSON.stringify(dcs.filter(x => x[1] < 4.5)));
      await p.evaluate(() => { const o = document.getElementById('pkg-done-ok'); if (o) o.click(); }); await p.waitForTimeout(400);
      t(tag + 'Next job closes the screen', !(await vis(p, '#pkg-done-overlay')));
      // ---- a shop order the customer confirmed: the same Delivered screen ----
      await p.evaluate(() => { if (typeof showToast === 'function') showToast('Delivery confirmed by customer! Great job!'); }); await p.waitForTimeout(600);
      const sd = await p.evaluate(`(${RECT.toString()})('#k5-done')`), st = await p.evaluate(() => { const o = document.getElementById('k5-done'); return o ? o.innerText.replace(/\s+/g, ' ') : ''; });
      t(tag + 'shop Delivered screen: delivery pay 85.00, tip 15.00, you earned 100.00, never the order total 365', !!(sd && sd.vis) && /85\.00/.test(st) && /15\.00/.test(st) && /100\.00/.test(st) && !/365/.test(st) && (am ? /[\u1200-\u137f]/.test(st) : /Tip/.test(st) && /You earned/.test(st)), st);
      const sg = await p.evaluate(`(${RECT.toString()})('#k5-next')`);
      t(tag + 'shop Delivered screen: Trip time 22 min', am ? /22/.test(st) : /Trip time 22 min/.test(st), st);
      t(tag + 'shop Delivered screen: gold Next job 52px+', !!(sg && sg.vis && sg.h >= 51.5), JSON.stringify(sg));
      const scs = await p.evaluate(`(${CONTRAST.toString()})(['#k5-dh','#k5-done .k5-sub','#k5-done .k5-rows span','.k5-money','#k5-next'])`) || [];
      t(tag + 'shop Delivered screen: contrast 4.5:1', scs.length && scs.every(x => x[1] >= 4.5), JSON.stringify(scs.filter(x => x[1] < 4.5)));
      await p.evaluate(() => { const n = document.getElementById('k5-next'); if (n) n.click(); }); await p.waitForTimeout(300);
      t(tag + 'shop Delivered screen: Next job closes it', !(await vis(p, '#k5-done')));
      t(tag + 'no page errors', r.errs.length === 0, r.errs.join(' | '));
      await r.ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log(pass + ' pass, ' + fails.length + ' fail'); fails.slice(0, 80).forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
