// Courier app K9 (Waiting for approval + documents), the REAL courier pages with a mocked API. Needs Playwright (node). No PHP. No server change.
//   node delivery/tests/ui_courier_k9.js       ETEL_ROOT=/older/checkout node delivery/tests/ui_courier_k9.js   (fails on the old code)
// both pages, 360/390/430, light and dark, English and Amharic: the waiting card (Almost ready, the admin's fix in a red box, vehicle, documents OK / Fix, ONE gold button that opens the real form, Check again and Sign out),
// the documents form (44-52px fields and buttons, fix fields in red, one gold Send), the fix banner for an approved courier, the not-approved card, all documents sent; contrast, 13px, no gradients, no page errors.
//
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });

const LAB = { id: 'ID kind, number and photo', selfie: 'selfie', licence: 'driving licence number and photo', emergency: 'emergency contact', plate: 'plate number', vehicle_photos: 'vehicle photos (front, side, back)', other: 'other (see the note)' };
const SHOP = {}, PKG = {};
async function load(b, HOST, page, W, theme, lang, mode, apMode) {
  const ap = { mode: apMode || 'pending' }, net = { down: false };   // 'Failed to fetch' page errors are the app's own polling while the test turns the network off
  const ctx = await b.newContext({ viewport: { width: W, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.04, longitude: 38.47 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'T'); localStorage.setItem('etel_theme', th); localStorage.removeItem('etel_k2_home'); localStorage.removeItem('etel_courier_daily_goal');
    sessionStorage.setItem('cdx_auto', '1'); localStorage.setItem('etel_user', JSON.stringify({ id: 9, name: 'Cou', phone: '0911000001', role: 'courier' })); }, [lang, theme]);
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
    else if (a === 'courier_docs_get') data = ap.mode === 'sent' ? { approval_status: 'pending', vehicle_type: 'motorcycle', plate_number: '3-A 12345', have: {}, text: {}, missing: [], labels: LAB, id_types: { national_id: 'National ID' }, needs_plate: true, needs_licence: true, needs_vehicle_photos: true, fix: null }
      : { approval_status: ap.mode === 'approved' ? 'approved' : ap.mode === 'rejected' ? 'rejected' : 'pending', vehicle_type: 'motorcycle', plate_number: '3-A 12345', have: {}, text: {}, missing: ['plate'], labels: LAB, id_types: { national_id: 'National ID' }, needs_plate: true, needs_licence: true, needs_vehicle_photos: true, fix: { status: 'open', items: ['plate'], note: 'The plate photo is not clear. Please take it again in daylight.' } };
    else if (a === 'courier_get_profile' && ap.mode !== 'approved') data = { approval_status: ap.mode === 'rejected' ? 'rejected' : 'pending', approval_note: ap.mode === 'rejected' ? 'Documents do not match.' : null, courier_code: 'ETD-C12', vehicle_type: 'motorcycle', status: 'offline' };
    else if (a === 'courier_get_profile') data = { courier: { id: 22, status: 'online', vehicle_type: 'moto', approval_status: 'approved', active: 1 }, profile: { id: 22, status: 'online', vehicle_type: 'moto', approval_status: 'approved', active: 1 } };
    else if (a === 'courier_get_my_orders') data = { orders: mode === 'wallet' ? [Object.assign({}, SHOP, { payment_method: 'wallet' }), Object.assign({}, PKG, { payment_method: 'wallet' })] : [SHOP, PKG] };
    else if (a === 'courier_earnings_summary') data = { today: { earned: 420, deliveries: 5 }, week: { earned: 900 }, streak_days: 4 };
    else if (a === 'courier_get_kpi_summary') data = { online_hours: 3.33 };
    else if (a === 'courier_package_deliver') data = { message: 'Package delivered' };
    else if (a === 'courier_get_cash_held') data = { cash_orders: 6, collected: 1520, own_earnings: 475, handed_over: 0, holding: 1045, last_handover: '2026-12-12 10:00:00' };
    else if (a === 'get_patch_info') data = { version: 'v15' };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(HOST + '/delivery/courier/' + page, { waitUntil: 'load' }); await p.waitForTimeout(4500); await p.waitForTimeout(2500);
  await p.evaluate(th => { document.body.classList.toggle('etel-light', th === 'light'); document.body.classList.toggle('light-mode', th === 'light'); }, theme); await p.waitForTimeout(300);
  return { p, ctx, errs, calls, ap, net, dialogs: () => dialog };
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
  for (const page of ['index.html', 'courier-index.html']) {
    if (F[0] && F[0] !== page) continue;
    const src = fs.readFileSync(path.join(D, 'delivery/courier', page), 'utf8');
    const hasDocs = /courier-docs\.js/.test(src);   // courier-index.html does not load courier-docs.js (it never did): there Check again is the one main button
    t(page + ' loads courier-k9.css and courier-k9.js', /courier-k9\.css/.test(src) && /courier-k9\.js/.test(src));
    for (const W of [360, 390, 430]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
      if ((F[1] && +F[1] !== W) || (F[2] && F[2] !== theme) || (F[3] && F[3] !== lang)) continue;
      const tag = page + ' ' + W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
      const r = await load(b, HOST, page, W, theme, lang); const p = r.p;
      t(tag + 'K9 is on (html[data-k9])', !!(await p.evaluate(() => document.documentElement.getAttribute('data-k9'))));
      // the form auto-opens once: close it first
      await p.evaluate(() => { const c = document.querySelector('#cdf [data-close]'); if (c) c.click(); }); await p.waitForTimeout(400);
      const box = await p.evaluate(`(${RECT.toString()})('#cap-box')`);
      t(tag + 'the waiting card fills the phone', !!(box && box.vis && box.w >= W - 1 && box.h >= 790), JSON.stringify(box));
      const bt = await txt(p, '#cap-box');
      t(tag + 'title "Almost ready", the courier ID and the explanation', /ETD-C12/.test(bt) && (am ? /[\u1200-\u137f]/.test(await txt(p, '#cap-title')) : /Almost ready/.test(bt) && /within 1 day/.test(bt)), bt.slice(0, 200));
      const fx = await txt(p, '.k9-fixbox');
      t(tag + 'the admin\'s fix request is in a box with the note', /plate number/.test(fx) && /not clear/.test(fx) && (am ? /[\u1200-\u137f]/.test(fx) : /The admin asked for a fix/.test(fx)), fx);
      t(tag + 'vehicle line: Motorcycle and the plate', /Motorcycle/.test(await txt(p, '.k9-veh')) && /3-A 12345/.test(await txt(p, '.k9-veh')));
      const rows = await p.evaluate(() => [...document.querySelectorAll('#k9-docs .k9-list li')].map(e => ({ c: e.className, h: e.getBoundingClientRect().height, t: e.innerText.replace(/\s+/g, ' ') })));
      t(tag + 'six documents; the plate says Fix, the rest OK; rows 44px+', rows.length === 6 && rows.filter(x => x.c === 'k9-fix').length === 1 && rows.filter(x => x.c === 'k9-ok').length === 5 && rows.every(x => x.h >= 43.5) && (am ? rows.every(x => /[\u1200-\u137f]/.test(x.t)) : /Plate number Fix/.test(rows.map(x => x.t).join('|'))), JSON.stringify(rows));
      const mainSel = hasDocs ? '#cap-box #cdx-cap button' : '#cap-again';
      const gb = await p.evaluate(`(${RECT.toString()})('${mainSel}')`);
      t(tag + 'ONE gold main button, 52px+, inside the screen', !!(gb && gb.vis && gb.h >= 51.5 && gb.r <= W + 0.5 && gb.x >= -0.5) && (await goldIn(p, '#cap-box button')) === 1, JSON.stringify(gb));
      if (hasDocs) t(tag + 'the gold button says Fix my documents', am ? /[\u1200-\u137f]/.test(await txt(p, '#cap-box #cdx-cap button')) : /Fix my documents/.test(await txt(p, '#cap-box #cdx-cap button')));
      const qb = await p.evaluate(() => ['#cap-again', '#cap-out'].map(s => document.querySelector(s).getBoundingClientRect().height));
      t(tag + 'Check again and Sign out are 44px+', qb.every(h => h >= 43.5), JSON.stringify(qb));
      const cs = await p.evaluate(`(${CONTRAST.toString()})(['#cap-title','#cap-box p','.k9-fixbox b','.k9-fixbox span','.k9-veh b','.k9-h','.k9-ok .k9-t','.k9-ok .k9-s','.k9-fix .k9-s','${mainSel}','#cap-again','#cap-out'])`) || [];
      t(tag + 'waiting card contrast 4.5:1', cs.length && cs.every(x => x[1] >= 4.5), JSON.stringify(cs.filter(x => x[1] < 4.5)));
      t(tag + 'waiting card: nothing under 13px', (await small(p, '#cap-box *')) === 0, String(await small(p, '#cap-box *')));
      t(tag + 'waiting card: no gradients', (await grad(p, '#cap-box, #cap-box *')) === 0);
      t(tag + 'waiting card: no emoji', !/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\u23F3\u2716]/u.test(bt));
      if (hasDocs) {
      // the real form
      await p.evaluate(() => { const g = document.querySelector('#cap-box [data-cdx-open]'); if (g) g.click(); }); await p.waitForTimeout(700);
      const fm = await p.evaluate(`(${RECT.toString()})('#cdf')`);
      t(tag + 'the gold button opens the real documents form (full screen)', !!(fm && fm.vis && fm.w >= W - 1 && fm.h >= 790), JSON.stringify(fm));
      const fi = await p.evaluate(() => ({ inputs: [...document.querySelectorAll('#cdf input:not([type=file]), #cdf select')].map(e => e.getBoundingClientRect().height), ups: [...document.querySelectorAll('#cdf .cdf-up')].map(e => e.getBoundingClientRect().height), go: document.querySelector('#cdf .cdf-go').getBoundingClientRect().height, x: document.querySelector('#cdf .cdf-x').getBoundingClientRect().height, fx: document.querySelectorAll('#cdf .cdf-f.fx').length }));
      t(tag + 'form: inputs 48px+, photo buttons 52px+, Send 52px, Close 48px', fi.inputs.length > 4 && fi.inputs.every(h => h >= 47.5) && fi.ups.length > 3 && fi.ups.every(h => h >= 51.5) && fi.go >= 51.5 && fi.x >= 47.5, JSON.stringify(fi));
      t(tag + 'form: the plate field the admin asked to fix is marked', fi.fx === 1, String(fi.fx));
      t(tag + 'form: exactly one gold button', (await goldIn(p, '#cdf button')) === 1);
      const fc = await p.evaluate(`(${CONTRAST.toString()})(['#cdf h2','#cdf h3','#cdf p','#cdf .cdf-l','#cdf input:not([type=file])','#cdf .cdf-up','#cdf .cdf-go','#cdf .cdf-x','#cdf .cdf-l em'])`) || [];
      t(tag + 'form contrast 4.5:1', fc.length && fc.every(x => x[1] >= 4.5), JSON.stringify(fc.filter(x => x[1] < 4.5)));
      t(tag + 'form: nothing under 13px', (await small(p, '#cdf *')) === 0, String(await small(p, '#cdf *')));
      t(tag + 'form: no gradients', (await grad(p, '#cdf, #cdf *')) === 0);
      await p.evaluate(() => { const c = document.querySelector('#cdf [data-close]'); if (c) c.click(); }); await p.waitForTimeout(300);
      t(tag + 'form: Close returns to the waiting card', !(await vis(p, '#cdf')) && (await vis(p, '#cap-box')));
      }
      t(tag + 'no page errors', r.errs.length === 0, r.errs.join(' | '));
      await r.ctx.close();
    }
    if (!F[1]) {
      if (hasDocs) {
      // an approved courier with an open fix request gets the banner
      const rb = await load(b, HOST, page, 390, 'dark', 'en', null, 'approved');
      await rb.p.evaluate(() => { const c = document.querySelector('#cdf [data-close]'); if (c) c.click(); }); await rb.p.waitForTimeout(500);
      const bn = await rb.p.evaluate(`(${RECT.toString()})('#cdx')`);
      t(page + ' banner: shown inside the screen, below the header pills', !!(bn && bn.vis && bn.x >= -0.5 && bn.r <= 390.5 && bn.y >= 60), JSON.stringify(bn));
      const bt2 = await txt(rb.p, '#cdx');
      t(page + ' banner: "Please fix your documents" and the plate', /Please fix your documents/.test(bt2) && /plate number/.test(bt2), bt2);
      t(page + ' banner: Fix now is 44px+ and not gold', await rb.p.evaluate(() => { const e = document.querySelector('#cdx button'); return !!e && e.getBoundingClientRect().height >= 43.5 && !/rgb\(246, 194, 43\)/.test(getComputedStyle(e).backgroundColor); }));
      const bc = await rb.p.evaluate(`(${CONTRAST.toString()})(['#cdx b','#cdx div','#cdx button'])`) || [];
      t(page + ' banner: contrast 4.5:1', bc.length && bc.every(x => x[1] >= 4.5), JSON.stringify(bc.filter(x => x[1] < 4.5)));
      await rb.ctx.close();
      }
      // not approved
      const rr = await load(b, HOST, page, 390, 'light', 'en', null, 'rejected');
      await rr.p.evaluate(() => { const c = document.querySelector('#cdf [data-close]'); if (c) c.click(); }); await rr.p.waitForTimeout(500);
      const rt = await txt(rr.p, '#cap-box');
      t(page + ' not approved: the title and the admin\'s reason', /Application not approved/.test(rt) && /Documents do not match/.test(rt), rt.slice(0, 200));
      t(page + ' not approved: Check again and Sign out stay (44px+)', await rr.p.evaluate(() => ['#cap-again', '#cap-out'].every(s => { const e = document.querySelector(s); return !!e && e.getBoundingClientRect().height >= 43.5; })));
      await rr.ctx.close();
      // all documents sent
      const rs = await load(b, HOST, page, 390, 'dark', 'en', null, 'sent');
      await rs.p.evaluate(() => { const c = document.querySelector('#cdf [data-close]'); if (c) c.click(); }); await rs.p.waitForTimeout(500);
      const sr = await rs.p.evaluate(() => [...document.querySelectorAll('#k9-docs .k9-list li')].map(e => e.className));
      t(page + ' all sent: six documents, all OK, no red box', sr.length === 6 && sr.every(c => c === 'k9-ok') && !(await vis(rs.p, '.k9-fixbox')), JSON.stringify(sr));
      if (hasDocs) t(page + ' all sent: the gold button says "Change my documents"', /Change my documents/.test(await txt(rs.p, '#cap-box #cdx-cap button')));
      await rs.ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log(pass + ' pass, ' + fails.length + ' fail'); fails.slice(0, 80).forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
