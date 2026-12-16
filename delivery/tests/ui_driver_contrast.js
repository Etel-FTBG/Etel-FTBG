// Driver app: text colour against its real background, light AND dark, on every page and trip screen (AA 4.5 : 1, large text 3 : 1).
// node delivery/tests/ui_driver_contrast.js   (ONE=1: light only). Fails on any low-contrast text. Needs Playwright (node). No server.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const D = path.join(__dirname, '..', '..'); const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
const THEMES = process.env.ONE ? ['light'] : ['light', 'dark']; let bad = 0;
(async () => { await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch(); for (const THEME of THEMES) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.06, longitude: 38.47 }, permissions: ['geolocation'] });
  await ctx.addInitScript((th) => { localStorage.setItem('etel_lang', 'en'); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_theme', th); localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'driver', roles: ['driver','customer'], name: 'Tesfaye M', phone: '0911000218' })); }, THEME);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  await p.route('**/api/boot.php**', async r => { let a; try { a = JSON.parse(r.request().postData() || '{}').action; } catch (e) {} if (!a) a = new URL(r.request().url()).searchParams.get('action');
    if (a === 'get_patch_info') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { version: 'v27' } }) });
    if (a === 'driver_get_debt') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { owed: 472, limit: 500, blocked: false, left: 28 } }) });
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) }); });
  await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3500);
  await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); }, THEME);
  const audit = (label) => p.evaluate((label) => {
    const lum = c => { const m = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
    const parse = s => { const m = s.match(/[\d.]+/g); if (!m) return null; return [+m[0], +m[1], +m[2], m[3] == null ? 1 : +m[3]]; };
    const over = (f, b) => [0, 1, 2].map(i => f[i] * f[3] + b[i] * (1 - f[3]));
    function bgOf(e) { let layers = []; for (let x = e; x; x = x.parentElement) { const c = parse(getComputedStyle(x).backgroundColor); if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; } } let base = [255, 255, 255]; for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i], base).concat([1]).slice(0, 3); return base; }
    const out = [];
    document.querySelectorAll('body *').forEach(e => { if (e.closest('#driver-map,svg,script,style')) return; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (!own) return; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return; const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) return; for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden') return; }
      const fg = parse(cs.color); if (!fg) return; const bg = bgOf(e); const f = over(fg, bg); const L1 = lum(f), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700; const need = (size >= 24 || (size >= 18.66 && bold)) ? 3 : 4.5;
      if (ratio < need) out.push([label, ratio.toFixed(2), (e.id ? '#' + e.id : '') + '.' + String(e.className).split(' ').join('.').slice(0, 40), (e.textContent || '').trim().slice(0, 28), cs.color, 'bg:' + bg.map(Math.round).join(',')]); });
    return out; }, label);
  const res = [];
  res.push(...await audit('home-offline'));
  await p.evaluate(() => { try { DRV.isOnline = true; } catch (e) {} }); await p.waitForTimeout(800); res.push(...await audit('home-online'));
  await p.evaluate(() => { window.arrivedRide = () => {}; DRV.isOnline = true; DRV.activeRide = { id: 77, status: 'accepted', passenger_name: 'Selam Bekele', passenger_phone: '0911223344', pickup_address: 'Near Tecno Campus gate', pickup_lat: 7.07, pickup_lng: 38.48, dropoff_address: 'Haile Resort, Hawassa', dropoff_lat: 7.05, dropoff_lng: 38.47, fare_final: 305, meter_fare: 305, traveled_km: 0.9, payment_method: 'cash' }; try { renderActiveRide(DRV.activeRide); } catch (e) {} }); await p.waitForTimeout(1500); res.push(...await audit('d4-pickup'));
  await p.evaluate(() => { DRV.activeRide = Object.assign({}, DRV.activeRide, { status: 'in_progress' }); try { renderActiveRide(DRV.activeRide); } catch (e) {} }); await p.waitForTimeout(1500); res.push(...await audit('d5-trip'));
  await p.evaluate(() => { DRV.activeRide = Object.assign({}, DRV.activeRide, { status: 'arrived', fare_total: 325 }); try { renderActiveRide(DRV.activeRide); } catch (e) {} }); await p.waitForTimeout(1500); res.push(...await audit('d5-pay'));
  await p.evaluate(() => { DRV.activeRide = null; try { renderActiveRide(null); } catch (e) {} }); await p.waitForTimeout(1200);
  for (const pg of ['pull', 'money', 'chats', 'profile']) { await p.evaluate(pg => { try { switchPage(pg); } catch (e) {} }, pg); await p.waitForTimeout(900); res.push(...await audit(pg)); }
  await p.evaluate(() => { try { switchPage('requests'); } catch (e) {} });
  const seen = new Set(); for (const r of res) { const k = r[2] + r[3]; if (seen.has(k)) continue; seen.add(k); console.log('LOW CONTRAST ' + THEME + ': ' + r.join(' | ')); bad++; }
  if (errs.length) { console.log(THEME + ': page errors ' + errs.slice(0, 2).join('|')); bad++; }
  await ctx.close(); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED: ' + bad : 'ok'); console.log('PASSED: ' + (bad ? 0 : THEMES.length) + ' FAILED: ' + bad); process.exit(bad ? 1 : 0); })();
