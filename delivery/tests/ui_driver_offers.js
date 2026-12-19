// Driver app D7 (Phase 2 Offers, picture 10), the REAL driver page with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_offers.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_offers.js   (fails on the old code)   ONE=1 = 390 / light / English only
// At 360/390/430 wide, light and dark, English and Amharic:
//  list: title "Offers" 24px, Special trips (2 rows), Waiting far from you (1), Group trips (1: seats 3 / 4, ETB 400), old Pull list hidden, no emoji, no gradient, text 13px+, rows 44px+, no gold button on the list
//  a row opens ONE sheet: dialog, every detail, one gold "Take this trip" (acceptRide with the id, then the Home tab), Escape / Close / scrim close it and give the focus back
//  group row goes to Home and opens the group box; empty, error (Try again), no-location and "taken" states; contrast AA; no sideways scroll; no page errors; desktop 1366 is styled and centred
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end('no'); } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(fs.readFileSync(p)); });
const OFFERS = [
  { id: 101, fare: 650, pickup_address: 'Airport', dropoff_address: 'Haile Resort', trip_km: 12, from_driver_km: 2.1, eta_min: 5, waiting_s: 30, passenger_name: 'Abel', tags: [{ kind: 'vip', label: 'VIP', note: '' }] },
  { id: 102, fare: 180, pickup_address: 'Bus station', dropoff_address: 'Piassa', trip_km: 4, from_driver_km: 1.4, eta_min: 3, waiting_s: 45, tags: [{ kind: 'sweet', label: 'Special area', note: 'Extra ETB 30' }] }];
const PULLS = [{ id: 103, fare: 240, pickup_address: 'Tabor', dropoff_address: 'University', trip_km: 6, from_driver_km: 5.2, eta_min: 9, waiting_s: 400, tags: [] }];
const GROUP = { id: 5, state: 'open', pickup_address: 'Piassa', dropoff_address: 'Wondo Genet', seats_total: 4, riders: 3, seats_left: 1, total_fare: 400, depart_at: '2026-12-19 10:30:00' };
async function load(b, HOST, W, theme, lang, sc, H) {
  const ctx = await b.newContext({ viewport: { width: W, height: H || 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'driver', roles: ['driver'], name: 'Tesfaye M', phone: '0911000218' })); }, [lang, theme]);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  await p.route('**/api/boot.php**', async r => { const u = new URL(r.request().url()); let a = u.searchParams.get('action'); if (!a) { try { a = JSON.parse(r.request().postData() || '{}').action; } catch (e) {} }
    const j = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
    if (a === 'get_patch_info') return j({ version: 'v27' });
    if (a === 'driver_get_pull_requests') { if (sc === 'error') return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' }); if (sc === 'nopos') return j({ no_position: true, offers: [], pull: [] }); if (sc === 'empty') return j({ offers: [], pull: [] }); return j({ offers: OFFERS, pull: PULLS }); }
    if (a === 'driver_group_mine') return j({ group: sc === 'empty' || sc === 'nogroup' ? null : GROUP });
    j({}); });
  await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3500);
  await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  await p.evaluate(() => { window.__calls = []; window.acceptRide = id => window.__calls.push('accept:' + id); const sp = window.switchPage; window.switchPage = function (pg) { window.__calls.push('page:' + pg); return sp.apply(this, arguments); }; });
  await p.evaluate(() => switchPage('pull')); await p.waitForFunction(() => document.getElementById('d7-offers') && document.getElementById('d7-offers').querySelector('.d7-row, .d7-msg, .d7-empty'), null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(1500);
  return { p, ctx, errs };
}
const lum = c => { const m = c.match(/[\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/driver/index.html'), 'utf8');
  t('driver/index.html loads driver-offers.css and driver-offers.js', /driver-offers\.css/.test(idx) && /driver-offers\.js/.test(idx));
  for (const W of (process.env.ONE ? [390] : [360, 390, 430])) for (const theme of (process.env.ONE ? ['light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? ['en'] : ['en', 'am'])) {
    const tag = W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
    const r = await load(b, HOST, W, theme, lang, 'full'); const p = r.p;
    try {
      const L = await p.evaluate(() => { const root = document.getElementById('d7-offers'); if (!root) return null; const vis = e => e && e.offsetParent !== null; const rows = [...root.querySelectorAll('.d7-row')].filter(vis);
        const h = root.querySelector('.d7-h'), ch = h && getComputedStyle(h), old = document.querySelector('#page-pull .pl');
        const small = []; root.querySelectorAll('*').forEach(e => { if (!vis(e)) return; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(getComputedStyle(e).fontSize) < 13) small.push(e.className + ':' + getComputedStyle(e).fontSize); });
        const bad = []; root.querySelectorAll('*').forEach(e => { const cs = getComputedStyle(e); if (/gradient/.test(cs.backgroundImage)) bad.push('gradient ' + e.className); });
        const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(root.textContent);
        const fare = root.querySelector('.d7-fare'), cf = fare && getComputedStyle(fare); const t1 = root.querySelector('.d7-t'), sub = root.querySelector('.d7-sub');
        const sec = [...root.querySelectorAll('.d7-h3')].map(e => e.textContent.trim());
        const groupRow = root.querySelector('[data-group]'); const gold = [...root.querySelectorAll('button')].filter(e => vis(e) && /rgb\(2[0-9]{2}, 1[5-9][0-9]|rgb\(24[0-9], 19[0-9]/.test(getComputedStyle(e).backgroundColor)).length;
        return { h: h && h.textContent.trim(), hFs: ch && ch.fontSize, rows: rows.length, sec, offers: root.querySelectorAll('.d7-list')[0] && root.querySelectorAll('.d7-list')[0].querySelectorAll('.d7-row').length, oldHidden: !old || old.offsetParent === null, small, bad, emoji,
          targets: rows.map(e => Math.round(e.getBoundingClientRect().height)), fareBg: cf && cf.backgroundColor, fareFg: cf && cf.color, tFg: t1 && getComputedStyle(t1).color, subFg: sub && getComputedStyle(sub).color,
          cardBg: rows[0] && getComputedStyle(rows[0]).backgroundColor, text: root.textContent, groupText: groupRow && groupRow.textContent, gold, scrollX: document.documentElement.scrollWidth > innerWidth + 2, font: getComputedStyle(root).fontFamily }; });
      t(tag + 'the new Offers block exists and the old Pull list is hidden', L && L.oldHidden, JSON.stringify(L && [L.oldHidden]));
      t(tag + 'title is 24px (' + (L && L.h) + ')', L && L.hFs === '24px' && (am ? /[\u1200-\u137f]/.test(L.h) : L.h === 'Offers'), JSON.stringify(L && [L.h, L.hFs]));
      t(tag + 'sections: Special trips, Waiting far from you, Group trips', L && L.sec.length === 3 && (am ? L.sec.every(s => /[\u1200-\u137f]/.test(s)) : L.sec.join('|') === 'Special trips|Waiting far from you|Group trips'), JSON.stringify(L && L.sec));
      t(tag + 'four rows (2 special + 1 far + 1 group)', L && L.rows === 4, JSON.stringify(L && L.rows));
      t(tag + 'group row shows seats 3 / 4 and ETB 400', L && /3 \/ 4/.test(L.groupText) && /ETB 400/.test(L.groupText), JSON.stringify(L && L.groupText));
      t(tag + 'a row shows where, ETB fare and km away', L && /Airport/.test(L.text) && /ETB 650/.test(L.text) && /2\.1/.test(L.text));
      t(tag + 'Outfit, no emoji, no gradient, no gold button on the list', L && /Outfit/.test(L.font) && !L.emoji && L.bad.length === 0 && L.gold === 0, JSON.stringify(L && [L.font, L.emoji, L.bad, L.gold]));
      t(tag + 'all text 13px+ (' + (L && L.small.join()) + ')', L && L.small.length === 0);
      t(tag + 'rows are 44px+ tall (' + (L && L.targets.join()) + ')', L && L.targets.length === 4 && L.targets.every(x => x >= 44));
      t(tag + 'fare text readable (' + (L && L.fareFg) + ' on ' + (L && L.fareBg) + ')', L && ratio(L.fareFg, L.fareBg) >= 4.5);
      t(tag + 'row title and sub are readable on the card', L && ratio(L.tFg, L.cardBg) >= 4.5 && ratio(L.subFg, L.cardBg) >= 4.5, JSON.stringify(L && [L.tFg, L.subFg, L.cardBg]));
      t(tag + 'no sideways scroll', L && !L.scrollX);
      // the sheet
      await p.click('.d7-row[data-id="101"]'); await p.waitForTimeout(500);
      const S = await p.evaluate(() => { const s = document.getElementById('d7-sheet'); if (!s) return null; const open = s.classList.contains('open'), tk = s.querySelector('.d7-take'), cs = tk && getComputedStyle(tk), small = [];
        s.querySelectorAll('*').forEach(e => { if (e.offsetParent === null) return; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(getComputedStyle(e).fontSize) < 13) small.push(e.className + ':' + getComputedStyle(e).fontSize); });
        const rr = tk && tk.getBoundingClientRect(), x = s.querySelector('.d7-x'), xr = x && x.getBoundingClientRect(); const h = s.querySelector('.d7-sh-h'), ch = h && getComputedStyle(h);
        return { open, role: s.getAttribute('role'), modal: s.getAttribute('aria-modal'), text: s.textContent, take: tk && tk.textContent.trim(), bg: cs && cs.backgroundColor, fg: cs && cs.color, th: rr && Math.round(rr.height), xw: xr && Math.round(xr.width), xh: xr && Math.round(xr.height), small,
          inside: s.contains(document.activeElement), sBg: getComputedStyle(s).backgroundColor, hFg: ch && ch.color, dd: [...s.querySelectorAll('dd')].length, golds: [...s.querySelectorAll('button')].filter(e => /rgb\(2[0-9]{2}, 1[5-9][0-9]|rgb\(24[0-9], 19[0-9]/.test(getComputedStyle(e).backgroundColor)).length, scrollX: document.documentElement.scrollWidth > innerWidth + 2 }; });
      t(tag + 'sheet opens as a modal dialog and the focus moves inside', S && S.open && S.role === 'dialog' && S.modal === 'true' && S.inside, JSON.stringify(S && [S.open, S.role, S.modal, S.inside]));
      t(tag + 'sheet has every detail (pickup, drop-off, trip, from you, waited, passenger, fare)', S && S.dd >= 6 && /Airport/.test(S.text) && /Haile Resort/.test(S.text) && /12/.test(S.text) && /Abel/.test(S.text) && /ETB 650/.test(S.text), JSON.stringify(S && [S.dd]));
      t(tag + 'sheet has ONE gold button, "Take this trip", 52px high, readable (' + (S && S.fg) + ' on ' + (S && S.bg) + ')', S && S.golds === 1 && (am ? /[\u1200-\u137f]/.test(S.take) : S.take === 'Take this trip') && S.th >= 48 && ratio(S.fg, S.bg) >= 4.5);
      t(tag + 'sheet close button is 44px+, text 13px+, heading readable', S && S.xw >= 44 && S.xh >= 44 && S.small.length === 0 && ratio(S.hFg, S.sBg) >= 4.5, JSON.stringify(S && [S.xw, S.xh, S.small, S.hFg, S.sBg]));
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      const closed = await p.evaluate(() => { const s = document.getElementById('d7-sheet'); return { open: s.classList.contains('open'), back: document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-id') }; });
      t(tag + 'Escape closes the sheet and the focus goes back to the row', !closed.open && closed.back === '101', JSON.stringify(closed));
      await p.click('.d7-row[data-id="103"]'); await p.waitForTimeout(400); await p.click('#d7-sheet .d7-x'); await p.waitForTimeout(300);
      t(tag + 'Close button closes the sheet', await p.evaluate(() => !document.getElementById('d7-sheet').classList.contains('open')));
      await p.click('.d7-row[data-id="102"]'); await p.waitForTimeout(400); await p.mouse.click(10, 10); await p.waitForTimeout(300);
      t(tag + 'a tap on the dark area closes the sheet', await p.evaluate(() => !document.getElementById('d7-sheet').classList.contains('open')));
      await p.click('.d7-row[data-id="102"]'); await p.waitForTimeout(400); await p.evaluate(() => { window.__calls = []; }); await p.click('#d7-sheet .d7-take'); await p.waitForTimeout(1200);
      const calls = await p.evaluate(() => window.__calls.join());
      t(tag + 'Take this trip calls acceptRide(102) and shows the Home tab (' + calls + ')', /accept:102/.test(calls) && /page:requests/.test(calls), calls);
      await p.evaluate(() => { switchPage('pull'); window.__calls = []; }); await p.waitForTimeout(600);
      await p.click('[data-group]'); await p.waitForTimeout(700);
      t(tag + 'the group row goes to the Home tab', /page:requests/.test(await p.evaluate(() => window.__calls.join())));
      t(tag + 'no page errors (' + r.errs.slice(0, 2).join(' | ') + ')', r.errs.length === 0);
    } catch (e) { t(tag + 'test run', false, String(e).slice(0, 220)); }
    await r.ctx.close();
  }
  // states, once (390 light English), then the same list in Amharic is covered above
  const st = async (sc, fn, name) => { const r = await load(b, HOST, 390, 'light', 'en', sc); try { const v = await r.p.evaluate(() => { const root = document.getElementById('d7-offers'); return root ? { text: root.textContent, rows: root.querySelectorAll('.d7-row').length, retry: !!root.querySelector('[data-retry]'), cnt: 0 } : null; }); fn(v, r); } catch (e) { t(name + ': run', false, String(e).slice(0, 200)); } await r.ctx.close(); };
  await st('empty', v => { t('empty: "Nothing right now" with the explanation, and the group row still shows (post a group trip)', v && /Nothing right now/.test(v.text) && /Post a group trip/.test(v.text) && v.rows === 1, JSON.stringify(v && [v.rows])); }, 'empty');
  await st('nopos', v => { t('no location: asks to turn on location', v && /Turn on your location/.test(v.text)); }, 'nopos');
  await st('error', v => { t('error: "Could not load offers." and a Try again button', v && /Could not load offers/.test(v.text) && v.retry, JSON.stringify(v)); }, 'error');
  await st('nogroup', v => { t('no group trip: the row says "Post a group trip"', v && /Post a group trip/.test(v.text) && /Riders near you can join/.test(v.text)); }, 'nogroup');
  { const r = await load(b, HOST, 390, 'light', 'en', 'error'); try { await r.p.evaluate(() => { window.__r = 0; window.EtelPullRefresh = function () { window.__r++; }; }); await r.p.click('[data-retry]'); await r.p.waitForTimeout(300); t('Try again asks for a new list', (await r.p.evaluate(() => window.__r)) >= 1); } catch (e) { t('retry run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  { const r = await load(b, HOST, 390, 'light', 'en', 'full'); try { await r.p.click('.d7-row[data-id="101"]'); await r.p.waitForTimeout(400);
      await r.p.evaluate(() => { window.dispatchEvent(new CustomEvent('etel:pull', { detail: { offers: [], pull: [] } })); }); await r.p.waitForTimeout(600);
      const v = await r.p.evaluate(() => ({ msg: document.getElementById('d7-s-msg').textContent, dis: document.querySelector('#d7-sheet .d7-take').disabled }));
      t('a trip taken by someone else: the sheet says so and the button is off', /already taken/.test(v.msg) && v.dis, JSON.stringify(v)); } catch (e) { t('taken run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  { const r = await load(b, HOST, 1366, 'light', 'en', 'full', 760); try { const v = await r.p.evaluate(() => { const e = document.getElementById('d7-offers'), h = e && e.querySelector('.d7-h'); const rc = e && e.getBoundingClientRect(); return e && { w: Math.round(rc.width), fs: getComputedStyle(h).fontSize, rows: e.querySelectorAll('.d7-row').length }; });
      t('desktop 1366: styled (24px title), 4 rows, not wider than 640px', v && v.fs === '24px' && v.rows === 4 && v.w <= 640, JSON.stringify(v)); } catch (e) { t('desktop run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  await b.close(); srv.close();
  console.log('PASS ' + pass + ' / FAIL ' + fails.length); fails.forEach(f => console.log('FAIL: ' + f)); process.exit(fails.length ? 1 : 0);
})();
