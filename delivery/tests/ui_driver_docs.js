// Driver app D10a (Documents pop-up, "Fix my documents" on Home, shared pop-up look, Chats tab), the REAL driver page with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_docs.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_docs.js   (fails on the old code)   ONE=1 = 390 / light / English only
// At 360/390/430 wide, light and dark, English and Amharic:
//  Home: an amber line "Fix my documents" (Soon / Expired / Missing names), 64px, readable, opens the pop-up; hidden when all documents are OK
//  Documents pop-up: 4 rows (insurance, technical inspection, road fund, driving licence) (end date + status OK / Soon / Expired / In review / Missing), a document in review is not a button, a row opens the form (date, photo, gold Send for review),
//   the checks (date, future, photo) show a message, a good send posts doc_type + expiry_date + receipt_url and the list shows "In review"; Back; error + Try again; Profile row opens the form directly
//  every old pop-up: flat, 20px title, 44px close, 14px body, no gradient; Chats: 24px title, flat 64px rows, small "New" badge, 13px+ text, no emoji, readable
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end('no'); } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(fs.readFileSync(p)); });
const iso = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
async function load(b, HOST, W, theme, lang, sc, H) {
  const ctx = await b.newContext({ viewport: { width: W, height: H || 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'driver', roles: ['driver'], name: 'Tesfaye M', phone: '0911000218' })); }, [lang, theme]);
  const p = await ctx.newPage(); const errs = []; const posts = []; const st = { pending: null }; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  await p.route('**/api/boot.php**', async r => { const u = new URL(r.request().url()); let a = u.searchParams.get('action'), body = {}; try { body = JSON.parse(r.request().postData() || '{}'); if (!a) a = body.action; } catch (e) {}
    const j = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
    if (a === 'get_patch_info') return j({ version: 'v27' });
    if (a === 'driver_get_debt') return j({ owed: 100, limit: 500, blocked: false });
    if (a === 'driver_get_profile') return j({ driver: { onboarded: 1, name: 'Tesfaye Mekonnen', phone: '0911000218', rating: 4.8, total_rides: 312, vehicle_type: 'Bajaj', vehicle_plate: '3-B 45218' } });
    if (a === 'driver_get_compliance_status') { if (sc === 'fail') return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' });
      if (sc === 'allok') return j({ documents: { insurance: { status: 'valid', expiry_date: iso(200) }, technical_inspection: { status: 'valid', expiry_date: iso(300) }, road_fund: { status: 'valid', expiry_date: iso(400) }, driving_licence: { status: 'valid', expiry_date: iso(900) } } });
      const docs = { insurance: { status: 'valid', expiry_date: iso(20) }, technical_inspection: { status: 'expired', expiry_date: '2026-10-01' }, road_fund: { status: 'unknown', expiry_date: null }, driving_licence: { status: 'unknown', expiry_date: null } };
      if (st.pending) docs[st.pending.doc_type] = { status: 'unknown', expiry_date: null, pending: { requested_expiry_date: st.pending.expiry_date } }; if (sc === 'review') docs.road_fund = { status: 'unknown', expiry_date: null, pending: { requested_expiry_date: '2027-05-01' } };
      return j({ documents: docs }); }
    if (a === 'driver_submit_compliance_document') { posts.push(body); st.pending = body; return j({}); }
    j({}); });
  await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3500);
  await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  await p.waitForFunction(() => document.getElementById('d2-home'), null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(3500);
  return { p, ctx, errs, posts };
}
const lum = c => { const m = c.match(/[\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const AUDIT = sel => { const root = document.querySelector(sel); if (!root) return null; const vis = e => e && e.offsetParent !== null; const cs = e => getComputedStyle(e), small = [], grad = [], red = [];
  const redish = c => { const m = c.match(/[\d.]+/g); return m && (m[3] === undefined || +m[3] > 0.5) && +m[0] > 190 && +m[1] < 90 && +m[2] < 90; };
  [root, ...root.querySelectorAll('*')].forEach(e => { const c = cs(e); if (/gradient/.test(c.backgroundImage)) grad.push(e.className); if (redish(c.color) || redish(c.backgroundColor) || redish(c.borderTopColor)) red.push(e.className + ' ' + c.color); if (vis(e)) { const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(c.fontSize) < 13) small.push(e.className + ':' + c.fontSize); } });
  return { small, grad, red, emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(root.textContent), font: cs(root).fontFamily, scrollX: document.documentElement.scrollWidth > innerWidth + 2 }; };
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/driver/index.html'), 'utf8');
  t('driver/index.html loads driver-docs.js, driver-modal.css and driver-chats.css', /driver-docs\.js/.test(idx) && /driver-modal\.css/.test(idx) && /driver-chats\.css/.test(idx));
  for (const W of (process.env.ONE ? [390] : [360, 390, 430])) for (const theme of (process.env.ONE ? ['light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? ['en'] : ['en', 'am'])) {
    const tag = W + '/' + theme + '/' + lang + ': ', am = lang === 'am', AM = /[\u1200-\u137f]/;
    const r = await load(b, HOST, W, theme, lang, 'mixed'); const p = r.p;
    try {
      await p.waitForFunction(() => { const e = document.getElementById('d10-fix'); return e && !e.hidden; }, null, { timeout: 12000 }).catch(() => {});
      const F = await p.evaluate(() => { const e = document.getElementById('d10-fix'); if (!e) return null; const cs = getComputedStyle(e), vis = e.offsetParent !== null, b = e.querySelector('b'), sub = e.querySelector('.d10-sub');
        return { vis, h: Math.round(e.getBoundingClientRect().height), title: b && b.textContent.trim(), sub: sub && sub.textContent.trim(), fg: b && getComputedStyle(b).color, subFg: sub && getComputedStyle(sub).color, bg: cs.backgroundColor, border: cs.borderTopColor, inHome: document.getElementById('d2-home').contains(e) }; });
      t(tag + 'Home shows "Fix my documents" in the Home block, 64px, with the names that need you', F && F.vis && F.inHome && F.h >= 64 && (am ? AM.test(F.title) : F.title === 'Fix my documents') && (am ? true : /Insurance/.test(F.sub) && /Technical inspection/.test(F.sub) && /Road fund/.test(F.sub)), JSON.stringify(F));
      t(tag + 'the line is readable (' + (F && F.fg) + ' on ' + (F && F.bg) + ')', F && ratio(F.fg, F.bg) >= 4.5 && ratio(F.subFg, F.bg) >= 4.5, JSON.stringify(F && [F.fg, F.subFg, F.bg]));
      await p.click('#d10-fix'); await p.waitForFunction(() => document.querySelector('#drv-modal-box .d10-docs .d10-row'), null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(500);
      const L = await p.evaluate(() => { const box = document.getElementById('drv-modal-box'), root = box && box.querySelector('.d10-docs'); if (!root) return null; const cs = e => getComputedStyle(e);
        const rows = [...root.querySelectorAll('.d10-row')].map(x => { const s = x.querySelector('.d10-st'), c = cs(s); let bg = c.backgroundColor; if (bg === 'rgba(0, 0, 0, 0)') bg = cs(x).backgroundColor; return { k: x.getAttribute('data-doc'), tag: x.tagName, badge: s.textContent.trim(), cls: s.className, fg: c.color, bg, sub: x.querySelector('.d10-sub').textContent.trim(), h: Math.round(x.getBoundingClientRect().height), tFg: cs(x.querySelector('b')).color, subFg: cs(x.querySelector('.d10-sub')).color, card: cs(x).backgroundColor }; });
        const close = document.getElementById('drv-modal-close'), cr = close.getBoundingClientRect(), title = document.getElementById('drv-modal-title');
        return { rows, title: title.textContent.trim(), tfs: cs(title).fontSize, tFg: cs(title).color, boxBg: cs(box).backgroundColor, boxImg: cs(box).backgroundImage, cw: Math.round(cr.width), ch: Math.round(cr.height), old: !!document.getElementById('cd-body') }; });
      const A = await p.evaluate(AUDIT, '#drv-modal-box'); const rw = k => (L && L.rows.filter(x => x.k === k)[0]) || {};
      t(tag + 'the new Documents pop-up opens (not the old box), titled Documents, 20px', L && !L.old && L.tfs === '20px' && (am ? AM.test(L.title) : L.title === 'Documents'), JSON.stringify(L && [L.old, L.tfs, L.title]));
      t(tag + 'four rows: Insurance "Soon", Technical inspection "Expired", Road fund "Missing", Driving licence "Missing" (not added yet)', L && L.rows.length === 4 && /bad/.test(rw('driving_licence').cls) && /warn/.test(rw('insurance').cls) && /bad/.test(rw('technical_inspection').cls) && /bad/.test(rw('road_fund').cls) && (am ? L.rows.every(x => AM.test(x.badge)) : rw('insurance').badge === 'Soon' && rw('technical_inspection').badge === 'Expired' && rw('road_fund').badge === 'Missing'), JSON.stringify(L && L.rows.map(x => [x.k, x.badge])));
      t(tag + 'each row shows its end date (or Not added) and "renew now" when needed', L && /\d{4}/.test(rw('insurance').sub) && /\d{4}/.test(rw('technical_inspection').sub) && (am ? true : /renew now/.test(rw('insurance').sub) && /Ended/.test(rw('technical_inspection').sub) && rw('road_fund').sub === 'Not added'), JSON.stringify(L && L.rows.map(x => x.sub)));
      t(tag + 'rows are 64px+, badges and texts readable (AA)', L && L.rows.every(x => x.h >= 64 && ratio(x.fg, x.bg) >= 4.5 && ratio(x.tFg, x.card) >= 4.5 && ratio(x.subFg, x.card) >= 4.5), JSON.stringify(L && L.rows.map(x => [x.h, x.fg, x.bg, x.subFg, x.card])));
      t(tag + 'pop-up is flat and readable: title ' + (L && L.tFg) + ' on ' + (L && L.boxBg) + ', close button 44px', L && L.boxImg === 'none' && ratio(L.tFg, L.boxBg) >= 4.5 && L.cw >= 44 && L.ch >= 44, JSON.stringify(L && [L.boxImg, L.cw, L.ch]));
      t(tag + 'no emoji, no gradient, no red, text 13px+, no sideways scroll', A && !A.emoji && A.grad.length === 0 && A.red.length === 0 && A.small.length === 0 && !A.scrollX, JSON.stringify(A && [A.emoji, A.grad, A.red, A.small, A.scrollX]));
      // the form
      await p.click('#drv-modal-box [data-doc="technical_inspection"]'); await p.waitForSelector('#d10-date', { timeout: 5000 }).catch(() => {});
      const Fm = await p.evaluate(() => { const g = id => document.getElementById(id), r = e => Math.round(e.getBoundingClientRect().height), cs = getComputedStyle(g('d10-go')); const d = g('d10-date'), ph = g('d10-photo'), h3 = document.querySelector('.d10-h3');
        return d && { dh: r(d), ph: r(ph), gh: r(g('d10-go')), gbg: cs.backgroundColor, gfg: cs.color, gimg: cs.backgroundImage, h3: h3.textContent.trim(), h3fs: getComputedStyle(h3).fontSize, lab: [...document.querySelectorAll('.d10-l')].map(e => [getComputedStyle(e).fontSize, getComputedStyle(e).textTransform]), min: d.min }; });
      t(tag + 'a row opens the form: heading 20px, date 48px, photo 52px, ONE gold Send button 52px (readable, flat)', Fm && Fm.h3fs === '20px' && Fm.dh >= 48 && Fm.ph >= 52 && Fm.gh >= 52 && Fm.gimg === 'none' && ratio(Fm.gfg, Fm.gbg) >= 4.5 && Fm.lab.every(x => x[0] === '14px' && x[1] === 'none'), JSON.stringify(Fm));
      await p.click('#d10-go'); let m = await p.textContent('#d10-msg'); t(tag + 'no date: it says to pick the end date (' + m + ')', am ? AM.test(m) : /Pick the end date/.test(m), m);
      await p.evaluate(() => { const d = document.getElementById('d10-date'); d.removeAttribute('min'); d.value = '2020-01-01'; }); await p.click('#d10-go'); m = await p.textContent('#d10-msg'); t(tag + 'an old date: it says the date must be today or later', am ? AM.test(m) : /today or later/.test(m), m);
      await p.evaluate(() => { document.getElementById('d10-date').value = '2031-06-30'; }); await p.click('#d10-go'); m = await p.textContent('#d10-msg'); t(tag + 'no photo: it says to add a photo', am ? AM.test(m) : /Add a photo/.test(m), m);
      await p.evaluate(() => { window.driverUploadReceiptPhoto = function (f, k) { return Promise.resolve('/uploads/' + k + '.png'); }; });
      await p.setInputFiles('#d10-file', { name: 'doc.png', mimeType: 'image/png', buffer: PNG }); await p.waitForTimeout(200);
      t(tag + 'after a photo the button says it was added', await p.evaluate(() => document.getElementById('d10-photo').classList.contains('has')));
      await p.click('#d10-go'); await p.waitForFunction(() => document.querySelector('#drv-modal-box .d10-list'), null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(800);
      t(tag + 'a good send posts the document, the date and the photo (' + JSON.stringify(r.posts[0] || null) + ')', r.posts.length === 1 && r.posts[0].doc_type === 'technical_inspection' && r.posts[0].expiry_date === '2031-06-30' && r.posts[0].receipt_url === '/uploads/driver_technical_inspection_photo.png', JSON.stringify(r.posts));
      const rv = await p.evaluate(() => { const x = document.querySelector('#drv-modal-box .d10-row[role="group"]'); return { review: !!x, isBtn: !!document.querySelector('#drv-modal-box button[data-doc="technical_inspection"]'), badge: x && x.querySelector('.d10-st').textContent.trim(), sub: x && x.textContent }; });
      t(tag + 'back on the list that document is "In review" and is not a button any more', rv.review && !rv.isBtn && (am ? AM.test(rv.badge) : rv.badge === 'In review' && /Waiting for review/.test(rv.sub)), JSON.stringify(rv));
      // the 4th document: the driving licence (end date + photo, reviewed by staff like the others)
      { const lic = await p.evaluate(() => { const b = document.querySelector('#drv-modal-box [data-doc="driving_licence"]'); return b ? { ok: true, txt: b.textContent } : null; });
        t(tag + 'the Driving licence row is a button on the list (not added yet: "Missing")', !!lic && (am ? /[\u1200-\u137f]/.test(lic.txt) : /Driving licence/.test(lic.txt) && /Missing/.test(lic.txt)), JSON.stringify(lic));
        await p.click('#drv-modal-box [data-doc="driving_licence"]'); await p.waitForSelector('#d10-date', { timeout: 5000 }).catch(() => {});
        const lh = await p.evaluate(() => { const h = document.querySelector('.d10-h3'); return h ? h.textContent.trim() : ''; });
        t(tag + 'its form is headed "Driving licence" and asks for the end date', am ? /[\u1200-\u137f]/.test(lh) : lh === 'Driving licence', lh);
        await p.evaluate(() => { document.getElementById('d10-date').value = '2033-02-28'; });
        await p.setInputFiles('#d10-file', { name: 'licence.png', mimeType: 'image/png', buffer: PNG }); await p.waitForTimeout(200);
        await p.click('#d10-go'); await p.waitForFunction(() => document.querySelector('#drv-modal-box .d10-list'), null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(800);
        const lp = r.posts[r.posts.length - 1] || {};
        t(tag + 'a good send posts doc_type driving_licence, the date and a photo uploaded as driver_driving_licence_photo', r.posts.length === 2 && lp.doc_type === 'driving_licence' && lp.expiry_date === '2033-02-28' && lp.receipt_url === '/uploads/driver_driving_licence_photo.png', JSON.stringify(r.posts)); }
      await p.evaluate(() => closeDriverModal());
      // Profile row opens the form directly
      await p.evaluate(() => switchPage('profile')); await p.waitForSelector('#d8-docs [data-doc="insurance"]', { timeout: 8000 }).catch(() => {}); await p.click('#d8-docs [data-doc="insurance"]'); await p.waitForSelector('#d10-date', { timeout: 6000 }).catch(() => {});
      t(tag + 'a Profile document row opens the new form for that document', await p.evaluate(() => !!document.getElementById('d10-date') && /Insurance|\u12a2\u1295\u1239\u122b\u1295\u1235/.test(document.querySelector('.d10-h3').textContent)));
      await p.evaluate(() => closeDriverModal());
      // a plain old pop-up gets the shared look
      await p.evaluate(() => { switchPage('requests'); openDriverModal('Hello', '<h4>Heading</h4><p>Some text in the old pop-up.</p><button class="drv-share-btn" type="button">Share</button>'); }); await p.waitForTimeout(400);
      const O = await p.evaluate(() => { const cs = e => getComputedStyle(e), box = document.getElementById('drv-modal-box'), h4 = box.querySelector('h4'), body = document.getElementById('drv-modal-body'), sb = box.querySelector('.drv-share-btn'); return { img: cs(box).backgroundImage, bg: cs(box).backgroundColor, tfs: cs(document.getElementById('drv-modal-title')).fontSize, h4fs: cs(h4).fontSize, bfs: cs(body).fontSize, bfg: cs(body).color, sbImg: cs(sb).backgroundImage, sbH: Math.round(sb.getBoundingClientRect().height), sbBg: cs(sb).backgroundColor, sbFg: cs(sb).color, cw: Math.round(document.getElementById('drv-modal-close').getBoundingClientRect().width) }; });
      t(tag + 'every old pop-up: flat (no gradient), 20px title, 16px headings, 14px text, 44px close, flat gold button', O.img === 'none' && O.tfs === '20px' && O.h4fs === '16px' && O.bfs === '14px' && O.cw >= 44 && O.sbImg === 'none' && O.sbH >= 52 && ratio(O.bfg, O.bg) >= 4.5 && ratio(O.sbFg, O.sbBg) >= 4.5, JSON.stringify(O));
      await p.evaluate(() => closeDriverModal());
      // Chats
      await p.evaluate(() => switchPage('chats')); await p.waitForTimeout(1200);
      const C = await p.evaluate(() => { const cs = e => getComputedStyle(e), root = document.querySelector('#page-chats .chats-page'), h = root.querySelector('.money-label'), rows = [...root.querySelectorAll('.chat-row')].filter(e => e.offsetParent !== null), badge = root.querySelector('.news-new-badge'), card = root.querySelector('.news-card'), tt = rows[0] && rows[0].querySelector('.chat-title'), sb = rows[0] && rows[0].querySelector('.chat-sub'), list = root.lastElementChild;
        return { hfs: cs(h).fontSize, rows: rows.length, rh: rows.map(e => Math.round(e.getBoundingClientRect().height)), bw: badge && Math.round(badge.getBoundingClientRect().width), cardImg: card && cs(card).backgroundImage, tFg: tt && cs(tt).color, sFg: sb && cs(sb).color, listBg: cs(list).backgroundColor, listImg: cs(list).backgroundImage, tfs: tt && cs(tt).fontSize, sfs: sb && cs(sb).fontSize }; });
      const CA = await p.evaluate(AUDIT, '#page-chats .chats-page');
      t(tag + 'Chats: title 24px, five flat rows 64px+, 16px titles and 14px sub-lines readable on the card', C.hfs === '24px' && C.rows === 5 && C.rh.every(x => x >= 64) && C.tfs === '16px' && C.sfs === '14px' && C.listImg === 'none' && ratio(C.tFg, C.listBg) >= 4.5 && ratio(C.sFg, C.listBg) >= 4.5, JSON.stringify(C));
      t(tag + 'Chats: the "New" badge is a small pill and the cards are flat', C.bw !== null && C.bw < 90 && C.cardImg === 'none', JSON.stringify([C.bw, C.cardImg]));
      t(tag + 'Chats: no emoji, no gradient, text 13px+, no sideways scroll', CA && !CA.emoji && CA.grad.length === 0 && CA.small.length === 0 && !CA.scrollX, JSON.stringify(CA && [CA.emoji, CA.grad, CA.small, CA.scrollX]));
      t(tag + 'no page errors (' + r.errs.slice(0, 2).join(' | ') + ')', r.errs.length === 0);
    } catch (e) { t(tag + 'test run', false, String(e).slice(0, 240)); }
    await r.ctx.close();
  }
  { const r = await load(b, HOST, 390, 'light', 'en', 'allok'); try { const v = await r.p.evaluate(() => { const e = document.getElementById('d10-fix'); return { hidden: !e || e.hidden || e.offsetParent === null }; }); t('all documents OK: no "Fix my documents" line', v.hidden, JSON.stringify(v)); } catch (e) { t('allok run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  { const r = await load(b, HOST, 390, 'light', 'en', 'review'); try { await r.p.waitForFunction(() => { const e = document.getElementById('d10-fix'); return e && !e.hidden; }, null, { timeout: 10000 }).catch(() => {}); const v = await r.p.evaluate(() => { const e = document.getElementById('d10-fix'); return { vis: e && !e.hidden, sub: e && e.querySelector('.d10-sub').textContent }; }); t('a document in review does not count for the line (Road fund is not named)', v.vis && !/Road fund/.test(v.sub), JSON.stringify(v)); } catch (e) { t('review run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  { const r = await load(b, HOST, 390, 'light', 'en', 'fail'); try { await r.p.evaluate(() => openComplianceDocuments()); await r.p.waitForTimeout(2500); const v = await r.p.evaluate(() => ({ text: document.getElementById('drv-modal-body').textContent, retry: !!document.querySelector('#drv-modal-body [data-retry]') }));
      t('could not load: "Could not load your documents." and Try again', /Could not load your documents/.test(v.text) && v.retry, JSON.stringify(v)); } catch (e) { t('fail run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  { const r = await load(b, HOST, 1366, 'light', 'en', 'mixed', 760); try { await r.p.waitForFunction(() => { const e = document.getElementById('d10-fix'); return e && !e.hidden; }, null, { timeout: 10000 }).catch(() => {}); const v = await r.p.evaluate(() => { const e = document.getElementById('d10-fix'); return e && { vis: e.offsetParent !== null, w: Math.round(e.getBoundingClientRect().width), bg: getComputedStyle(e).backgroundColor }; });
      await r.p.evaluate(() => openComplianceDocuments()); await r.p.waitForSelector('#drv-modal-box .d10-row', { timeout: 6000 }).catch(() => {}); const w = await r.p.evaluate(() => { const b = document.getElementById('drv-modal-box'); return Math.round(b.getBoundingClientRect().width); });
      t('desktop 1366: the line is styled and not wider than 640px, the pop-up not wider than 560px', v && v.vis && v.w <= 640 && v.bg !== 'rgba(0, 0, 0, 0)' && w <= 560, JSON.stringify([v, w])); } catch (e) { t('desktop run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  await b.close(); srv.close();
  console.log('PASS ' + pass + ' / FAIL ' + fails.length); fails.forEach(f => console.log('FAIL: ' + f)); process.exit(fails.length ? 1 : 0);
})();
