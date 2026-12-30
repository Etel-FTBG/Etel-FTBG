// Ride app R8 (Street Hail by driver code; approved picture 13). Needs Playwright (node).   node delivery/tests/ui_ride_r8.js
// ETEL_ROOT=/path/to/older/checkout node delivery/tests/ui_ride_r8.js   runs it against another copy of the repo (shows the test fails on old code).
// At 360x740, 390x844, 430x932, light and dark, English and Amharic, with a mocked API:
//  1 the flat screen like the picture: title, scan box, Driver code box, 2/5/10 km chips (5 picked, tap again = none = open meter), gold Link this trip; the old nodes are hidden
//  2 the link: bad code = message and no request; good code (typed small with a space) = ride_hail_link with the clean code, km and the phone position; the linked note, then the Active tab opens
//  3 every refusal reads in the rider's words (too far, driver offline, busy, own trip open, not found, too many wrong codes, no location, no connection) and the button says Try again
//  4 the camera: a QR with the sticker link links the trip; camera denied / no camera = a message, the stream is stopped on close and on Escape
//  5 the sticker link ?hail=CODE opens this screen with the code typed; the phone number / Etel Code line stays; a driver-made trip opens by itself; Book a ride instead keeps the open meter by km
//  6 sizes (13px text, 44px buttons, contrast 4.5:1, no sideways scroll), no emoji, no page errors; nothing of R8 outside Street Hail
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
const AREA = { id: 1, code: 'hawassa', name: 'Hawassa', name_am: 'ሀዋሳ', lat: 7.0621, lng: 38.4763, radius_km: 50 };
const J = d => ({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
const ENV = d => ({ status: d.status, contentType: 'application/json', body: JSON.stringify(d.body) });
async function open(b0, W, H, theme, lang, M) {
  M = M || {}; M.reqs = []; M.active = M.active || null;
  const ctx = await b0.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block', geolocation: M.noGeo ? undefined : { latitude: 7.0621, longitude: 38.4763 }, permissions: M.noGeo ? [] : ['geolocation'] });
  await ctx.addInitScript(([lg, th, o]) => {
    localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_ride_welcome_v1', '1'); localStorage.setItem('etel_token', 'tok'); localStorage.setItem('etel_theme', th);
    localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: 'customer', name: 'Dawit K', phone: '+251911000218' }));
    window.__tabs = []; window.__km = []; window.__stops = 0;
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
    if (ga === 'ride_hail_link') { M.reqs.push(body); if (M.hold) await new Promise(x => setTimeout(x, M.hold)); if (M.abort) return r.abort().catch(() => {}); return r.fulfill(ENV(M.link || { status: 200, body: { success: true, data: { ride_id: 501, driver_name: 'Tesfaye Mulatu', vehicle_plate: '3-B 45218', vehicle_type: 'bajaj', fare: 305, open_trip: 0 } } })).catch(() => {}); }
    return r.fulfill(J({}));
  });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/delivery/ride/index.html' + (M.q || ''), { waitUntil: 'load' }); await p.waitForTimeout(3000);
  await p.evaluate((th) => { document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  await p.evaluate(() => { const st = window.switchRideTab; window.switchRideTab = function (n) { window.__tabs.push(n); return st.apply(this, arguments); }; window.setManualKm = function (n) { window.__km.push(n); }; });
  if (!M.q) await p.evaluate(() => { if (typeof switchRideTab === 'function') switchRideTab('hail'); });
  await p.waitForTimeout(1000); if (M.q) await p.waitForTimeout(1500);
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
    const X = (en, a) => am ? a : en;   // text in the language under test
    const general = async (p, errs, k) => {
      const small = await p.evaluate(() => { const root = document.getElementById('r8'); return [window.__t.smallText(root), window.__t.smallTargets(root), document.documentElement.scrollWidth > window.innerWidth + 1]; });
      t(tag + k + ': no visible text under 13px', small[0].length === 0, JSON.stringify(small[0]));
      t(tag + k + ': every button 44px+', small[1].length === 0, JSON.stringify(small[1]));
      t(tag + k + ': no sideways scroll', !small[2]);
      t(tag + k + ': no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
    };
    const typeCode = async (p, v) => { await p.fill('#r8-code', v); };
    // ---- 1 the screen
    { const { ctx, p, errs } = await mk({});
      t(tag + 'screen: html[data-r8] is set and the new screen shows', (await p.evaluate(() => document.documentElement.getAttribute('data-r8'))) === '1' && await V(p, '#r8'));
      t(tag + 'screen: the old How it works / open meter / waiting nodes are hidden', !(await V(p, '#bykm-card')) && !(await V(p, '#hail-status')) && !(await V(p, '#view-hail > .arriving-header')));
      t(tag + 'screen: title and one line under it', (await TX(p, '.r8-h')) === X('Street Hail', 'የመንገድ ጥሪ') && (await TX(p, '.r8-sub')) === X('Met an ETEL driver on the street? Link the trip.', 'በመንገድ ላይ የኤቴል ሹፌር አገኙ? ጉዞውን ያገናኙ።'));
      t(tag + 'screen: the scan box has the camera icon, its title and sub line', (await V(p, '.r8-scan svg')) && (await TX(p, '.r8-scanh')) === X('Scan the driver code', 'የሹፌር ኮዱን ይቃኙ') && (await TX(p, '.r8-scans')) === X('On the sticker in the vehicle', 'በመኪናው ውስጥ ባለው ተለጣፊ ላይ'));
      t(tag + 'screen: the scan box has a dashed gold border', await p.evaluate(() => { const cs = getComputedStyle(document.querySelector('.r8-scan')); return cs.borderTopStyle === 'dashed' && cs.borderTopColor === (document.documentElement.getAttribute('data-etel-theme') === 'dark' ? 'rgb(246, 194, 43)' : 'rgb(184, 134, 11)'); }));
      t(tag + 'screen: "or", the Driver code box with its label and the e.g. 3B45 hint', (await TX(p, '.r8-or')) === X('or', 'ወይም') && (await TX(p, '.r8-fl')) === X('Driver code', 'የሹፌር ኮድ') && (await p.getAttribute('#r8-code', 'placeholder')) === X('e.g. 3B45', 'ለምሳሌ 3B45'));
      t(tag + 'screen: chips 2 / 5 / 10 km with 5 picked', (await p.evaluate(() => [...document.querySelectorAll('.r8-chip')].map(e => e.getAttribute('data-km') + (e.classList.contains('on') ? '*' : '')).join())) === '2,5*,10');
      t(tag + 'screen: the gold button says Link this trip', (await TX(p, '.r8-go')) === X('Link this trip', 'ይህን ጉዞ አገናኝ') && (await p.evaluate(() => getComputedStyle(document.querySelector('.r8-go')).backgroundColor)) === 'rgb(246, 194, 43)');
      t(tag + 'screen: the phone number and Etel Code line stays, with the rider phone', (await TX(p, '.r8-other')).indexOf('0911 000 218') >= 0 && (await TX(p, '.r8-other')).length > 60);
      t(tag + 'screen: the input uses Outfit and the page uses no emoji', await p.evaluate(() => /Outfit/.test(getComputedStyle(document.getElementById('r8-code')).fontFamily) && !/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(document.getElementById('r8').textContent)));
      const cn = await p.evaluate(() => { const T = window.__t; return ['.r8-h', '.r8-sub', '.r8-scanh', '.r8-scans', '.r8-or', '.r8-fl', '.r8-dist', '.r8-chip', '.r8-chip.on', '.r8-go', '.r8-other p', '.r8-book'].map(s => [s, T.contrast(document.querySelector(s))]); });
      t(tag + 'screen: contrast 4.5:1', cn.every(c => c[1] >= 4.5), JSON.stringify(cn.filter(c => c[1] < 4.5)));
      await general(p, errs, 'screen');
      // chips
      await p.click('.r8-chip[data-km="10"]'); t(tag + 'chips: a tap picks 10 km', (await p.evaluate(() => [...document.querySelectorAll('.r8-chip.on')].map(e => e.getAttribute('data-km')).join())) === '10' && (await p.getAttribute('.r8-chip[data-km="10"]', 'aria-checked')) === 'true');
      await p.click('.r8-chip[data-km="10"]'); t(tag + 'chips: a second tap clears it and says the meter counts the km', !(await V(p, '.r8-chip.on')) && (await V(p, '.r8-note')));
      await ctx.close(); }
    if (W === 390 && theme === 'light') {
      // ---- 2 the link
      { const M = {}; const { ctx, p, errs } = await mk(M);
        await p.click('.r8-go'); await p.waitForTimeout(300);
        t(tag + 'link: no code = a message and no request', (await V(p, '.r8-err')) && M.reqs.length === 0 && (await p.getAttribute('.r8-err', 'role')) === 'alert', await TX(p, '.r8-err'));
        await typeCode(p, 'q'); t(tag + 'link: typing clears the message', !(await V(p, '.r8-err')));
        await typeCode(p, 'ab12'); await p.click('.r8-go'); await p.waitForTimeout(300);
        t(tag + 'link: a letter that is not in the alphabet (1) = not a driver code', M.reqs.length === 0 && (await V(p, '.r8-err')));
        await typeCode(p, '3b 45'); t(tag + 'link: the box shows capital letters', (await p.inputValue('#r8-code')) === '3B 45');
        await p.click('.r8-go'); await p.waitForTimeout(500);
        const q = M.reqs[0] || {};
        t(tag + 'link: ride_hail_link is sent with the clean code, 5 km and the phone position', M.reqs.length === 1 && q.code === '3B45' && q.km === 5 && Math.abs(q.lat - 7.0621) < 0.01 && Math.abs(q.lng - 38.4763) < 0.01, JSON.stringify(q));
        t(tag + 'link: the linked note names the driver', (await V(p, '.r8-ok')) && (await TX(p, '.r8-okh')) === X('Linked with Tesfaye Mulatu', 'ከTesfaye Mulatu ጋር ተገናኝቷል'), await TX(p, '.r8-ok'));
        t(tag + 'link: the button cannot be tapped twice', await p.evaluate(() => document.querySelector('.r8-go').disabled));
        await p.waitForTimeout(1700); t(tag + 'link: then the Active tab opens', (await p.evaluate(() => window.__tabs.slice(-1)[0])) === 'active', await p.evaluate(() => window.__tabs.join()));
        t(tag + 'link: no page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close(); }
      { const M = {}; const { ctx, p } = await mk(M); await p.click('.r8-chip[data-km="5"]'); await typeCode(p, '7QK9'); await p.click('.r8-go'); await p.waitForTimeout(500);
        t(tag + 'link: no km picked = km 0 (open meter)', M.reqs.length === 1 && M.reqs[0].km === 0, JSON.stringify(M.reqs)); await ctx.close(); }
      { const M = { hold: 1500 }; const { ctx, p } = await mk(M); await typeCode(p, '7QK9'); await p.click('.r8-go'); await p.waitForTimeout(400);
        t(tag + 'link: while linking the button says Linking and is off', (await TX(p, '.r8-go')) === X('Linking…', 'በማገናኘት ላይ…') && await p.evaluate(() => document.querySelector('.r8-go').disabled && document.getElementById('r8-code').disabled)); await p.waitForTimeout(1800); await ctx.close(); }
      // ---- 3 refusals
      const REF = [['too_far', 409, 'You are too far from this driver. Link the trip when you are next to the vehicle.', 'ከሹፌሩ በጣም ርቀዋል። ከተሽከርካሪው አጠገብ ሲሆኑ ጉዞውን ያገናኙ።'], ['driver_offline', 409, 'This driver is not online right now. Ask the driver to go online, then try again.', 'ሹፌሩ አሁን መስመር ላይ የለም። ሹፌሩ መስመር ላይ እንዲገባ ይጠይቁና እንደገና ይሞክሩ።'],
        ['driver_busy', 409, 'This driver is on another trip. Try again when the trip ends.', 'ሹፌሩ በሌላ ጉዞ ላይ ነው። ጉዞው ሲያልቅ እንደገና ይሞክሩ።'], ['rider_busy', 409, 'You already have a trip open. Finish or cancel it first.', 'ክፍት ጉዞ አለዎት። መጀመሪያ ያጠናቅቁት ወይም ይሰርዙት።'],
        ['driver_blocked', 409, 'This driver cannot take a cash trip right now. Please ask another driver.', 'ይህ ሹፌር አሁን የጥሬ ገንዘብ ጉዞ መውሰድ አይችልም። ሌላ ሹፌር ይጠይቁ።'], ['', 404, 'Driver code not found. Check the sticker, or ask the driver to link you by your phone number.', 'የሹፌር ኮድ አልተገኘም። ተለጣፊውን ያረጋግጡ ወይም ሹፌሩ በስልክ ቁጥርዎ እንዲያገናኝዎ ይጠይቁ።'],
        ['', 429, 'Too many wrong codes. Try again in an hour, or ask the driver to link you by your phone number.', 'ብዙ የተሳሳቱ ኮዶች። ከአንድ ሰዓት በኋላ ይሞክሩ ወይም ሹፌሩ በስልክ ቁጥርዎ እንዲያገናኝዎ ይጠይቁ።'], ['need_location', 400, 'Turn on your location so we can see you are next to the driver.', 'ከሹፌሩ አጠገብ መሆንዎን ለማየት አካባቢዎን ያብሩ።']];
      for (const [why, st, en, a] of REF) {
        const M = { link: { status: st, body: { success: false, message: 'x', reason: why || undefined } } }; const { ctx, p, errs } = await mk(M); await typeCode(p, '7QK9'); await p.click('.r8-go'); await p.waitForTimeout(500);
        t(tag + 'refused ' + (why || st) + ': the rider reads it in their language and the button says Try again', (await TX(p, '.r8-err')) === X(en, a) && (await TX(p, '.r8-go')) === X('Try again', 'እንደገና ይሞክሩ') && !(await V(p, '.r8-ok')), await TX(p, '.r8-err'));
        t(tag + 'refused ' + (why || st) + ': the code stays typed so one tap tries again', (await p.inputValue('#r8-code')) === '7QK9' && !(await p.evaluate(() => document.querySelector('.r8-go').disabled)));
        if (why === 'too_far') await general(p, errs, 'refused');
        await ctx.close(); }
      { const M = { abort: true }; const { ctx, p } = await mk(M); await typeCode(p, '7QK9'); await p.click('.r8-go'); await p.waitForTimeout(500);
        t(tag + 'refused: no connection reads in the rider words', (await TX(p, '.r8-err')) === X('No connection. Check your internet and try again.', 'ግንኙነት የለም። ኢንተርኔትዎን ያረጋግጡና እንደገና ይሞክሩ።'), await TX(p, '.r8-err')); await ctx.close(); }
      { const M = { noGeo: true }; const { ctx, p } = await mk(M); await typeCode(p, '7QK9'); await p.evaluate(() => document.querySelector('.r8-go').click()); await p.waitForTimeout(1500);
        t(tag + 'refused: location off = the message and no request', M.reqs.length === 0 && (await TX(p, '.r8-err')) === X('Turn on your location so we can see you are next to the driver.', 'ከሹፌሩ አጠገብ መሆንዎን ለማየት አካባቢዎን ያብሩ።'), await TX(p, '.r8-err')); await ctx.close(); }
      { const M = {}; const { ctx, p } = await mk(M); await typeCode(p, '7QK9'); await ctx.setOffline(true); await p.click('.r8-go'); await p.waitForTimeout(400);
        t(tag + 'offline: a message and no request', M.reqs.length === 0 && (await V(p, '.r8-err')), await TX(p, '.r8-err')); await ctx.close(); }
      // ---- 4 the camera
      { const M = { cam: true }; const { ctx, p, errs } = await mk(M); await p.click('.r8-scan'); await p.waitForTimeout(1200);
        t(tag + 'camera: the camera window opens with a title, a video and a Close button', (await V(p, '.r8-sc')) && (await V(p, '.r8-vid')) && (await p.getAttribute('.r8-sc', 'role')) === 'dialog' && (await p.getAttribute('.r8-sc', 'aria-modal')) === 'true' && (await V(p, '.r8-scclose')));
        t(tag + 'camera: the Close (x) button has focus and is 44px', await p.evaluate(() => { const x = document.querySelector('.r8-x'); const r = x.getBoundingClientRect(); return document.activeElement === x && r.width >= 44 && r.height >= 44; }));
        await p.keyboard.press('Escape'); await p.waitForTimeout(300);
        t(tag + 'camera: Escape closes it and the camera is stopped', !(await V(p, '.r8-sc')) && (await p.evaluate(() => window.__stops)) >= 1, await p.evaluate(() => window.__stops));
        await p.evaluate(() => { window.__stops = 0; }); await p.click('.r8-scan'); await p.waitForTimeout(800); await p.click('.r8-scclose'); await p.waitForTimeout(300);
        t(tag + 'camera: the Close button stops the camera too', !(await V(p, '.r8-sc')) && (await p.evaluate(() => window.__stops)) >= 1);
        await p.evaluate(() => { window.__qr = 'https://ride.etel.et/?hail=7qk9'; }); await p.click('.r8-scan'); await p.waitForTimeout(1500);
        t(tag + 'camera: a scanned sticker link links the trip by itself with that code', M.reqs.length === 1 && M.reqs[0].code === '7QK9' && M.reqs[0].km === 5 && !(await V(p, '.r8-sc')), JSON.stringify(M.reqs));
        t(tag + 'camera: the camera is stopped after the scan and there are no errors', (await p.evaluate(() => window.__stops)) >= 2 && errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close(); }
      { const M = { cam: true }; const { ctx, p } = await mk(M); await p.evaluate(() => { window.__qr = 'hello world'; }); await p.click('.r8-scan'); await p.waitForTimeout(1200);
        t(tag + 'camera: a QR that is not a driver code is ignored (still scanning, no request)', M.reqs.length === 0 && (await V(p, '.r8-vid'))); await ctx.close(); }
      { const M = { camDenied: true }; const { ctx, p } = await mk(M); await p.click('.r8-scan'); await p.waitForTimeout(800);
        t(tag + 'camera: permission off = a message to type the code', (await TX(p, '.r8-scerr')) === X('Camera permission is off. Type the driver code instead.', 'የካሜራ ፈቃድ ጠፍቷል። የሹፌሩን ኮድ ይጻፉ።'), await TX(p, '.r8-sc')); await p.click('.r8-scclose'); await p.waitForTimeout(200);
        t(tag + 'camera: closing the message gives the screen back', !(await V(p, '.r8-sc')) && (await V(p, '#r8-code'))); await ctx.close(); }
      { const M = { noCam: true }; const { ctx, p } = await mk(M); await p.click('.r8-scan'); await p.waitForTimeout(500);
        t(tag + 'camera: a phone with no camera support = a message to type the code', (await TX(p, '.r8-scerr')) === X('The camera cannot scan here. Type the driver code instead.', 'ካሜራው እዚህ መቃኘት አይችልም። የሹፌሩን ኮድ ይጻፉ።'), await TX(p, '.r8-sc')); await ctx.close(); }
      // ---- 5 sticker link, kept features
      { const M = { q: '?hail=3b45' }; const { ctx, p, errs } = await mk(M);
        t(tag + 'sticker link: ?hail=3B45 opens Street Hail with the code typed', (await V(p, '#r8')) && (await p.inputValue('#r8-code')) === '3B45', await p.evaluate(() => (document.getElementById('r8-code') || {}).value + '|' + window.__tabs.join()));
        t(tag + 'sticker link: the address no longer carries the code, and it does not link by itself', !/hail=/.test(await p.evaluate(() => location.search)) && M.reqs.length === 0);
        t(tag + 'sticker link: no page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close(); }
      { const M = {}; const { ctx, p } = await mk(M); M.active = { id: 77, status: 'accepted', pickup_address: 'Street hail' }; await p.waitForTimeout(7000);
        t(tag + 'driver link: a trip the driver made by phone number or Etel Code opens by itself (the app own check)', (await V(p, '#view-active')) && !(await V(p, '#r8')) && !(await p.evaluate(() => document.documentElement.getAttribute('data-r8')))); await ctx.close(); }
      { const M = {}; const { ctx, p } = await mk(M); await p.click('.r8-chip[data-km="10"]'); await p.click('.r8-book'); await p.waitForTimeout(300);
        t(tag + 'book instead: the open meter km is set with the old function, then Book opens', (await p.evaluate(() => window.__km.join())) === '10' && (await p.evaluate(() => window.__tabs.slice(-1)[0])) === 'book' && await V(p, '#view-book')); await ctx.close(); }
      { const M = {}; const { ctx, p, errs } = await mk(M); await p.evaluate(() => switchRideTab('history')); await p.waitForTimeout(400);
        t(tag + 'none: nothing of R8 shows outside Street Hail', !(await p.evaluate(() => document.documentElement.getAttribute('data-r8'))) && !(await V(p, '#r8')));
        t(tag + 'none: no page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close(); }
    }
  }
  await b0.close(); srv.close();
  if (fails.length) { console.log('ui_ride_r8: ' + pass + ' checks passed, ' + fails.length + ' FAILED:'); fails.slice(0, 40).forEach(f => console.log('  ' + f.slice(0, 300))); process.exit(1); }
  console.log('ui_ride_r8: ' + pass + ' checks passed');
})();
