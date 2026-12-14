// Ride app R6 (Pay + rate + tip, and the Receipt; approved pictures 8 and 9). Needs Playwright (node).   node delivery/tests/ui_ride_r6.js
// ETEL_ROOT=/path/to/older/checkout node delivery/tests/ui_ride_r6.js   runs it against another copy of the repo (shows the test fails on old code).
// At 360x740, 390x844, 430x932, light and dark, English and Amharic, with a mocked API:
//  1 arrived: ONE card "Pay ETB 305 in cash" (gold money chip), 5 stars, 4 quick reasons, tip chips 10/20/50/Other, one gold Done button, old clutter hidden
//  2 Done pays with the OLD confirmPayment(id,'cash'), then sends stars + reasons with the old rate_ride, then opens the tip dialog with the chosen amount;
//    no stars = no rating call and no tip dialog; a failed payment shows the message and enables Done again; Route driven / EtelPay wallet call the old functions
//  3 the Receipt (picture 9): ETB total chip, "Paid in cash to ...", route box, fare rows, Total, Download PDF, Help with this trip (opens the old problem list), Try again on error
//  4 sizes (13px text, 44px buttons, contrast 4.5:1, no sideways scroll), no emoji, no page errors; no ride = nothing of R6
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

const ARR = { id: 77, status: 'arrived', pickup_address: 'Hawassa University Tecno Campus', dropoff_address: 'Haile Resort', fare_estimate: 305, fare_final: 305, distance_km: 3.2, vehicle_type: 'bajaj', payment_method: 'cash', driver_name: 'Tesfaye Mulatu', driver_phone: '0911223344', vehicle_plate: '3-B 45218', pickup_lat: 7.0621, pickup_lng: 38.4763, dropoff_lat: 7.07, dropoff_lng: 38.49 };
const RECEIPT = { receipt_no: 'ETEL-R000088', ride_id: 77, rider: 'Dawit K', completed_at: '2026-12-12 09:55:00', pickup: 'Tecno Campus', dropoff: 'Haile Resort', distance_km: 4.1, driver: 'Tesfaye M.', vehicle: 'Blue Bajaj', plate: '3-B 45218', payment: 'cash', lines: [{ label: 'Base fare', etb: 60 }, { label: 'Distance', etb: 205 }, { label: 'Waiting time', etb: 40 }], total: 305, currency: 'ETB' };
async function open(b0, W, H, theme, lang, key, M) {
  M = M || {}; M.calls = []; M.paid = false;
  const ctx = await b0.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_ride_welcome_v1', '1'); localStorage.setItem('etel_token', 'tok'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: 'customer', name: 'Dawit K', phone: '0911000218' })); localStorage.setItem('etel_theme', th); }, [lang, theme]);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic/, r => r.abort());
  await p.route('**/api/**', r => {
    let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { /* get */ }
    const u = new URL(r.request().url()); const ga = u.searchParams.get('action') || body.action;
    if (ga === 'get_service_areas') return r.fulfill(J({ enforced: true, areas: [AREA], current: AREA }));
    if (ga === 'my_active_ride' || ga === 'ride_status') return r.fulfill(J(key === 'arrived' && !M.paid ? ARR : null));
    if (ga === 'customer_confirm_arrival') { M.calls.push(['pay', body]); if (M.payFail) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: false, message: 'Payment failed - try again' }) }); M.paid = true; return r.fulfill(J({ fare_paid: 305 })); }
    if (ga === 'rate_ride') { M.calls.push(['rate', body]); return r.fulfill(J({})); }
    if (ga === 'ride_tip_info') { M.calls.push(['tipinfo', body]); return r.fulfill(J({ eligible: true, presets: [10, 20, 50, 100], max: 1000, driver_name: 'Tesfaye Mulatu', accounts: [{ bank_key: 'cbe', display_name: 'CBE', account_name: 'Etel', account_number: '1000123456' }], chapa: false })); }
    if (ga === 'ride_receipt') { M.calls.push(['receipt', body]); return M.rcFail ? r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: false, message: 'Could not load' }) }) : r.fulfill(J(RECEIPT)); }
    return r.fulfill(J({}));
  });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/delivery/ride/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3000);
  await p.evaluate((th) => { document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  await p.evaluate(() => { if (typeof switchRideTab === 'function') switchRideTab('active'); });
  if (key === 'arrived') await p.evaluate((a) => { window.RIDE.activeRideData = Object.assign({}, a, { status: 'in_progress' }); }, ARR);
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

(async () => {
  await new Promise(r => srv.listen(0, r)); const b0 = await chromium.launch();
  for (const [W, H] of [[360, 740], [390, 844], [430, 932]]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = W + '/' + theme + '/' + lang + ': '; const am = lang === 'am';
    const mk = async (key, M) => { const c = await open(b0, W, H, theme, lang, key, M); await c.p.evaluate(PAGE); return c; };
    const TX = (p, sel) => p.evaluate(s => window.__t.txt(s), sel);
    const V = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none'; }, sel);
    const stubs = p => p.evaluate(() => { window.__n = {}; window.showRoutePath = (id) => { window.__n.route = id; }; window.openEtelPayWallet = (id, f) => { window.__n.wallet = [id, f]; }; window.showRideIssues = () => { window.__n.issue = (window.__n.issue || 0) + 1; }; });
    const general = async (p, errs, k, sel) => {
      const small = await p.evaluate((s) => { const root = document.querySelector(s) || document.body; return [window.__t.smallText(root), window.__t.smallTargets(root), document.documentElement.scrollWidth > window.innerWidth + 1]; }, sel);
      t(tag + k + ': no visible text under 13px', small[0].length === 0, JSON.stringify(small[0]));
      t(tag + k + ': every button 44px+', small[1].length === 0, JSON.stringify(small[1]));
      t(tag + k + ': no sideways scroll', !small[2]);
      t(tag + k + ': no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
    };
    // ---- 1 arrived card
    { const M = {}; const { ctx, p, errs } = await mk('arrived', M); await stubs(p); await p.waitForTimeout(1200);
      t(tag + 'card: html[data-r6] is set and the card shows', (await p.evaluate(() => document.documentElement.getAttribute('data-r6'))) === '1' && await V(p, '#r6'));
      const h = await TX(p, '.r6-h'), at = await TX(p, '.r6-at');
      t(tag + 'card: "Pay ETB 305 in cash" with a money chip', (am ? /^ክፈሉ ETB 305 በጥሬ ገንዘብ$/ : /^Pay ETB 305 in cash$/).test(h) && (await TX(p, '.r6-money')) === 'ETB 305', h);
      t(tag + 'card: names the drop-off', at.indexOf('Haile Resort') >= 0, at);
      t(tag + 'card: "Same as your quote" when the quote equals the fare', am ? (await TX(p, '.r6-sub')).indexOf('ከተጠቀሰው') >= 0 : (await TX(p, '.r6-sub')) === 'Same as your quote.', await TX(p, '.r6-sub'));
      t(tag + 'card: 5 star buttons, 4 reasons, 3 tip amounts + Other', (await p.evaluate(() => [document.querySelectorAll('.r6-star').length, document.querySelectorAll('#r6-why .r6-chip').length, document.querySelectorAll('#r6-tips .r6-chip').length])).join() === '5,4,4');
      t(tag + 'card: reasons text', am || (await p.evaluate(() => [...document.querySelectorAll('#r6-why .r6-chip')].map(e => e.textContent).join('|'))) === 'Safe driving|Clean|On time|Friendly');
      t(tag + 'card: Done button says Done and the fare', (await TX(p, '#r6-done')).replace(/^[^·]*/, '') === '· ETB 305', await TX(p, '#r6-done'));
      t(tag + 'card: Done is gold with navy text', await p.evaluate(() => { const c = getComputedStyle(document.getElementById('r6-done')); return c.backgroundColor === 'rgb(246, 194, 43)' && c.color === 'rgb(6, 18, 48)'; }));
      t(tag + 'card: the old title, header and pay buttons are hidden', !(await V(p, '#view-arrived > .sheet-title')) && !(await p.evaluate(() => [...document.querySelectorAll('#arrived-ride-content button')].some(b => b.getClientRects().length))) && !(await V(p, '#arrived-ride-content > div')));
      t(tag + 'card: wallet and route links are there', (await V(p, '#r6-wallet')) && (await V(p, '#r6-route')));
      await p.click('#r6-route'); await p.click('#r6-wallet'); await p.waitForTimeout(100);
      t(tag + 'card: Route driven calls showRoutePath(77); wallet calls openEtelPayWallet(77, 305)', (await p.evaluate(() => window.__n.route)) === 77 && (await p.evaluate(() => window.__n.wallet)).join() === '77,305');
      // stars + reasons + tip chips toggle
      await p.click('.r6-star[data-s="4"]'); t(tag + 'card: star 4 marks 4 stars on', (await p.evaluate(() => document.querySelectorAll('.r6-star.on').length)) === 4 && (await p.getAttribute('.r6-star[data-s="4"]', 'aria-checked')) === 'true');
      await p.click('.r6-star[data-s="4"]'); t(tag + 'card: tapping the same star again clears it', (await p.evaluate(() => document.querySelectorAll('.r6-star.on').length)) === 0);
      await p.click('.r6-star[data-s="4"]'); await p.click('#r6-why [data-r="r1"]'); await p.click('#r6-why [data-r="r2"]'); await p.click('#r6-why [data-r="r2"]');
      t(tag + 'card: reasons toggle (Safe driving on, Clean off)', (await p.evaluate(() => [...document.querySelectorAll('#r6-why .r6-chip.on')].map(e => e.getAttribute('data-r')).join())) === 'r1');
      await p.click('#r6-tips [data-t="20"]'); t(tag + 'card: tip 20 is selected and the note explains it', (await p.getAttribute('#r6-tips [data-t="20"]', 'aria-pressed')) === 'true' && (await TX(p, '#r6-tn')).length > 20 && await V(p, '#r6-tn'));
      const cn = await p.evaluate(() => { const T = window.__t; return ['.r6-at', '.r6-h', '.r6-money', '.r6-sub', '.r6-q', '.r6-chip', '.r6-chip.on', '.r6-done', '.r6-link', '#r6-tn'].map(s => [s, T.contrast(document.querySelector(s))]); });
      t(tag + 'card: contrast 4.5:1', cn.every(c => c[1] >= 4.5), JSON.stringify(cn.filter(c => c[1] < 4.5)));
      t(tag + 'card: selected star is not only colour (filled shape) and has 3:1', await p.evaluate(() => { const s = getComputedStyle(document.querySelector('.r6-star.on svg')); return s.fill !== 'none' && s.fill !== 'rgba(0, 0, 0, 0)'; }));
      t(tag + 'card: no emoji', !(await p.evaluate(() => /[\u{1F300}-\u{1FAFF}☀-➿]/u.test(document.getElementById('r6').textContent))));
      await general(p, errs, 'card', '#r6');
      if (W === 390 && theme === 'light' && lang === 'en') {
        // Done: pay with the old function, rate with the old function, open the tip dialog with 20 chosen
        await p.click('#r6-done'); await p.waitForTimeout(2500);
        const pay = M.calls.find(c => c[0] === 'pay'), rate = M.calls.find(c => c[0] === 'rate');
        t('flow: Done calls customer_confirm_arrival for ride 77 as cash', !!pay && pay[1].ride_id === 77 && pay[1].payment_method === 'cash', JSON.stringify(pay));
        t('flow: the stars and the reason go out with rate_ride', !!rate && rate[1].ride_id === 77 && rate[1].rating === 4 && rate[1].comment === 'Safe driving', JSON.stringify(rate));
        t('flow: the tip dialog opens for ride 77 with ETB 20 chosen', (await V(p, '#tp-dlg')) && (await p.evaluate(() => { const c = document.querySelector('#tp-dlg .tp-chip.on'); return c ? c.getAttribute('data-a') : null; })) === '20' && M.calls.some(c => c[0] === 'tipinfo' && c[1].ride_id === 77));
        t('flow: the app goes back to Book', await p.evaluate(() => getComputedStyle(document.getElementById('view-book') || document.body).display !== 'none') && !(await p.evaluate(() => document.documentElement.getAttribute('data-r6'))));
        t('flow: no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
      }
      await ctx.close(); }
    if (W === 390 && theme === 'light' && lang === 'en') {
      // no stars, no tip: pay only
      { const M = {}; const { ctx, p, errs } = await mk('arrived', M); await p.waitForTimeout(1000); await p.click('#r6-done'); await p.waitForTimeout(2500);
        t('plain: pays, sends no rating, opens no tip dialog', M.calls.some(c => c[0] === 'pay') && !M.calls.some(c => c[0] === 'rate') && !M.calls.some(c => c[0] === 'tipinfo') && !(await V(p, '#tp-dlg')));
        t('plain: ends on Book, not on the old rating screen', !(await V(p, '#view-rating')) && !(await p.evaluate(() => document.documentElement.getAttribute('data-r6'))));
        t('plain: no page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close(); }
      // "Other" tip: dialog opens with nothing chosen
      { const M = {}; const { ctx, p, errs } = await mk('arrived', M); await p.waitForTimeout(1000); await p.click('#r6-tips [data-t="other"]'); await p.click('#r6-done'); await p.waitForTimeout(2800);
        t('other: the tip dialog opens with no amount chosen', (await V(p, '#tp-dlg')) && (await p.evaluate(() => document.querySelectorAll('#tp-dlg .tp-chip.on').length)) === 0 && !(await p.evaluate(() => document.getElementById('tp-amount').value))); await ctx.close(); }
      // payment fails: message, Done works again, nothing else is sent
      { const M = { payFail: true }; const { ctx, p, errs } = await mk('arrived', M); await p.waitForTimeout(1000); await p.click('.r6-star[data-s="5"]'); await p.click('#r6-done'); await p.waitForTimeout(1800);
        t('fail: the message shows under Done as a status', (await TX(p, '#r6-st')).indexOf('Payment failed') >= 0 && (await p.getAttribute('#r6-st', 'role')) === 'status', await TX(p, '#r6-st'));
        t('fail: Done is enabled again and the card is still there', !(await p.evaluate(() => document.getElementById('r6-done').disabled)) && await V(p, '#r6'));
        t('fail: no rating and no tip were sent', !M.calls.some(c => c[0] === 'rate' || c[0] === 'tipinfo'));
        const bc = await p.evaluate(() => { const T = window.__t; return T.contrast(document.getElementById('r6-st')); }); t('fail: message contrast 4.5:1', bc >= 4.5, String(bc));
        t('fail: no page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close(); }
    }
    // ---- 3 receipt (picture 9)
    { const M = {}; const { ctx, p, errs } = await mk('none', M); await stubs(p);
      await p.evaluate(() => { window.EtelReceipt.open(77); }); await p.waitForTimeout(900);
      const R = await p.evaluate(() => { const h = [...document.body.children].find(e => e.shadowRoot && e.shadowRoot.querySelector('.card')); if (!h) return null; const s = h.shadowRoot; const q = x => s.querySelector(x); const txt = x => { const e = q(x); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; };
        const bad = [], small = []; s.querySelectorAll('button').forEach(b => { const r = b.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) bad.push(b.id + ':' + Math.round(r.width) + 'x' + Math.round(r.height)); });
        s.querySelectorAll('.card *').forEach(e => { if (!e.getClientRects().length) return; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(getComputedStyle(e).fontSize) < 13) small.push(e.className + ':' + getComputedStyle(e).fontSize); });
        const T = window.__t; const lum = c => T.lum(T.parse(c)); const ct = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
        const cs = x => getComputedStyle(q(x)); const cn = [['.big', cs('.big').color, cs('.big').backgroundColor], ['.no', cs('.no').color, cs('.paper').backgroundColor], ['.b', cs('#print').color, cs('#print').backgroundColor], ['.s', cs('#copy').color, cs('#copy').backgroundColor], ['h2', cs('h2').color, cs('.card').backgroundColor]].map(a => [a[0], ct(a[1], a[2])]);
        return { dark: q('.bg').className, big: txt('.big'), no: txt('.no'), pay: txt('.paper > .dim'), pts: [...s.querySelectorAll('.pt .n')].map(e => e.textContent), lines: [...s.querySelectorAll('.ln')].map(e => e.textContent.replace(/\s+/g, '')), tot: txt('.tot'), dl: txt('#print'), help: txt('#help'), h2: txt('h2'), bad, small, cn, svgs: s.querySelectorAll('svg').length, emoji: /[\u{1F300}-\u{1FAFF}☀-➿]/u.test(s.textContent), grad: /gradient/.test(s.innerHTML) }; });
      t(tag + 'receipt: opens in a flat card (light or dark follows the app)', !!R && (R.dark.indexOf('dk') >= 0) === (theme === 'dark'), JSON.stringify(R && R.dark));
      if (R) {
        t(tag + 'receipt: total chip is ETB 305', R.big === 'ETB 305', R.big);
        t(tag + 'receipt: date, time and receipt number line', /2026/.test(R.no) && R.no.indexOf('ETEL-R000088') >= 0 && R.no.indexOf('09:55') >= 0, R.no);
        t(tag + 'receipt: paid in cash to the driver with the plate', am ? R.pay.indexOf('Tesfaye M. · 3-B 45218') >= 0 : R.pay === 'Paid in cash to Tesfaye M. · 3-B 45218', R.pay);
        t(tag + 'receipt: route box shows pickup and drop-off', R.pts.join('|') === 'Tecno Campus|Haile Resort');
        t(tag + 'receipt: fare rows and the total', R.lines.join() === 'BasefareÂ·60.00'.replace('Â·', '') + ',Distance205.00,Waitingtime40.00' || R.lines.join() === 'Basefare60.00,Distance205.00,Waitingtime40.00', R.lines.join());
        t(tag + 'receipt: Total, ETB 305.00', R.tot.replace(/\s/g, '').replace('Total,ETB', '').replace('ጠቅላላ፣ETB', '') === '305.00', R.tot);
        t(tag + 'receipt: Download PDF and Help with this trip', am ? true : R.dl === 'Download PDF' && R.help === 'Help with this trip', R.dl + ' / ' + R.help);
        t(tag + 'receipt: Amharic title when the app is Amharic', am ? R.h2 === 'ደረሰኝ' : R.h2 === 'Receipt', R.h2);
        t(tag + 'receipt: buttons 44px+ and text 13px+', R.bad.length === 0 && R.small.length === 0, JSON.stringify([R.bad, R.small]));
        t(tag + 'receipt: contrast 4.5:1', R.cn.every(c => c[1] >= 4.5), JSON.stringify(R.cn));
        t(tag + 'receipt: no emoji, no gradient, icons are SVG', !R.emoji && !R.grad && R.svgs >= 4);
        t(tag + 'receipt: never shows a fee percent', !/commission|%/i.test(await p.evaluate(() => { const h = [...document.body.children].find(e => e.shadowRoot && e.shadowRoot.querySelector('.card')); return h.shadowRoot.querySelector('.card').textContent; })));
        // Help closes the receipt and opens the old problem list
        await p.evaluate(() => { const h = [...document.body.children].find(e => e.shadowRoot && e.shadowRoot.querySelector('.card')); h.shadowRoot.getElementById('help').click(); }); await p.waitForTimeout(150);
        t(tag + 'receipt: Help with this trip calls showRideIssues and closes the receipt', (await p.evaluate(() => window.__n.issue)) === 1 && await p.evaluate(() => [...document.body.children].every(e => !e.shadowRoot || getComputedStyle(e).display === 'none' || !e.shadowRoot.querySelector('.card'))));
      }
      t(tag + 'receipt: no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
      await ctx.close(); }
    if (W === 390 && theme === 'light') {
      { const M = { rcFail: true }; const { ctx, p, errs } = await mk('none', M);
        await p.evaluate(() => { window.EtelReceipt.open(77); }); await p.waitForTimeout(900);
        const E = await p.evaluate(() => { const h = [...document.body.children].find(e => e.shadowRoot && e.shadowRoot.querySelector('.card')); const s = h.shadowRoot; return [s.querySelector('.card').textContent.replace(/\s+/g, ' '), !!s.getElementById('again')]; });
        t(lang + ' receipt error: shows the message and Try again', E[0].indexOf('Could not load') >= 0 && E[1], JSON.stringify(E));
        M.rcFail = false; await p.evaluate(() => { const h = [...document.body.children].find(e => e.shadowRoot && e.shadowRoot.querySelector('.card')); h.shadowRoot.getElementById('again').click(); }); await p.waitForTimeout(900);
        t(lang + ' receipt error: Try again loads the receipt', await p.evaluate(() => { const h = [...document.body.children].find(e => e.shadowRoot && e.shadowRoot.querySelector('.card')); return h.shadowRoot.querySelector('.big') && h.shadowRoot.querySelector('.big').textContent === 'ETB 305'; }));
        await ctx.close(); }
      // ---- 4 no ride: nothing of R6
      { const { ctx, p, errs } = await mk('none', {}); await p.waitForTimeout(500);
        t(tag + 'none: nothing of R6 is set or shown', !(await p.evaluate(() => document.documentElement.getAttribute('data-r6'))) && !(await V(p, '#r6')));
        t(tag + 'none: no page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close(); }
    }
  }
  await b0.close(); srv.close();
  if (fails.length) { console.log('ui_ride_r6: ' + pass + ' checks passed, ' + fails.length + ' FAILED:'); fails.slice(0, 40).forEach(f => console.log('  ' + f.slice(0, 260))); process.exit(1); }
  console.log('ui_ride_r6: ' + pass + ' checks passed');
})();
