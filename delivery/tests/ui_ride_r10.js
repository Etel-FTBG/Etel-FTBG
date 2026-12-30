// Ride app R10 (I lost something; approved picture 15). Needs Playwright (node).   node delivery/tests/ui_ride_r10.js
// ETEL_ROOT=/path/to/older/checkout node delivery/tests/ui_ride_r10.js   runs it against another copy (shows the test fails on old code).







const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const LANG = process.env.ETEL_LANG === 'am' ? 'am' : 'en';   // English here; Amharic is ui_ride_r10_am.js (both together took over 9 minutes)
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
    window.__tabs = [];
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
    if (ga === 'ride_history') { M.reqs.push({ a: ga }); if (M.histErr) return r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ success: false }) }); return r.fulfill(J({ rides: M.trips === undefined ? TRIPS : M.trips })); }
    if (ga === 'ride_lost_item') { M.reqs.push(body); if (M.hold) await new Promise(x => setTimeout(x, M.hold)); return r.fulfill(ENV(M.lost || { status: 200, body: { success: true, data: { sent: true, ride_id: body.ride_id, driver_first: 'Tesfaye' } } })); }
    if (ga === 'ride_receipt') return r.fulfill(J(M.receipt));
    return r.fulfill(J({}));
  });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/delivery/ride/index.html' + (M.q || ''), { waitUntil: 'load' }); await p.waitForTimeout(3000);
  await p.evaluate((th) => { document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  await p.evaluate(() => { const st = window.switchRideTab; window.switchRideTab = function (n) { window.__tabs.push(n); return st.apply(this, arguments); }; window.setManualKm = function (n) { window.__km.push(n); }; });
  await p.evaluate(() => { window.__clicks = []; document.addEventListener('click', e => { const r = e.target.closest && e.target.closest('.mp-row,.mp-logout'); if (r) window.__clicks.push(r.id || r.getAttribute('onclick') || r.className); }, true); });
  await p.evaluate(() => { window.__ml = 0; window.openRideMessages = function () { window.__ml = (window.__ml || 0) + 1; }; });
  if (M.open !== false) await p.evaluate((id) => { window.etelOpenLostItem(id); }, M.want || 0);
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
    const shown = (p) => p.evaluate(() => document.documentElement.getAttribute('data-r10') === '1');
    { const M = {}; const { ctx, p, errs } = await mk(M);
      t(tag + 'screen: html[data-r10] set, the screen shows, the title is right', (await shown(p)) && (await V(p, '#r10')) && (await TX(p, '.r10-h')) === X('I lost something', 'የጠፋብኝ ነገር አለ'));
      t(tag + 'screen: only the newest finished trip with a driver is picked (cancelled and old ones are not offered)', (await TX(p, '.r10-t1')).includes('Tecno Campus → Haile Resort') && (await TX(p, '.r10-t2')) === 'Tesfaye · 3-B 45218', await TX(p, '.r10-trip'));
      t(tag + 'screen: five chips, Phone picked', (await p.evaluate(() => [...document.querySelectorAll('.r10-chip')].map(e => e.getAttribute('aria-checked') === 'true' ? '*' + e.textContent : e.textContent).join('|'))) === X('*Phone|Bag|Wallet|Keys|Other', '*ስልክ|ቦርሳ|የገንዘብ ቦርሳ|ቁልፍ|ሌላ'));
      t(tag + 'screen: Tell us more box, blue info box names the driver, gold Send button', (await TX(p, '.r10-fl')) === X('Tell us more', 'ተጨማሪ ይንገሩን') && (await TX(p, '.r10-info')) === X('We message Tesfaye now. You read the answer in Messages.', 'አሁን ለTesfaye መልዕክት እንልካለን። መልሱን በመልዕክቶች ውስጥ ያነባሉ።') && (await TX(p, '.r10-btn')) === X('Send to the driver', 'ለሹፌሩ ላክ'), await TX(p, '.r10-info'));
      t(tag + 'screen: the button is the brand gold', await p.evaluate(() => getComputedStyle(document.querySelector('.r10-btn')).backgroundColor) === 'rgb(246, 194, 43)');
      t(tag + 'screen: Change trip shows (two trips)', await V(p, '.r10-chg'));
      t(tag + 'screen: the screen ends above the tab bar and fills the width', await p.evaluate(() => { const r = document.getElementById('r10').getBoundingClientRect(), tb = document.querySelector('.ride-tabs').getBoundingClientRect(); return r.left <= 1 && r.width >= window.innerWidth - 2 && r.bottom <= tb.top + 2; }));
      t(tag + 'screen: the button is above the tab bar without scrolling', await p.evaluate(() => { const b = document.querySelector('.r10-btn').getBoundingClientRect(), tb = document.querySelector('.ride-tabs').getBoundingClientRect(); return b.bottom <= tb.top; }));
      const g = await p.evaluate(() => { const root = document.getElementById('r10'); return [window.__t.smallText(root), window.__t.smallTargets(root), document.documentElement.scrollWidth > window.innerWidth + 1, [...root.querySelectorAll('.r10-h,.r10-t1,.r10-t2,.r10-q,.r10-chip,.r10-fl,.r10-info,.r10-btn')].filter(e => window.__t.contrast(e) < 4.5).map(e => e.className)]; });
      t(tag + 'sizes: no text under 13px', g[0].length === 0, JSON.stringify(g[0])); t(tag + 'sizes: buttons 44px+', g[1].length === 0, JSON.stringify(g[1]));
      t(tag + 'sizes: no sideways scroll', !g[2]); t(tag + 'colours: text contrast 4.5:1', g[3].length === 0, JSON.stringify(g[3]));
      t(tag + 'no emoji', !/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(await p.evaluate(() => document.getElementById('r10').textContent)));
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/l_' + W + '_' + theme + '_' + lang + '.png' });
      // send
      await p.click('.r10-chip[data-k="keys"]'); await p.fill('#r10-note', 'Two keys on a blue ring');
      t(tag + 'send: Keys is picked and radio state follows', (await p.evaluate(() => document.querySelector('.r10-chip.on').dataset.k)) === 'keys' && (await p.evaluate(() => document.querySelectorAll('.r10-chip[aria-checked="true"]').length)) === 1);
      await p.click('.r10-btn'); await p.waitForTimeout(500);
      const rq = M.reqs.filter(x => x.action === 'ride_lost_item')[0];
      t(tag + 'send: ride_lost_item has the trip, the kind and the note', !!rq && rq.ride_id === 501 && rq.kind === 'keys' && rq.note === 'Two keys on a blue ring', JSON.stringify(rq));
      t(tag + 'sent: the green Sent to Tesfaye note and Messages button', (await TX(p, '.r10-oh')) === X('Sent to Tesfaye', 'ለTesfaye ተልኳል') && (await V(p, '[data-a="msgs"]')));
      await p.click('[data-a="msgs"]'); await p.waitForTimeout(300);
      t(tag + 'sent: Open Messages closes the screen and calls the old Messages screen', !(await shown(p)) && (await p.evaluate(() => window.__ml)) === 1);
      t(tag + 'no page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close(); }
    { const M = { want: 500 }; const { ctx, p } = await mk(M);
      t(tag + 'want: a trip asked for by number is the one picked', (await TX(p, '.r10-t2')) === 'Abel · 3-A 11111', await TX(p, '.r10-t2'));
      await p.click('[data-a="pick"]'); await p.waitForTimeout(200);
      t(tag + 'change: a list of the two finished trips', (await p.evaluate(() => document.querySelectorAll('.r10-pk').length)) === 2);
      await p.click('.r10-pk:not(.on)'); await p.waitForTimeout(200);
      t(tag + 'change: picking a trip goes back to the form with that trip', (await TX(p, '.r10-t2')) === 'Tesfaye · 3-B 45218' && await V(p, '.r10-btn'));
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
      t(tag + 'close: Escape closes', !(await shown(p)));
      await ctx.close(); }
    { const M = { lost: { status: 409, body: { success: false, message: 'x', reason: 'already_sent' } } }; const { ctx, p } = await mk(M);
      await p.click('.r10-btn'); await p.waitForTimeout(400);
      t(tag + 'refused: already sent reads in plain words and the form stays', (await TX(p, '.r10-err')) === X('You already told your driver about this trip. Open Messages to read the answer.', 'ስለዚህ ጉዞ ለሹፌርዎ ቀደም ብለው ነግረዋል። መልሱን ለማንበብ መልዕክቶችን ይክፈቱ።') && await V(p, '.r10-btn'), await TX(p, '.r10-err'));
      await ctx.close(); }
    { const M = { lost: { status: 500, body: { success: false } } }; const { ctx, p } = await mk(M);
      await p.fill('#r10-note', 'keep me'); await p.click('.r10-btn'); await p.waitForTimeout(400);
      t(tag + 'refused: a server error says Could not send and keeps what was typed', (await TX(p, '.r10-err')) === X('Could not send. Try again.', 'መላክ አልተቻለም። እንደገና ይሞክሩ።') && (await p.inputValue('#r10-note')) === 'keep me');
      await ctx.close(); }
    { const M = { hold: 800 }; const { ctx, p } = await mk(M);
      await p.click('.r10-btn'); await p.click('.r10-btn', { force: true }).catch(() => {}); await p.waitForTimeout(1500);
      t(tag + 'double tap: only one request is sent', M.reqs.filter(x => x.action === 'ride_lost_item').length === 1, M.reqs.length);
      await ctx.close(); }
    { const M = { trips: [] }; const { ctx, p } = await mk(M);
      t(tag + 'empty: no finished trip in 7 days says so, no Send button', (await TX(p, '.r10-note')) === X('No finished trip in the last 7 days. For an older trip, please write to support.', 'ባለፉት 7 ቀናት ውስጥ የተጠናቀቀ ጉዞ የለም። ለቆየ ጉዞ ለድጋፍ ይጻፉ።') && !(await V(p, '.r10-btn')));
      await ctx.close(); }
    { const M = { histErr: true }; const { ctx, p } = await mk(M);
      t(tag + 'error: could not load, with Try again', (await TX(p, '.r10-err')) === X('Could not load your trips.', 'ጉዞዎችዎን መጫን አልተቻለም።') && (await V(p, '[data-a="retry"]')));
      M.histErr = false; await p.click('[data-a="retry"]'); await p.waitForTimeout(600);
      t(tag + 'error: Try again loads the form', await V(p, '.r10-btn'));
      await ctx.close(); }
    { const M = { open: false }; const { ctx, p } = await mk(M);
      await ctx.setOffline(true); await p.evaluate(() => window.etelOpenLostItem()); await p.waitForTimeout(500);
      t(tag + 'offline: a connection note with Try again', (await V(p, '.r10-err')) && (await V(p, '[data-a="retry"]')));
      await p.click('.r10-back'); await p.waitForTimeout(200);
      t(tag + 'close: the back button closes it', !(await shown(p)));
      await ctx.close(); }
    { const M = { open: false }; const { ctx, p, errs } = await mk(M);
      t(tag + 'none: nothing of R10 shows until it is opened', !(await shown(p)) && !(await V(p, '#r10')));
      await p.evaluate(() => openMyProfile()); await p.waitForTimeout(900);
      await p.evaluate(() => document.querySelector('[data-r9="help"]').click()); await p.waitForTimeout(300);
      t(tag + 'menu: Help and support opens Lost item, Report a problem, Contact support', (await p.evaluate(() => [...document.querySelectorAll('.r9-sub .r9-rl')].map(e => e.textContent).join('|'))) === X('Lost item|Report a problem|Contact support', 'የጠፋ ነገር|ችግር ያሳውቁ|ድጋፍን ያነጋግሩ'));
      t(tag + 'menu: Help sub line mentions Lost item', (await TX(p, '[data-r9="help"] .r9-rs')) === X('Lost item, report a problem', 'የጠፋ ነገር፣ ችግር ያሳውቁ'));
      await p.evaluate(() => document.querySelector('[data-r9="h-lost"]').click()); await p.waitForTimeout(700);
      t(tag + 'menu: Lost item closes the menu and opens this screen', (await shown(p)) && !(await p.evaluate(() => document.documentElement.getAttribute('data-r9'))) && await V(p, '.r10-btn'));
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
      await p.evaluate(() => { window.__is = 0; window.showRideIssues = function () { window.__is++; }; openMyProfile(); }); await p.waitForTimeout(900);
      await p.evaluate(() => document.querySelector('[data-r9="help"]').click()); await p.waitForTimeout(300);
      await p.evaluate(() => document.querySelector('[data-r9="h-prob"]').click()); await p.waitForTimeout(400);
      t(tag + 'menu: Report a problem calls the old problem sheet', (await p.evaluate(() => window.__is)) === 1);
      t(tag + 'no page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close(); }
    { const M = { open: false, receipt: { receipt_no: 'ETEL-R000501', ride_id: 501, rider: 'Dawit K', completed_at: ago(1), pickup: 'Tecno Campus', dropoff: 'Haile Resort', distance_km: 3.2, driver: 'Tesfaye Mulu', vehicle: 'Blue bajaj', plate: '3-B 45218', payment: 'cash', lines: [{ label: 'Base fare', etb: 100 }], total: 100, currency: 'ETB', note: null, tip: { etb: 20, status: 'pending' } } };
      const { ctx, p, errs } = await mk(M);
      await p.evaluate(() => window.EtelReceipt.open(501)); await p.waitForTimeout(900);
      const rc = await p.evaluate(() => { const h = [...document.body.children].filter(e => e.shadowRoot && e.shadowRoot.getElementById('body'))[0]; if (!h) return null; const s = h.shadowRoot; return { t: s.getElementById('body').textContent.replace(/\s+/g, ' '), lost: !!s.getElementById('lost') }; });
      t(tag + 'receipt: a tip row under the total, marked as waiting and not part of the total', !!rc && rc.t.includes(X('Tip for the driver (waiting for Etel to confirm)', 'ለሹፌሩ ቲፕ (ኢቴል እስኪያረጋግጥ በመጠበቅ ላይ)')) && rc.t.includes('20.00') && rc.t.includes(X('Not part of the total above', 'ከላይ ባለው ጠቅላላ ውስጥ አይካተትም')), rc && rc.t);
      t(tag + 'receipt: the total stays 100.00 and an I lost something button shows', !!rc && rc.t.includes('100.00') && rc.lost);
      await p.evaluate(() => { const h = [...document.body.children].filter(e => e.shadowRoot && e.shadowRoot.getElementById('lost'))[0]; h.shadowRoot.getElementById('lost').click(); }); await p.waitForTimeout(700);
      t(tag + 'receipt: I lost something opens this screen for that trip', (await shown(p)) && (await TX(p, '.r10-t2')) === 'Tesfaye · 3-B 45218');
      M.receipt.tip = { etb: 20, status: 'approved' }; M.receipt.lines = [];
      await p.keyboard.press('Escape');
      await p.evaluate(() => window.EtelReceipt.open(501)); await p.waitForTimeout(900);
      const rc2 = await p.evaluate(() => { const h = [...document.body.children].filter(e => e.shadowRoot && e.shadowRoot.getElementById('body'))[0]; return h.shadowRoot.getElementById('body').textContent.replace(/\s+/g, ' '); });
      t(tag + 'receipt: a confirmed tip reads sent to the driver', rc2.includes(X('(sent to the driver)', '(ለሹፌሩ ተልኳል)')), rc2);
      M.receipt.tip = null;
      await p.evaluate(() => window.EtelReceipt.open(501)); await p.waitForTimeout(900);
      const rc3 = await p.evaluate(() => { const h = [...document.body.children].filter(e => e.shadowRoot && e.shadowRoot.getElementById('body'))[0]; return h.shadowRoot.getElementById('body').textContent.replace(/\s+/g, ' '); });
      t(tag + 'receipt: no tip means no tip row', !rc3.includes(X('Tip for the driver', 'ለሹፌሩ ቲፕ')), rc3);
      t(tag + 'no page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close(); }
  }
  await b0.close(); srv.close();
  if (fails.length) { console.log('ui_ride_r10: ' + pass + ' checks passed, ' + fails.length + ' FAILED:'); fails.slice(0, 40).forEach(f => console.log('  ' + f.slice(0, 300))); process.exit(1); }
  console.log('ui_ride_r10: ' + pass + ' checks passed');
})();
