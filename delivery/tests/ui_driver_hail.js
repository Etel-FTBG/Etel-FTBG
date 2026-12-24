// Driver app D10b (Street Hail pop-up, the driver code card and its full screen view), the REAL driver page with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_hail.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_hail.js   (fails on the old code)   ONE=1 = 390 / light / English only
// At 360/390/430 wide, light and dark, English and Amharic:
//  driver code card: stays on Home (Home used to wipe it empty every second), the code, a QR button 44px+, three quiet buttons (no second gold button on Home), 13px+ text
//  full screen: dialog with a big QR on white, the code in 48px letters, Close and Copy 44px+, Escape closes and gives the focus back
//  Street Hail pop-up (opened by the old Home button): one clean sheet, 20px title, 48px field, chips 2 / 5 / 10 / other km / Open, ONE gold "Link customer" button, amber (never red) messages;
//   checks (who, km, GPS) each show a message; a good link posts {phone, km, lat, lng} (Open posts open:1), shows "Linked: Abel", closes and makes the trip the active ride; a server "no" shows its text;
//   QR scan not supported = a message; Escape closes; no price line (the server prices the trip); no emoji, no gradient, no red, contrast AA, no sideways scroll, no page errors; desktop 1366 styled
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end('no'); } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(fs.readFileSync(p)); });
async function load(b, HOST, W, theme, lang, sc, H) {
  const ctx = await b.newContext({ viewport: { width: W, height: H || 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'driver', roles: ['driver'], name: 'Tesfaye M', phone: '0911000218' }));
    window.__clip = []; try { navigator.clipboard.writeText = function (x) { window.__clip.push(x); return Promise.resolve(); }; } catch (e) {} }, [lang, theme]);
  const p = await ctx.newPage(); const errs = [], hails = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  await p.route('**/api/boot.php**', async r => { const u = new URL(r.request().url()); let a = u.searchParams.get('action'), body = {}; try { body = JSON.parse(r.request().postData() || '{}'); if (!a) a = body.action; } catch (e) {}
    const j = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
    if (a === 'get_patch_info') return j({ version: 'v27' });
    if (a === 'driver_get_debt') return j({ owed: 100, limit: 500, blocked: false });
    if (a === 'driver_hail_code') return j({ code: '3B45', link: 'https://ride.etel.et/?hail=3B45' });
    if (a === 'driver_hail_customer') { hails.push(body); if (sc === 'no') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: false, message: 'No ETEL account found for that number.' }) }); return j({ id: 555, status: 'accepted', passenger_name: 'Abel', pickup_address: 'Here', dropoff_address: '' }); }
    j({}); });
  await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3500);
  await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  await p.waitForFunction(() => document.querySelector('#hc-card .hc-code'), null, { timeout: 15000 }).catch(() => {}); await p.evaluate(() => { window.DRV.isOnline = true; }); await p.waitForTimeout(3500);   // the driver code card is part of the ONLINE Home (D2)
  return { p, ctx, errs, hails };
}
const lum = c => { const m = c.match(/[\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const AUDIT = sel => { const root = document.querySelector(sel); if (!root) return null; const vis = e => e && e.offsetParent !== null || (e && e.getClientRects().length > 0), cs = e => getComputedStyle(e), small = [], grad = [], red = [];
  const redish = c => { const m = c.match(/[\d.]+/g); return m && (m[3] === undefined || +m[3] > 0.5) && +m[0] > 190 && +m[1] < 90 && +m[2] < 90; };
  [root, ...root.querySelectorAll('*')].forEach(e => { const c = cs(e); if (/gradient/.test(c.backgroundImage)) grad.push(e.className); if (redish(c.color) || redish(c.backgroundColor) || redish(c.borderTopColor)) red.push(e.className + ' ' + c.color); if (vis(e)) { const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(c.fontSize) < 13) small.push(e.className + ':' + c.fontSize); } });
  return { small, grad, red, emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(root.textContent), font: cs(root).fontFamily, scrollX: document.documentElement.scrollWidth > innerWidth + 2 }; };
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/driver/index.html'), 'utf8');
  t('driver/index.html loads driver-hail.js and driver-hail.css', /driver-hail\.js/.test(idx) && /driver-hail\.css/.test(idx));
  for (const W of (process.env.ONE ? [390] : [360, 390, 430])) for (const theme of (process.env.ONE ? ['light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? ['en'] : ['en', 'am'])) {
    const tag = W + '/' + theme + '/' + lang + ': ', am = lang === 'am', AM = /[\u1200-\u137f]/;
    const r = await load(b, HOST, W, theme, lang, 'ok'); const p = r.p;
    try {
      // the driver code card
      const C = await p.evaluate(() => { const c = document.getElementById('hc-card'); if (!c) return null; const cs = e => getComputedStyle(e), q = c.querySelector('.hc-qrbtn'), hb = document.querySelector('.hail-btn-full'), btns = [...c.querySelectorAll('.hc-btn')];
        const gold = [...document.querySelectorAll('#d2-home button')].filter(e => e.offsetParent !== null && /rgb\(2[0-9]{2}, 1[5-9][0-9], \d{1,2}\)|rgb\(24[0-9], 19[0-9], 4[0-9]\)/.test(cs(e).backgroundColor)).length;
        return { inHome: document.getElementById('d2-home').contains(c), code: (c.querySelector('.hc-code') || {}).textContent, kids: c.children.length, qr: !!c.querySelector('.hc-qr canvas, .hc-qr img'), qh: q && Math.round(q.getBoundingClientRect().height), qw: q && Math.round(q.getBoundingClientRect().width),
          btns: btns.map(x => ({ t: x.textContent.trim(), h: Math.round(x.getBoundingClientRect().height), bg: cs(x).backgroundColor })), gold, hailH: hb && Math.round(hb.getBoundingClientRect().height), cardBg: cs(c).backgroundColor, h3: (c.querySelector('.hc-h') || {}).textContent, codeFg: c.querySelector('.hc-code') && cs(c.querySelector('.hc-code')).color }; });
      t(tag + 'the driver code card stays on Home with its code (Home used to wipe it) (' + (C && C.code) + ')', C && C.inHome && C.code === '3B45' && C.kids >= 3, JSON.stringify(C && [C.inHome, C.code, C.kids]));
      t(tag + 'the card has a QR (44px+ button) and three quiet buttons; no gold button on the online Home', C && C.qr && C.qh >= 44 && C.qw >= 44 && C.btns.length === 3 && C.btns.every(x => x.h >= 44 && x.bg === 'rgba(0, 0, 0, 0)') && C.gold === 0, JSON.stringify(C && [C.qh, C.btns, C.gold]));
      t(tag + 'the old Street Hail button on Home is a quiet 48px button (' + (C && C.hailH) + ')', C && C.hailH >= 48, JSON.stringify(C && C.hailH));
      t(tag + 'the card title and code are readable on the card', C && ratio(C.codeFg, C.cardBg) >= 4.5, JSON.stringify(C && [C.codeFg, C.cardBg]));
      // full screen
      await p.evaluate(() => { const q = document.querySelector('#hc-card .hc-qrbtn'); q.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(300);
      await p.evaluate(() => document.querySelector('#hc-card .hc-qrbtn').focus()); await p.keyboard.press('Enter'); await p.waitForSelector('#hc-full', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(800);
      const Fu = await p.evaluate(() => { const f = document.getElementById('hc-full'); if (!f) return null; const cs = e => getComputedStyle(e), qr = f.querySelector('.hc-full-qr'), qi = qr.querySelector('canvas, img'), code = f.querySelector('.hc-full-code'), x = f.querySelector('.hc-full-x'), cp = f.querySelector('.hc-btn'), h = f.querySelector('h2');
        return { role: f.getAttribute('role'), modal: f.getAttribute('aria-modal'), qrW: Math.round(qr.getBoundingClientRect().width) - 32, tile: cs(qr).backgroundColor, code: code.textContent, cfs: cs(code).fontSize, cFg: cs(code).color, bg: cs(f).backgroundColor, xw: Math.round(x.getBoundingClientRect().width), xh: Math.round(x.getBoundingClientRect().height), cph: Math.round(cp.getBoundingClientRect().height), h: h.textContent.trim(), hfs: cs(h).fontSize, focusX: document.activeElement === x, sub: cs(f.querySelector('.hc-full-sub')).color }; });
      const FA = await p.evaluate(AUDIT, '#hc-full');
      t(tag + 'full screen opens as a modal dialog with the focus on Close', Fu && Fu.role === 'dialog' && Fu.modal === 'true' && Fu.focusX, JSON.stringify(Fu && [Fu.role, Fu.modal, Fu.focusX]));
      t(tag + 'full screen: a big QR (180px+) on a white tile, the code in 48px letters, title 20px', Fu && Fu.qrW >= 180 && /255, 255, 255/.test(Fu.tile) && Fu.code === '3B45' && Fu.cfs === '48px' && Fu.hfs === '20px', JSON.stringify(Fu && [Fu.qrW, Fu.tile, Fu.cfs, Fu.hfs]));
      t(tag + 'full screen: Close and Copy are 44px+, text readable (AA)', Fu && Fu.xw >= 44 && Fu.xh >= 44 && Fu.cph >= 44 && ratio(Fu.cFg, Fu.bg) >= 4.5 && ratio(Fu.sub, Fu.bg) >= 4.5, JSON.stringify(Fu && [Fu.xw, Fu.xh, Fu.cph, Fu.cFg, Fu.sub, Fu.bg]));
      t(tag + 'full screen: no emoji, no gradient, no red, text 13px+', FA && !FA.emoji && FA.grad.length === 0 && FA.red.length === 0 && FA.small.length === 0, JSON.stringify(FA && [FA.emoji, FA.grad, FA.red, FA.small]));
      await p.click('#hc-full .hc-btn'); await p.waitForTimeout(300); const clip = await p.evaluate(() => window.__clip.join()); t(tag + 'Copy puts the code on the clipboard (' + clip + ')', /3B45/.test(clip), clip);
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      const back = await p.evaluate(() => ({ gone: !document.getElementById('hc-full'), focus: document.activeElement && document.activeElement.className })); t(tag + 'Escape closes the full screen and the focus goes back to the QR button', back.gone && /hc-qrbtn/.test(back.focus), JSON.stringify(back));
      // Street Hail
      await p.evaluate(() => { const b = document.querySelector('.hail-btn-full'); b.scrollIntoView({ block: 'center' }); b.focus(); }); await p.waitForTimeout(300);
      await p.evaluate(() => { document.querySelector('.hail-btn-full').click(); }); await p.waitForSelector('#d10b-hail', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(400);
      const H = await p.evaluate(() => { const el = document.getElementById('d10b-hail'); if (!el) return null; const cs = e => getComputedStyle(e), sh = el.querySelector('.d10b-sheet'), h = el.querySelector('h2'), who = el.querySelector('#d10b-who'), go = el.querySelector('#d10b-go'), x = el.querySelector('.d10b-x'), chips = [...el.querySelectorAll('.d10b-chip')], km = el.querySelector('#d10b-km'), sub = el.querySelector('.d10b-sub'), lab = el.querySelector('.d10b-l'), scan = el.querySelector('.d10b-scan'), cancel = el.querySelector('.d10b-cancel');
        const gold = [...el.querySelectorAll('button')].filter(e => /rgb\(2[0-9]{2}, 1[5-9][0-9], \d{1,2}\)|rgb\(24[0-9], 19[0-9], 4[0-9]\)/.test(cs(e).backgroundColor)).length;
        return { old: !!document.getElementById('hail-modal'), role: el.getAttribute('role'), modal: el.getAttribute('aria-modal'), title: h.textContent.trim(), hfs: cs(h).fontSize, hFg: cs(h).color, bg: cs(sh).backgroundColor, img: cs(sh).backgroundImage, whoH: Math.round(who.getBoundingClientRect().height), goH: Math.round(go.getBoundingClientRect().height), goBg: cs(go).backgroundColor, goFg: cs(go).color, goImg: cs(go).backgroundImage,
          xw: Math.round(x.getBoundingClientRect().width), chips: chips.map(c => [c.textContent.trim(), Math.round(c.getBoundingClientRect().height), c.getAttribute('aria-pressed'), cs(c).textTransform]), kmH: Math.round(km.getBoundingClientRect().height), gold, subFg: cs(sub).color, subTt: cs(sub).textTransform, labFg: cs(lab).color, labTt: cs(lab).textTransform, scanH: Math.round(scan.getBoundingClientRect().height), cancelH: Math.round(cancel.getBoundingClientRect().height), focusWho: document.activeElement === who, price: /ETB\s*120|30\/km/.test(el.textContent), text: el.textContent }; });
      const HA = await p.evaluate(AUDIT, '#d10b-hail');
      t(tag + 'the old Street Hail button opens the NEW sheet (not the old dark box); modal dialog, focus in the field', H && !H.old && H.role === 'dialog' && H.modal === 'true' && H.focusWho, JSON.stringify(H && [H.old, H.role, H.focusWho]));
      t(tag + 'sheet: title 20px readable, field 48px, close 44px, scan and cancel 48px+, ONE gold "Link customer" 52px (flat, readable)', H && H.hfs === '20px' && ratio(H.hFg, H.bg) >= 4.5 && H.whoH >= 48 && H.xw >= 44 && H.scanH >= 48 && H.cancelH >= 48 && H.goH >= 52 && H.goImg === 'none' && H.gold === 1 && ratio(H.goFg, H.goBg) >= 4.5 && (am ? AM.test(H.title) : H.title === 'Street Hail'), JSON.stringify(H && [H.hfs, H.whoH, H.xw, H.goH, H.gold, H.title]));
      t(tag + 'chips 2 / 5 / 10 km, the other-km field and Open are 44px+ (not upper case); text and labels use the quiet colours and no price line', H && H.chips.length === 4 && H.chips.every(c => c[1] >= 44 && c[3] === 'none') && H.kmH >= 44 && H.subTt === 'none' && H.labTt === 'none' && ratio(H.subFg, H.bg) >= 4.5 && ratio(H.labFg, H.bg) >= 4.5 && !H.price, JSON.stringify(H && [H.chips, H.kmH, H.subFg, H.labFg, H.price]));
      t(tag + 'sheet: no emoji, no gradient, no red, text 13px+, no sideways scroll', HA && !HA.emoji && HA.grad.length === 0 && HA.red.length === 0 && HA.small.length === 0 && !HA.scrollX, JSON.stringify(HA && [HA.emoji, HA.grad, HA.red, HA.small, HA.scrollX]));
      const say = () => p.evaluate(() => { const m = document.getElementById('d10b-msg'); return m && !m.hidden ? m.textContent.trim() : ''; });
      await p.click('#d10b-go'); let m = await say(); t(tag + 'nothing typed: it asks for the phone or the QR (' + m + ')', am ? AM.test(m) : /Enter the customer phone/.test(m), m);
      const mc = await p.evaluate(() => { const e = document.getElementById('d10b-msg'), c = getComputedStyle(e); return [e.getAttribute('data-k'), c.color, c.backgroundColor]; }); t(tag + 'that message is amber and readable', mc[0] === 'warn' && ratio(mc[1], mc[2]) >= 4.5, JSON.stringify(mc));
      await p.fill('#d10b-who', 'E1616'); await p.click('#d10b-go'); m = await say(); t(tag + 'no distance: it asks for the agreed km', am ? AM.test(m) : /agreed km/.test(m), m);
      await p.click('[data-km="5"]'); const pr = await p.evaluate(() => [...document.querySelectorAll('#d10b-hail .d10b-chip')].map(c => c.getAttribute('aria-pressed')).join()); t(tag + 'a tap on 5 km chooses it and shows the agreed distance (' + pr + ')', pr === 'false,true,false,false' && /5/.test(await p.textContent('#d10b-fare')), pr);
      await p.evaluate(() => { window.DRV.currentLat = null; window.DRV.currentLng = null; }); await p.click('#d10b-go'); m = await say(); t(tag + 'no GPS yet: it says to wait for the location', am ? AM.test(m) : /GPS/.test(m), m);
      await p.fill('#d10b-km', '3.5'); const pr2 = await p.evaluate(() => [...document.querySelectorAll('#d10b-hail .d10b-chip')].map(c => c.getAttribute('aria-pressed')).join()); t(tag + 'typing your own km clears the chips (' + pr2 + ')', pr2 === 'false,false,false,false' && /3\.5/.test(await p.textContent('#d10b-fare')), pr2);
      await p.evaluate(() => { window.DRV.currentLat = 7.06; window.DRV.currentLng = 38.47; });
      await p.click('#d10b-go'); await p.waitForTimeout(500); m = await say(); t(tag + 'a good link: "Linked: Abel"', /Abel/.test(m), m);
      await p.waitForTimeout(1500);
      const post = r.hails[0]; t(tag + 'it posted {phone, km 3.5, lat, lng} (' + JSON.stringify(post) + ')', post && post.phone === 'E1616' && post.km === 3.5 && post.lat === 7.06 && post.lng === 38.47 && post.open === undefined, JSON.stringify(post));
      const after = await p.evaluate(() => ({ closed: !document.getElementById('d10b-hail'), ride: window.DRV.activeRide && window.DRV.activeRide.id })); t(tag + 'the sheet closes and the trip is the active ride', after.closed && after.ride === 555, JSON.stringify(after));
      t(tag + 'no page errors (' + r.errs.slice(0, 2).join(' | ') + ')', r.errs.length === 0);
    } catch (e) { t(tag + 'test run', false, String(e).slice(0, 240)); }
    await r.ctx.close();
  }
  { const r = await load(b, HOST, 390, 'light', 'en', 'ok'); const p = r.p; try {
      await p.evaluate(() => { const b = document.querySelector('.hail-btn-full'); b.focus(); b.click(); }); await p.waitForSelector('#d10b-hail'); await p.click('#d10b-hail [data-a="scan"]'); await p.waitForTimeout(300);
      const sm = await p.evaluate(() => { const m = document.getElementById('d10b-msg'); return m && !m.hidden ? m.textContent : ''; }); t('QR scan not supported here: it says to type the number (' + sm + ')', /QR scan is not supported|camera|Camera/.test(sm), sm);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300); const back = await p.evaluate(() => ({ gone: !document.getElementById('d10b-hail'), focus: document.activeElement && document.activeElement.className })); t('Escape closes the sheet and the focus goes back to the Street Hail button', back.gone && /hail-btn-full/.test(back.focus), JSON.stringify(back));
      await p.evaluate(() => { window.DRV.currentLat = 7.06; window.DRV.currentLng = 38.47; const b = document.querySelector('.hail-btn-full'); b.focus(); b.click(); }); await p.waitForSelector('#d10b-hail'); await p.fill('#d10b-who', '0911223344'); await p.click('#d10b-hail [data-a="open"]');
      const pr = await p.evaluate(() => [...document.querySelectorAll('#d10b-hail .d10b-chip')].map(c => c.getAttribute('aria-pressed')).join()); t('Open: the chip is chosen and the GPS meter line shows (' + pr + ')', pr === 'false,false,false,true' && /GPS meter/.test(await p.textContent('#d10b-fare')), pr);
      await p.click('#d10b-go'); await p.waitForTimeout(600); const post = r.hails[0]; t('Open posts open:1 and km 0', post && post.open === 1 && post.km === 0 && post.phone === '0911223344', JSON.stringify(post));
    } catch (e) { t('open/scan run', false, String(e).slice(0, 220)); } await r.ctx.close(); }
  { const r = await load(b, HOST, 390, 'light', 'en', 'no'); const p = r.p; try {
      await p.evaluate(() => { window.DRV.currentLat = 7.06; window.DRV.currentLng = 38.47; document.querySelector('.hail-btn-full').click(); }); await p.waitForSelector('#d10b-hail'); await p.fill('#d10b-who', '0900000000'); await p.click('[data-km="2"]'); await p.click('#d10b-go'); await p.waitForTimeout(900);
      const v = await p.evaluate(() => { const m = document.getElementById('d10b-msg'), g = document.getElementById('d10b-go'); return { text: m.textContent, k: m.getAttribute('data-k'), dis: g.disabled, label: g.textContent.trim(), open: !!document.getElementById('d10b-hail') }; });
      t('a server "no" shows its own text in amber, the button works again and the sheet stays', /No ETEL account found/.test(v.text) && v.k === 'warn' && !v.dis && v.label === 'Link customer' && v.open, JSON.stringify(v)); } catch (e) { t('no run', false, String(e).slice(0, 220)); } await r.ctx.close(); }
  { const r = await load(b, HOST, 1366, 'light', 'en', 'ok', 760); const p = r.p; try {
      await p.evaluate(() => { document.querySelector('.hail-btn-full').click(); }); await p.waitForSelector('#d10b-hail'); const w = await p.evaluate(() => Math.round(document.querySelector('#d10b-hail .d10b-sheet').getBoundingClientRect().width));
      await p.keyboard.press('Escape'); await p.evaluate(() => { document.querySelector('#hc-card .hc-qrbtn').click(); }); await p.waitForSelector('#hc-full'); const fw = await p.evaluate(() => Math.round(document.querySelector('#hc-full .hc-full-body').getBoundingClientRect().width));
      t('desktop 1366: the sheet is not wider than 560px and the full screen view keeps its content narrow (' + w + ', ' + fw + ')', w <= 560 && fw <= 560, JSON.stringify([w, fw])); } catch (e) { t('desktop run', false, String(e).slice(0, 220)); } await r.ctx.close(); }
  await b.close(); srv.close();
  console.log('PASS ' + pass + ' / FAIL ' + fails.length); fails.forEach(f => console.log('FAIL: ' + f)); process.exit(fails.length ? 1 : 0);
})();
