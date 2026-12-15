// Ride app R5 (Finding your driver / Driver on the way / On the trip; approved pictures 6, 4, 7). Needs Playwright (node).   node delivery/tests/ui_ride_r5.js
// ETEL_ROOT=/path/to/older/checkout node delivery/tests/ui_ride_r5.js   runs it against another copy of the repo (shows the test fails on old code).
// At 360x740, 390x844, 430x932, light and dark, English and Amharic, with a mocked API (the page has no Google Maps key here, so the map is not tested):
//  1 searching: "Finding your Bajaj", time, progress, safety tip, route, payment chip, "Cancel, no fee" (calls the old cancel); the old clutter is hidden
//  2 driver on the way: "Tesfaye is about N min away", meet line, driver row (initials, name, rating, car, plate), the trip PIN in 4 boxes, Call / Message / Share trip
//    (each calls the same function the old button called), Cash chip, Cancel ride, Report a problem, Route so far
//  3 on the trip: "Arriving at H:MM" with a ~ estimate, Share trip / Safety / Message, an open trip shows the km so far, no PIN
//  4 no active ride = nothing of R5; sizes (13px text, 44px buttons, contrast 4.5:1, no sideways scroll), no emoji, no page errors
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
const EN = { find: 'Finding your Bajaj', tip: 'Safety tip', cancelNo: 'Cancel, no fee', cancel: 'Cancel ride', call: 'Call', msg: 'Message', share: 'Share trip', safety: 'Safety', pin: 'Trip PIN', issue: 'Report a problem', drop: 'Change drop-off', route: 'Route so far', ontrip: 'On the trip' };
const AMW = { find: 'ባጃጅ በመፈለግ ላይ', tip: 'የደህንነት ምክር', cancelNo: 'ያለ ክፍያ ሰርዝ', cancel: 'ጉዞውን ሰርዝ', call: 'ደውል', msg: 'መልዕክት', share: 'ጉዞን አጋራ', safety: 'ደህንነት', pin: 'የጉዞ ፒን', issue: 'ችግር ሪፖርት አድርግ', drop: 'መድረሻ ቀይር', route: 'እስካሁን የሄዱበት መንገድ', ontrip: 'በጉዞ ላይ' };

async function open(b0, W, H, theme, lang, key) {
  const ctx = await b0.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th, AR]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_ride_welcome_v1', '1'); localStorage.setItem('etel_token', 'tok'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: 'customer', name: 'Dawit K', phone: '0911000218' })); localStorage.setItem('etel_theme', th); localStorage.setItem('ride_theme', th); localStorage.setItem('etel_area_list_v1', JSON.stringify({ t: Date.now(), enforced: true, areas: [AR] })); }, [lang, theme, AREA]);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic/, r => r.abort());
  await p.route('**/api/**', r => {
    let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { /* get */ }
    const u = new URL(r.request().url()); const ga = u.searchParams.get('action') || body.action;
    if (ga === 'get_service_areas') return r.fulfill(J({ enforced: true, areas: [AREA], current: AREA }));
    if (ga === 'my_active_ride' || ga === 'ride_status') return r.fulfill(J(RIDES[key]));
    if (ga === 'ride_pin_get') return r.fulfill(J({ required: true, pin: '4719' }));
    return r.fulfill(J({}));
  });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/delivery/ride/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3000);
  await p.evaluate((th) => { document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  await p.evaluate(() => { if (typeof switchRideTab === 'function') switchRideTab('active'); });
  await p.waitForTimeout(2200);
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

const SEL_OLD_SEARCH = ['#searching-title', '#view-searching .arriving-sub', '#view-searching .nearby-cars', '#view-searching .searching-timer', '#view-searching .searching-label'];
(async () => {
  await new Promise(r => srv.listen(0, r)); const b0 = await chromium.launch();
  for (const [W, H] of [[360, 740], [390, 844], [430, 932]]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = W + '/' + theme + '/' + lang + ': '; const am = lang === 'am'; const L = am ? AMW : EN;
    const mk = async key => { const c = await open(b0, W, H, theme, lang, key); await c.p.evaluate(PAGE); return c; };
    const R = (p, sel) => p.evaluate(s => window.__t.rect(s), sel);
    const TX = (p, sel) => p.evaluate(s => window.__t.txt(s), sel);
    const V = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none'; }, sel);
    const stubs = p => p.evaluate(() => { window.__n = {}; const c = k => () => { window.__n[k] = (window.__n[k] || 0) + 1; }; window.showCancelReasons = c('cancel'); window.callDriver = c('call'); window.showRideIssues = c('issue'); window.showRoutePath = c('route'); window.openDriverModal = c('driver'); try { RideChat.open = (id, role) => { window.__n.chat = [id, role]; }; } catch (e) { window.__n.chatErr = String(e); } window.EtelSafety = { open: c('safety') }; const sb = document.getElementById('etel-share-trip-btn'); if (sb) sb.addEventListener('click', c('share'), true); });
    const general = async (p, errs, k) => {
      const small = await p.evaluate(() => [window.__t.smallText(document.querySelector('.r5:not([style*="display: none"])') || document.body), window.__t.smallTargets(document.querySelector('.r5:not([style*="display: none"])') || document.body), document.documentElement.scrollWidth > window.innerWidth + 1]);
      t(tag + k + ': no visible text under 13px', small[0].length === 0, JSON.stringify(small[0]));
      t(tag + k + ': every button 44px+', small[1].length === 0, JSON.stringify(small[1]));
      t(tag + k + ': no sideways scroll', !small[2]);
      t(tag + k + ': no emoji in the card', !(await p.evaluate(() => /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test([...document.querySelectorAll('.r5')].filter(e => e.getClientRects().length).map(e => e.textContent).join(' ')))));
      t(tag + k + ': no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
    };
    // ---- 1 searching
    { const { ctx, p, errs } = await mk('searching');
      await p.evaluate(() => { document.getElementById('searching-fare').textContent = 'ETB 305.00'; document.getElementById('s-pickup-addr').textContent = 'Hawassa University Tecno Campus'; document.getElementById('s-drop-addr').textContent = 'Haile Resort'; RIDE.selectedPayment = 'cash'; const l = document.querySelector('#view-searching .searching-label'); const d = document.createElement('div'); d.id = 'rop-offers'; d.textContent = 'OFFER-PANEL'; l.parentNode.insertBefore(d, l.nextSibling); });
      await stubs(p); await p.waitForTimeout(1200);
      t(tag + 'search: html[data-r5]=search and the card shows', (await p.evaluate(() => document.documentElement.getAttribute('data-r5'))) === 'search' && await V(p, '#r5-s'));
      t(tag + 'search: title names the vehicle', (await TX(p, '#r5-sh')) === L.find, await TX(p, '#r5-sh'));
      t(tag + 'search: time line (m:ss) is a status', /\d:\d\d/.test(await TX(p, '#r5-ss')) && (await p.getAttribute('#r5-ss', 'role')) === 'status', await TX(p, '#r5-ss'));
      t(tag + 'search: the progress bar has a role and a value', (await p.getAttribute('#r5-sbar', 'role')) === 'progressbar' && (await p.getAttribute('#r5-sbar', 'aria-valuenow')) !== null);
      t(tag + 'search: safety tip with a shield icon and the app text', (await TX(p, '#r5-stt')) === L.tip && (await TX(p, '#r5-stp')).length > 20 && await p.evaluate(() => !!document.querySelector('#r5-sti svg use[href*="i-shield"]')));
      t(tag + 'search: route lines show pickup and destination', (await TX(p, '#r5-sroute')).indexOf('Hawassa University Tecno Campus') >= 0 && (await TX(p, '#r5-sroute')).indexOf('Haile Resort') >= 0);
      t(tag + 'search: payment line = cash icon + gold chip ETB 305', (await TX(p, '#r5-spay')).replace(/ብር (\d)/, 'ETB $1').indexOf('ETB 305') >= 0 && await V(p, '#r5-spay .r5-chip'), await TX(p, '#r5-spay'));
      t(tag + 'search: "Cancel, no fee" shows and calls the old cancel', (await TX(p, '#r5-scancel')) === L.cancelNo); await p.click('#r5-scancel'); await p.waitForTimeout(150);
      t(tag + 'search: Cancel is a real click on showCancelReasons', (await p.evaluate(() => window.__n.cancel)) === 1);
      t(tag + 'search: the old title, timer, label, cars and route box are hidden', (await Promise.all(SEL_OLD_SEARCH.map(s => V(p, s)))).every(v => !v) && !(await V(p, '#view-searching > .info-rows')) && !(await V(p, '#view-searching > button.btn-danger')));
      t(tag + 'search: offers from drivers (#rop-offers) stay visible', await V(p, '#rop-offers'));
      const cn = await p.evaluate(() => { const T = window.__t; return ['#r5-sh', '#r5-ss', '#r5-stt', '#r5-stp', '#r5-scancel', '#r5-spay'].map(s => [s, T.contrast(document.querySelector(s))]); });
      t(tag + 'search: contrast 4.5:1', cn.every(c => c[1] >= 4.5), JSON.stringify(cn));
      await general(p, errs, 'search'); await ctx.close(); }
    // ---- 2 driver on the way
    { const { ctx, p, errs } = await mk('accepted'); await stubs(p);
      await p.evaluate(() => { if (window.EtelRidePin && EtelRidePin._poll) EtelRidePin._poll(); }); await p.waitForTimeout(1500);
      t(tag + 'ride: html[data-r5]=ride', (await p.evaluate(() => document.documentElement.getAttribute('data-r5'))) === 'ride' && await V(p, '#r5-a'));
      const ttl = await TX(p, '#r5-ah');
      t(tag + 'ride: "Tesfaye is about N min away"', am ? /^Tesfaye ወደ \d+ ደቂቃ ይቀረዋል$/.test(ttl) : /^Tesfaye is about \d+ min away$/.test(ttl), ttl);
      t(tag + 'ride: meet line has the pickup', (await TX(p, '#r5-as')).indexOf('Hawassa University Tecno Campus') >= 0, await TX(p, '#r5-as'));
      t(tag + 'ride: driver row - initials, name, rating + car, plate', (await TX(p, '.r5-av')) === 'TM' && (await TX(p, '.r5-dn b')) === 'Tesfaye Mulatu' && (await TX(p, '.r5-dn span')).indexOf('4.8') >= 0 && (await TX(p, '.r5-dn span')).indexOf('Blue Bajaj') >= 0 && (await TX(p, '.r5-plate')) === '3-B 45218', await TX(p, '#r5-adrv'));
      await p.click('.r5-av'); t(tag + 'ride: tapping the driver opens the profile', (await p.evaluate(() => window.__n.driver)) === 1);
      t(tag + 'ride: the PIN shows in 4 boxes 4 7 1 9 with its label', (await p.evaluate(() => [...document.querySelectorAll('#r5-apin .r5-pd i')].map(i => i.textContent).join(''))) === '4719' && (await TX(p, '#r5-apin .r5-pl b')) === L.pin, await TX(p, '#r5-apin'));
      t(tag + 'ride: the floating PIN card is hidden (no double PIN)', !(await V(p, '#etel-pin-card')));
      const bt = await p.evaluate(() => [...document.querySelectorAll('#r5-abtns .r5-b')].map(b => [b.textContent.trim(), Math.round(b.getBoundingClientRect().height), !!b.querySelector('svg use')]));
      t(tag + 'ride: three buttons Call / Message / Share trip, 44px+, with icons', bt.map(b => b[0]).join('|') === [L.call, L.msg, L.share].join('|') && bt.every(b => b[1] >= 44 && b[2]), JSON.stringify(bt));
      await p.click('#r5-abtns [data-r5=call]'); await p.click('#r5-abtns [data-r5=msg]'); await p.click('#r5-abtns [data-r5=share]'); await p.waitForTimeout(200);
      const n = await p.evaluate(() => window.__n);
      t(tag + 'ride: Call, Message and Share trip call the old functions', n.call === 1 && Array.isArray(n.chat) && n.chat[1] === 'passenger' && n.chat[0] === 77 && n.share === 1, JSON.stringify(n));
      t(tag + 'ride: cash line = cash icon + ETB 305 chip', (await TX(p, '#r5-apay')).replace(/ብር (\d)/, 'ETB $1').indexOf('ETB 305') >= 0 && await V(p, '#r5-apay .r5-chip'));
      t(tag + 'ride: "Cancel ride" is red text and calls the old cancel', (await TX(p, '#r5-aside .r5-cancel')) === L.cancel && /^rgb\((198, 40, 40|255, 138, 128)\)$/.test(await p.evaluate(() => getComputedStyle(document.querySelector('#r5-aside .r5-cancel')).color)));
      await p.click('#r5-aside .r5-cancel'); await p.click('#r5-amore [data-r5=issue]'); await p.click('#r5-amore [data-r5=route]'); await p.waitForTimeout(200);
      const n2 = await p.evaluate(() => window.__n);
      t(tag + 'ride: Cancel, Report a problem and Route so far call the old functions', n2.cancel === 1 && n2.issue === 1 && n2.route === 1, JSON.stringify(n2));
      t(tag + 'ride: the old header, driver card and info rows are hidden', !(await V(p, '#arriving-header')) && !(await V(p, '#driver-card')) && !(await V(p, '#a-pickup-val')));
      const cn = await p.evaluate(() => { const T = window.__t; return ['#r5-ah', '#r5-as', '.r5-dn b', '.r5-dn span', '.r5-plate', '.r5-pl b', '.r5-pd i', '.r5-b span', '#r5-apay', '#r5-aside .r5-cancel', '#r5-amore .r5-link', '.r5-chip'].map(s => [s, T.contrast(document.querySelector(s))]); });
      t(tag + 'ride: contrast 4.5:1', cn.every(c => c[1] >= 4.5), JSON.stringify(cn));
      await p.evaluate(() => { const b = document.getElementById('ride-offline-badge'); b.style.display = 'flex'; });
      t(tag + 'ride: the offline note shows without an emoji', await V(p, '#ride-offline-badge') && !(await V(p, '#ride-offline-badge span:first-child')));
      await general(p, errs, 'ride'); await ctx.close(); }
    // ---- 3 on the trip, and an open trip
    for (const key of ['trip', 'open']) { const { ctx, p, errs } = await mk(key); await stubs(p); await p.waitForTimeout(800);
      t(tag + key + ': html[data-r5]=trip', (await p.evaluate(() => document.documentElement.getAttribute('data-r5'))) === 'trip' && await V(p, '#r5-a'));
      const ttl = await TX(p, '#r5-ah'), sub = await TX(p, '#r5-as');
      if (key === 'trip') {
        t(tag + 'trip: "Arriving at H:MM" and a ~ estimate with the drop-off', am ? /^የሚደርሱት በ\d/.test(ttl) : /^Arriving at \d{1,2}:\d\d/.test(ttl), ttl);
        t(tag + 'trip: sub = drop-off, ~min, ~km left', /Haile Resort · ~\d+ .* · ~\d+\.\d .*/.test(sub), sub);
      } else {
        t(tag + 'open: "On the trip" and the km so far (open meter kept)', ttl === L.ontrip && /1\.8/.test(sub), ttl + ' / ' + sub);
      }
      t(tag + key + ': no PIN row while riding', !(await V(p, '#r5-apin')));
      const bt = await p.evaluate(() => [...document.querySelectorAll('#r5-abtns .r5-b')].map(b => b.textContent.trim()));
      t(tag + key + ': buttons Share trip / Safety / Message', bt.join('|') === [L.share, L.safety, L.msg].join('|'), JSON.stringify(bt));
      await p.click('#r5-abtns [data-r5=safety]'); await p.click('#r5-abtns [data-r5=msg]'); await p.waitForTimeout(150);
      t(tag + key + ': Safety opens the safety panel, Message opens the chat', (await p.evaluate(() => window.__n.safety)) === 1 && Array.isArray(await p.evaluate(() => window.__n.chat)));
      t(tag + key + ': ' + (key === 'trip' ? '"Change drop-off" on the right, Cancel, Report a problem and Route so far below' : '"Report a problem" on the right (open trip: no drop-off change), Cancel ride and Route so far below'), (await TX(p, '#r5-aside .r5-link')) === (key === 'trip' ? L.drop : L.issue) && (await TX(p, '#r5-amore')).indexOf(L.cancel) >= 0 && (await TX(p, '#r5-amore')).indexOf(L.route) >= 0 && (key !== 'trip' || (await TX(p, '#r5-amore')).indexOf(L.issue) >= 0));
      if (key === 'trip') { await p.click('#r5-aside [data-r5=drop]'); await p.waitForTimeout(300); t(tag + 'trip: "Change drop-off" opens the R11 screen', (await p.evaluate(() => document.documentElement.getAttribute('data-r11'))) !== null && await V(p, '#r11')); await p.keyboard.press('Escape'); await p.waitForTimeout(200); }
      t(tag + key + ': the cash line says quote', (await TX(p, '#r5-apay .r5-q')) !== null && await V(p, '#r5-apay .r5-q'));
      if (key === 'trip') { const cn = await p.evaluate(() => { const T = window.__t; return ['#r5-ah', '#r5-as', '.r5-b span', '#r5-apay', '#r5-aside .r5-link', '#r5-amore .r5-link'].map(s => [s, T.contrast(document.querySelector(s))]); }); t(tag + 'trip: contrast 4.5:1', cn.every(c => c[1] >= 4.5), JSON.stringify(cn)); }
      await general(p, errs, key); await ctx.close(); }
    // ---- 4 no active ride
    if (W === 390) { const { ctx, p, errs } = await mk('none'); await p.waitForTimeout(500);
      t(tag + 'none: nothing of R5 is set or shown', !(await p.evaluate(() => document.documentElement.getAttribute('data-r5'))) && !(await V(p, '#r5-a')) && !(await V(p, '#r5-s')));
      t(tag + 'none: the old "No Active Ride" header shows', await V(p, '#arriving-header'));
      t(tag + 'none: no page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close(); }
  }
  await b0.close(); srv.close();
  if (fails.length) { const g = {}; fails.forEach(f => { const k = f.split(': ').slice(1).join(': ').split(' -> ')[0] || f; (g[k] = g[k] || []).push(f); }); console.log('ui_ride_r5: ' + pass + ' checks passed, ' + fails.length + ' FAILED:'); Object.keys(g).forEach(k => console.log('  ' + k + '  [' + g[k].length + ']  e.g. ' + g[k][0].slice(0, 300))); process.exit(1); }
  console.log('ui_ride_r5: ' + pass + ' checks passed');
})();
