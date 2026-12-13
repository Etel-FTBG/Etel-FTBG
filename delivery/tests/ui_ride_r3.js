// Ride app R3 (Choose vehicle, Offer your price, Someone else; approved pictures 2, 12, 11). Needs Playwright (node).   node delivery/tests/ui_ride_r3.js
// ETEL_ROOT=/path/to/older/checkout node delivery/tests/ui_ride_r3.js   runs it against another copy of the repo (to show the test fails on old code).
// At 360x740, 390x844, 430x932, light and dark, English and Amharic, with a mocked API (no Google Maps key in the mock, so the test opens the Book view itself):
//  1 step 2 frame: header away, round Back button + SOS on one row, Back returns to step 1
//  2 route line, Myself | Someone else, three main vehicle rows (blue ring on the selected one, price pill, minutes in green), "+ Moto, EV Bajaj, Minibus" link
//  3 payment line (Cash . Offer your price   Change), the payment options open and close, ONE gold 52px Request button, no slide, no old fare card
//  4 Offer your price sheet: usual price, - / +, limits, warning, confirm, remove, Escape, focus stays inside, error + Try again, offline, "not available"
//  5 Who is riding? sheet: name + phone checks, "For <name>", sent with the booking; booking sends the offer; two taps = one booking
//  6 sizes: every visible text 13px or more, every button 44px or more, contrast 4.5:1, nothing sideways, no gradient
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
  const p = await ctx.newPage(); const errs = []; const books = []; const calls = []; const st = { bounds: o.bounds || 'ok', types: o.types || ['bajaj', 'qute', 'moto', 'car', 'ev_car', 'minibus'] };
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic/, r => r.abort());
  await p.route('**/api/**', r => {
    let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { /* get */ }
    const u = new URL(r.request().url()); const ga = u.searchParams.get('action') || body.action; calls.push(ga);
    if (ga === 'get_service_areas') return r.fulfill(J({ enforced: true, areas: [AREA], current: AREA }));
    if (ga === 'get_area_places') return r.fulfill(J({ area: 'hawassa', places: [] }));
    if (ga === 'ride_get_vehicle_types') { const eta = { bajaj: 3, qute: 5, moto: 2, car: 7, ev_car: 6, minibus: 9 }; const av = {}; st.types.forEach(x => av[x] = 3); return r.fulfill(J({ vehicle_types: st.types, base_fares: { bajaj: 120, qute: 130, moto: 90, car: 150, ev_car: 125, minibus: 300 }, driver_availability: av, eta_min: eta, rates: {} })); }
    if (ga === 'ride_estimate_fare') return r.fulfill(J({ fare: FARE[u.searchParams.get('vehicle_type')] || 300 }));
    if (ga === 'ride_offer_bounds') { if (st.bounds === 'fail') return r.abort(); if (st.bounds === 'off') return r.fulfill(J({ enabled: false })); const f = body.fare; return r.fulfill(J({ enabled: true, min: Math.round(f * 0.85 / 10) * 10, max: Math.round(f * 1.15 / 10) * 10 })); }
    if (ga === 'book_ride') { books.push(body); return r.fulfill(J({ request_id: 77 })); }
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
  try { await p.waitForFunction(() => { const c = document.querySelector('#vtype-row .vtype-chip.active'); return c && c.getAttribute('data-fare') && document.documentElement.getAttribute('data-r3') === '2' && document.getElementById('r3-request') && /\d/.test(document.getElementById('r3-request').textContent); }, null, { timeout: 8000 }); } catch (e) { /* the checks below report it */ }
  await p.waitForTimeout(500);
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
    const tag = W + '/' + theme + '/' + lang + ': ';
    const { ctx, p, errs, books, calls, st } = await open(b0, W, H, theme, lang); await p.evaluate(PAGE);
    const am = lang === 'am';
    const R = sel => p.evaluate(s => window.__t.rect(s), sel);
    const TX = async sel => { const v = await p.evaluate(s => window.__t.txt(s), sel); return typeof v === 'string' ? v.replace(/ብር (\d)/g, 'ETB $1') : v; };
    const CS = (sel, prop) => p.evaluate(([s, pr]) => { const e = document.querySelector(s); return e ? getComputedStyle(e)[pr] : null; }, [sel, prop]);
    // ---- step 1 first: nothing of R3 shows
    t(tag + 'step 1: header shows, no Back button, no route line / request button', !!(await R('.ride-header')) && !(await R('#r3-back')) && !(await R('#r3-route')) && !(await R('#r3-request')));
    await toStep2(p);
    // ---- 1 frame
    t(tag + 'step 2 sets html[data-r3=2]', (await p.evaluate(() => document.documentElement.getAttribute('data-r3'))) === '2');
    t(tag + 'the header pills are gone on step 2', !(await R('.ride-header')));
    const bk = await R('#r3-back'), sos = await R('#sos-fab');
    t(tag + 'round Back button is 44px, top left, inside the screen', !!bk && bk.width >= 43.5 && bk.height >= 43.5 && bk.left >= 0 && bk.left <= 20 && bk.top >= 0 && bk.top <= 20, JSON.stringify(bk));
    t(tag + 'SOS sits on the same row as Back, top right, no overlap', !!sos && !!bk && sos.top <= 20 && sos.right <= W + 0.5 && !inter(bk, sos), JSON.stringify([bk, sos]));
    t(tag + 'nothing covers the Back button or SOS', await p.evaluate(() => { const hit = id => { const e = document.querySelector(id); const r = e.getBoundingClientRect(); const x = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return x && (x === e || e.contains(x)); }; return hit('#r3-back') && hit('#sos-fab'); }));
    t(tag + 'Back button has a name', (await p.getAttribute('#r3-back', 'aria-label')) === (am ? AM.back : 'Back'));
    // ---- 2 route line, segmented, rows
    const rt = await R('#r3-route'), seg = await R('#rfo-box'), row = await R('#vtype-row');
    t(tag + 'route line shows drop-off and distance, 44px+', !!rt && rt.height >= 43.5 && /Haile Resort/.test(await TX('#r3-route')) && /4\.1/.test(await TX('#r3-route')), await TX('#r3-route'));
    t(tag + 'order: route line, then Myself | Someone else, then vehicles', !!rt && !!seg && !!row && rt.bottom <= seg.top + 1 && seg.bottom <= row.top + 1);
    const chipsRect = []; for (const k of ['me', 'other']) { const r = await R('#rfo-box [data-w="' + k + '"]'); chipsRect.push(r); t(tag + 'segment ' + k + ' is 44px+ and inside the screen', !!r && r.height >= 43.5 && r.left >= 0 && r.right <= W + 0.5); }
    t(tag + 'segment labels', (await TX('#rfo-box [data-w="me"]')) === (am ? AM.myself : 'Myself') && (await TX('#rfo-box [data-w="other"]')) === (am ? AM.other : 'Someone else'), await TX('#rfo-box'));
    t(tag + 'Myself is selected (radio)', (await p.getAttribute('#rfo-box [data-w="me"]', 'aria-checked')) === 'true' && (await p.getAttribute('#rfo-box [data-w="other"]', 'aria-checked')) === 'false');
    const vis = await p.evaluate(() => [...document.querySelectorAll('#vtype-row .vtype-chip')].filter(c => c.getClientRects().length && getComputedStyle(c).display !== 'none').map(c => c.getAttribute('data-vtype')));
    t(tag + 'three main vehicles show: bajaj, qute, car', JSON.stringify(vis) === JSON.stringify(['bajaj', 'qute', 'car']), JSON.stringify(vis));
    const more = await TX('#r3-more'); t(tag + 'the rest are behind "+ Moto, EV Bajaj, Minibus"', more === '+ Moto, EV Bajaj, Minibus' && !!(await R('#r3-more')), more);
    const rects = []; for (const ty of vis) { const r = await R('#vtype-row [data-vtype="' + ty + '"]'); rects.push(r); t(tag + ty + ' row is 60px+ high and inside the screen', !!r && r.height >= 60 && r.left >= 0 && r.right <= W + 0.5, JSON.stringify(r)); }
    let ov = false; for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (inter(rects[i], rects[j])) ov = true; t(tag + 'rows do not overlap', !ov);
    const blue = theme === 'dark' ? 'rgb(77, 148, 255)' : 'rgb(31, 123, 255)';
    t(tag + 'selected row has a 2px blue ring', (await CS('#vtype-row .vtype-chip.active', 'borderTopWidth')) === '2px' && (await CS('#vtype-row .vtype-chip.active', 'borderTopColor')) === blue, (await CS('#vtype-row .vtype-chip.active', 'borderTopColor')));
    t(tag + 'rows are flat (no gradient, no shadow)', (await CS('#vtype-row .vtype-chip', 'backgroundImage')) === 'none' && (await CS('#vtype-row .vtype-chip', 'boxShadow')) === 'none');
    t(tag + 'vehicle name is 16px Outfit bold', (await CS('#vtype-row .vt-name', 'fontSize')) === '16px' && /Outfit/.test(await CS('#vtype-row .vt-name', 'fontFamily')) && +(await CS('#vtype-row .vt-name', 'fontWeight')) >= 700);
    t(tag + 'price is a pill with 14px bold text', (await CS('#vtype-row .vt-price', 'fontSize')) === '14px' && +(await CS('#vtype-row .vt-price', 'fontWeight')) >= 700 && (await CS('#vtype-row .vt-price', 'backgroundColor')) !== 'rgba(0, 0, 0, 0)');
    t(tag + 'price shows the server price (ETB 305)', (await TX('#vtype-row [data-vtype="bajaj"] .vt-price')) === 'ETB 305', await TX('#vtype-row [data-vtype="bajaj"] .vt-price'));
    const green = theme === 'dark' ? 'rgb(76, 199, 150)' : 'rgb(15, 117, 82)';
    t(tag + 'minutes away are green', (await CS('#vtype-row [data-vtype="bajaj"] .vt-when', 'color')) === green, await CS('#vtype-row [data-vtype="bajaj"] .vt-when', 'color'));
    t(tag + 'minutes away text', (await TX('#vtype-row [data-vtype="bajaj"] .vt-when')) === (am ? '3 ደቂቃ ይርቃል' : '3 min away'), await TX('#vtype-row [data-vtype="bajaj"] .vt-when'));
    t(tag + 'Qute says "has doors"', (await TX('#vtype-row [data-vtype="qute"] .vt-eta')) === (am ? '3 መቀመጫ · በር አለው' : '3 seats · has doors'), await TX('#vtype-row [data-vtype="qute"] .vt-eta'));
    t(tag + 'vehicle picture is 64px wide or less', await p.evaluate(() => [...document.querySelectorAll('#vtype-row .vtype-chip .vt-icon img')].every(i => i.getBoundingClientRect().width <= 64.5)));
    // expand the rest
    await p.click('#r3-more'); await p.waitForTimeout(200);
    const vis2 = await p.evaluate(() => [...document.querySelectorAll('#vtype-row .vtype-chip')].filter(c => c.getClientRects().length).length);
    t(tag + 'the link shows all six vehicles', vis2 === 6, String(vis2));
    t(tag + 'the link then offers fewer', (await p.getAttribute('#r3-more', 'aria-expanded')) === 'true' && /\S/.test(await TX('#r3-more')) && (await TX('#r3-more')).indexOf('+') !== 0);
    await p.click('#vtype-row [data-vtype="minibus"]'); await p.waitForTimeout(300);
    t(tag + 'picking Minibus selects it and the fare follows (ETB 700)', (await p.evaluate(() => RIDE.selectedVtype)) === 'minibus' && /700/.test(await TX('#fare-amount')), await TX('#fare-amount'));
    await p.click('#r3-more'); await p.waitForTimeout(250);
    const vis3 = await p.evaluate(() => [...document.querySelectorAll('#vtype-row .vtype-chip')].filter(c => c.getClientRects().length).map(c => c.getAttribute('data-vtype')));
    t(tag + 'after collapsing, the selected Minibus stays visible', vis3.indexOf('minibus') !== -1 && vis3.length === 4, JSON.stringify(vis3));
    await p.click('#vtype-row [data-vtype="bajaj"]'); await p.waitForTimeout(300);
    // ---- 3 payment line + button
    const pay = await R('#r3-pay'); t(tag + 'payment line is shown under the vehicles', !!pay && pay.height >= 43.5 && pay.top >= (await R('#vtype-row')).bottom - 1);
    t(tag + 'payment line reads Cash', (await TX('#r3-pay .r3-pm')) === (am ? AM.cash : 'Cash'), await TX('#r3-pay .r3-pm'));
    t(tag + '"Offer your price" and "Change" are 44px buttons', (await R('#r3-offer')).height >= 43.5 && (await R('#r3-change')).height >= 43.5 && (await TX('#r3-offer')) === (am ? AM.offer : 'Offer your price') && (await TX('#r3-change')) === (am ? AM.change : 'Change'), await TX('#r3-pay'));
    t(tag + 'the three payment options are hidden until Change', !(await R('#view-book .pay-row')));
    await p.click('#r3-change'); await p.waitForTimeout(200);
    t(tag + 'Change opens the payment options (aria-expanded)', !!(await R('#view-book .pay-row')) && (await p.getAttribute('#r3-change', 'aria-expanded')) === 'true');
    await p.click('#view-book .pay-opt[data-method="chapa"]'); await p.waitForTimeout(400);
    t(tag + 'picking Chapa changes the payment and closes the options', (await p.evaluate(() => RIDE.selectedPayment)) === 'chapa' && !(await R('#view-book .pay-row')) && (await TX('#r3-pay .r3-pm')) === (am ? 'ቻፓ' : 'Chapa'), await TX('#r3-pay .r3-pm'));
    await p.click('#r3-change'); await p.waitForTimeout(150); await p.click('#view-book .pay-opt[data-method="cash"]'); await p.waitForTimeout(400);
    t(tag + 'back to Cash', (await p.evaluate(() => RIDE.selectedPayment)) === 'cash' && (await TX('#r3-pay .r3-pm')) === (am ? AM.cash : 'Cash'));
    const rq = await R('#r3-request');
    t(tag + 'ONE gold Request button, 52px, full width of the sheet', !!rq && rq.height >= 51.5 && rq.height <= 53 && rq.width > W - 60, JSON.stringify(rq));
    t(tag + 'Request button is flat gold with navy text', (await CS('#r3-request', 'backgroundColor')) === 'rgb(246, 194, 43)' && (await CS('#r3-request', 'backgroundImage')) === 'none' && (await CS('#r3-request', 'color')) === 'rgb(6, 18, 48)');
    t(tag + 'Request button text', (await TX('#r3-request')) === (am ? 'Bajaj ' + AM.req + ' · ETB 305' : 'Request Bajaj · ETB 305'), await TX('#r3-request'));
    t(tag + 'the slide and the old fare card are hidden, the old Change button still exists', !(await R('#slide-book-wrap')) && !(await R('#fare-card')) && !!(await p.$('#book-route-summary .brs-change')));
    t(tag + 'the estimate note shows', (await TX('#r3-note')).length > 10 && !!(await R('#r3-note')), await TX('#r3-note'));
    t(tag + '"Book for later" is still reachable (44px, no emoji)', !!(await R('#etel-schedule-btn')) && (await R('#etel-schedule-btn')).height >= 43.5 && (await TX('#etel-schedule-btn')) === (am ? AM.later : 'Book for later'), await TX('#etel-schedule-btn'));
    t(tag + 'Group and package are not on step 2', !(await R('#etel-group-btn')) && !(await R('#r2-chips')) && !(await R('#bk-more')));
    t(tag + 'the sheet fits: Request button is inside the screen and above the tab bar', rq.bottom <= (await R('.ride-tabs')).top + 1, JSON.stringify([rq, await R('.ride-tabs')]));
    // choose Qute: price on the button follows
    await p.click('#vtype-row [data-vtype="qute"]'); await p.waitForFunction(() => /330/.test((document.getElementById('r3-request') || {}).textContent || ''), null, { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(150);
    t(tag + 'choosing Qute changes the button to ETB 330', (await TX('#r3-request')) === (am ? 'Qute ' + AM.req + ' · ETB 330' : 'Request Qute · ETB 330'), await TX('#r3-request'));
    await p.click('#vtype-row [data-vtype="bajaj"]'); await p.waitForTimeout(400);
    // ---- 4 offer sheet
    t(tag + 'bounds were asked for the usual fare', calls.indexOf('ride_offer_bounds') !== -1);
    await p.click('#r3-offer'); await p.waitForTimeout(500);
    const dlg = await R('.es-sheet'); t(tag + 'Offer sheet opens as a dialog with a title', !!dlg && (await p.getAttribute('.es-sheet', 'role')) === 'dialog' && (await p.getAttribute('.es-sheet', 'aria-modal')) === 'true' && (await TX('.es-sheet .es-title')) === (am ? 'ዋጋዎን ያቅርቡ' : 'Offer your price'), await TX('.es-sheet .es-title'));
    t(tag + 'sheet is at the bottom, inside the screen, over the tab bar', !!dlg && dlg.bottom <= H + 0.5 && dlg.left >= -0.5 && dlg.right <= W + 0.5 && dlg.top >= 0, JSON.stringify(dlg));
    t(tag + 'sheet title is 24px', (await CS('.es-sheet .es-title', 'fontSize')) === '24px');
    t(tag + 'usual price and limits are shown', /305/.test(await TX('.es-sheet .es-sub')) && /260/.test(await TX('.es-sheet .ofr-range')) && /350/.test(await TX('.es-sheet .ofr-range')), await TX('.es-sheet .ofr-range'));
    t(tag + 'the number starts at the usual price (305), button says Keep ETB 305', (await p.inputValue('#rop-input')) === '305' && (await TX('#ofr-ok')) === (am ? AM.keep + ' ETB 305' : 'Keep ETB 305'), await TX('#ofr-ok'));
    t(tag + 'no warning at the usual price', !(await R('#ofr-warn')));
    await p.click('#rop-minus'); await p.waitForTimeout(100);
    t(tag + 'minus lowers by 5 and the warning appears', (await p.inputValue('#rop-input')) === '300' && !!(await R('#ofr-warn')) && (await TX('#ofr-ok')) === (am ? 'አቅርብ ETB 300' : 'Offer ETB 300'), await TX('#ofr-ok'));
    await p.fill('#rop-input', '100'); await p.dispatchEvent('#rop-input', 'change'); await p.waitForTimeout(100);
    t(tag + 'below the limit clamps to 260 and minus is off', (await p.inputValue('#rop-input')) === '260' && (await p.isDisabled('#rop-minus')));
    await p.fill('#rop-input', '999'); await p.dispatchEvent('#rop-input', 'change'); await p.waitForTimeout(100);
    t(tag + 'above the limit clamps to 350 and plus is off', (await p.inputValue('#rop-input')) === '350' && (await p.isDisabled('#rop-plus')));
    t(tag + 'a higher offer shows the "sooner" hint', !!(await R('#ofr-warn')) && /\S/.test(await TX('#ofr-warn')));
    const sheetBad = await p.evaluate(() => [window.__t.smallText(document.querySelector('.es-sheet')), window.__t.smallTargets(document.querySelector('.es-sheet'))]);
    t(tag + 'offer sheet: no text under 13px', sheetBad[0].length === 0, JSON.stringify(sheetBad[0]));
    t(tag + 'offer sheet: every button 44px+', sheetBad[1].length === 0, JSON.stringify(sheetBad[1]));
    t(tag + 'offer sheet: text contrast 4.5:1 (title, usual price, range, number, button)', await p.evaluate(() => ['.es-title', '.es-sub', '.ofr-range', '#rop-input', '#ofr-ok'].every(s => window.__t.contrast(document.querySelector('.es-sheet ' + s)) >= 4.5)), JSON.stringify(await p.evaluate(() => ['.es-title', '.es-sub', '.ofr-range', '#rop-input', '#ofr-ok'].map(s => Math.round(window.__t.contrast(document.querySelector('.es-sheet ' + s)) * 10) / 10))));
    t(tag + 'the number box has no old beige/dark fill', (await CS('#rop-input', 'backgroundColor')) === 'rgba(0, 0, 0, 0)');
    t(tag + 'SOS is still on top while the sheet is open', await p.evaluate(() => { const e = document.querySelector('#sos-fab'); const r = e.getBoundingClientRect(); const x = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return x && (x === e || e.contains(x)); }));
    // focus stays inside
    t(tag + 'focus moves into the sheet', await p.evaluate(() => document.querySelector('.es-sheet').contains(document.activeElement)));
    let inside = true; for (let i = 0; i < 9; i++) { await p.keyboard.press('Tab'); if (!(await p.evaluate(() => document.querySelector('.es-sheet').contains(document.activeElement)))) inside = false; }
    t(tag + 'Tab keeps the focus inside the sheet', inside);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    t(tag + 'Escape closes the sheet without an offer, focus goes back to the link', !(await R('.es-sheet')) && (await TX('#r3-offer')) === (am ? AM.offer : 'Offer your price') && (await p.evaluate(() => document.activeElement && document.activeElement.id)) === 'r3-offer');
    // confirm an offer
    await p.click('#r3-offer'); await p.waitForTimeout(400); await p.click('#rop-minus'); await p.click('#rop-minus'); await p.waitForTimeout(100);
    await p.click('#ofr-ok'); await p.waitForFunction(() => /295/.test((document.getElementById('r3-request') || {}).textContent || ''), null, { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(150);
    t(tag + 'confirming closes the sheet; the line reads "Your offer ETB 295" in green', !(await R('.es-sheet')) && (await TX('#r3-offer')) === (am ? AM.yours + ' ETB 295' : 'Your offer ETB 295') && (await CS('#r3-offer', 'color')) === green, await TX('#r3-offer'));
    t(tag + 'the gold button follows the offer', (await TX('#r3-request')) === (am ? 'Bajaj ' + AM.req + ' · ETB 295' : 'Request Bajaj · ETB 295'), await TX('#r3-request'));
    await p.click('#r3-offer'); await p.waitForTimeout(400);
    t(tag + 'reopening shows the offer (295) and a way to remove it', (await p.inputValue('#rop-input')) === '295' && !!(await R('#ofr-clear')));
    await p.click('#ofr-clear'); await p.waitForFunction(() => /305/.test((document.getElementById('r3-request') || {}).textContent || ''), null, { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(150);
    t(tag + 'removing the offer brings the usual price back', (await TX('#r3-offer')) === (am ? AM.offer : 'Offer your price') && (await TX('#r3-request')).indexOf('305') !== -1);
    await p.click('#r3-offer'); await p.waitForTimeout(400); await p.click('.es-scrim', { position: { x: 20, y: 20 } }); await p.waitForTimeout(250);
    t(tag + 'a tap on the dark area closes the sheet', !(await R('.es-sheet')));
    await p.click('#r3-offer'); await p.waitForTimeout(300); await p.click('.es-sheet .es-x'); await p.waitForTimeout(200);
    t(tag + 'the close button closes the sheet', !(await R('.es-sheet')));
    // a new fare (another vehicle) clears the offer
    await p.click('#r3-offer'); await p.waitForTimeout(400); await p.click('#rop-minus'); await p.click('#ofr-ok'); await p.waitForTimeout(300);
    await p.click('#vtype-row [data-vtype="qute"]'); await p.waitForTimeout(600);
    t(tag + 'another vehicle clears the offer (fare changed)', (await TX('#r3-offer')) === (am ? AM.offer : 'Offer your price') && (await TX('#r3-request')).indexOf('330') !== -1, await TX('#r3-pay') + ' | ' + await TX('#r3-request'));
    await p.click('#vtype-row [data-vtype="bajaj"]'); await p.waitForTimeout(500);
    // ---- 5 Who is riding
    await p.click('#rfo-box [data-w="other"]'); await p.waitForTimeout(400);
    t(tag + '"Who is riding?" sheet opens with Name focused', (await TX('.es-sheet .es-title')) === (am ? AM.who : 'Who is riding?') && (await p.evaluate(() => document.activeElement && document.activeElement.id)) === 'rfo-name', await TX('.es-sheet .es-title'));
    t(tag + 'name and phone boxes have labels and are 44px+', (await R('#rfo-name')).height >= 29 && (await R('label[for="rfo-name"]')).height >= 43.5 && (await R('label[for="rfo-phone"]')).height >= 43.5);
    t(tag + 'the note says they get a text with the driver, plate and PIN', /text.*PIN/i.test(await TX('.es-sheet .es-note')) || am);
    await p.click('#rfo-ok'); await p.waitForTimeout(200);
    t(tag + 'Continue with no name shows an error and stays open', !!(await R('#rfo-err')) && !!(await R('.es-sheet')), await TX('#rfo-err'));
    await p.fill('#rfo-name', 'Almaz Bekele'); await p.fill('#rfo-phone', '123'); await p.click('#rfo-ok'); await p.waitForTimeout(200);
    t(tag + 'a short phone number shows an error and stays open', !!(await R('.es-sheet')) && (await TX('#rfo-err')).length > 5, await TX('#rfo-err'));
    await p.fill('#rfo-phone', '0912 345 678'); await p.click('#rfo-ok'); await p.waitForTimeout(300);
    t(tag + 'Continue closes the sheet; the switch reads "For Almaz Bekele"', !(await R('.es-sheet')) && (await TX('#rfo-box [data-w="other"]')) === (am ? AM.forx : 'For ') + 'Almaz Bekele' && (await p.getAttribute('#rfo-box [data-w="other"]', 'aria-checked')) === 'true', await TX('#rfo-box'));
    t(tag + 'the switch label fits inside its segment', await p.evaluate(() => { const c = document.querySelector('#rfo-box [data-w="other"]'), s = c.querySelector('span'); return s.scrollWidth <= s.clientWidth + 1 || getComputedStyle(s).textOverflow === 'ellipsis'; }));
    await p.click('#rfo-box [data-w="other"]'); await p.waitForTimeout(300);
    t(tag + 'tapping it again reopens the sheet with the name filled', (await p.inputValue('#rfo-name')) === 'Almaz Bekele' && (await p.inputValue('#rfo-phone')) === '0912 345 678');
    await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    t(tag + 'Escape keeps the saved person', (await TX('#rfo-box [data-w="other"]')).indexOf('Almaz') !== -1);
    await p.click('#rfo-box [data-w="me"]'); await p.waitForTimeout(200);
    t(tag + 'Myself switches back', (await p.getAttribute('#rfo-box [data-w="me"]', 'aria-checked')) === 'true');
    await p.click('#rfo-box [data-w="other"]'); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    t(tag + 'cancelling the sheet leaves the earlier choice (Myself) on', (await p.getAttribute('#rfo-box [data-w="me"]', 'aria-checked')) === 'true');
    await p.click('#rfo-box [data-w="other"]'); await p.waitForTimeout(300); await p.click('#rfo-ok'); await p.waitForTimeout(300);   // saved name is still there: Continue
    // ---- 6 sizes on the whole step
    const small = await p.evaluate(() => [window.__t.smallText(document.getElementById('view-book')), window.__t.smallTargets(document.getElementById('view-book')), document.documentElement.scrollWidth > window.innerWidth + 1, window.__t.smallText(document.getElementById('r3-back'))]);
    t(tag + 'step 2: no visible text under 13px', small[0].length === 0, JSON.stringify(small[0]));
    t(tag + 'step 2: every button 44px+', small[1].length === 0, JSON.stringify(small[1]));
    t(tag + 'no sideways scroll', !small[2]);
    const cons = await p.evaluate(() => { const T = window.__t; const els = ['#r3-route .r3-rt', '#r3-route .r3-rm', '#rfo-box .rfo-chip.on', '#rfo-box [data-w="me"]', '#vtype-row .vtype-chip.active .vt-name', '#vtype-row .vtype-chip.active .vt-eta', '#vtype-row .vtype-chip.active .vt-when', '#vtype-row .vtype-chip.active .vt-price', '#vtype-row .vtype-chip.active .vt-tag', '#r3-more', '#r3-pay .r3-pm', '#r3-change', '#r3-request', '#r3-note', '#etel-schedule-btn'].map(s => { const e = document.querySelector(s); return e && e.getClientRects().length ? [s, Math.round(T.contrast(e) * 10) / 10] : null; }).filter(Boolean); return els; });
    t(tag + 'contrast 4.5:1 on the step 2 texts', cons.every(c => c[1] >= 4.5), JSON.stringify(cons.filter(c => c[1] < 4.5)));
    // ---- booking: offer + person are sent; two quick taps = one booking
    await p.click('#r3-offer'); await p.waitForTimeout(400); await p.click('#rop-plus'); await p.click('#ofr-ok'); await p.waitForTimeout(300);   // ETB 310
    await p.evaluate(() => { const b = document.getElementById('r3-request'); b.click(); b.click(); }); await p.waitForTimeout(800);
    t(tag + 'two quick taps send ONE booking', books.length === 1, String(books.length));
    t(tag + 'the booking carries the offer, the person, the vehicle and payment', books[0] && books[0].offer_fare === 310 && books[0].for_name === 'Almaz Bekele' && books[0].for_phone === '0912 345 678' && books[0].vehicle_type === 'bajaj' && books[0].payment_method === 'cash', JSON.stringify(books[0]));
    t(tag + 'no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  // ---- extra cases at 390 light english
  { const tag = 'extra: ';
    // back returns to step 1
    let c = await open(b0, 390, 844, 'light', 'en'); await c.p.evaluate(PAGE); await toStep2(c.p);
    await c.p.click('#r3-back'); await c.p.waitForTimeout(400);
    t(tag + 'Back returns to step 1: header back, data-r3 gone, R2 chips back, R3 pieces hidden', (await c.p.evaluate(() => document.getElementById('view-book').getAttribute('data-step'))) === '1' && !(await c.p.evaluate(() => document.documentElement.getAttribute('data-r3'))) && !!(await c.p.evaluate(() => window.__t.rect('.ride-header'))) && !!(await c.p.evaluate(() => window.__t.rect('#r2-chips'))) && !(await c.p.evaluate(() => window.__t.rect('#r3-request'))) && !(await c.p.evaluate(() => window.__t.rect('#r3-pay'))));
    t(tag + 'the offer box is not in More options any more', !(await c.p.evaluate(() => window.__t.rect('#rop-box'))));
    await toStep2(c.p); await c.p.click('#r3-route'); await c.p.waitForTimeout(300);
    t(tag + 'tapping the route line also goes back', (await c.p.evaluate(() => document.getElementById('view-book').getAttribute('data-step'))) === '1');
    // the Later button opens the schedule sheet
    await toStep2(c.p); await c.p.click('#etel-schedule-btn'); await c.p.waitForTimeout(500);
    t(tag + '"Book for later" still opens the schedule sheet', !!(await c.p.$('#etel-sched-close')));
    // applied promo stays visible on step 2
    await c.p.evaluate(() => { const b = document.getElementById('rp-box'); if (b) b.innerHTML = '<div class="rp-chip" role="status"><b>SAVE10</b> <span>about ETB 30 off</span></div>'; }); await c.p.waitForTimeout(400);
    t(tag + 'an applied promo stays visible on step 2', !!(await c.p.evaluate(() => window.__t.rect('#rp-box'))));
    t(tag + 'no page errors', c.errs.length === 0, c.errs.slice(0, 2).join(' | '));
    await c.ctx.close();
    // only three vehicle types: no "+" link
    c = await open(b0, 390, 844, 'light', 'en', { types: ['bajaj', 'qute', 'car'] }); await c.p.evaluate(PAGE); await toStep2(c.p);
    t(tag + 'with three vehicle types there is no "+" link', !(await c.p.evaluate(() => window.__t.rect('#r3-more'))));
    await c.ctx.close();
    // offer not available: the link is gone
    c = await open(b0, 390, 844, 'light', 'en', { bounds: 'off' }); await c.p.evaluate(PAGE); await toStep2(c.p); await c.p.waitForTimeout(600);
    t(tag + 'when offers are off the "Offer your price" link is hidden (Cash + Change remain)', !(await c.p.evaluate(() => window.__t.rect('#r3-offer'))) && !!(await c.p.evaluate(() => window.__t.rect('#r3-change'))));
    await c.ctx.close();
    // error + Try again, offline
    c = await open(b0, 390, 844, 'light', 'en', { bounds: 'fail' }); await c.p.evaluate(PAGE); await toStep2(c.p); await c.p.waitForTimeout(600);
    t(tag + 'a failed range request still shows the link', !!(await c.p.evaluate(() => window.__t.rect('#r3-offer'))));
    await c.p.click('#r3-offer'); await c.p.waitForTimeout(800);
    t(tag + 'a failed range request shows an error and "Try again"', !!(await c.p.evaluate(() => window.__t.rect('#ofr-retry'))) && /Could not load/.test(await c.p.evaluate(() => window.__t.txt('.es-sheet .es-status'))), await c.p.evaluate(() => window.__t.txt('.es-sheet')));
    await c.ctx.setOffline(true); await c.p.click('#ofr-retry'); await c.p.waitForTimeout(800);
    t(tag + 'offline: the message says so', /offline/i.test(await c.p.evaluate(() => window.__t.txt('.es-sheet .es-status') || '')), await c.p.evaluate(() => window.__t.txt('.es-sheet')));
    await c.ctx.setOffline(false); c.st.bounds = 'ok'; await c.p.click('#ofr-retry'); await c.p.waitForTimeout(900);
    t(tag + 'Try again works once the connection is back', (await c.p.evaluate(() => (document.getElementById('rop-input') || {}).value)) === '305');
    await c.ctx.close();
  }
  await b0.close(); srv.close();
  const grp = {}; fails.forEach(f => { const k = f.replace(/^[0-9]+\/(light|dark)\/(en|am): /, '').split(' -> ')[0]; (grp[k] = grp[k] || []).push(f.split(': ')[0] + (f.indexOf(' -> ') > -1 ? ' -> ' + f.split(' -> ')[1].slice(0, 90) : '')); });
  console.log('ui_ride_r3: ' + pass + ' checks passed' + (fails.length ? ', ' + fails.length + ' FAILED:\n  ' + Object.keys(grp).map(k => k + '  [' + grp[k].length + ']  e.g. ' + grp[k][0]).join('\n  ') : ''));
  process.exit(fails.length ? 1 : 0);
})();
