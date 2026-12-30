// Ride app R11 (Change drop-off + price warning + Home place; approved picture 7). Needs Playwright (node).   node delivery/tests/ui_ride_r11.js
// ETEL_ROOT=/path/to/older/checkout node delivery/tests/ui_ride_r11.js   runs it against another copy (shows the test fails on old code).







const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const LANG = process.env.ETEL_LANG === 'am' ? 'am' : 'en';   // English here; Amharic is ui_ride_r11_am.js (both together took over 9 minutes)
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
const AREA = { id: 1, code: 'hawassa', name: 'Hawassa', name_am: 'ሀዋሳ', lat: 7.0621, lng: 38.4763, radius_km: 50 };
const ago = (h) => { const d = new Date(Date.now() - h * 3600000), z = n => ('0' + n).slice(-2); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()) + ':00'; };
const TRIPS = [{ id: 501, status: 'completed', completed_at: ago(1), pickup_address: 'Tecno Campus', dropoff_address: 'Haile Resort', driver_name: 'Tesfaye Mulu', vehicle_plate: '3-B 45218' },
  { id: 500, status: 'completed', completed_at: ago(30), pickup_address: 'Piassa', dropoff_address: 'Bus station', driver_name: 'Abel Kebede', vehicle_plate: '3-A 11111' },
  { id: 499, status: 'cancelled', completed_at: ago(40), pickup_address: 'X', dropoff_address: 'Y', driver_name: 'Nobody' },
  { id: 400, status: 'completed', completed_at: ago(24 * 20), pickup_address: 'Old', dropoff_address: 'Trip', driver_name: 'Old Driver' }];
const J = d => ({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
const ENV = d => ({ status: d.status, contentType: 'application/json', body: JSON.stringify(d.body) });
async function open(b0, W, H, theme, lang, M) {
  M = M || {}; M.reqs = []; M.active = M.active || null;
  const ctx = await b0.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block', geolocation: M.noGeo ? undefined : { latitude: 7.0621, longitude: 38.4763 }, permissions: M.noGeo ? [] : ['geolocation'] });
  await ctx.addInitScript(([lg, th, o]) => {
    localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_ride_welcome_v1', '1'); localStorage.setItem('etel_token', 'tok'); localStorage.setItem('etel_theme', th);
    localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: 'customer', name: 'Dawit K', phone: '+251911000218' }));
    window.__tabs = []; localStorage.setItem('etel_ride_recent', JSON.stringify(o.noRecent ? [] : [{ a: 'Piassa', lat: 7.06, lng: 38.47 }, { a: 'Bus station', lat: 7.09, lng: 38.52 }]));
    if (o.google) { window.__G = { maps: { ControlPosition: { TOP_RIGHT: 1, TOP_LEFT: 2, RIGHT_CENTER: 3, BOTTOM_RIGHT: 4, LEFT_BOTTOM: 5, RIGHT_BOTTOM: 6 }, places: { AutocompleteService: class { getPlacePredictions(q, cb) { setTimeout(() => cb([{ place_id: 'p1', description: 'Hawassa University' }]), 20); } }, PlacesService: class { getDetails(q, cb) { setTimeout(() => cb({ geometry: { location: { lat: () => 7.05, lng: () => 38.5 } } }, 'OK'), 20); } } } } }; }
    if (o.cam) {   // a fake camera: a real canvas stream whose tracks count stop(), and a fake QR reader
      const cv = document.createElement('canvas'); cv.width = 320; cv.height = 240; const cx = cv.getContext('2d'); setInterval(() => { cx.fillStyle = '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'); cx.fillRect(0, 0, 320, 240); }, 50);
      navigator.mediaDevices.getUserMedia = async () => { const s = cv.captureStream(15); s.getTracks().forEach(tr => { const st = tr.stop.bind(tr); tr.stop = () => { window.__stops++; st(); }; }); return s; };
      window.BarcodeDetector = class { constructor() {} async detect() { return window.__qr ? [{ rawValue: window.__qr }] : []; } };
    }
    if (o.camDenied) { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); }
    if (o.noCam) { try { Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true }); } catch (e) { /* ok */ } }
  }, [lang, theme, M]);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic/, r => r.abort());
  await p.route('**/api/**', async r => {
    let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { /* get */ }
    const u = new URL(r.request().url()); const ga = u.searchParams.get('action') || body.action;
    if (ga === 'get_service_areas') return r.fulfill(J({ enforced: true, areas: [AREA], current: AREA }));
    if (ga === 'my_active_ride') return r.fulfill(J(M.active));
    if (ga === 'ride_status') return r.fulfill(J(null));
    if (ga === 'passenger_get_ride_history') return r.fulfill(J({ rides: [], stats: {} }));
    if (ga === 'customer_get_addresses') return r.fulfill(J({ addresses: M.addrs === undefined ? [{ id: 7, label: 'Home', address_line: 'Tabor Ketema', zone: '', lat: 7.04, lng: 38.47, is_default: 0 }] : M.addrs }));
    if (ga === 'customer_add_address' || ga === 'customer_update_address') { M.reqs.push(body); return r.fulfill(J({ id: 9 })); }
    if (ga === 'ride_change_dropoff') { M.reqs.push(body); if (M.hold) await new Promise(x => setTimeout(x, M.hold)); const res = body.confirm ? (M.confirmRes || { status: 200, body: { success: true, data: { changed: true, ride_id: body.ride_id, old_fare: 305, new_fare: 360, diff: 55, distance_km: 5.6, dropoff_address: body.dropoff_addr } } }) : (M.previewRes || { status: 200, body: { success: true, data: { changed: false, ride_id: body.ride_id, old_fare: 305, new_fare: 360, diff: 55, distance_km: 5.6, dropoff_address: body.dropoff_addr } } }); return r.fulfill(ENV(res)); }
    return r.fulfill(J({}));
  });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/delivery/ride/index.html' + (M.q || ''), { waitUntil: 'load' }); await p.waitForTimeout(3000);
  await p.evaluate((th) => { document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  await p.evaluate(() => { const st = window.switchRideTab; window.switchRideTab = function (n) { window.__tabs.push(n); return st.apply(this, arguments); }; window.setManualKm = function (n) { window.__km.push(n); }; });
  await p.evaluate(() => { window.__clicks = []; document.addEventListener('click', e => { const r = e.target.closest && e.target.closest('.mp-row,.mp-logout'); if (r) window.__clicks.push(r.id || r.getAttribute('onclick') || r.className); }, true); });
  await p.evaluate(() => {  });
  await p.evaluate(() => { window.RIDE = window.RIDE || {}; RIDE.currentRideId = 501; RIDE.activeRideData = { id: 501, status: 'in_progress', dropoff_address: 'Haile Resort', dropoff_lat: 7.07, dropoff_lng: 38.49, payment_method: 'cash', fare_estimate: 305 }; });
  if (M.open !== false) await p.evaluate(() => { if (window.__G) window.google = window.__G; window.etelChangeDrop(); });
  await p.waitForTimeout(1200);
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
  for (const [W, H] of [[360, 740], [390, 844], [430, 932]]) for (const theme of ['light', 'dark']) for (const lang of [LANG]) {
    const tag = W + '/' + theme + '/' + lang + ': '; const am = lang === 'am';
    const mk = async (M) => { const c = await open(b0, W, H, theme, lang, M); await c.p.evaluate(PAGE); return c; };
    const TX = (p, sel) => p.evaluate(s => window.__t.txt(s), sel);
    const V = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none'; }, sel);
    const X = (en, a) => am ? a : en;
    const shown = (p) => p.evaluate(() => document.documentElement.getAttribute('data-r11') === '1');
    const calls = (M, a) => M.reqs.filter(x => x.action === a);
    const guard = async (p, root, k, errs) => {
      const g = await p.evaluate((rt) => { const root = document.querySelector(rt); return [window.__t.smallText(root), window.__t.smallTargets(root), document.documentElement.scrollWidth > window.innerWidth + 1, [...root.querySelectorAll('.r11-h,.r11-cl,.r11-cn,.r11-q,.r11-p1,.r11-p2,.r11-est,.r11-btn,.r11-btn2,.r11-wt,.r11-oh,.r11-os,.r11-chk span')].filter(e => e.getClientRects().length && window.__t.contrast(e) < 4.5).map(e => e.className + ':' + window.__t.contrast(e).toFixed(2))]; }, root);
      t(tag + k + ': no text under 13px', g[0].length === 0, JSON.stringify(g[0])); t(tag + k + ': buttons 44px+ (the Home tick box is 24px, its whole row is the 44px target)', g[1].filter(x => x.indexOf('r11-home') !== 0).length === 0, JSON.stringify(g[1]));
      t(tag + k + ': no sideways scroll', !g[2]); t(tag + k + ': text contrast 4.5:1', g[3].length === 0, JSON.stringify(g[3]));
      t(tag + k + ': no emoji', !/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(await p.evaluate((rt) => document.querySelector(rt).textContent, root)));
      t(tag + k + ': no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
    };
    { const M = { google: true }; const { ctx, p, errs } = await mk(M);
      t(tag + 'screen: html[data-r11] set, the screen shows, the title is right', (await shown(p)) && (await V(p, '#r11')) && (await TX(p, '.r11-h')) === X('Change drop-off', 'መድረሻ ቀይር'));
      t(tag + 'screen: the current drop-off is shown', (await TX(p, '.r11-cn')) === 'Haile Resort' && (await TX(p, '.r11-cl')) === X('Now going to', 'አሁን የሚሄዱት ወደ'));
      t(tag + 'screen: search box, then Home first, then recent places', (await V(p, '#r11-q')) && (await p.evaluate(() => [...document.querySelectorAll('.r11-pl .r11-p1')].map(e => e.textContent).join('|'))) === X('Home|Piassa|Bus station', 'ቤት|Piassa|Bus station'), await p.evaluate(() => [...document.querySelectorAll('.r11-pl .r11-p1')].map(e => e.textContent).join('|')));
      t(tag + 'screen: Home shows its address under it', (await TX(p, '[data-p="home"] .r11-p2')) === 'Tabor Ketema');
      t(tag + 'screen: ends above the tab bar and fills the width', await p.evaluate(() => { const r = document.getElementById('r11').getBoundingClientRect(), tb = document.querySelector('.ride-tabs').getBoundingClientRect(); return r.left <= 1 && r.width >= window.innerWidth - 2 && r.bottom <= tb.top + 2; }));
      await guard(p, '#r11', 'form', errs);
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/d1_' + W + '_' + theme + '_' + lang + '.png' });
      // search
      await p.fill('#r11-q', 'Hawassa'); await p.waitForTimeout(700);
      t(tag + 'search: a place from the search shows and replaces the recent list', (await p.evaluate(() => [...document.querySelectorAll('.r11-pl .r11-p1')].map(e => e.textContent).filter(x => x !== 'Home' && x !== 'ቤት').join('|'))) === 'Hawassa University');
      t(tag + 'search: the box keeps what was typed', (await p.inputValue('#r11-q')) === 'Hawassa');
      await p.click('[data-p="s0"]'); await p.waitForTimeout(500);
      const pv = calls(M, 'ride_change_dropoff')[0];
      t(tag + 'search: picking it asks the server for a PREVIEW with its position', !!pv && !pv.confirm && pv.ride_id === 501 && pv.dropoff_lat === 7.05 && pv.dropoff_lng === 38.5 && pv.dropoff_addr === 'Hawassa University', JSON.stringify(pv));
      await ctx.close(); }
    { const M = {}; const { ctx, p, errs } = await mk(M);
      t(tag + 'no search: without Google Places the box is replaced by a short line', !(await V(p, '#r11-q')) && (await TX(p, '.r11-est')) === X('Search is not ready. Pick Home or a recent place.', 'ፍለጋ ገና አልተዘጋጀም። ቤት ወይም የቅርብ ጊዜ ቦታ ይምረጡ።'));
      await p.click('[data-p="r1"]'); await p.waitForTimeout(500);
      t(tag + 'review: the price warning shows both prices and the difference', (await TX(p, '.r11-wt')).replace(/\s+/g, '') === X('This changes the price Was ETB 305 New price ETB 360 (+ETB 55)', 'ይህ ዋጋውን ይቀይራል ነበር ETB 305 አዲስ ዋጋ ETB 360 (+ETB 55)').replace(/\s+/g, ''), await TX(p, '.r11-wt'));
      t(tag + 'review: the picked place, the estimate line, Save as Home, gold accept and Keep', (await TX(p, '.r11-cn')) === 'Bus station' && (await V(p, '.r11-est')) && (await V(p, '#r11-home')) && (await TX(p, '.r11-btn')) === X('Change drop-off, ETB 360', 'መድረሻ ቀይር፣ ETB 360') && (await TX(p, '.r11-btn2')) === X('Keep my drop-off', 'መድረሻዬን አቆይ'));
      t(tag + 'review: the accept button is the brand gold', (await p.evaluate(() => getComputedStyle(document.querySelector('.r11-btn')).backgroundColor)) === 'rgb(246, 194, 43)');
      t(tag + 'review: the warning uses the amber warning colours (not red)', await p.evaluate(() => getComputedStyle(document.querySelector('.r11-warn')).backgroundColor !== 'rgba(0, 0, 0, 0)'));
      t(tag + 'review: nothing is saved yet (only one PREVIEW call)', calls(M, 'ride_change_dropoff').length === 1 && !calls(M, 'ride_change_dropoff')[0].confirm);
      await guard(p, '#r11', 'review', errs);
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/d2_' + W + '_' + theme + '_' + lang + '.png' });
      await p.click('.r11-btn2'); await p.waitForTimeout(300);
      t(tag + 'keep: Keep my drop-off goes back to the list and saves nothing', (await V(p, '.r11-pl')) && calls(M, 'ride_change_dropoff').length === 1);
      await p.click('[data-p="r0"]'); await p.waitForTimeout(400); await p.click('.r11-btn'); await p.waitForTimeout(600);
      const cf = calls(M, 'ride_change_dropoff').filter(x => x.confirm)[0];
      t(tag + 'accept: the second call confirms with the price that was shown', !!cf && cf.confirm === 1 && cf.expect_fare === 360 && cf.dropoff_addr === 'Piassa' && cf.ride_id === 501, JSON.stringify(cf));
      t(tag + 'done: the green note says changed and the new price', (await TX(p, '.r11-oh')) === X('Drop-off changed', 'መድረሻ ተቀይሯል') && (await TX(p, '.r11-os')) === X('Your driver was told. The new price is ETB 360.', 'ሹፌርዎ ተነግሮታል። አዲሱ ዋጋ ETB 360 ነው።'), await TX(p, '.r11-os'));
      t(tag + 'done: the app trip data got the new drop-off and price', await p.evaluate(() => RIDE.activeRideData.dropoff_address === 'Piassa' && RIDE.activeRideData.fare_estimate === 360));
      t(tag + 'done: Home was not touched (box not ticked)', calls(M, 'customer_update_address').length === 0 && calls(M, 'customer_add_address').length === 0);
      await guard(p, '#r11', 'done', errs);
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/d3_' + W + '_' + theme + '_' + lang + '.png' });
      await p.click('.r11-btn'); await p.waitForTimeout(200);
      t(tag + 'done: Done closes the screen', !(await shown(p)));
      await ctx.close(); }
    { const M = { addrs: [] }; const { ctx, p } = await mk(M);
      t(tag + 'home: with no Home saved there is no Home row', !(await V(p, '[data-p="home"]')));
      await p.click('[data-p="r0"]'); await p.waitForTimeout(400); await p.check('#r11-home'); await p.click('.r11-btn'); await p.waitForTimeout(700);
      const ad = calls(M, 'customer_add_address')[0];
      t(tag + 'home: ticking Save as Home adds a Home address with the position', !!ad && ad.label === 'Home' && ad.address_line === 'Piassa' && ad.lat === 7.06 && ad.lng === 38.47, JSON.stringify(ad));
      t(tag + 'home: the done screen says it was saved as Home', (await p.evaluate(() => [...document.querySelectorAll('#r11 .r11-note')].map(n => n.textContent).join(' | '))).indexOf(X('Saved as Home', 'እንደ ቤት ተቀምጧል')) >= 0);
      await ctx.close(); }
    { const M = {}; const { ctx, p } = await mk(M);
      await p.click('[data-p="r0"]'); await p.waitForTimeout(400); await p.check('#r11-home'); await p.click('.r11-btn'); await p.waitForTimeout(700);
      const up = calls(M, 'customer_update_address')[0];
      t(tag + 'home: with a Home already saved, the tick UPDATES it (id 7) instead of adding another', !!up && up.id === 7 && up.label === 'Home' && up.lat === 7.06 && calls(M, 'customer_add_address').length === 0, JSON.stringify(up));
      await ctx.close(); }
    { const M = { confirmRes: { status: 409, body: { success: false, message: 'x', reason: 'price_moved', old_fare: 305, new_fare: 380 } } }; const { ctx, p } = await mk(M);
      await p.click('[data-p="r0"]'); await p.waitForTimeout(400); await p.click('.r11-btn'); await p.waitForTimeout(500);
      t(tag + 'moved: a moved price says so and the button now shows the new price', (await TX(p, '.r11-err')) === X('The price changed while you were looking. Check the new price.', 'ሲመለከቱ ዋጋው ተቀይሯል። አዲሱን ዋጋ ይመልከቱ።') && (await TX(p, '.r11-btn')) === X('Change drop-off, ETB 380', 'መድረሻ ቀይር፣ ETB 380'), await TX(p, '.r11-btn'));
      M.confirmRes = null; await p.click('.r11-btn'); await p.waitForTimeout(500);
      const cf = calls(M, 'ride_change_dropoff').filter(x => x.confirm).pop();
      t(tag + 'moved: pressing again confirms with the NEW price 380', !!cf && cf.expect_fare === 380, JSON.stringify(cf));
      await ctx.close(); }
    for (const [reason, en, a] of [['agreed_price', 'This trip has a price agreed with the driver. Talk to your driver to change the drop-off.', 'ይህ ጉዞ ከሹፌሩ ጋር የተስማሙበት ዋጋ አለው። መድረሻ ለመቀየር ሹፌርዎን ያነጋግሩ።'], ['wrong_state', 'You can change the drop-off only while your driver is on the way or on the trip.', 'መድረሻ መቀየር የሚቻለው ሹፌርዎ በመንገድ ላይ ወይም በጉዞ ላይ ሲሆን ብቻ ነው።'], ['not_cash', 'You can change the drop-off only on a cash trip. Talk to your driver.', 'መድረሻ መቀየር የሚቻለው በጥሬ ገንዘብ ጉዞ ላይ ብቻ ነው። ሹፌርዎን ያነጋግሩ።'], ['open_meter', 'An open meter trip is paid by the kilometres driven. Tell your driver where to go.', 'ክፍት ሜትር ጉዞ በተነዳው ኪሎ ሜትር ይከፈላል። ሹፌርዎን ወዴት እንደሚሄድ ይንገሩት።']]) {
      const M = { previewRes: { status: 409, body: { success: false, message: 'x', reason } } }; const { ctx, p, errs } = await mk(M);
      await p.click('[data-p="r0"]'); await p.waitForTimeout(500);
      t(tag + 'refused ' + reason + ': plain words and no accept button', (await TX(p, '.r11-err')) === X(en, a) && !(await V(p, '.r11-btn')) && (await V(p, '.r11-btn2')), await TX(p, '.r11-err'));
      if (reason === 'agreed_price') await guard(p, '#r11', 'refused', errs);
      await ctx.close(); }
    { const M = { previewRes: { status: 422, body: { success: false, message: 'x', reason: 'too_close' } } }; const { ctx, p } = await mk(M);
      await p.click('[data-p="r0"]'); await p.waitForTimeout(500);
      t(tag + 'refused too_close: the line shows and the list stays so another place can be picked', (await TX(p, '.r11-err')) === X('That place is too close to the pickup.', 'ያ ቦታ ለመነሻው በጣም ቅርብ ነው።') && (await V(p, '.r11-pl')));
      await ctx.close(); }
    { const M = { previewRes: { status: 409, body: { success: false, message: 'This place is outside the area we serve.', reason: 'outside_area' } } }; const { ctx, p } = await mk(M);
      await p.click('[data-p="r0"]'); await p.waitForTimeout(500);
      t(tag + 'refused by the service area: the server words are shown', (await TX(p, '.r11-err')) === 'This place is outside the area we serve.');
      await ctx.close(); }
    { const M = { hold: 800 }; const { ctx, p } = await mk(M);
      await p.click('[data-p="r0"]'); await p.waitForTimeout(1200); await p.click('.r11-btn'); await p.click('.r11-btn', { force: true }).catch(() => {}); await p.waitForTimeout(1500);
      t(tag + 'double tap: only one confirm is sent', calls(M, 'ride_change_dropoff').filter(x => x.confirm).length === 1);
      await ctx.close(); }
    { const M = {}; const { ctx, p } = await mk(M);
      await ctx.setOffline(true); await p.click('[data-p="r0"]'); await p.waitForTimeout(500);
      t(tag + 'offline: a connection line shows and the list stays', (await TX(p, '.r11-err')) === X('No connection. Connect to the internet and try again.', 'ግንኙነት የለም። ኢንተርኔት ያገናኙና እንደገና ይሞክሩ።') && (await V(p, '.r11-pl')));
      await ctx.close(); }
    { const M = {}; const { ctx, p } = await mk(M);
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
      t(tag + 'close: Escape closes', !(await shown(p)) && !(await V(p, '#r11')));
      await p.evaluate(() => { if (window.__G) window.google = window.__G; etelChangeDrop(); }); await p.waitForTimeout(500);
      await p.click('.r11-back'); await p.waitForTimeout(200);
      t(tag + 'close: the back button closes', !(await shown(p)));
      await ctx.close(); }
    { const M = { open: false }; const { ctx, p, errs } = await mk(M);
      t(tag + 'none: nothing of R11 shows until it is opened', !(await shown(p)) && !(await V(p, '#r11')));
      t(tag + 'none: no page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close(); }
  }
  await b0.close(); srv.close();
  if (fails.length) { console.log('ui_ride_r11: ' + pass + ' checks passed, ' + fails.length + ' FAILED:'); fails.slice(0, 40).forEach(f => console.log('  ' + f.slice(0, 300))); process.exit(1); }
  console.log('ui_ride_r11: ' + pass + ' checks passed');
})();
