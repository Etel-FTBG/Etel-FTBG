// Courier app K8 (History + no signal), the REAL courier pages with a mocked API. Needs Playwright (node). No PHP. No server change.
//   node delivery/tests/ui_courier_k8.js       ETEL_ROOT=/older/checkout node delivery/tests/ui_courier_k8.js   (fails on the old code)
// both pages, 360/390/430, light and dark, English and Amharic: History (title, deliveries by day, pay = delivery fee never the order total, total), empty / error + Try again, and no signal:
// the offline bar moves to the top of History, shows the saved list and the waiting actions with real 44px buttons, sits above the tab bar elsewhere; contrast, 13px, no gradients, no page errors.
//
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });

const SHOP = { id: 21, order_code: 'LP-2041', status: 'picked_up', from_zone: 'Piassa', to_zone: 'Tabor', sg_business_name: 'Lewi Pizza', sg_address: 'Piassa, near the market', sg_lat: '7.05', sg_lng: '38.48', delivery_lat: '7.06', delivery_lng: '38.49', recipient_name: 'Hana T.', recipient_phone: '0936533606', recipient_address: 'Tabor, near the church', fare_total: 365, delivery_fee: 85, payment_method: 'cash' };
const PKG = { id: 31, order_code: 'PK-7741', order_kind: 'package', status: 'picked_up', pkg_size: 'document', from_zone: 'Piassa', to_zone: 'Atote', pickup_address: 'Piassa', recipient_address: 'Atote, near the church', recipient_name: 'Abebe K.', recipient_phone: '0911222333', sender_name: 'Dawit', sender_phone: '0911000002', fare_total: 120, delivery_fee: 70, payment_method: 'cash', delivery_lat: '7.06', delivery_lng: '38.49', pkg_times: { accepted: Math.floor(Date.now() / 1000) - 1500, picked_up: Math.floor(Date.now() / 1000) - 600 } };
const fdt = (d, h, m) => d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + ' ' + h + ':' + m + ':00';
const NOW = new Date(), YES = new Date(Date.now() - 86400000);
const DEL = [{ id: 1, order_code: 'LP-2041', from_zone: 'Piassa', to_zone: 'Tabor', sg_business_name: 'Lewi Pizza', payment_method: 'wallet', fare_total: 999, delivery_fee: 100, courier_accepted_at: fdt(NOW, '09', '58'), placed_at: fdt(NOW, '09', '55'), delivered_at: fdt(NOW, '10', '20') },
  { id: 2, order_code: 'PK-7741', order_kind: 'package', pickup_address: 'Piassa', to_zone: 'Atote', payment_method: 'cash', fare_total: 888, delivery_fee: 70, placed_at: fdt(NOW, '08', '40'), delivered_at: fdt(NOW, '09', '05') },
  { id: 3, order_code: 'BP-9', from_zone: 'Bete', to_zone: 'Tula', sg_business_name: 'Bete Pharmacy', payment_method: 'cash', fare_total: 777, delivery_fee: 95, placed_at: fdt(YES, '18', '10'), delivered_at: fdt(YES, '18', '40') }];
async function load(b, HOST, page, W, theme, lang, mode, histMode) {
  const hs = { mode: histMode || 'ok' }, net = { down: false };   // 'Failed to fetch' page errors are the app's own polling while the test turns the network off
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
    else if (a === 'courier_get_my_orders' && /status=delivered/.test(r.request().url())) {
      if (hs.mode === 'error') return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' });
      data = { orders: hs.mode === 'empty' ? [] : DEL };
    }
    else if (a === 'courier_get_my_orders') data = { orders: mode === 'wallet' ? [Object.assign({}, SHOP, { payment_method: 'wallet' }), Object.assign({}, PKG, { payment_method: 'wallet' })] : [SHOP, PKG] };
    else if (a === 'courier_earnings_summary') data = { today: { earned: 420, deliveries: 5 }, week: { earned: 900 }, streak_days: 4 };
    else if (a === 'courier_get_kpi_summary') data = { online_hours: 3.33 };
    else if (a === 'courier_package_deliver') data = { message: 'Package delivered' };
    else if (a === 'courier_get_cash_held') data = { cash_orders: 6, collected: 1520, own_earnings: 475, handed_over: 0, holding: 1045, last_handover: '2026-12-12 10:00:00' };
    else if (a === 'get_patch_info') data = { version: 'v15' };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(HOST + '/delivery/courier/' + page, { waitUntil: 'load' }); await p.waitForTimeout(4500); await p.click('#k1-tabs [data-k1t="active"]'); await p.waitForTimeout(1500);
  await p.evaluate(th => { document.body.classList.toggle('etel-light', th === 'light'); document.body.classList.toggle('light-mode', th === 'light'); }, theme); await p.waitForTimeout(300);
  return { p, ctx, errs, calls, hs, net, dialogs: () => dialog };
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
  const hist = async p => { await p.click('#k1-tabs [data-k1t="history"]'); await p.waitForTimeout(1800); };
  const txt = (p, s) => p.evaluate(x => { const e = document.querySelector(x); return e ? e.innerText.replace(/\s+/g, ' ') : ''; }, s);
  const queue = p => p.evaluate(async () => { try { await fetch((window.ETEL && ETEL.api) || 'boot.php', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer T' }, body: JSON.stringify({ action: 'courier_update_order_status', order_id: 21, status: 'picked_up' }) }); } catch (e) { /* queued while offline */ } });
  for (const page of ['index.html', 'courier-index.html']) {
    if (F[0] && F[0] !== page) continue;
    const src = fs.readFileSync(path.join(D, 'delivery/courier', page), 'utf8');
    t(page + ' loads courier-k8.css and courier-k8.js', /courier-k8\.css/.test(src) && /courier-k8\.js/.test(src));
    for (const W of [360, 390, 430]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
      if ((F[1] && +F[1] !== W) || (F[2] && F[2] !== theme) || (F[3] && F[3] !== lang)) continue;
      const tag = page + ' ' + W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
      const r = await load(b, HOST, page, W, theme, lang); const p = r.p;
      t(tag + 'K8 is on (html[data-k8])', !!(await p.evaluate(() => document.documentElement.getAttribute('data-k8'))));
      t(tag + 'nothing of K8 shows outside the History tab', !(await vis(p, '#k8-head')) && !(await vis(p, '#k8-list')));
      await hist(p);
      const hd = await txt(p, '#k8-head');
      t(tag + 'title "History"', am ? /[\u1200-\u137f]/.test(hd) : /History/.test(hd), hd);
      const lt = await txt(p, '#k8-list');
      t(tag + 'three deliveries under Today and Yesterday with codes and the delivery pay', /LP-2041/.test(lt) && /PK-7741/.test(lt) && /BP-9/.test(lt) && /100\.00/.test(lt) && /70\.00/.test(lt) && /95\.00/.test(lt) && (am ? /[\u1200-\u137f]/.test(lt) : /Today/.test(lt) && /Yesterday/.test(lt)), lt);
      t(tag + 'never the order total (999, 888, 777)', !/\b(999|888|777)\b/.test(lt), lt);
      t(tag + 'the total ETB 265.00 for the three', /265\.00/.test(lt), lt);
      t(tag + 'each row shows the time and from to drop-off (10:20, Lewi Pizza, Tabor)', /10:20/.test(lt) && /Lewi Pizza/.test(lt) && /Tabor/.test(lt) && /18:40/.test(lt), lt);
      t(tag + 'a row shows the trip time where the data has it (22 min)', /22/.test(lt) && (am || /22 min/.test(lt)), lt);
      t(tag + 'the old History cards are hidden', await p.evaluate(() => [...document.querySelectorAll('#history-content > :not(#k8-list)')].every(e => getComputedStyle(e).display === 'none')));
      const rows = await p.evaluate(() => [...document.querySelectorAll('#k8-list .k8-row')].map(e => { const r = e.getBoundingClientRect(); return { h: r.height, r: r.right, x: r.left }; }));
      t(tag + 'rows are 44px+ and inside the screen', rows.length === 3 && rows.every(x => x.h >= 43.5 && x.r <= W + 0.5 && x.x >= -0.5), JSON.stringify(rows));
      const cs = await p.evaluate(`(${CONTRAST.toString()})(['#k8-head h2','#k8-list .k8-sum','#k8-list .k8-money','#k8-list .k8-day','#k8-list .k8-m b','#k8-list .k8-m span','#k8-list .k8-pay'])`) || [];
      t(tag + 'contrast 4.5:1', cs.length && cs.every(x => x[1] >= 4.5), JSON.stringify(cs.filter(x => x[1] < 4.5)));
      const small = await p.evaluate(() => [...document.querySelectorAll('#k8-head *, #k8-list *')].filter(e => e.children.length === 0 && (e.textContent || '').trim() && e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 12.99).length);
      t(tag + 'nothing under 13px', small === 0, String(small));
      const grad = await p.evaluate(() => [...document.querySelectorAll('#k8-head, #k8-head *, #k8-list, #k8-list *')].filter(e => /gradient/.test(getComputedStyle(e).backgroundImage)).length);
      t(tag + 'no gradients', grad === 0);
      // no signal: the saved list stays, the bar moves to the top of the list
      r.net.down = true; await r.ctx.setOffline(true); await p.evaluate(() => { window.dispatchEvent(new Event('offline')); }); await queue(p); await p.waitForTimeout(500);
      await p.evaluate(() => { if (typeof loadHistory === 'function') loadHistory(); }); await p.waitForTimeout(2000);
      const inSlot = await p.evaluate(() => { const bar = document.getElementById('eof-bar'), s = document.getElementById('k8-slot'); return !!bar && !!s && s.contains(bar) && bar.classList.contains('on'); });
      t(tag + 'no signal: the offline bar is at the top of the History list', inSlot);
      const bt = await txt(p, '#eof-bar');
      t(tag + 'no signal: the bar says no connection and 1 waiting to send', /1/.test(bt) && (am ? /[\u1200-\u137f]/.test(bt) && !/waiting to send|No connection|Send now|Discard/.test(bt) : /No connection/.test(bt) && /1 waiting to send/.test(bt) && /Send now/.test(bt) && /Discard/.test(bt)), bt);
      const bb = await p.evaluate(() => [...document.querySelectorAll('#eof-bar button')].map(e => e.getBoundingClientRect().height));
      t(tag + 'no signal: Send now and Discard are real buttons, 44px+', bb.length >= 2 && bb.every(h => h >= 43.5), JSON.stringify(bb));
      t(tag + 'no signal: the saved deliveries are still listed', /LP-2041/.test(await txt(p, '#k8-list')));
      const bc = await p.evaluate(`(${CONTRAST.toString()})(['#eof-bar','#eof-bar b','#eof-bar button','#eof-bar li'])`) || [];
      t(tag + 'no signal: the bar keeps 4.5:1 contrast', bc.length && bc.every(x => x[1] >= 4.5), JSON.stringify(bc.filter(x => x[1] < 4.5)));
      const bs = await p.evaluate(() => [...document.querySelectorAll('#eof-bar, #eof-bar *')].filter(e => e.children.length === 0 && (e.textContent || '').trim() && e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 12.99).length);
      t(tag + 'no signal: nothing under 13px in the bar', bs === 0, String(bs));
      // on another tab the bar sits above the tab bar and never covers it
      await p.click('#k1-tabs [data-k1t="jobs"]'); await p.waitForTimeout(600);
      const pos = await p.evaluate(() => { const b = document.getElementById('eof-bar'), tb = document.getElementById('k1-tabs'); if (!b || !tb) return null; const r = b.getBoundingClientRect(), t = tb.getBoundingClientRect(); return { onBody: b.parentNode === document.body, bBottom: r.bottom, tabTop: t.top, vis: r.width > 0 && r.height > 0 }; });
      t(tag + 'other tabs: the bar is above the tab bar, not over it', !!pos && pos.onBody && pos.vis && pos.bBottom <= pos.tabTop + 0.5, JSON.stringify(pos));
      t(tag + 'no page errors', r.errs.length === 0, r.errs.join(' | '));
      await r.ctx.close();
    }
    if (!F[1]) {
      const re = await load(b, HOST, page, 390, 'dark', 'en', null, 'error'); await hist(re.p);
      const et = await txt(re.p, '#k8-list');
      t(page + ' error: "Could not load your history." and Try again (44px+)', /Could not load your history/.test(et) && await re.p.evaluate(() => { const r = document.getElementById('k8-retry'); return !!r && r.getBoundingClientRect().height >= 43.5; }), et);
      re.hs.mode = 'ok'; await re.p.click('#k8-retry'); await re.p.waitForTimeout(1500);
      t(page + ' error: Try again loads the list', /LP-2041/.test(await txt(re.p, '#k8-list')));
      await re.ctx.close();
      const rz = await load(b, HOST, page, 390, 'light', 'en', null, 'empty'); await hist(rz.p);
      t(page + ' empty: "No completed deliveries yet"', /No completed deliveries yet/.test(await txt(rz.p, '#k8-list')));
      await rz.ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log(pass + ' pass, ' + fails.length + ' fail'); fails.slice(0, 80).forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
