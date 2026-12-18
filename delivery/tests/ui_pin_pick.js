// Map pin screen (rider + driver), the REAL pages with a mocked Google Maps and mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_pin_pick.js        ONE=1 for a single run        ETEL_ROOT=/older/checkout node delivery/tests/ui_pin_pick.js  (fails on old code)
// At 360/390/430 wide, light and dark, English and Amharic, on the Ride page AND the Driver page:
//  Ride: a 44px "Choose on map" button by the pickup and drop-off boxes; it opens the full-screen pin screen; the pin stays in the centre;
//  moving the map changes the address under the pin; a search shows places and picking one moves the map; Confirm calls setPickup / setDropoff
//  with the pin position and address; Close and Escape leave without calling; outside the service area the Confirm button is off.
//  Driver: a "Find a place" link on the Home sheet opens the same screen; "Navigate here" calls navigateTo(lat,lng).
//  Text 13px+, targets 44px+, text contrast AA in light and dark, no sideways scroll, no page errors.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
const lum = c => { const m = c.match(/[\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const MOCK = () => {
  const L = {}; let center = { lat: 7.0621, lng: 38.4763 }, type = 'roadmap'; const ll = (a, b) => ({ lat: () => a, lng: () => b });
  function Map(el, o) { this.el = el; if (o && o.center) center = { lat: +o.center.lat, lng: +o.center.lng }; el.setAttribute('data-mock', '1'); L.map = this; setTimeout(() => (L.idle || []).forEach(f => f()), 40); }
  Map.prototype = { addListener(ev, f) { (L[ev] = L[ev] || []).push(f); return {}; }, getCenter() { return ll(center.lat, center.lng); }, panTo(c) { center = { lat: +c.lat, lng: +c.lng }; setTimeout(() => (L.idle || []).forEach(f => f()), 30); }, setZoom() {}, getMapTypeId() { return type; }, setMapTypeId(x) { type = x; } };
  function Geocoder() {} Geocoder.prototype.geocode = function (rq, cb) { const a = rq.location; setTimeout(() => cb([{ types: ['street_address'], formatted_address: 'Mock Street ' + a.lat.toFixed(3) + ', Hawassa' }], 'OK'), 20); };
  function Auto() {} Auto.prototype.getPlacePredictions = function (rq, cb) { setTimeout(() => cb([{ place_id: 'p1', description: 'Tabor Hotel, Hawassa', structured_formatting: { main_text: 'Tabor Hotel', secondary_text: 'Hawassa' } }, { place_id: 'p2', description: 'Lewi Resort, Hawassa', structured_formatting: { main_text: 'Lewi Resort', secondary_text: 'Hawassa' } }], 'OK'), 10); };
  function Svc() {} Svc.prototype.getDetails = function (rq, cb) { setTimeout(() => cb({ name: 'Tabor Hotel', formatted_address: 'Tabor Hotel, Hawassa', geometry: { location: ll(7.0702, 38.4801) } }, 'OK'), 10); };
  window.google = { maps: { Map, Geocoder, ControlPosition: { RIGHT_CENTER: 1 }, places: { AutocompleteService: Auto, AutocompleteSessionToken: function () {}, PlacesService: Svc } } };
  window.__mock = { drag(a, b) { (L.dragstart || []).forEach(f => f()); center = { lat: a, lng: b }; setTimeout(() => (L.idle || []).forEach(f => f()), 30); }, center: () => center, type: () => type };
};
async function load(b, HOST, W, theme, lang, page) {
  const ctx = await b.newContext({ viewport: { width: W, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th, pg]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_theme', th);
    localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: pg === 'driver' ? 'driver' : 'customer', roles: ['driver', 'customer'], name: 'Tesfaye M', phone: '0911000218' })); }, [lang, theme, page]);
  ctx.setDefaultTimeout(6000); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  await p.route('**/api/boot.php**', async r => { const u = new URL(r.request().url()); const a = u.searchParams.get('action') || u.searchParams.get('a'); const send = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
    if (a === 'get_patch_info') return send({ version: 'v27' }); if (a === 'driver_get_debt') return send({ owed: 0, limit: 500, blocked: false, left: 500 }); send({}); });
  await p.goto(HOST + '/delivery/' + page + '/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3500);
  await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  if (page === 'ride') await p.evaluate(() => { try { if (typeof window.switchRideTab === 'function') window.switchRideTab('book'); } catch (e) { /* forced below */ } const v = document.getElementById('view-book'); if (v && getComputedStyle(v).display === 'none') v.style.display = 'block'; });
  return { p, ctx, errs };
}
const rect = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, sel);
async function screenChecks(p, tag, W, theme) {
  const bad = await p.evaluate(() => { const o = []; document.querySelectorAll('#epp *').forEach(e => { if (!e.childNodes) return; for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent.trim() && getComputedStyle(e).display !== 'none') { const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 13) o.push(e.className + ':' + fs); } }); return o; });
  t(tag + 'all text is 13px or more', bad.length === 0, bad.join()); 
  const sz = await p.evaluate(() => [...document.querySelectorAll('#epp button')].filter(e => !e.hidden && e.offsetParent !== null).map(e => { const r = e.getBoundingClientRect(); return [e.className, Math.round(r.width), Math.round(r.height)]; }));
  t(tag + 'every button is 44px or more', sz.length > 3 && sz.every(s => s[1] >= 43.5 && s[2] >= 43.5), JSON.stringify(sz.filter(s => s[1] < 43.5 || s[2] < 43.5)));
  const cols = await p.evaluate(() => { const g = s => { const e = document.querySelector(s); return e ? [getComputedStyle(e).color, getComputedStyle(document.querySelector('.epp-sheet')).backgroundColor] : null; }; return { addr: g('#epp-addr'), title: g('.epp-title'), ok: (() => { const e = document.querySelector('#epp-ok'); return [getComputedStyle(e).color, getComputedStyle(e).backgroundColor]; })() }; });
  for (const k of ['addr', 'title', 'ok']) t(tag + k + ' text contrast AA', cols[k] && ratio(cols[k][0], cols[k][1]) >= 4.5, JSON.stringify(cols[k]));
  t(tag + 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  const pin = await rect(p, '#epp-pin'); t(tag + 'the pin is in the centre of the screen', pin && Math.abs(pin.x - W / 2) < 3 && Math.abs(pin.y - 400) < 3, JSON.stringify(pin));
}
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const pg of ['ride', 'driver']) { const idx = fs.readFileSync(path.join(D, 'delivery/' + pg + '/index.html'), 'utf8'); t(pg + '/index.html loads the pin screen files', /etel-pin-pick\.css/.test(idx) && /etel-pin-pick\.js/.test(idx) && new RegExp(pg + '-pin-pick\\.js').test(idx)); }
  for (const W of (process.env.ONE ? [390] : [360, 390, 430])) for (const theme of (process.env.ONE ? ['light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? ['en'] : ['en', 'am'])) for (const pg of ['ride', 'driver']) {
    const tag = pg + ' ' + W + '/' + theme + '/' + lang + ': ', am = lang === 'am'; const r = await load(b, HOST, W, theme, lang, pg); const p = r.p;
    try {
      await p.evaluate(() => { window.__calls = []; window.setPickup = (a, c, d) => window.__calls.push(['pickup', a, c, d]); window.setDropoff = (a, c, d) => window.__calls.push(['dropoff', a, c, d]); window.navigateTo = (a, c) => window.__calls.push(['nav', a, c]); });
      let opener; if (pg === 'ride') {
        await p.waitForSelector('[data-rpp="pickup"]', { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(700);
        const bt = await p.evaluate(() => ['pickup', 'dropoff'].map(k => { const e = document.querySelector('[data-rpp="' + k + '"]'); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), e.getAttribute('aria-label')]; }));
        t(tag + 'two Choose on map buttons, 44px', bt[0] && bt[1] && bt[0][0] >= 43 && bt[0][1] >= 43 && bt[1][0] >= 43 && bt[1][1] >= 43, JSON.stringify(bt));
        t(tag + 'button has a name', bt[0] && bt[0][2] && bt[0][2].length > 3, JSON.stringify(bt)); opener = '[data-rpp="pickup"]';
      } else { await p.waitForSelector('[data-dpp]', { state: 'attached', timeout: 8000 }).catch(() => {}); opener = '[data-dpp]'; await p.evaluate(() => { const h = document.getElementById('d2-home'); if (h) h.setAttribute('data-state', 'online'); }); }
      await p.evaluate(MOCK); const had = await p.evaluate(s => !!document.querySelector(s), opener); t(tag + 'the opener exists', had); if (!had) { fails.push(tag + 'stopped'); await r.ctx.close(); continue; }
      await p.evaluate(s => document.querySelector(s).click(), opener); await p.waitForSelector('#epp #epp-addr:not(.wait)', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(300);
      t(tag + 'the pin screen opens', await p.evaluate(() => !!document.getElementById('epp') && document.documentElement.hasAttribute('data-epp')));
      const A0 = await p.evaluate(() => document.getElementById('epp-addr').textContent); t(tag + 'the address shows under the pin', /Mock Street 7\.062/.test(A0), A0);
      await screenChecks(p, tag, W, theme);
      await p.evaluate(() => window.__mock.drag(7.0555, 38.4700)); await p.waitForTimeout(150);
      const A1 = await p.evaluate(() => document.getElementById('epp-addr').textContent); t(tag + 'moving the map changes the address', /Mock Street 7\.056/.test(A1), A1);
      await p.fill('#epp-q', 'tab'); await p.waitForSelector('.epp-opt', { timeout: 3000 }).catch(() => {});
      const n = await p.evaluate(() => document.querySelectorAll('.epp-opt').length); if (process.env.DBG && !n) console.log(await p.evaluate(() => JSON.stringify({q: document.getElementById('epp-q').value, l: document.getElementById('epp-list').outerHTML.slice(0, 200), err: window.__etelEarlyErrors}))); t(tag + 'search shows two places', n === 2, String(n));
      if (process.env.DBG) console.log(await p.evaluate(() => { const e = document.querySelector('.epp-opt'), r = e.getBoundingClientRect(), h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return JSON.stringify([r.x, r.y, r.width, r.height]) + (h ? h.tagName + '#' + h.id + '.' + h.className : 'null'); }));
      await p.click('.epp-opt[data-i="0"]'); await p.waitForTimeout(300);
      const C = await p.evaluate(() => window.__mock.center()); t(tag + 'picking a place moves the map there', Math.abs(C.lat - 7.0702) < 1e-6 && Math.abs(C.lng - 38.4801) < 1e-6, JSON.stringify(C));
      const A2 = await p.evaluate(() => document.getElementById('epp-addr').textContent); t(tag + 'the address is the place', /Tabor Hotel/.test(A2), A2);
      await p.click('[data-epp="layers"]'); t(tag + 'the layers button switches to satellite', await p.evaluate(() => window.__mock.type()) === 'hybrid');
      await p.click('#epp-ok'); await p.waitForTimeout(200);
      t(tag + 'the screen closes after Confirm', await p.evaluate(() => !document.getElementById('epp') && !document.documentElement.hasAttribute('data-epp')));
      const calls = await p.evaluate(() => window.__calls); const c0 = calls[0] || [];
      if (pg === 'ride') t(tag + 'Confirm calls setPickup with the pin spot and address', c0[0] === 'pickup' && Math.abs(c0[1] - 7.0702) < 1e-6 && Math.abs(c0[2] - 38.4801) < 1e-6 && /Tabor Hotel/.test(c0[3] || ''), JSON.stringify(calls));
      else t(tag + 'Navigate here calls navigateTo with the pin spot', c0[0] === 'nav' && Math.abs(c0[1] - 7.0702) < 1e-6 && Math.abs(c0[2] - 38.4801) < 1e-6, JSON.stringify(calls));
      if (pg === 'ride') { await p.evaluate(() => document.querySelector('[data-rpp="dropoff"]').click()); await p.waitForSelector('#epp-addr:not(.wait)', { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(200);
        t(tag + 'drop-off pin shows the letter B', await p.evaluate(() => /B/.test(document.querySelector('.epp-mark').textContent)));
        await p.evaluate(() => window.__mock.drag(7.05, 38.47)); await p.waitForTimeout(150); await p.click('#epp-ok'); await p.waitForTimeout(150);
        const c1 = (await p.evaluate(() => window.__calls))[1] || []; t(tag + 'drop-off Confirm calls setDropoff', c1[0] === 'dropoff' && Math.abs(c1[1] - 7.05) < 1e-6, JSON.stringify(c1)); }
      await p.evaluate(s => document.querySelector(s).click(), opener); await p.waitForSelector('#epp', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(200); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
      const k = await p.evaluate(() => ({ gone: !document.getElementById('epp'), n: window.__calls.length }));
      t(tag + 'Escape leaves without calling', k.gone && k.n === (pg === 'ride' ? 2 : 1), JSON.stringify(k));
      await p.evaluate(s => document.querySelector(s).click(), opener); await p.waitForSelector('#epp', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(150); await p.click('[data-epp="close"]'); await p.waitForTimeout(150);
      t(tag + 'the close button leaves', await p.evaluate(() => !document.getElementById('epp')));
      if (am) { await p.evaluate(s => document.querySelector(s).click(), opener); await p.waitForSelector('#epp', { timeout: 3000 }).catch(() => {}); const tt = await p.evaluate(() => document.querySelector('#epp').textContent + ' ' + document.getElementById('epp-q').placeholder); t(tag + 'Amharic words show', /[ሀ-፿]/.test(tt), tt); await p.keyboard.press('Escape'); }
      t(tag + 'no page errors', r.errs.length === 0, r.errs.join(' | '));
    } catch (e) { fails.push(tag + 'CRASH ' + e.message.split('\n').slice(0, 9).join(' ')); }
    await r.ctx.close();
  }
  // outside the area: Confirm is off
  { const r = await load(b, HOST, 390, 'light', 'en', 'ride'); const p = r.p; try {
    await p.evaluate(() => { window.EtelArea = { get: () => ({ lat: 7.0621, lng: 38.4763, km: 5 }) }; window.setPickup = () => {}; }); await p.waitForSelector('[data-rpp="pickup"]', { timeout: 8000 }).catch(() => {}); await p.evaluate(MOCK);
    await p.evaluate(() => document.querySelector('[data-rpp="pickup"]').click()); await p.waitForSelector('#epp-addr', { timeout: 4000 }); await p.waitForTimeout(300);
    await p.evaluate(() => window.__mock.drag(8.5, 39.5)); await p.waitForTimeout(150);
    const o = await p.evaluate(() => ({ dis: document.getElementById('epp-ok').disabled, bad: document.getElementById('epp-addr').classList.contains('bad'), tx: document.getElementById('epp-addr').textContent }));
    t('outside the area: Confirm is off and the line says so', o.dis && o.bad && /outside the area/.test(o.tx), JSON.stringify(o)); } catch (e) { fails.push('outside CRASH ' + e.message.split('\n')[0]); } await r.ctx.close(); }
  await b.close(); srv.close(); console.log('pass ' + pass + ' fail ' + fails.length); fails.slice(0, 40).forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
