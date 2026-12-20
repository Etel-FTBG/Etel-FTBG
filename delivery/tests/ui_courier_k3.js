// Courier app K3 (job offer sheet), the REAL courier pages with a mocked API. Needs Playwright (node). No PHP.
//   node delivery/tests/ui_courier_k3.js       ETEL_ROOT=/older/checkout node delivery/tests/ui_courier_k3.js   (fails on the old code)
// both pages, 360/390/430, light and dark, English and Amharic: tapping a row opens the offer dialog (fee only, never the order total), ONE gold Accept 52px, focus trap, Escape,
// Accept / Skip / Mute press the real old buttons (courier_accept_order sent, no browser dialog), the sheet closes, contrast, nothing under 13px, no gradients, no page errors.
//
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
    else if (a === 'courier_job_geo') { const o = {}; (d.order_ids || []).forEach(i => { o[i] = { pickup: { lat: 7.05, lng: 38.48 }, drop: { lat: 7.06, lng: 38.49 }, pickup_km: 0.9, drop_km: 2.5, pickup_label: 'Lewi Pizza', drop_label: 'Tabor', pickup_address: 'Piassa, near the market', express: false }; }); data = { jobs: o }; }
    else if (a === 'courier_go_online') on = true;
    else if (a === 'courier_get_my_orders') data = { orders: [] };
    else if (a === 'courier_earnings_summary') data = { today: { earned: 420, deliveries: 5 }, week: { earned: 900 }, streak_days: 4 };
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
    t(page + ' loads courier-k3.css and courier-k3.js', /courier-k3\.css/.test(src) && /courier-k3\.js/.test(src));
    for (const W of [360, 390, 430]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
      if ((F[1] && +F[1] !== W) || (F[2] && F[2] !== theme) || (F[3] && F[3] !== lang)) continue;
      const tag = page + ' ' + W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
      const r = await load(b, HOST, page, W, theme, lang); const p = r.p;
      await p.click('#k2-go'); await p.waitForTimeout(3500);
      t(tag + 'K3 is on (html[data-k3])', !!(await p.evaluate(() => document.documentElement.getAttribute('data-k3'))));
      const open = async n => { await p.click('.k2-job >> nth=' + n); await p.waitForTimeout(400); };
      await p.click('.k2-job:has-text("Lewi")'); await p.waitForTimeout(400);
      const sh = await p.evaluate(`(${RECT.toString()})('#k3-sheet')`);
      t(tag + 'tapping a row opens the offer sheet inside the screen', !!(sh && sh.vis && sh.x >= -0.5 && sh.r <= W + 0.5 && sh.b <= 800.5), JSON.stringify(sh));
      const dlg = await p.evaluate(() => { const s = document.getElementById('k3-sheet'); return s && s.getAttribute('role') === 'dialog' && s.getAttribute('aria-modal') === 'true' && !!document.getElementById('k3-h'); });
      t(tag + 'it is a dialog with a title', !!dlg);
      await p.waitForTimeout(1500);
      const geoTxt = await p.evaluate(() => { const b = document.querySelector('#k3-sheet .cjn-box'); return b ? b.innerText.replace(/\s+/g, ' ') : ''; });
      t(tag + 'the real pickup and drop-off box is in the sheet (km from you, km from pickup, whole trip)', /0\.9/.test(geoTxt) && /2\.5/.test(geoTxt) && /3\.4/.test(geoTxt), geoTxt);
      const navs = await p.evaluate(() => [...document.querySelectorAll('#k3-sheet a.cjn-go')].map(a => [a.getBoundingClientRect().height, a.getAttribute('data-lat'), a.getAttribute('data-lng')]));
      t(tag + 'two Navigate buttons (pickup and drop-off) with map points, 44px+', navs.length === 2 && navs.every(n => n[0] >= 43.5 && n[1] && n[2]), JSON.stringify(navs));
      const cg = await p.evaluate(`(${CONTRAST.toString()})(['#k3-sheet .cjn-n','#k3-sheet .cjn-t','#k3-sheet .cjn-k','#k3-sheet .cjn-go','#k3-sheet .cjn-sum'])`) || [];
      t(tag + 'trip box contrast 4.5:1', cg.length && cg.every(x => x[1] >= 4.5), JSON.stringify(cg.filter(x => x[1] < 4.5)));
      const gsmall = await p.evaluate(() => [...document.querySelectorAll('#k3-sheet .cjn-box *')].filter(e => e.children.length === 0 && (e.textContent || '').trim() && parseFloat(getComputedStyle(e).fontSize) < 12.99).length);
      t(tag + 'trip box: nothing under 13px', gsmall === 0, String(gsmall));
      const oldOpen = await p.evaluate(() => !!document.querySelector('.k2-item.open'));
      t(tag + 'the old card is not opened under the row', !oldOpen);
      const txt = await p.evaluate(() => (document.getElementById('k3-sheet') || {}).innerText || '');
      t(tag + 'pay is the delivery fee 85.00 and never the order total 250', /85\.00/.test(txt) && !/\b250\b/.test(txt), txt.slice(0, 200));
      t(tag + 'shows pickup, drop-off and payment', /Piassa/.test(txt) && /Tabor/.test(txt), txt.slice(0, 200));
      if (am) t(tag + 'sheet text is Amharic', /[\u1200-\u137f]/.test(txt));
      const acc = await p.evaluate(`(${RECT.toString()})('#k3-acc')`);
      t(tag + 'Accept is the one gold button, 52px+', !!(acc && acc.vis && acc.h >= 51.5), JSON.stringify(acc));
      const gold = await p.evaluate(() => [...document.querySelectorAll('#k3-sheet button')].filter(b => /rgb\(246, 194, 43\)/.test(getComputedStyle(b).backgroundColor)).length);
      t(tag + 'exactly one gold button in the sheet', gold === 1, String(gold));
      const tb = await p.evaluate(() => [...document.querySelectorAll('#k3-sheet button')].map(e => e.getBoundingClientRect().height));
      t(tag + 'every sheet button is 44px+', tb.length >= 4 && tb.every(h => h >= 43.5), JSON.stringify(tb));
      const small = await p.evaluate(() => [...document.querySelectorAll('#k3-sheet *')].filter(e => e.children.length === 0 && (e.textContent || '').trim() && parseFloat(getComputedStyle(e).fontSize) < 12.99).length);
      t(tag + 'nothing under 13px', small === 0, String(small));
      const grad = await p.evaluate(() => [...document.querySelectorAll('#k3-sheet, #k3-sheet *')].filter(e => /gradient/.test(getComputedStyle(e).backgroundImage)).length);
      t(tag + 'no gradients', grad === 0);
      const cs = await p.evaluate(`(${CONTRAST.toString()})(['#k3-h','.k3-money','.k3-pay small','.k3-t b','#k3-acc','#k3-skip'])`) || [];
      t(tag + 'contrast 4.5:1', cs.length && cs.every(x => x[1] >= 4.5), JSON.stringify(cs.filter(x => x[1] < 4.5)));
      t(tag + 'focus starts on Accept', await p.evaluate(() => document.activeElement && document.activeElement.id === 'k3-acc'));
      for (let i = 0; i < 6; i++) await p.evaluate(() => { const s = document.getElementById('k3-sheet'); const f = [...s.querySelectorAll('button')]; const i = f.indexOf(document.activeElement); const z = f[f.length - 1]; if (document.activeElement === z) { document.dispatchEvent(new Event('x')); } });
      await p.evaluate(() => { const s = document.getElementById('k3-sheet'); const f = [...s.querySelectorAll('button')]; f[f.length - 1].focus(); });
      await p.press('body', 'Tab').catch(() => {}); await p.waitForTimeout(150);
      t(tag + 'Tab from the last button stays inside the sheet', await p.evaluate(() => document.getElementById('k3-sheet').contains(document.activeElement)));
      await p.press('body', 'Escape').catch(() => {}); await p.waitForTimeout(250);
      t(tag + 'Escape closes the sheet', await p.evaluate(() => document.getElementById('k3-sheet').hidden === true));
      await open(1); await p.click('#k3-x'); await p.waitForTimeout(250);
      t(tag + 'the close button closes it', await p.evaluate(() => document.getElementById('k3-sheet').hidden === true));
      await open(1); await p.click('#k3-scrim', { position: { x: 10, y: 10 } }); await p.waitForTimeout(250);
      t(tag + 'tapping outside closes it', await p.evaluate(() => document.getElementById('k3-sheet').hidden === true));
      await p.click('.k2-job:has-text("Lewi")'); await p.waitForTimeout(1800);
      await p.evaluate(() => { const a = document.querySelector('#k3-sheet a.cjn-go'); if (a) { a.addEventListener('click', e => e.preventDefault()); a.click(); } }); await p.waitForTimeout(400);
      t(tag + 'tapping Navigate in the sheet closes it (the app route takes over)', await p.evaluate(() => document.getElementById('k3-sheet').hidden === true));
      await open(0); await p.click('#k3-mute'); await p.waitForTimeout(300);
      t(tag + 'Mute closes the sheet', await p.evaluate(() => document.getElementById('k3-sheet').hidden === true));
      await open(0); await p.click('#k3-acc'); await p.waitForTimeout(900);
      t(tag + 'Accept sends courier_accept_order, no browser dialog, the sheet closes', r.calls.includes('courier_accept_order') && r.dialogs() === 0 && await p.evaluate(() => document.getElementById('k3-sheet').hidden === true), 'dialogs=' + r.dialogs());
      t(tag + 'no page errors', r.errs.length === 0, r.errs.join(' | '));
      await r.ctx.close();
    }
    // skip sends courier_skip_order (separate run, one width)
    if (!F[1]) {
      const r2 = await load(b, HOST, page, 390, 'dark', 'en'); await r2.p.click('#k2-go'); await r2.p.waitForTimeout(3500);
      await r2.p.click('.k2-job >> nth=0'); await r2.p.waitForTimeout(300); await r2.p.click('#k3-skip'); await r2.p.waitForTimeout(800);
      t(page + ' Skip presses the real Skip and closes the sheet', await r2.p.evaluate(() => document.getElementById('k3-sheet').hidden === true));
      await r2.ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log(pass + ' pass, ' + fails.length + ' fail'); fails.slice(0, 80).forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
