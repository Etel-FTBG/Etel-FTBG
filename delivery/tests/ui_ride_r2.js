// Ride app R2 (Book screen, approved pictures 1 and 5). Needs Playwright (node).   node delivery/tests/ui_ride_r2.js
// At 360x740, 390x844, 430x932, light and dark, English and Amharic:
//  1 title 24px; one address card: pickup (blue ring) + Where to? (navy square, search icon); no gold boxes, no gradient
//  2 one row of chips: Quick zones, Group, Package, Later, Promo code; 44px, text 13px+, inside the screen, no overlap, each one clicks the control that already exists
//  3 pickup shows a PLACE NAME when it is near a quick zone (Amharic name in Amharic); typing in the pickup box hides it; a far pickup shows none
//  4 "More options" stays (quiet link, no long text) and still opens the extras; "Who rides?" is not on step 1 but is on step 2
//  5 the ONE main button is flat gold (no gradient), 52px; the quick-zones row and the long hint are gone
//  6 locate button 44px with an icon; every input and button 44px or more; no sideways scroll
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end('nf'); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
const AREA = { id: 1, code: 'hawassa', name: 'Hawassa', name_am: 'ሀዋሳ', lat: 7.0621, lng: 38.4763, radius_km: 50 };
const PLACES = [{ id: 1, name: 'Hawassa University Tecno Campus', name_am: 'የሀዋሳ ዩኒቨርሲቲ ቴክኖ ኩካስ', lat: 7.0621, lng: 38.4763 }];
const inter = (a, b) => a && b && !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5);
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b0 = await chromium.launch();
  for (const [W, H] of [[360, 740], [390, 844], [430, 932]]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = W + '/' + theme + '/' + lang + ': ';
    const ctx = await b0.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
    await ctx.addInitScript(([lg, th, AR]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_ride_welcome_v1', '1'); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: 'customer', name: 'Dawit K', phone: '0911000218' })); localStorage.setItem('etel_theme', th); localStorage.setItem('ride_theme', th); localStorage.setItem('etel_area_list_v1', JSON.stringify({ t: Date.now(), enforced: true, areas: [AR] })); }, [lang, theme, AREA]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic/, r => r.abort());
    await p.route('**/api/**', r => { let a = ''; try { a = JSON.parse(r.request().postData() || '{}').action; } catch (e) { /* get */ } const u = new URL(r.request().url()); const ga = u.searchParams.get('action') || a;
      if (ga === 'get_service_areas') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { enforced: true, areas: [AREA], current: AREA } }) });
      if (ga === 'get_area_places') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { area: 'hawassa', places: PLACES } }) });
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) }); });
    await p.goto(HOST + '/delivery/ride/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3500);
    await p.evaluate((th) => { document.documentElement.setAttribute('data-etel-theme', th); }, theme);
    await p.evaluate(() => { if (typeof switchRideTab === 'function') switchRideTab('book'); }); await p.waitForTimeout(800);   // test setup: the mock has no Google Maps key
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/r2-' + W + '-' + theme + '-' + lang + '.png' });
    const R = sel => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0 ? null : { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; }, sel);
    const CS = (sel, prop) => p.evaluate(([s, pr]) => { const e = document.querySelector(s); return e ? getComputedStyle(e)[pr] : null; }, [sel, prop]);
    // 1 card
    t(tag + 'title is 24px', (await CS('#book-step-title', 'fontSize')) === '24px', await CS('#book-step-title', 'fontSize'));
    const card = await R('#view-book .loc-card'), pin = await R('#pickup-input'), din = await R('#dropoff-input'), srch = await R('#view-book .r2-search');
    t(tag + 'one address card with pickup, Where to? and a search icon', !!(card && pin && din && srch), JSON.stringify([!!card, !!pin, !!din, !!srch]));
    t(tag + 'address card is flat (no gradient, no shadow)', (await CS('#view-book .loc-card', 'backgroundImage')) === 'none' && (await CS('#view-book .loc-card', 'boxShadow')) === 'none');
    t(tag + 'pickup dot is a blue ring (not a gold box)', await p.evaluate(() => { const c = getComputedStyle(document.querySelector('#view-book .loc-icon.pickup'), '::before'); return c.borderTopWidth === '3px' && c.borderRadius.indexOf('50%') >= 0; }));
    t(tag + 'inputs are 16px Outfit', (await CS('#dropoff-input', 'fontSize')) === '16px' && /Outfit/.test(await CS('#dropoff-input', 'fontFamily')), await CS('#dropoff-input', 'fontFamily'));
    // 6 locate
    const loc = await R('#view-book .r2-locate'); t(tag + 'locate button is 44px with an icon', !!loc && loc.height >= 43.5 && loc.width >= 43.5 && (await p.evaluate(() => !!document.querySelector('#view-book .r2-locate svg'))), JSON.stringify(loc));
    // 2 chips
    const want = ['zones', 'group', 'pkg', 'later', 'promo']; const rects = [];
    for (const k of want) { const r = await R('#r2-chips [data-r2="' + k + '"]'); rects.push(r); t(tag + 'chip ' + k + ' is shown', !!r); if (r) { t(tag + 'chip ' + k + ' is 44px high and inside the screen', r.height >= 43.5 && r.left >= 0 && r.right <= W, JSON.stringify(r)); } }
    let ov = false; for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (inter(rects[i], rects[j])) ov = true; t(tag + 'chips do not overlap', !ov);
    t(tag + 'chip text is 13px or more', await p.evaluate(() => [...document.querySelectorAll('#r2-chips .r2-chip span')].every(e => parseFloat(getComputedStyle(e).fontSize) >= 13)));
    t(tag + 'chips have line icons from the sprite', await p.evaluate(() => [...document.querySelectorAll('#r2-chips .r2-chip')].filter(e => !e.hidden).every(e => e.querySelector('svg use[href*="etel-icons.svg#i-"]'))));
    t(tag + 'chip labels follow the language', (await p.evaluate(() => document.querySelector('#r2-chips [data-r2="later"]').textContent.trim())) === (lang === 'am' ? '\u1260\u128B\u120B' : 'Later'));
    // each chip clicks the control that exists
    await p.evaluate(() => { window.__c = {}; ['etel-group-btn', 'etel-schedule-btn', 'rp-open'].forEach(id => { const e = document.getElementById(id); if (e) e.addEventListener('click', ev => { window.__c[id] = (window.__c[id] || 0) + 1; ev.stopImmediatePropagation(); ev.preventDefault(); }, true); }); const a = document.querySelector('#view-book a.loc-card[href*="delivery.etel.et"]'); if (a) a.addEventListener('click', ev => { window.__c.pkg = 1; ev.preventDefault(); }, true); });
    for (const [k, id] of [['group', 'etel-group-btn'], ['later', 'etel-schedule-btn'], ['promo', 'rp-open'], ['pkg', 'pkg']]) { await p.click('#r2-chips [data-r2="' + k + '"]', { force: true }); await p.waitForTimeout(80); t(tag + 'chip ' + k + ' clicks the existing control', (await p.evaluate(i => (window.__c || {})[i] || 0, id)) >= 1); }
    await p.click('#r2-chips [data-r2="zones"]', { force: true }); await p.waitForTimeout(200);
    t(tag + 'Quick zones chip opens the zone picker (aria-expanded)', (await p.getAttribute('#r2-chips [data-r2="zones"]', 'aria-expanded')) === 'true');
    await p.click('#r2-chips [data-r2="zones"]', { force: true }); await p.waitForTimeout(200);
    t(tag + 'Quick zones chip closes it again', (await p.getAttribute('#r2-chips [data-r2="zones"]', 'aria-expanded')) === 'false');
    // 3 place name
    await p.evaluate(() => window.setPickup(7.0622, 38.4764, '3G26+Q4Q, Hawassa')); await p.waitForTimeout(500);
    const nm = await p.evaluate(() => { const l = document.getElementById('r2-pick-name'); return l && !l.hidden ? l.textContent : ''; });
    t(tag + 'pickup near a quick zone shows the place name', lang === 'am' ? nm.indexOf('የሀዋሳ') >= 0 : nm === 'Near Hawassa University Tecno Campus', nm);
    t(tag + 'the address stays in the field (booking is unchanged)', (await p.inputValue('#pickup-input')).indexOf('3G26+Q4Q') === 0);
    t(tag + 'the place name fits inside the card', await p.evaluate(() => { const l = document.getElementById('r2-pick-name'), c = document.querySelector('#view-book .loc-card'); if (!l || l.hidden) return false; const a = l.getBoundingClientRect(), b = c.getBoundingClientRect(); return a.left >= b.left && a.right <= b.right; }));
    await p.fill('#pickup-input', '3G26'); await p.waitForTimeout(300);
    t(tag + 'typing in the pickup box hides the place name', await p.evaluate(() => { const l = document.getElementById('r2-pick-name'); return !l || l.hidden; }));
    await p.evaluate(() => window.setPickup(7.2, 38.6, 'Far away')); await p.waitForTimeout(400);
    t(tag + 'a far pickup shows no place name', await p.evaluate(() => { const l = document.getElementById('r2-pick-name'); return !l || l.hidden; }));
    // 4 more options + who rides
    t(tag + 'More options is a quiet link without the long hint', (await R('#bk-more')) && !(await R('#bk-more small')));
    t(tag + 'Who rides? is not on step 1', !(await R('#rfo-box')));
    await p.evaluate(() => { document.getElementById('view-book').setAttribute('data-step', '2'); }); await p.waitForTimeout(200);
    t(tag + 'Who rides? shows on step 2', !!(await R('#rfo-box')));
    await p.evaluate(() => { document.getElementById('view-book').setAttribute('data-step', '1'); }); await p.waitForTimeout(200);
    await p.click('#bk-more', { force: true }); await p.waitForTimeout(300);
    t(tag + 'More options still opens the extras (offer your price box is reachable)', await p.evaluate(() => !document.getElementById('view-book').classList.contains('bk-collapsed')));
    await p.click('#bk-more', { force: true }); await p.waitForTimeout(200);
    // 5 button + gone things
    const bt = await R('#book-continue'); t(tag + 'main button is 52px', !!bt && bt.height >= 51.5, JSON.stringify(bt));
    t(tag + 'main button is flat gold (no gradient)', (await CS('#book-continue', 'backgroundImage')) === 'none' && (await CS('#book-continue', 'backgroundColor')) === 'rgb(246, 194, 43)', (await CS('#book-continue', 'backgroundColor')) + ' ' + (await CS('#book-continue', 'backgroundImage')));
    t(tag + 'the old quick-zones row is gone', !(await R('#qz-toggle-row')));
    // 6 sizes
    const small = await p.evaluate(() => [...document.querySelectorAll('#view-book .loc-input, #view-book .r2-chip:not([hidden]), #view-book #book-continue, #view-book #bk-more')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height < 43.5; }).length);
    t(tag + 'every input, chip and button is 44px or more', small === 0, String(small));
    t(tag + 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    t(tag + 'no page errors', errs.length === 0, errs.join('|').slice(0, 200));
    await ctx.close();
  }
  console.log(fails.length ? fails.map(f => ' FAIL ' + f).join('\n') + '\n' : '', pass + ' passed, ' + fails.length + ' failed'); await b0.close(); srv.close();
  if (fails.length) process.exitCode = 1;
})();
