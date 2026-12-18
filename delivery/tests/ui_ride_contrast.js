// Rider app: text colour against its real background, light AND dark, on every page and trip screen (AA 4.5 : 1, large text 3 : 1).
// node delivery/tests/ui_ride_contrast.js   (ONE=1: light only). Fails on any low-contrast text. Needs Playwright (node). No server.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const D = path.join(__dirname, '..', '..'); const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
const THEMES = process.env.ONE ? ['light'] : ['light', 'dark']; let bad = 0;
(async () => { await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch(); for (const THEME of THEMES) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.06, longitude: 38.47 }, permissions: ['geolocation'] });
  await ctx.addInitScript((th) => { localStorage.setItem('etel_lang', 'en'); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_ride_theme', th); localStorage.setItem('etel_theme', th); localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'customer', roles: ['driver','customer'], name: 'Tesfaye M', phone: '0911000218' })); }, THEME);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  const RIDE_ROW = { id: 77, status: 'accepted', passenger_name: 'Tesfaye M', driver_name: 'Abebe K', driver_phone: '0911223344', vehicle_type: 'bajaj', vehicle_plate: 'AA 12345', vehicle_model: 'Bajaj RE', rating: 4.8, pickup_address: 'Near Tecno Campus gate', dropoff_address: 'Tabor Hotel, Hawassa', pickup_lat: 7.07, pickup_lng: 38.47, dropoff_lat: 7.06, dropoff_lng: 38.48, fare_estimate: 120, fare: 120, fare_final: 120, distance_km: 3.4, payment_method: 'cash', created_at: '2026-12-10 10:00:00', pin: '4821' };
  await p.route('**/api/boot.php**', r => { const a = new URL(r.request().url()).searchParams.get('action'); const d = a === 'ride_get_vehicle_types' ? { vehicle_types: ['bajaj', 'car', 'bike'], base_fares: { bajaj: 40, car: 80, bike: 30 }, driver_availability: { bajaj: 3, car: 0, bike: 1 }, availability_known: true }
    : (a === 'ride_history' || a === 'passenger_get_ride_history') ? { rides: [RIDE_ROW, Object.assign({}, RIDE_ROW, { id: 78, status: 'completed' }), Object.assign({}, RIDE_ROW, { id: 79, status: 'cancelled' })] }
    : a === 'my_active_ride' ? { ride: RIDE_ROW } : {}; r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) }); });
  await p.goto(HOST + '/delivery/ride/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3500);
  await p.evaluate(th => { document.documentElement.setAttribute('data-etel-theme', th); document.body.classList.toggle('light-mode', th === 'light'); document.querySelectorAll('.etel-wel').forEach(e => e.remove()); }, THEME); await p.waitForTimeout(400);
  const audit = (label) => p.evaluate((label) => {
    const lum = c => { const m = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
    const parse = s => { const m = s.match(/[\d.]+/g); if (!m) return null; return [+m[0], +m[1], +m[2], m[3] == null ? 1 : +m[3]]; };
    const over = (f, b) => [0, 1, 2].map(i => f[i] * f[3] + b[i] * (1 - f[3]));
    function bgOf(e) { let layers = []; for (let x = e; x; x = x.parentElement) { const c = parse(getComputedStyle(x).backgroundColor); if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; } } let base = [255, 255, 255]; for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i], base).concat([1]).slice(0, 3); return base; }
    const out = [];
    document.querySelectorAll('body *').forEach(e => { if (e.closest('#ride-map,.gm-style,svg,script,style')) return; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (!own) return; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return; const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) return; for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden') return; }
      const fg = parse(cs.color); if (!fg || fg[3] === 0 || parseFloat(cs.fontSize) < 1) return; /* hidden on purpose */ let gcols = null; for (let x = e; x; x = x.parentElement) { const bi = getComputedStyle(x).backgroundImage; if (bi && bi !== 'none') { const m = bi.match(/rgba?\([^)]*\)/g); gcols = m && !/url\(/.test(bi) ? m.map(parse).filter(c => c && c[3] > 0.6).map(c => [c[0], c[1], c[2]]) : 'skip'; break; } const c0 = parse(getComputedStyle(x).backgroundColor); if (c0 && c0[3] >= 1) break; } if (gcols === 'skip') return; /* a picture behind: cannot compute */ let bg = bgOf(e); let ratio = 99; const bgs = gcols && gcols.length ? gcols : [bg]; for (const g of bgs) { const f = over(fg, g); const L1 = lum(f), L2 = lum(g); const r1 = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); if (r1 < ratio) { ratio = r1; bg = g; } } const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700; const need = (size >= 24 || (size >= 18.66 && bold)) ? 3 : 4.5;
      if (ratio < need) out.push([label, ratio.toFixed(2), (e.id ? '#' + e.id : '') + '.' + String(e.className).split(' ').join('.').slice(0, 40), (e.textContent || '').trim().slice(0, 28), cs.color, 'bg:' + bg.map(Math.round).join(',')]); });
    return out; }, label);
  
  const res = [];
  await p.evaluate(() => { try { window.switchRideTab('history'); } catch (e) {} }); await p.waitForTimeout(1500); res.push(...await audit('history-rows')); { const n = await p.evaluate(() => (document.getElementById('view-history') || document.body).innerText.length + ':' + (window._rideHistoryCache || []).length); console.log('history check ' + THEME + ' ' + n); }
  await p.evaluate(() => { try { window.showRideDetail(0); } catch (e) {} }); await p.waitForTimeout(600); res.push(...await audit('history-detail'));
  await p.evaluate(() => { try { window.switchRideTab('book'); } catch (e) {} }); await p.waitForTimeout(800); res.push(...await audit('book-live'));
  await p.evaluate(() => { try { window.switchRideTab('active'); } catch (e) {} }); await p.waitForTimeout(1200); res.push(...await audit('active-live'));
  for (const v of ['book', 'searching', 'active', 'arrived', 'rating', 'hail', 'history', 'cancel']) {
    await p.evaluate(v => { document.querySelectorAll('[id^=view-]').forEach(e => { e.style.display = e.id === 'view-' + v ? 'block' : 'none'; }); }, v); await p.waitForTimeout(250); res.push(...await audit(v));
    // the same view with every hidden part shown (fare card, offers, notes, empty states), so hidden states are checked too
    await p.evaluate(v => { document.querySelectorAll('#view-' + v + ' *').forEach(e => { if (e.closest('svg,script,style,select')) return; if (e.hasAttribute('hidden')) e.removeAttribute('hidden'); if (e.style && e.style.display === 'none') e.style.display = e.tagName === 'SPAN' ? 'inline-flex' : 'block'; }); }, v); await p.waitForTimeout(250); res.push(...await audit(v + '+hidden')); }
  // every pop-up (modals are plain HTML in the page) and the side menu
  const ids = await p.evaluate(() => [...document.querySelectorAll('[id$="-modal-bg"]')].map(e => e.id));
  await p.evaluate(() => document.querySelectorAll('[id^=view-]').forEach(e => { e.style.display = 'none'; }));
  for (const id of ids) {
    await p.evaluate(id => { document.querySelectorAll('[id$="-modal-bg"]').forEach(e => { e.classList.toggle('open', e.id === id); }); }, id);
    await p.waitForTimeout(150); res.push(...await audit(id)); }
  await p.evaluate(() => document.querySelectorAll('[id$="-modal-bg"]').forEach(e => { e.classList.remove('open'); }));
  await p.evaluate(() => { const b = document.getElementById('r0-menu-btn'); if (b) b.click(); }); await p.waitForTimeout(500); res.push(...await audit('side-menu'));
  const seen = new Set(); for (const r of res) { const k = r[2] + r[3]; if (seen.has(k)) continue; seen.add(k); console.log('LOW CONTRAST ' + THEME + ': ' + r.join(' | ')); bad++; }
  if (errs.length) { console.log(THEME + ': page errors ' + errs.slice(0, 2).join('|')); bad++; }
  await ctx.close(); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED: ' + bad : 'ok'); console.log('PASSED: ' + (bad ? 0 : THEMES.length) + ' FAILED: ' + bad); process.exit(bad ? 1 : 0); })();
