// Ride app R7 (History; approved picture 10). Needs Playwright (node).   node delivery/tests/ui_ride_r7.js
// ETEL_ROOT=/path/to/older/checkout node delivery/tests/ui_ride_r7.js   runs it against another copy of the repo (shows the test fails on old code).
// At 360x740, 390x844, 430x932, light and dark, English and Amharic, with a mocked API:
//  1 the flat list: "Pickup > Drop", date + time (Addis time, Today / Yesterday), gold price chip, Done (green) / Cancelled (red, "Not charged"), the filter chip
//    (All / Done / Cancelled), the one-tap "Book <drop-off> again"; the old list and title are hidden
//  2 a tap on a done trip opens the Receipt, on a cancelled trip the old detail window; rebook sets the drop-off and opens Book; no known coordinates = no rebook button
//  3 loading, empty (Book a ride), error (Try again) states; sizes (13px text, 44px buttons, contrast 4.5:1, no sideways scroll), no emoji, no page errors; nothing of R7 outside History
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
const AREA = { id: 1, code: 'hawassa', name: 'Hawassa', name_am: 'ሀዋሳ', lat: 7.0621, lng: 38.4763, radius_km: 50 };
const J = d => ({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
const BASE = { id: 77, pickup_address: 'Hawassa University Tecno Campus', dropoff_address: 'Haile Resort', fare_estimate: 305, distance_km: 3.2, vehicle_type: 'bajaj', payment_method: 'cash', pickup_lat: 7.0621, pickup_lng: 38.4763, dropoff_lat: 7.07, dropoff_lng: 38.49 };
const DRV = { driver_name: 'Tesfaye Mulatu', driver_phone: '0911223344', vehicle_plate: '3-B 45218', vehicle_color: 'Blue', vehicle_make: 'Bajaj', driver_rating: 4.8, driver_lat: 7.065, driver_lng: 38.48 };
const RIDES = { searching: Object.assign({}, BASE, { status: 'searching' }), accepted: Object.assign({}, BASE, DRV, { status: 'accepted' }), trip: Object.assign({}, BASE, DRV, { status: 'in_progress' }),
  open: Object.assign({}, BASE, DRV, { status: 'in_progress', open_trip: 1, dropoff_address: '', dropoff_lat: null, dropoff_lng: null, traveled_km: 1.8 }), none: null };
const EN = { find: 'Finding your Bajaj', tip: 'Safety tip', cancelNo: 'Cancel, no fee', cancel: 'Cancel ride', call: 'Call', msg: 'Message', share: 'Share trip', safety: 'Safety', pin: 'Trip PIN', issue: 'Report a problem', route: 'Route so far', ontrip: 'On the trip' };
const AMW = { find: 'ባጃጅ በመፈለግ ላይ', tip: 'የደህንነት ምክር', cancelNo: 'ያለ ክፍያ ሰርዝ', cancel: 'ጉዞውን ሰርዝ', call: 'ደውል', msg: 'መልዕክት', share: 'ጉዞን አጋራ', safety: 'ደህንነት', pin: 'የጉዞ ፒን', issue: 'ችግር ሪፖርት አድርግ', route: 'እስካሁን የሄዱበት መንገድ', ontrip: 'በጉዞ ላይ' };

const pad = n => String(n).padStart(2, '0');
const utc = d => d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + ' ' + pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()) + ':00';
const ADDIS = (d, o) => new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: 'Africa/Addis_Ababa' }, o)).format(d);
const dayK = d => ADDIS(d, { year: 'numeric', month: '2-digit', day: '2-digit' });
const hhmm = d => ADDIS(d, { hour: '2-digit', minute: '2-digit', hour12: false });
// the label the rider should see (English), worked out here with its own code
function expLabel(d) { const now = new Date(); if (dayK(d) === dayK(now)) return 'Today ' + hhmm(d); if (dayK(d) === dayK(new Date(now.getTime() - 864e5))) return 'Yesterday ' + hhmm(d); return ADDIS(d, { day: 'numeric', month: 'short' }) + ' ' + hhmm(d); }
const T1 = new Date(Date.now() - 3600e3), T2 = new Date(Date.now() - 26 * 3600e3), T3 = new Date('2026-12-10T05:05:00Z'), T4 = new Date('2026-12-08T10:30:00Z');
const ROWS = [
  { id: 91, status: 'completed', pickup_address: 'Hawassa University Tecno Campus, Hawassa', dropoff_address: 'Haile Resort', fare_final: 325, fare_paid: 325, created_at: utc(T1) },
  { id: 90, status: 'completed', pickup_address: 'Piassa', dropoff_address: 'Home', fare_final: 120, fare_paid: 120, created_at: utc(T2) },
  { id: 89, status: 'cancelled', pickup_address: 'Home', dropoff_address: 'Hawassa University', fare_final: 0, fare_paid: 0, not_charged: true, created_at: utc(T3) },
  { id: 88, status: 'completed', pickup_address: 'Tabor', dropoff_address: 'Bus station', fare_final: 90, fare_paid: 90, created_at: utc(T4) }];
async function open(b0, W, H, theme, lang, M) {
  M = M || {}; M.calls = [];
  const ctx = await b0.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th, rec]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_ride_welcome_v1', '1'); localStorage.setItem('etel_token', 'tok'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: 'customer', name: 'Dawit K', phone: '0911000218' })); localStorage.setItem('etel_theme', th); if (rec) localStorage.setItem('etel_ride_recent', JSON.stringify([{ a: 'Haile Resort', lat: 7.07, lng: 38.49 }])); }, [lang, theme, M.noRecent ? 0 : 1]);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic/, r => r.abort());
  await p.route('**/api/**', async r => {
    let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { /* get */ }
    const u = new URL(r.request().url()); const ga = u.searchParams.get('action') || body.action;
    if (ga === 'get_service_areas') return r.fulfill(J({ enforced: true, areas: [AREA], current: AREA }));
    if (ga === 'my_active_ride' || ga === 'ride_status') return r.fulfill(J(null));
    if (ga === 'ride_history') { M.calls.push('history'); if (M.hold) await new Promise(x => setTimeout(x, M.hold)); if (M.fail) return r.abort().catch(() => {}); return r.fulfill(J({ rides: M.empty ? [] : (M.coords ? ROWS.map(x => Object.assign({}, x, { dropoff_lat: '7.0700000', dropoff_lng: '38.4900000' })) : ROWS) })).catch(() => {}); }
    return r.fulfill(J({}));
  });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/delivery/ride/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3000);
  await p.evaluate((th) => { document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  await p.evaluate(() => { if (typeof switchRideTab === 'function') switchRideTab('history'); });
  await p.waitForTimeout(M.hold ? 600 : 1800);
  return { ctx, p, errs };
}

// helpers that run in the page
const PAGE = () => {
  window.__t = {
    rect(sel) { const e = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || !e.getClientRects().length) return null; return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; },
    parse(s) { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return { r: 255, g: 255, b: 255, a: 0 }; const a = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: a[0], g: a[1], b: a[2], a: a.length > 3 ? a[3] : 1 }; },
    bg(el) { const L = []; for (let e = el; e; e = e.parentElement) { const c = this.parse(getComputedStyle(e).backgroundColor); if (c.a > 0) { L.push(c); if (c.a >= 1) break; } } let base = { r: 255, g: 255, b: 255 }; for (let i = L.length - 1; i >= 0; i--) { const c = L[i]; base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a) }; } return base; },
    fg(el) { const cs = getComputedStyle(el); const f = cs.webkitTextFillColor; const c = this.parse(f && f !== '' ? f : cs.color); const b = this.bg(el); return { r: c.r * c.a + b.r * (1 - c.a), g: c.g * c.a + b.g * (1 - c.a), b: c.b * c.a + b.b * (1 - c.a) }; },
    lum(c) { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); },
    contrast(el) { const a = this.lum(this.fg(el)), b = this.lum(this.bg(el)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); },
    txt(sel) { const e = document.querySelector(sel); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; },
    smallText(root) { const bad = []; root.querySelectorAll('*').forEach(e => { if (!e.getClientRects().length) return; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(cs.fontSize) < 12.99) bad.push(e.tagName + '.' + (e.className && e.className.baseVal === undefined ? e.className : '') + ':' + cs.fontSize + ':' + e.textContent.trim().slice(0, 20)); }); return bad; },
    smallTargets(root) { const bad = []; root.querySelectorAll('button,input,a[href],[role=radio],[role=button]').forEach(e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); if (!e.getClientRects().length || cs.display === 'none' || cs.visibility === 'hidden' || e.type === 'hidden') return; if (r.height < 43.5 || r.width < 43.5) bad.push((e.id || e.className || e.tagName) + ':' + Math.round(r.width) + 'x' + Math.round(r.height)); }); return bad; }
  };
};

(async () => {
  await new Promise(r => srv.listen(0, r)); const b0 = await chromium.launch();
  for (const [W, H] of [[360, 740], [390, 844], [430, 932]]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = W + '/' + theme + '/' + lang + ': '; const am = lang === 'am';
    const mk = async (M) => { const c = await open(b0, W, H, theme, lang, M); await c.p.evaluate(PAGE); return c; };
    const TX = (p, sel) => p.evaluate(s => window.__t.txt(s), sel);
    const V = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none'; }, sel);
    const stubs = p => p.evaluate(() => { window.__n = { dropoff: null, detail: null, receipt: null }; window.EtelReceipt = { open: (id) => { window.__n.receipt = id; } }; window.showRideDetail = (i) => { window.__n.detail = i; }; window.setDropoff = (a, b, c) => { window.__n.dropoff = [a, b, c]; }; });
    const general = async (p, errs, k) => {
      const small = await p.evaluate(() => { const root = document.getElementById('r7'); return [window.__t.smallText(root), window.__t.smallTargets(root), document.documentElement.scrollWidth > window.innerWidth + 1]; });
      t(tag + k + ': no visible text under 13px', small[0].length === 0, JSON.stringify(small[0]));
      t(tag + k + ': every button 44px+', small[1].length === 0, JSON.stringify(small[1]));
      t(tag + k + ': no sideways scroll', !small[2]);
      t(tag + k + ': no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
    };
    // ---- 1 the list
    { const M = {}; const { ctx, p, errs } = await mk(M); await stubs(p);
      t(tag + 'list: html[data-r7] is set and the list shows', (await p.evaluate(() => document.documentElement.getAttribute('data-r7'))) === '1' && await V(p, '#r7'));
      t(tag + 'list: the old list and the old title are hidden', !(await V(p, '#history-list')) && !(await V(p, '#view-history > .sheet-title')));
      t(tag + 'list: title History + filter chip All + hint', (await TX(p, '.r7-h')) === (am ? 'ታሪክ' : 'History') && (await TX(p, '.r7-filter')) === (am ? 'ሁሉም' : 'All') && (await TX(p, '.r7-hint')).length > 10);
      t(tag + 'list: 4 trips, newest first', (await p.evaluate(() => [...document.querySelectorAll('.r7-row')].map(e => e.getAttribute('data-id')).join())) === '91,90,89,88');
      const rows = await p.evaluate(() => [...document.querySelectorAll('.r7-row')].map(r => ({ route: [...r.querySelectorAll('.r7-pt')].map(e => e.textContent).join(' > '), when: r.querySelector('.r7-when').textContent, price: (r.querySelector('.r7-amt') || {}).textContent || null, nc: (r.querySelector('.r7-nc') || {}).textContent || null, st: r.querySelector('.r7-st').textContent })));
      t(tag + 'list: routes use the short place names', rows.map(r => r.route).join('|') === 'Hawassa University Tecno Campus > Haile Resort|Piassa > Home|Home > Hawassa University|Tabor > Bus station', rows.map(r => r.route).join('|'));
      if (!am) t(tag + 'list: dates and times are in Addis time with Today / Yesterday', rows.map(r => r.when).join('|') === [expLabel(T1), expLabel(T2), expLabel(T3), expLabel(T4)].join('|'), rows.map(r => r.when).join('|') + ' vs ' + [expLabel(T1), expLabel(T2), expLabel(T3), expLabel(T4)].join('|'));
      else t(tag + 'list: the times are the same 24-hour times', rows.every((r, i) => r.when.indexOf(hhmm([T1, T2, T3, T4][i])) >= 0), rows.map(r => r.when).join('|'));
      t(tag + 'list: price chips ETB 325 / 120 / 90, none for the cancelled trip', rows.map(r => r.price).join('|') === 'ETB 325|ETB 120||ETB 90', rows.map(r => r.price).join('|'));
      t(tag + 'list: a cancelled trip says Not charged and Cancelled', rows[2].nc === (am ? 'አልተከፈለም' : 'Not charged') && rows[2].st === (am ? 'ተሰርዟል' : 'Cancelled') && rows[0].st === (am ? 'ተጠናቋል' : 'Done'), JSON.stringify(rows[2]));
      t(tag + 'list: the ETB word is not translated into Birr text', !am || (await TX(p, '.r7-amt')) === 'ETB 325');
      t(tag + 'list: "Book Haile Resort again" is the last button', am ? (await V(p, '.r7-again')) : (await TX(p, '.r7-again')) === 'Book Haile Resort again', await TX(p, '.r7-again'));
      const cn = await p.evaluate(() => { const T = window.__t; return ['.r7-h', '.r7-hint', '.r7-route', '.r7-when', '.r7-amt', '.r7-st.ok', '.r7-st.bad', '.r7-nc', '.r7-filter', '.r7-again'].map(s => [s, T.contrast(document.querySelector(s))]); });
      t(tag + 'list: contrast 4.5:1', cn.every(c => c[1] >= 4.5), JSON.stringify(cn.filter(c => c[1] < 4.5)));
      t(tag + 'list: no emoji', !(await p.evaluate(() => /[\u{1F300}-\u{1FAFF}☀-➿]/u.test(document.getElementById('r7').textContent))));
      // filter
      await p.click('.r7-filter'); t(tag + 'filter: the chip opens a 3 option list', (await V(p, '.r7-menu')) && (await p.evaluate(() => document.querySelectorAll('.r7-opt').length)) === 3 && (await p.getAttribute('.r7-filter', 'aria-expanded')) === 'true');
      await p.click('.r7-opt[data-f="done"]'); t(tag + 'filter: Done shows the 3 done trips', (await p.evaluate(() => [...document.querySelectorAll('.r7-row')].map(e => e.getAttribute('data-id')).join())) === '91,90,88' && !(await V(p, '.r7-menu')));
      await p.click('.r7-filter'); await p.click('.r7-opt[data-f="cancelled"]'); t(tag + 'filter: Cancelled shows only the cancelled trip', (await p.evaluate(() => [...document.querySelectorAll('.r7-row')].map(e => e.getAttribute('data-id')).join())) === '89');
      await p.click('.r7-filter'); await p.keyboard.press('Escape'); t(tag + 'filter: Escape closes the list', !(await V(p, '.r7-menu')));
      await p.click('.r7-filter'); await p.click('.r7-opt[data-f="all"]'); t(tag + 'filter: All brings back the 4 trips', (await p.evaluate(() => document.querySelectorAll('.r7-row').length)) === 4);
      await general(p, errs, 'list');
      if (W === 390 && theme === 'light') {
        await p.click('.r7-row[data-id="91"]'); t(tag + 'tap: a done trip opens the Receipt for 91', (await p.evaluate(() => window.__n.receipt)) === 91);
        await p.click('.r7-row[data-id="89"]'); t(tag + 'tap: a cancelled trip opens the old detail (index 2)', (await p.evaluate(() => window.__n.detail)) === 2);
        await p.click('.r7-again'); await p.waitForTimeout(300);
        t(tag + 'rebook: sets the drop-off to Haile Resort and opens Book', (await p.evaluate(() => window.__n.dropoff)).join() === '7.07,38.49,Haile Resort' && await V(p, '#view-book') && !(await p.evaluate(() => document.documentElement.getAttribute('data-r7'))));
      }
      await ctx.close(); }
    if (W === 390 && theme === 'light') {
      { const { ctx, p, errs } = await mk({ noRecent: true });
        t(tag + 'rebook: no known coordinates = no rebook button', (await V(p, '.r7-row')) && !(await V(p, '.r7-again'))); await ctx.close(); }
      { const { ctx, p, errs } = await mk({ noRecent: true, coords: true });
        t(tag + 'rebook: the server sends drop-off coordinates = Book again shows without saved places', (await V(p, '.r7-again')) && (lang === 'am' || (await TX(p, '.r7-again')) === 'Book Haile Resort again'));
        await stubs(p); await p.click('.r7-again'); await p.waitForTimeout(300);
        t(tag + 'rebook: the drop-off is set from the server coordinates', (await p.evaluate(() => window.__n.dropoff)).join() === '7.07,38.49,Haile Resort'); await ctx.close(); }
      { const { ctx, p, errs } = await mk({ empty: true });
        t(tag + 'empty: "No trips yet" and a Book a ride button', (await TX(p, '.r7-eh')) === (am ? 'እስካሁን ጉዞ የለም' : 'No trips yet') && await V(p, '.r7-btn') && !(await V(p, '.r7-row')));
        await general(p, errs, 'empty'); await p.click('.r7-btn'); await p.waitForTimeout(300); t(tag + 'empty: Book a ride opens Book', await V(p, '#view-book')); await ctx.close(); }
      { const M = { fail: true }; const { ctx, p, errs } = await mk(M);
        t(tag + 'error: shows a message as a status and Try again', (await p.getAttribute('.r7-msg', 'role')) === 'status' && await V(p, '[data-a="retry"]'), await TX(p, '.r7-empty'));
        await general(p, errs, 'error'); M.fail = false; await p.click('[data-a="retry"]'); await p.waitForTimeout(1500);
        t(tag + 'error: Try again loads the trips', (await p.evaluate(() => document.querySelectorAll('.r7-row').length)) === 4 && M.calls.length >= 2); await ctx.close(); }
      { const { ctx, p, errs } = await mk({ hold: 4000 });
        t(tag + 'loading: a status message and placeholders show', (await p.getAttribute('.r7-msg', 'role')) === 'status' && await V(p, '.r7-skel') && !(await V(p, '.r7-row')));
        await p.waitForTimeout(4500); t(tag + 'loading: the trips arrive', (await p.evaluate(() => document.querySelectorAll('.r7-row').length)) === 4); await ctx.close(); }
      { const { ctx, p, errs } = await mk({}); await p.evaluate(() => switchRideTab('book')); await p.waitForTimeout(300);
        t(tag + 'none: nothing of R7 shows outside History', !(await p.evaluate(() => document.documentElement.getAttribute('data-r7'))) && !(await V(p, '#r7')));
        t(tag + 'none: no page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close(); }
    }
  }
  await b0.close(); srv.close();
  if (fails.length) { console.log('ui_ride_r7: ' + pass + ' checks passed, ' + fails.length + ' FAILED:'); fails.slice(0, 40).forEach(f => console.log('  ' + f.slice(0, 280))); process.exit(1); }
  console.log('ui_ride_r7: ' + pass + ' checks passed');
})();
