// Driver app D8 (Phase 2 Profile + documents, picture 11), the REAL driver page with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_profile.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_profile.js   (fails on the old code)   ONE=1 = 390 / light / English only
// At 360/390/430 wide, light and dark, English and Amharic:
//  top: initials avatar, name 24px, phone, "Verified" (only when registered); Rating / Trips / Priority; vehicle card (picture, name, plate); Documents: Insurance "Soon" (ends in 20 days, renew now),
//  Technical inspection "OK", Road fund "Missing / Not added"; Extra job card flat and readable; Invite; old cover / stats / vehicle card / compliance row hidden, the other old rows still there
//  taps: a document row opens the old form for THAT document; vehicle card -> update vehicle info; Invite -> referral; states: expired, in review, load error + Try again, not registered (Finish registration)
//  text 13px+, targets 44px+, no emoji, no gradient, no red, contrast AA, no sideways scroll, no page errors, desktop 1366 styled and centred
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end('no'); } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(fs.readFileSync(p)); });
const iso = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
async function load(b, HOST, W, theme, lang, sc, H) {
  const ctx = await b.newContext({ viewport: { width: W, height: H || 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'driver', roles: ['driver'], name: 'Tesfaye M', phone: '0911000218' })); }, [lang, theme]);
  const p = await ctx.newPage(); const errs = []; let docCalls = 0; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  await p.route('**/api/boot.php**', async r => { const u = new URL(r.request().url()); let a = u.searchParams.get('action'); if (!a) { try { a = JSON.parse(r.request().postData() || '{}').action; } catch (e) {} }
    const j = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
    if (a === 'get_patch_info') return j({ version: 'v27' });
    if (a === 'driver_get_profile') return j({ driver: { onboarded: 1, name: 'Tesfaye Mekonnen', phone: '0911000218', rating: 4.8, total_rides: 312, vehicle_type: 'Bajaj', vehicle_plate: '3-B 45218', priority_score: 100, available_balance: 540, total_earnings: 6480 } });
    if (a === 'driver_courier_status') return j({ is_ride_driver: true, role: 'driver', state: 'none', can_apply: true });
    if (a === 'driver_get_compliance_status') { docCalls++; if (sc === 'error') return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' });
      if (sc === 'expired') return j({ documents: { insurance: { status: 'expired', expiry_date: '2026-10-01' }, technical_inspection: { status: 'valid', expiry_date: iso(200), pending: { requested_expiry_date: '2027-05-01' } }, road_fund: { status: 'unknown', expiry_date: null } } });
      return j({ documents: { insurance: { status: 'valid', expiry_date: iso(20) }, technical_inspection: { status: 'valid', expiry_date: iso(200) }, road_fund: { status: 'unknown', expiry_date: null } } }); }
    j({}); });
  await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3500);
  await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  await p.evaluate(() => { window.__calls = []; window.openReferral = () => window.__calls.push('invite'); window.openVehicleInfoEdit = () => window.__calls.push('veh'); window.openReg = () => window.__calls.push('reg');
    window.openComplianceDocuments = () => { window.__calls.push('cd'); setTimeout(() => { if (!document.getElementById('cd-body')) document.body.insertAdjacentHTML('beforeend', '<div id="cd-body"><button onclick="window.__calls.push(\'submit:\'+\'insurance\')">Submit</button><button onclick="window.__calls.push(\'submit:\'+\'road_fund\')">Submit</button></div>'); }, 300); }; });
  await p.evaluate(() => switchPage('profile')); await p.waitForFunction(() => document.getElementById('d8-profile') && document.getElementById('d8-docs') && document.getElementById('d8-docs').querySelector('.d8-row, .d8-msg'), null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(2500);
  return { p, ctx, errs, docCalls: () => docCalls };
}
const lum = c => { const m = c.match(/[\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/driver/index.html'), 'utf8');
  t('driver/index.html loads driver-profile.css and driver-profile.js', /driver-profile\.css/.test(idx) && /driver-profile\.js/.test(idx));
  for (const W of (process.env.ONE ? [390] : [360, 390, 430])) for (const theme of (process.env.ONE ? ['light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? ['en'] : ['en', 'am'])) {
    const tag = W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
    const r = await load(b, HOST, W, theme, lang, 'full'); const p = r.p;
    try {
      const L = await p.evaluate(() => { const root = document.getElementById('d8-profile'); if (!root) return null; const vis = e => e && e.offsetParent !== null; const cs = e => getComputedStyle(e);
        const hide = s => { const e = document.querySelector(s); return !e || e.offsetParent === null; };
        const rows = [...root.querySelectorAll('.d8-row[data-doc]')].filter(vis), veh = document.getElementById('d8-veh'), small = [], bad = [], red = [];
        root.querySelectorAll('*').forEach(e => { const c = cs(e); if (/gradient/.test(c.backgroundImage)) bad.push('gradient ' + e.className); if (vis(e)) { const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(c.fontSize) < 13) small.push(e.className + ':' + c.fontSize);
          [c.color, c.backgroundColor, c.borderTopColor].forEach(x => { const m = x.match(/[\d.]+/g); if (m && (m[3] === undefined || +m[3] > 0.5) && +m[0] > 190 && +m[1] < 90 && +m[2] < 90) red.push(e.className + ' ' + x); }); } });
        const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(root.textContent);
        const st = rows.map(x => { const s = x.querySelector('.d8-st'), c = cs(s); let bg = c.backgroundColor; if (bg === 'rgba(0, 0, 0, 0)') bg = cs(x).backgroundColor; return { k: x.getAttribute('data-doc'), badge: s.textContent.trim(), cls: s.className, fg: c.color, bg, sub: x.querySelector('.d8-sub').textContent.trim(), h: Math.round(x.getBoundingClientRect().height), tFg: cs(x.querySelector('b')).color, cardBg: cs(x).backgroundColor, subFg: cs(x.querySelector('.d8-sub')).color }; });
        const nm = document.getElementById('d8-name'), xj = document.getElementById('drv-xj'), xb = xj && xj.querySelector('.xj-b'), xh = xj && xj.querySelector('h4'), ver = document.getElementById('d8-ver');
        const vr = veh && veh.getBoundingClientRect(); const av = document.getElementById('d8-av');
        return { nm: nm && nm.textContent, nfs: nm && cs(nm).fontSize, nfg: nm && cs(nm).color, phone: document.getElementById('d8-phone').textContent, av: av.textContent.trim(), ver: vis(ver) && ver.textContent.trim(), fin: vis(document.getElementById('d8-fin')),
          stats: [document.getElementById('d8-rating').textContent, document.getElementById('d8-rides').textContent, document.getElementById('d8-prio').textContent], vimg: document.getElementById('d8-vimg').getAttribute('src'), vname: document.getElementById('d8-vname').textContent, plate: document.getElementById('d8-plate').textContent, vh: vr && Math.round(vr.height), vlabel: veh.getAttribute('aria-label'),
          docs: st, oldHidden: ['#page-profile .profile-cover', '#page-profile .profile-stats', '#prof-vehicle-card'].every(hide), oldRows: [...document.querySelectorAll('#page-profile .profile-row')].filter(e => !e.classList.contains('d8-old')).length,
          xjIn: !!xj && root.contains(xj), xjBg: xj && cs(xj).backgroundColor, xjH: xh && cs(xh).color, xjHfs: xh && cs(xh).fontSize, xjBtn: xb && { h: Math.round(xb.getBoundingClientRect().height), bg: cs(xb).backgroundColor, fg: cs(xb).color, img: cs(xb).backgroundImage }, xjText: xj && xj.textContent,
          small, bad, red, emoji, font: cs(root).fontFamily, scrollX: document.documentElement.scrollWidth > innerWidth + 2, cellBg: cs(root.querySelector('.d8-stats')).backgroundColor, pageBg: cs(document.body).backgroundColor, w: Math.round(root.getBoundingClientRect().width) }; });
      t(tag + 'the new Profile block exists and the old cover, stats and vehicle card are hidden', L && L.oldHidden, JSON.stringify(L && L.oldHidden));
      t(tag + 'name is 24px and shown (' + (L && L.nm) + '), phone shown', L && L.nm === 'Tesfaye Mekonnen' && L.nfs === '24px' && L.phone === '0911000218', JSON.stringify(L && [L.nm, L.nfs, L.phone]));
      t(tag + 'avatar shows the initials TM', L && L.av === 'TM');
      t(tag + '"Verified" shows when registered, and not the Finish registration row', L && (am ? /[\u1200-\u137f]/.test(L.ver) : L.ver === 'Verified') && !L.fin, JSON.stringify(L && [L.ver, L.fin]));
      t(tag + 'Rating 4.8, Trips 312, Priority +100', L && L.stats.join() === '4.8,312,+100', JSON.stringify(L && L.stats));
      t(tag + 'vehicle card: bajaj picture, name "Bajaj", plate 3-B 45218, 64px+ tall, labelled', L && /vehicles\/(app\/bajaj\.webp|bajaj\.png)$/.test(L.vimg) && L.vname === 'Bajaj' && L.plate === '3-B 45218' && L.vh >= 64 && /Bajaj/.test(L.vlabel), JSON.stringify(L && [L.vimg, L.vname, L.plate, L.vh]));
      const d = L && L.docs; const byk = k => d && d.filter(x => x.k === k)[0] || {};
      t(tag + 'four document rows (insurance, technical inspection, road fund, driving licence)', d && d.length === 4, JSON.stringify(d && d.length));
      t(tag + 'Insurance (ends in 20 days) is "Soon" with the end date and renew now', byk('insurance').cls && /warn/.test(byk('insurance').cls) && (am ? /[\u1200-\u137f]/.test(byk('insurance').badge) : byk('insurance').badge === 'Soon' && /renew now/.test(byk('insurance').sub)) && /\d{4}/.test(byk('insurance').sub), JSON.stringify(byk('insurance')));
      t(tag + 'Technical inspection (ends in 200 days) is "OK" with the end date', /ok/.test(byk('technical_inspection').cls || '') && (am ? /[\u1200-\u137f]/.test(byk('technical_inspection').badge) : byk('technical_inspection').badge === 'OK') && /\d{4}/.test(byk('technical_inspection').sub || ''), JSON.stringify(byk('technical_inspection')));
      t(tag + 'Road fund (no date) is "Missing" and "Not added"', /bad/.test(byk('road_fund').cls || '') && (am ? /[\u1200-\u137f]/.test(byk('road_fund').badge) : byk('road_fund').badge === 'Missing' && byk('road_fund').sub === 'Not added'), JSON.stringify(byk('road_fund')));
      t(tag + 'document rows are 44px+ and the badges are readable (AA)', d && d.every(x => x.h >= 44 && ratio(x.fg, x.bg) >= 4.5), JSON.stringify(d && d.map(x => [x.h, x.fg, x.bg])));
      t(tag + 'document title and sub are readable on the card', d && d.every(x => ratio(x.tFg, x.cardBg) >= 4.5 && ratio(x.subFg, x.cardBg) >= 4.5));
      t(tag + 'Extra job card sits inside the Profile block, flat, 16px title in the text colour, readable (' + (L && L.xjH) + ' on ' + (L && L.xjBg) + ')', L && L.xjIn && L.xjHfs === '16px' && ratio(L.xjH, L.xjBg) >= 4.5, JSON.stringify(L && [L.xjIn, L.xjHfs, L.xjH, L.xjBg]));
      t(tag + 'Extra job button is a flat gold 44px+ button with dark readable text', L && L.xjBtn && L.xjBtn.h >= 44 && L.xjBtn.img === 'none' && ratio(L.xjBtn.fg, L.xjBtn.bg) >= 4.5, JSON.stringify(L && L.xjBtn));
      t(tag + 'no emoji, no gradient, no red, Outfit (' + (L && [L.bad.join(), L.red.join()].join('|')) + ')', L && !L.emoji && L.bad.length === 0 && L.red.length === 0 && /Outfit/.test(L.font), JSON.stringify(L && [L.emoji, L.bad, L.red, L.font]));
      t(tag + 'all text 13px+ (' + (L && L.small.join()) + ')', L && L.small.length === 0);
      t(tag + 'the other old rows are still there (' + (L && L.oldRows) + ')', L && L.oldRows >= 8, JSON.stringify(L && L.oldRows));
      t(tag + 'no sideways scroll', L && !L.scrollX);
      await p.evaluate(() => { window.__calls = []; }); await p.click('[data-doc="insurance"]'); await p.waitForSelector('#d10-date', { timeout: 6000 }).catch(() => {});
      const dform = await p.evaluate(() => { const h = document.querySelector('.d10-h3'); return !!document.getElementById('d10-date') && !!h && /Insurance|\u12a2\u1295\u1239\u122b\u1295\u1235/.test(h.textContent); }); t(tag + 'Insurance row opens the Documents form for Insurance', dform);
      await p.evaluate(() => { window.__calls = []; closeDriverModal(); }); await p.click('#d8-veh'); await p.click('[data-act="invite"]'); await p.waitForTimeout(300);
      const c = await p.evaluate(() => window.__calls.join()); t(tag + 'vehicle card opens update vehicle info, Invite opens the referral (' + c + ')', /veh/.test(c) && /invite/.test(c), c);
      t(tag + 'no page errors (' + r.errs.slice(0, 2).join(' | ') + ')', r.errs.length === 0);
    } catch (e) { t(tag + 'test run', false, String(e).slice(0, 220)); }
    await r.ctx.close();
  }
  { const r = await load(b, HOST, 390, 'light', 'en', 'expired'); try { const v = await r.p.evaluate(() => [...document.querySelectorAll('#d8-docs .d8-row')].map(x => [x.getAttribute('data-doc'), x.querySelector('.d8-st').textContent.trim(), x.querySelector('.d8-sub').textContent.trim()]));
      const m = k => v.filter(x => x[0] === k)[0] || [];
      t('expired: Insurance is "Expired", "Ended ... renew now"', m('insurance')[1] === 'Expired' && /Ended/.test(m('insurance')[2]) && /renew now/.test(m('insurance')[2]), JSON.stringify(m('insurance')));
      t('in review: Technical inspection is "In review", "Waiting for review" with the new end date', m('technical_inspection')[1] === 'In review' && /Waiting for review/.test(m('technical_inspection')[2]) && /2027/.test(m('technical_inspection')[2]), JSON.stringify(m('technical_inspection'))); } catch (e) { t('expired run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  { const r = await load(b, HOST, 390, 'light', 'en', 'error'); try { const v = await r.p.evaluate(() => ({ text: document.getElementById('d8-docs').textContent, retry: !!document.querySelector('#d8-docs [data-retry]') })); const n0 = r.docCalls();
      t('error: "Could not load your documents." and Try again', /Could not load your documents/.test(v.text) && v.retry, JSON.stringify(v));
      await r.p.click('#d8-docs [data-retry]'); await r.p.waitForTimeout(800); t('Try again asks the server again', r.docCalls() > n0, r.docCalls() + ' vs ' + n0); } catch (e) { t('error run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  { const r = await load(b, HOST, 390, 'light', 'en', 'full'); try { await r.p.evaluate(() => { document.getElementById('prof-reg-row').style.display = 'flex'; }); await r.p.waitForTimeout(1500);
      const v = await r.p.evaluate(() => { const f = document.getElementById('d8-fin'), ve = document.getElementById('d8-ver'); return { fin: f.offsetParent !== null && f.textContent, ver: ve.offsetParent !== null, h: Math.round(f.getBoundingClientRect().height) }; });
      t('not registered: "Finish registration" row shows (44px+), "Verified" is hidden', /Finish registration/.test(v.fin) && !v.ver && v.h >= 44, JSON.stringify(v));
      await r.p.evaluate(() => { window.__calls = []; }); await r.p.click('#d8-fin'); t('Finish registration opens the registration', /reg/.test(await r.p.evaluate(() => window.__calls.join())));
    } catch (e) { t('reg run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  { const r = await load(b, HOST, 1366, 'light', 'en', 'full', 760); try { const v = await r.p.evaluate(() => { const e = document.getElementById('d8-profile'), n = document.getElementById('d8-name'); return e && { w: Math.round(e.getBoundingClientRect().width), fs: getComputedStyle(n).fontSize, rows: e.querySelectorAll('[data-doc]').length }; });
      t('desktop 1366: styled (24px name), 4 documents, not wider than 640px', v && v.fs === '24px' && v.rows === 4 && v.w <= 640, JSON.stringify(v)); } catch (e) { t('desktop run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  await b.close(); srv.close();
  console.log('PASS ' + pass + ' / FAIL ' + fails.length); fails.forEach(f => console.log('FAIL: ' + f)); process.exit(fails.length ? 1 : 0);
})();
