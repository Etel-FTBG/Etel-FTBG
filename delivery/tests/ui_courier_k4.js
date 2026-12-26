// Courier app K4 (to the shop + pickup QR), the REAL courier pages with a mocked API. Needs Playwright (node). No PHP.
//   node delivery/tests/ui_courier_k4.js       ETEL_ROOT=/older/checkout node delivery/tests/ui_courier_k4.js   (fails on the old code)
// both pages, 360/390/430, light and dark, English and Amharic: Active tab shows steps + 'Pick up at <shop>', ONE gold 'I am at the shop' (presses the real Show Pickup QR button),
// Open route / Message / Ask the shop to confirm (the real Request Pickup Confirmation), the QR screen (back button, QR, code, waiting note), contrast, 13px, 44px, no gradients, no page errors.
//
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });

const ACT = { id: 21, order_code: 'LP-2041', status: 'assigned', from_zone: 'Piassa', to_zone: 'Tabor', sg_business_name: 'Lewi Pizza', sg_address: 'Piassa, near the market', sg_phone: '0911222333', sg_lat: '7.05', sg_lng: '38.48', delivery_lat: '7.06', delivery_lng: '38.49', recipient_name: 'Hana T.', recipient_phone: '0936533606', recipient_address: 'Tabor, near the church', fare_total: 250, delivery_fee: 85, payment_method: 'cash' };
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
    else if (a === 'courier_get_my_orders') data = { orders: [ACT] };
    else if (a === 'courier_earnings_summary') data = { today: { earned: 420, deliveries: 5 }, week: { earned: 900 }, streak_days: 4 };
    else if (a === 'courier_get_kpi_summary') data = { online_hours: 3.33 };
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
  for (const page of ['index.html', 'courier-index.html']) {
    if (F[0] && F[0] !== page) continue;
    const src = fs.readFileSync(path.join(D, 'delivery/courier', page), 'utf8');
    t(page + ' loads courier-k4.css and courier-k4.js', /courier-k4\.css/.test(src) && /courier-k4\.js/.test(src));
    for (const W of [360, 390, 430]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
      if ((F[1] && +F[1] !== W) || (F[2] && F[2] !== theme) || (F[3] && F[3] !== lang)) continue;
      const tag = page + ' ' + W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
      const r = await load(b, HOST, page, W, theme, lang); const p = r.p;
      t(tag + 'K4 is on (html[data-k4])', !!(await p.evaluate(() => document.documentElement.getAttribute('data-k4'))));
      const head = await p.evaluate(() => { const h = document.querySelector('#active-content .k4-head'); return h ? h.innerText.replace(/\s+/g, ' ') : ''; });
      t(tag + 'head: steps, "Pick up at Lewi Pizza", order code, next stop', /Lewi Pizza/.test(head) && /LP-2041/.test(head) && /Tabor/.test(head) && (am ? /[\u1200-\u137f]/.test(head) : /Pick up at/.test(head) && /Pick up/.test(head) && /On the way/.test(head)), head);
      const gold = await p.evaluate(`(${RECT.toString()})('#active-content .k4-gold')`);
      t(tag + 'ONE gold "I am at the shop", 52px+, inside the screen', !!(gold && gold.vis && gold.h >= 51.5 && gold.r <= W + 0.5 && gold.x >= -0.5), JSON.stringify(gold));
      const ng = await p.evaluate(() => [...document.querySelectorAll('#active-content button')].filter(b => /rgb\(246, 194, 43\)/.test(getComputedStyle(b).backgroundColor)).length);
      t(tag + 'exactly one gold button on the card', ng === 1, String(ng));
      const bh = await p.evaluate(() => [...document.querySelectorAll('#active-content .k4-acts button')].map(e => e.getBoundingClientRect().height));
      t(tag + 'Open route, Message, Ask the shop are all there and 44px+', !!bh && bh.length === 4 && bh.every(h => h >= 43.5), JSON.stringify(bh));
      const cs0 = await p.evaluate(() => { const a = document.querySelector('#active-content .job-card[data-k4] a.k4-tile'); return a ? [a.getAttribute('href'), a.getBoundingClientRect().height, a.innerText.replace(/\s+/g, ' ')] : null; });
      t(tag + 'Call shop is a real tel: link, 44px+, from the shop phone', !!cs0 && cs0[0] === 'tel:0911222333' && cs0[1] >= 43.5 && (am ? /[\u1200-\u137f]/.test(cs0[2]) : /Call shop/.test(cs0[2])), JSON.stringify(cs0));
      const small = await p.evaluate(() => [...document.querySelectorAll('#active-content .job-card[data-k4], #active-content .job-card[data-k4] *')].filter(e => e.children.length === 0 && (e.textContent || '').trim() && getComputedStyle(e).display !== 'none' && e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 12.99).length);
      t(tag + 'nothing under 13px on the card', small === 0, String(small));
      const grad = await p.evaluate(() => [...document.querySelectorAll('#active-content .job-card[data-k4], #active-content .job-card[data-k4] *')].filter(e => /gradient/.test(getComputedStyle(e).backgroundImage)).length);
      t(tag + 'no gradients on the card', grad === 0, String(grad));
      const cs = await p.evaluate(`(${CONTRAST.toString()})(['.k4-head h2','.k4-sub','.k4-gold','.k4-tile','.k4-quiet'])`) || [];
      t(tag + 'card contrast 4.5:1', cs.length && cs.every(x => x[1] >= 4.5), JSON.stringify(cs.filter(x => x[1] < 4.5)));
      // Open route presses the real navigation
      await p.evaluate(() => { window.__nav = 0; window.navigateToShop = function () { window.__nav++; }; });
      await p.click('#active-content .k4-tile >> nth=0'); await p.waitForTimeout(300);
      t(tag + 'Open route calls the real navigateToShop', (await p.evaluate(() => window.__nav)) === 1);
      // Message opens the order chat
      await p.click('#active-content .k4-tile >> nth=1'); await p.waitForTimeout(500);
      t(tag + 'Message opens the order chat', await p.evaluate(() => { const o = document.getElementById('eoc-overlay'); return !!o && o.classList.contains('open'); }));
      await p.evaluate(() => { const o = document.getElementById('eoc-overlay'); if (o) o.classList.remove('open'); });
      // I am at the shop -> the QR screen
      await p.click('#active-content .k4-gold'); await p.waitForTimeout(700);
      const ov = await p.evaluate(`(${RECT.toString()})('#order-qr-overlay')`);
      t(tag + 'the QR screen fills the phone', !!(ov && ov.vis && ov.w >= W - 1 && ov.h >= 790), JSON.stringify(ov));
      t(tag + 'QR screen: back button, title with the code, steps, QR, code, waiting note, ask button', (await vis(p, '#k4-qback')) && (await vis(p, '#k4-qh')) && (await vis(p, '#k4-qsteps .k4-steps')) && (await p.evaluate(() => [...document.querySelectorAll('#order-qr-code canvas, #order-qr-code img')].some(e => e.getBoundingClientRect().width > 50 && getComputedStyle(e).display !== 'none'))) && (await vis(p, '#k4-qcode')) && (await vis(p, '#k4-qnote')) && (await vis(p, '#k4-qask')));
      const qt = await p.evaluate(() => document.getElementById('order-qr-overlay').innerText.replace(/\s+/g, ' '));
      t(tag + 'QR screen names the shop and the order code', /Lewi Pizza/.test(qt) && /LP-2041/.test(qt), qt);
      if (am) t(tag + 'QR screen text is Amharic', /[\u1200-\u137f]/.test(qt));
      const qb = await p.evaluate(() => ['#k4-qback', '#k4-qask'].map(s => document.querySelector(s).getBoundingClientRect().height));
      t(tag + 'QR screen buttons are 44px+', !!qb && qb.every(h => h >= 43.5), JSON.stringify(qb));
      const qg = await p.evaluate(() => [...document.querySelectorAll('#order-qr-overlay button')].filter(b => /rgb\(246, 194, 43\)/.test(getComputedStyle(b).backgroundColor)).length);
      t(tag + 'QR screen has no gold button (the shop confirms)', qg === 0, String(qg));
      const qsmall = await p.evaluate(() => [...document.querySelectorAll('#order-qr-overlay *')].filter(e => e.children.length === 0 && (e.textContent || '').trim() && e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 12.99).length);
      t(tag + 'QR screen: nothing under 13px', qsmall === 0, String(qsmall));
      const qc = await p.evaluate(`(${CONTRAST.toString()})(['#k4-qh','#order-qr-title','#order-qr-sub','#k4-qcode','#k4-qnote b','#k4-qask'])`) || [];
      t(tag + 'QR screen contrast 4.5:1', qc.length && qc.every(x => x[1] >= 4.5), JSON.stringify(qc.filter(x => x[1] < 4.5)));
      await p.press('body', 'Escape').catch(() => {}); await p.waitForTimeout(300);
      t(tag + 'Escape closes the QR screen', !(await vis(p, '#order-qr-overlay')));
      await p.click('#active-content .k4-gold'); await p.waitForTimeout(500); await p.click('#k4-qback'); await p.waitForTimeout(300);
      t(tag + 'the back button closes the QR screen', !(await vis(p, '#order-qr-overlay')));
      // Ask the shop -> the real Request Pickup Confirmation (its own confirm dialog shows)
      await p.click('#active-content .k4-quiet'); await p.waitForTimeout(600);
      t(tag + 'Ask the shop presses the real Request Pickup Confirmation (its in-app confirm shows)', await vis(p, '.ed-wrap .ed-yes'));
      await p.evaluate(() => { const n = document.querySelector('.ed-wrap .ed-no'); if (n) n.click(); });
      // the same from the QR screen
      await p.click('#active-content .k4-gold'); await p.waitForTimeout(500); await p.click('#k4-qask'); await p.waitForTimeout(700);
      t(tag + 'Ask the shop on the QR screen closes it and shows the same confirm', !(await vis(p, '#order-qr-overlay')) && (await vis(p, '.ed-wrap .ed-yes')));
      await p.evaluate(() => { const n = document.querySelector('.ed-wrap .ed-no'); if (n) n.click(); });
      t(tag + 'no page errors', r.errs.length === 0, r.errs.join(' | '));
      await r.ctx.close();
    }
    // waiting state: accept the confirm so the request is sent and the card shows the waiting note
    if (!F[1]) {
      const r2 = await load(b, HOST, page, 390, 'light', 'en', 'accept'); const p2 = r2.p;
      await p2.click('#active-content .k4-quiet'); await p2.waitForTimeout(600); await p2.click('.ed-wrap .ed-yes'); await p2.waitForTimeout(1200);
      t(page + ' request_pickup_confirmation is sent', r2.calls.includes('request_pickup_confirmation'));
      t(page + ' waiting state: note shown, gold button gone, cancel is 44px+', await p2.evaluate(() => { const w = document.querySelector('#active-content .k4-wait'); const g = document.querySelector('#active-content .k4-gold'); const c = w && w.querySelector('button'); return !!w && !g && !!c && c.getBoundingClientRect().height >= 43.5; }));
      await r2.ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log(pass + ' pass, ' + fails.length + ' fail'); fails.slice(0, 80).forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
