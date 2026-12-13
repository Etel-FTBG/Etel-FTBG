// Ride app R4 (No driver near you; approved picture 3). Needs Playwright (node).   node delivery/tests/ui_ride_r4.js
// ETEL_ROOT=/path/to/older/checkout node delivery/tests/ui_ride_r4.js   runs it against another copy of the repo (shows the test fails on old code).
// At 360x740, 390x844, 430x932, light and dark, English and Amharic, with a mocked API. When EVERY vehicle has no driver online:
//  1 a warm banner says so (no request the rider cannot get): no Request button, no estimate note, no pay line, no "Who rides"
//  2 the three vehicle rows stay (grey, "No driver now", prices stay so the rider can plan)
//  3 "Notify me when a driver is free" is the one gold 52px button (bell icon); "Book for later" is outlined under it; "Check again" asks the server again; a driver coming back restores the normal screen
//  3b Notify: no push on the phone / blocked / offline / server error say so and save nothing; OK saves ONE request with the pickup and language, shows "We will tell you" with Cancel; Cancel asks the server to forget it; a waiting request is restored on a new visit
//  4 only ONE vehicle without a driver = the normal screen; sizes (13px text, 44px buttons, contrast 4.5:1, no sideways scroll)
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
const AREA = { id: 1, code: 'hawassa', name: 'Hawassa', name_am: 'ሀዋሳ', lat: 7.0621, lng: 38.4763, radius_km: 50 };
const J = d => ({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
const FARE = { bajaj: 305, qute: 330, moto: 200, car: 436, ev_car: 320, minibus: 700 };
const AM = { cash: 'ጥሬ ገንዘብ', offer: 'ዋጋዎን ያቅርቡ', change: 'ቀይር', later: 'በኋላ ይዘዙ', req: 'ይዘዙ', myself: 'ለራሴ', other: 'ለሌላ ሰው', forx: 'ለ ', who: 'ማን ነው የሚጓዘው?', yours: 'የእርስዎ ቅናሽ', back: 'ተመለስ', go: 'ቀጥል', keep: 'ይቀጥሉ በ' };
const inter = (a, b) => a && b && !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5);

async function open(b0, W, H, theme, lang, o) {
  o = o || {};
  const ctx = await b0.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th, AR]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_ride_welcome_v1', '1'); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: 'customer', name: 'Dawit K', phone: '0911000218' })); localStorage.setItem('etel_theme', th); localStorage.setItem('ride_theme', th); localStorage.setItem('etel_area_list_v1', JSON.stringify({ t: Date.now(), enforced: true, areas: [AR] })); }, [lang, theme, AREA]);
  const p = await ctx.newPage(); const errs = []; const books = []; const calls = []; const st = { notifyBodies: [], waiting: !!o.waiting, notifyCode: 200, bounds: 'ok', types: ['bajaj', 'qute', 'moto', 'car', 'ev_car', 'minibus'], down: o.down || [] };
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic/, r => r.abort());
  await p.route('**/api/**', r => {
    let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { /* get */ }
    const u = new URL(r.request().url()); const ga = u.searchParams.get('action') || body.action; calls.push(ga);
    if (ga === 'get_service_areas') return r.fulfill(J({ enforced: true, areas: [AREA], current: AREA }));
    if (ga === 'get_area_places') return r.fulfill(J({ area: 'hawassa', places: [] }));
    if (ga === 'ride_get_vehicle_types') { const eta = { bajaj: 3, qute: 5, moto: 2, car: 7, ev_car: 6, minibus: 9 }; const av = {}; st.types.forEach(x => av[x] = (st.down === 'all' || st.down.indexOf(x) !== -1) ? 0 : 3); return r.fulfill(J({ vehicle_types: st.types, base_fares: { bajaj: 120, qute: 130, moto: 90, car: 150, ev_car: 125, minibus: 300 }, driver_availability: av, eta_min: eta, rates: {} })); }
    if (ga === 'ride_estimate_fare') return r.fulfill(J({ fare: FARE[u.searchParams.get('vehicle_type')] || 300 }));
    if (ga === 'ride_offer_bounds') { if (st.bounds === 'fail') return r.abort(); if (st.bounds === 'off') return r.fulfill(J({ enabled: false })); const f = body.fare; return r.fulfill(J({ enabled: true, min: Math.round(f * 0.85 / 10) * 10, max: Math.round(f * 1.15 / 10) * 10 })); }
    if (ga === 'book_ride') { books.push(body); return r.fulfill(J({ request_id: 77 })); }
    if (ga === 'ride_notify_me') { st.notifyBodies.push(body); if (st.notifyCode === 409) return r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ success: false, message: 'busy' }) }); st.waiting = true; return r.fulfill(J({ waiting: true, expires_at: '2030-01-01 10:00:00' })); }
    if (ga === 'ride_notify_cancel') { st.waiting = false; return r.fulfill(J({ waiting: false })); }
    if (ga === 'ride_notify_status') return r.fulfill(J({ waiting: !!st.waiting }));
    return r.fulfill(J({}));
  });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/delivery/ride/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3200);
  await p.evaluate((th) => { document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  await p.evaluate(() => { if (typeof switchRideTab === 'function') switchRideTab('book'); }); await p.waitForTimeout(600);   // test setup: the mock has no Google Maps key
  await p.evaluate(() => { RIDE.pickupLatLng = { lat: 7.0621, lng: 38.4763 }; RIDE.dropoffLatLng = { lat: 7.07, lng: 38.49 }; RIDE.lastRouteKm = 4.1; RIDE.lastRouteIsManual = false;
    document.getElementById('pickup-input').value = 'Hawassa University Tecno Campus'; document.getElementById('dropoff-input').value = 'Haile Resort';
    document.getElementById('fare-card').style.display = ''; document.getElementById('fare-amount').textContent = 'ETB 305.00'; document.getElementById('fare-dist').textContent = '4.1 km · 14 min'; });
  return { ctx, p, errs, books, calls, st };
}
async function toStep2(p) {
  await p.evaluate(() => { const b = document.getElementById('book-continue'); if (b) b.click(); });
  try { await p.waitForFunction(() => { return document.documentElement.getAttribute('data-r3') === '2' && document.querySelectorAll('#vtype-row .vtype-chip').length >= 3 && document.querySelector('#vtype-row .vtype-chip .vt-price'); }, null, { timeout: 8000 }); } catch (e) { /* the checks below report it */ }
  await p.waitForTimeout(900);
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
const EN4 = { nopush: 'This phone cannot get alerts here. Please use Book for later.', blocked: 'Notifications are blocked. Turn them on in your phone settings, then try again.', nfail: 'Could not save. Try again.', offline: 'You are offline. Connect and try again.', busy: 'You already have a trip.' };
const AM4 = { notify: 'ሾፌር ሲገኝ አሳውቁኝ', waitT: 'ሾፌር ሲገኝ እናሳውቆታለን', cancel: 'ሰርዝ', nopush: 'ይህ ስልክ እዚህ ማሳወቂያ መቀበል አይችልም። እባክዎ በኋላ ይዘዙን ይጠቀሙ።', blocked: 'ማሳወቂያዎች ታግደዋል። በስልክዎ ቅንብር ውስጥ ያብሩና እንደገና ይሞክሩ።', nfail: 'ማስቀመጥ አልተቻለም። እንደገና ይሞክሩ።', offline: 'ከመስመር ውጭ ነዎት። ከተገናኙ በኋላ እንደገና ይሞክሩ።', busy: 'አስቀድሞ ጉዞ አለዎት።', title: 'አሁን በአቅራቢያዎ ሾፌር የለም', again: 'እንደገና ይፈትሹ', later: 'በኋላ ይዘዙ', nodrv: 'አሁን ሾፌር የለም' };
(async () => {
  await new Promise(r => srv.listen(0, r)); const b0 = await chromium.launch();
  for (const [W, H] of [[360, 740], [390, 844], [430, 932]]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = W + '/' + theme + '/' + lang + ': '; const am = lang === 'am';
    const { ctx, p, errs, books, calls, st } = await open(b0, W, H, theme, lang, { down: 'all' }); await p.evaluate(PAGE);
    const R = sel => p.evaluate(s => window.__t.rect(s), sel);
    const TX = async sel => { const v = await p.evaluate(s => window.__t.txt(s), sel); return typeof v === 'string' ? v.replace(/ብር (\d)/g, 'ETB $1') : v; };
    const CS = (sel, prop) => p.evaluate(([s, pr]) => { const e = document.querySelector(s); return e ? getComputedStyle(e)[pr] : null; }, [sel, prop]);
    await toStep2(p);
    // ---- 1 the banner and what is gone
    t(tag + 'the no-driver state is on (html[data-r4])', (await p.evaluate(() => document.documentElement.getAttribute('data-r4'))) === 'none');
    const bn = await R('#r4-none');
    t(tag + 'the banner shows, with role=status and a line icon', !!bn && (await p.getAttribute('#r4-none', 'role')) === 'status' && (await p.evaluate(() => !!document.querySelector('#r4-none svg use[href*="etel-icons.svg#i-"]'))), JSON.stringify(bn));
    t(tag + 'the banner title says no driver near you', (await TX('#r4-none .r4-t')) === (am ? AM4.title : 'No driver near you right now'), await TX('#r4-none .r4-t'));
    t(tag + 'the banner has a second line that says what to do', ((await TX('#r4-none .r4-b')) || '').length > 20);
    t(tag + 'no Request button, no pay line, no Who rides, no "+ more"', !(await R('#r3-request')) && !(await R('#r3-note')) && !(await R('#r3-pay')) && !(await R('#rfo-box')) && !(await R('#r3-more')));
    // ---- 2 rows
    const rows = await p.evaluate(() => [...document.querySelectorAll('#vtype-row .vtype-chip')].filter(c => c.getClientRects().length && getComputedStyle(c).display !== 'none').map(c => ({ n: c.getAttribute('data-vtype'), op: getComputedStyle(c).opacity, pe: getComputedStyle(c).pointerEvents, when: (c.querySelector('.vt-when') || {}).textContent, price: (c.querySelector('.vt-price') || {}).textContent, grey: getComputedStyle(c.querySelector('.vt-icon')).filter })));
    t(tag + 'three vehicle rows stay', rows.length === 3 && rows.map(r => r.n).join() === 'bajaj,qute,car', JSON.stringify(rows.map(r => r.n)));
    t(tag + 'every row says no driver now', rows.every(r => (am ? AM4.nodrv : 'No driver now') === (r.when || '').trim()), JSON.stringify(rows.map(r => r.when)));
    t(tag + 'prices stay (ETB 305 / 330 / 436)', rows.map(r => String(r.price).replace(/ብር (\d)/, 'ETB $1')).join() === 'ETB 305,ETB 330,ETB 436', JSON.stringify(rows.map(r => r.price)));
    t(tag + 'rows are grey and cannot be tapped', rows.every(r => /grayscale/.test(r.grey) && r.pe === 'none' && parseFloat(r.op) < 1), JSON.stringify(rows));
    // ---- 3 the one main button
    await p.evaluate(() => { window.__sch = 0; document.addEventListener('click', ev => { if (ev.target.closest && ev.target.closest('#etel-schedule-btn')) { window.__sch++; ev.stopPropagation(); } }, true); });
    const nb = await R('#r4-notify'); const gold = await CS('#r4-notify', 'backgroundColor');
    t(tag + '"Notify me when a driver is free" shows, 52px, gold, label ok', !!nb && Math.round(nb.height) === 52 && /^rgb\(246, 194, 43\)$/.test(gold || '') && (await TX('#r4-notify')) === (am ? AM4.notify : 'Notify me when a driver is free'), JSON.stringify([nb && nb.height, gold, await TX('#r4-notify')]));
    t(tag + 'the notify button has a bell line icon', await p.evaluate(() => !!document.querySelector('#r4-notify svg use[href*="etel-icons.svg#i-bell"]')));
    const sb = await R('#etel-schedule-btn'); const sbg = await CS('#etel-schedule-btn', 'backgroundColor'); const sbd = await CS('#etel-schedule-btn', 'borderTopWidth');
    t(tag + '"Book for later" shows, 52px, outlined (not gold), under Notify, label ok', !!sb && Math.round(sb.height) === 52 && !/246, 194, 43/.test(sbg || '') && parseFloat(sbd) >= 1 && nb && sb.top >= nb.bottom - 1 && (await TX('#etel-schedule-btn')) === (am ? AM4.later : 'Book for later'), JSON.stringify([sb && sb.height, sbg, sbd, await TX('#etel-schedule-btn')]));
    await p.click('#etel-schedule-btn'); await p.waitForTimeout(300);
    t(tag + '"Book for later" is a real click on the schedule control', (await p.evaluate(() => window.__sch)) >= 1);
    // ---- 3b notify flow (the phone's push set-up is replaced by a stub; the real set-up needs a real phone)
    await p.evaluate(() => { window.EtelNotifyPush = { ensure: () => Promise.resolve(window.__pr || 'ok') }; });
    const NM = () => TX('#r4-nmsg');
    for (const [res, key] of [['unsupported', 'nopush'], ['blocked', 'blocked'], ['fail', 'nfail']]) {
      await p.evaluate(r => { window.__pr = r; }, res); await p.click('#r4-notify'); await p.waitForTimeout(400);
      t(tag + 'push ' + res + ': says so, saves nothing', (await NM()) === (am ? AM4[key] : EN4[key]) && st.notifyBodies.length === 0 && (await p.getAttribute('#r4-nmsg', 'role')) === 'status', await NM());
    }
    await p.evaluate(() => { Object.defineProperty(navigator, 'onLine', { get: () => false, configurable: true }); window.__pr = 'ok'; });
    await p.click('#r4-notify'); await p.waitForTimeout(300);
    t(tag + 'offline: says so, saves nothing', (await NM()) === (am ? AM4.offline : EN4.offline) && st.notifyBodies.length === 0, await NM());
    await p.evaluate(() => { delete navigator.onLine; });
    st.notifyCode = 409; await p.click('#r4-notify'); await p.waitForTimeout(500);
    t(tag + 'a rider who has a trip: says so, no waiting state', (await NM()) === (am ? AM4.busy : EN4.busy) && !(await R('#r4-wait')), await NM());
    st.notifyCode = 200; st.notifyBodies.length = 0; await p.click('#r4-notify'); await p.waitForFunction(() => { const w = document.getElementById('r4-wait'); return w && !w.hidden && w.getClientRects().length; }, null, { timeout: 4000 }).catch(() => {});
    t(tag + 'OK: ONE request saved with the pickup place and the language', st.notifyBodies.length === 1 && Math.abs(st.notifyBodies[0].pickup_lat - 7.0621) < 1e-6 && Math.abs(st.notifyBodies[0].pickup_lng - 38.4763) < 1e-6 && st.notifyBodies[0].lang === lang, JSON.stringify(st.notifyBodies));
    const wt = await R('#r4-wait');
    t(tag + '"We will tell you" shows with a check icon, a status role and a Cancel', !!wt && (await TX('#r4-wait .r4-t')) === (am ? AM4.waitT : 'We will tell you when a driver is free') && (await p.getAttribute('#r4-wait', 'role')) === 'status' && (await TX('#r4-cancel')) === (am ? AM4.cancel : 'Cancel') && (await p.evaluate(() => !!document.querySelector('#r4-wait svg use[href*="i-check"]'))), JSON.stringify(wt));
    t(tag + 'the gold button is gone while waiting; Book for later stays', !(await R('#r4-notify')) && !!(await R('#etel-schedule-btn')));
    t(tag + 'the waiting card is green text, readable (4.5:1) and Cancel is 44px', await p.evaluate(() => window.__t.contrast(document.querySelector('#r4-wait .r4-t')) >= 4.5 && window.__t.contrast(document.querySelector('#r4-wait .r4-b')) >= 4.5 && window.__t.contrast(document.getElementById('r4-cancel')) >= 4.5 && document.getElementById('r4-cancel').getBoundingClientRect().height >= 44));
    await p.click('#r4-cancel'); await p.waitForFunction(() => { const b = document.getElementById('r4-notify'); return b && !b.hidden && b.getClientRects().length; }, null, { timeout: 4000 }).catch(() => {});
    t(tag + 'Cancel: server told, the gold button is back', st.waiting === false && !!(await R('#r4-notify')) && !(await R('#r4-wait')) && calls.includes('ride_notify_cancel'));
    const both = await p.evaluate(() => [window.__t.rect('#etel-schedule-btn'), window.__t.rect('#r4-again')]); const ag = both[1];
    t(tag + '"Check again" shows, 44px+, below the main button', !!ag && ag.height >= 44 && ag.width >= 44 && both[0] && ag.top >= both[0].bottom - 1 && (await TX('#r4-again')) === (am ? AM4.again : 'Check again'), JSON.stringify(both));
    // ---- sizes
    const small = await p.evaluate(() => [window.__t.smallText(document.getElementById('view-book')), window.__t.smallTargets(document.getElementById('view-book')), document.documentElement.scrollWidth > window.innerWidth + 1]);
    t(tag + 'no visible text under 13px', small[0].length === 0, JSON.stringify(small[0]));
    t(tag + 'every button 44px+', small[1].length === 0, JSON.stringify(small[1]));
    t(tag + 'no sideways scroll', !small[2]);
    const cons = await p.evaluate(() => { const T = window.__t; return ['#r4-none .r4-t', '#r4-none .r4-b', '#r4-notify', '#etel-schedule-btn', '#r4-again', '#vtype-row .vtype-chip .vt-name', '#vtype-row .vtype-chip .vt-when', '#vtype-row .vtype-chip .vt-eta'].map(s => { const e = document.querySelector(s); return e && e.getClientRects().length ? [s, Math.round(T.contrast(e) * 100) / 100] : null; }).filter(Boolean); });
    t(tag + 'contrast 4.5:1 on the banner, the buttons and the rows', cons.length >= 6 && cons.every(c => c[1] >= 4.5), JSON.stringify(cons));
    // ---- "Check again" asks the server now and says what it found
    const STILL = am ? 'አሁንም በአቅራቢያዎ ሾፌር የለም።' : 'Still no driver near you.', BACK = am ? 'አሁን ሾፌር በመስመር ላይ አለ።' : 'A driver is online now.';
    let before = calls.filter(c => c === 'ride_get_vehicle_types').length;
    await p.evaluate(() => { const b = document.getElementById('r4-again'); if (b) b.click(); }); await p.waitForTimeout(1200);
    t(tag + '"Check again" asks the server', calls.filter(c => c === 'ride_get_vehicle_types').length > before);
    t(tag + 'still nobody: it says so, in a status line', (await TX('#r4-msg')).indexOf(STILL) === 0 && (await p.getAttribute('#r4-msg', 'role')) === 'status', await TX('#r4-msg'));
    t(tag + 'the screen keeps the no-driver state', (await p.evaluate(() => document.documentElement.getAttribute('data-r4'))) === 'none');
    st.down = [];
    await p.evaluate(() => { const b = document.getElementById('r4-again'); if (b) b.click(); }); await p.waitForTimeout(1200);
    t(tag + 'a driver is online: it says so', (await TX('#r4-msg')).indexOf(BACK) === 0 || !(await R('#r4-none')), await TX('#r4-msg'));
    if (W === 390 && theme === 'light') {
      await p.waitForFunction(() => !document.documentElement.getAttribute('data-r4') && document.getElementById('r3-request'), null, { timeout: 26000 }).catch(() => {});
      t(tag + 'the app redraws within 20 s: banner gone, Request button back, state off', !(await R('#r4-none')) && !!(await R('#r3-request')) && !(await R('#r4-again')) && !(await p.evaluate(() => document.documentElement.getAttribute('data-r4'))), await TX('#r3-request'));
    }
    t(tag + 'no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  // ---- extra cases at 390 light english
  { const tag = 'extra: ';
    let c = await open(b0, 390, 844, 'light', 'en', { down: ['bajaj'] }); await c.p.evaluate(PAGE); await toStep2(c.p);
    t(tag + 'only Bajaj without a driver = normal screen (no banner, Request button there)', !(await c.p.evaluate(() => window.__t.rect('#r4-none'))) && !!(await c.p.evaluate(() => window.__t.rect('#r3-request'))) && !(await c.p.evaluate(() => document.documentElement.getAttribute('data-r4'))));
    t(tag + 'the app moved the choice to a vehicle that has drivers (Qute)', (await c.p.evaluate(() => RIDE.selectedVtype)) === 'qute', await c.p.evaluate(() => RIDE.selectedVtype));
    t(tag + 'Bajaj row says No driver now', (await c.p.evaluate(() => window.__t.txt('#vtype-row [data-vtype="bajaj"] .vt-when'))) === 'No driver now');
    await c.ctx.close();
    c = await open(b0, 390, 844, 'light', 'en', { down: 'all' }); await c.p.evaluate(PAGE); await toStep2(c.p);
    await c.p.click('#r3-back'); await c.p.waitForTimeout(500);
    t(tag + 'Back from the no-driver state returns to step 1 with nothing of R4 left', (await c.p.evaluate(() => document.getElementById('view-book').getAttribute('data-step'))) === '1' && !(await c.p.evaluate(() => document.documentElement.getAttribute('data-r4'))) && !(await c.p.evaluate(() => window.__t.rect('#r4-none'))) && !(await c.p.evaluate(() => window.__t.rect('#r4-again'))));
    await c.p.evaluate(() => document.getElementById('book-continue').click()); await c.p.waitForTimeout(1500);
    t(tag + 'going forward again shows the no-driver state again', (await c.p.evaluate(() => document.documentElement.getAttribute('data-r4'))) === 'none');
    await c.ctx.close();
    // a request that is already waiting on the server is shown on a new visit
    c = await open(b0, 390, 844, 'light', 'en', { down: 'all', waiting: true }); await c.p.evaluate(PAGE); await toStep2(c.p);
    await c.p.waitForFunction(() => { const w = document.getElementById('r4-wait'); return w && !w.hidden && w.getClientRects().length; }, null, { timeout: 5000 }).catch(() => {});
    t(tag + 'a request already waiting is restored: "We will tell you" shows, no gold button', !!(await c.p.evaluate(() => window.__t.rect('#r4-wait'))) && !(await c.p.evaluate(() => window.__t.rect('#r4-notify'))));
    await c.ctx.close();
    // a server that does not answer: the normal screen, never a false "no driver"
    c = await open(b0, 390, 844, 'light', 'en', { down: [] }); c.st.types = []; await c.p.evaluate(PAGE); await toStep2(c.p).catch(() => {});
    t(tag + 'with no vehicle list at all there is no false "no driver" banner', !(await c.p.evaluate(() => window.__t.rect('#r4-none'))));
    await c.ctx.close();
  }
  await b0.close(); srv.close();
  if (fails.length) { const g = {}; fails.forEach(f => { const k = f.split(': ').slice(1).join(': ').split(' -> ')[0] || f; (g[k] = g[k] || []).push(f); }); console.log('ui_ride_r4: ' + pass + ' checks passed, ' + fails.length + ' FAILED:'); Object.keys(g).forEach(k => console.log('  ' + k + '  [' + g[k].length + ']  e.g. ' + g[k][0].slice(0, 260))); process.exit(1); }
  console.log('ui_ride_r4: ' + pass + ' checks passed');
})();
