// Driver app D11 (Phase 2 "Waiting for approval", the vehicle pictures panel and the "Please fix your documents" banner), the REAL driver page with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_d11.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_d11.js   (fails on the old code)   ONE=1 = 390 / light / English only
// A driver who sent every detail but is not approved yet sees ONE full screen (as before, now flat and readable in light and dark):
//  clock icon, 24px title, 16px text, amber "The admin needs ..." box when the admin asked for a fix, ONE gold button (Fix my documents, or Check again), quiet Check again / Sign out, 52px buttons
//  the vehicle pictures panel (3 slots, one gold Send pictures, amber message) and the "Please fix your documents" banner (amber, 44px buttons, flat gold Fix now)
//  the registration box stays shut for a waiting driver; no emoji, no gradient, no red, contrast AA, no sideways scroll, no page errors; Check again asks the server again; desktop 1366
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end('no'); } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(fs.readFileSync(p)); });
async function load(b, HOST, W, theme, lang, sc, H) {
  const ctx = await b.newContext({ viewport: { width: W, height: H || 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'driver', roles: ['driver'], name: 'Tesfaye M', phone: '0911000218' })); window.__out = 0; }, [lang, theme]);
  const p = await ctx.newPage(); const errs = []; const calls = { profile: 0 }; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  await p.route('**/api/boot.php**', async r => { const u = new URL(r.request().url()); let a = u.searchParams.get('action'), body = {}; try { body = JSON.parse(r.request().postData() || '{}'); if (!a) a = body.action; } catch (e) {}
    const j = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
    if (a === 'get_patch_info') return j({ version: 'v27' });
    if (a === 'driver_get_debt') return j({ owed: 0, limit: 500, blocked: false });
    if (a === 'driver_get_profile') { calls.profile++; return j({ driver: { onboarded: 0, name: 'Tesfaye Mekonnen', vehicle_type: 'Bajaj', vehicle_plate: '3-B 45218', selfie_url: '/u/s.png', license_photo_url: '/u/l.png' } }); }
    if (a === 'driver_get_fix_request') { if (sc === 'open') return j({ request: { id: 4, status: 'open', items: ['selfie', 'licence_photo'], note: 'Please take the selfie in daylight.' } }); if (sc === 'sent') return j({ request: { id: 4, status: 'resubmitted', items: ['selfie'], note: '' } }); return j({ request: null }); }
    j({}); });
  await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3500);
  await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  await p.waitForFunction(() => { const e = document.getElementById('dw-box'); return e && e.style.display !== 'none' && e.querySelector('.dw-in'); }, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(800);
  return { p, ctx, errs, calls };
}
const lum = c => { const m = c.match(/[\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const AUDIT = sel => { const root = document.querySelector(sel); if (!root) return null; const vis = e => e.getClientRects().length > 0, cs = e => getComputedStyle(e), small = [], grad = [], red = [];
  const redish = c => { const m = c.match(/[\d.]+/g); return m && (m[3] === undefined || +m[3] > 0.5) && +m[0] > 190 && +m[1] < 90 && +m[2] < 90; };
  [root, ...root.querySelectorAll('*')].forEach(e => { const c = cs(e); if (/gradient/.test(c.backgroundImage)) grad.push(e.className); if (redish(c.color) || redish(c.backgroundColor) || redish(c.borderTopColor)) red.push(e.className + ' ' + c.color); if (vis(e)) { const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(c.fontSize) < 13) small.push(e.className + ':' + c.fontSize); } });
  return { small, grad, red, emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{23F0}-\u{23FF}]/u.test(root.textContent), font: cs(root).fontFamily, scrollX: document.documentElement.scrollWidth > innerWidth + 2 }; };
const GOLD = /rgb\(2[0-9]{2}, 1[5-9][0-9], \d{1,2}\)|rgb\(24[0-9], 19[0-9], 4[0-9]\)/;
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/driver/index.html'), 'utf8');
  t('driver/index.html loads driver-waiting.css', /driver-waiting\.css/.test(idx));
  for (const W of (process.env.ONE ? [390] : [360, 390, 430])) for (const theme of (process.env.ONE ? ['light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? ['en'] : ['en', 'am'])) {
    const tag = W + '/' + theme + '/' + lang + ': ', am = lang === 'am', AM = /[\u1200-\u137f]/;
    for (const sc of ['none', 'open']) {
      const r = await load(b, HOST, W, theme, lang, sc); const p = r.p; const tg = tag + (sc === 'open' ? 'fix asked: ' : 'plain: ');
      try {
        const V = await p.evaluate(sel => { const box = document.getElementById('dw-box'); if (!box) return null; const cs = e => getComputedStyle(e), h = box.querySelector('.dw-h'), pp = box.querySelector('.dw-p'), ico = box.querySelector('.dw-ico svg'), btns = [...box.querySelectorAll('.dw-b')], need = box.querySelector('.dw-need');
          return { role: box.getAttribute('role'), modal: box.getAttribute('aria-modal'), vis: box.getClientRects().length > 0, bg: cs(box).backgroundColor, bgImg: cs(box).backgroundImage, title: h.textContent.trim(), hfs: cs(h).fontSize, hFg: cs(h).color, pfs: cs(pp).fontSize, pFg: cs(pp).color, icon: !!ico, svgOk: !!ico && ico.getClientRects().length > 0, hasOldEmoji: /\u23F3/.test(box.textContent),
            btns: btns.map(x => ({ t: x.textContent.trim(), a: x.getAttribute('data-dw'), h: Math.round(x.getBoundingClientRect().height), bg: cs(x).backgroundColor, fg: cs(x).color, img: cs(x).backgroundImage })), need: need && { t: need.textContent.trim(), fg: cs(need).color, bg: cs(need).backgroundColor }, regOpen: document.getElementById('reg-overlay').classList.contains('open') }; });
        const A = await p.evaluate(AUDIT, '#dw-box'); const gold = V && V.btns.filter(x => GOLD.test(x.bg));
        t(tg + 'the full screen waiting card shows (alert dialog, modal) and the registration box stays shut', V && V.vis && V.role === 'alertdialog' && V.modal === 'true' && !V.regOpen, JSON.stringify(V && [V.vis, V.role, V.regOpen]));
        t(tg + 'flat surface (no gradient), clock icon (not the old hourglass emoji), 24px title and 16px text readable (AA)', V && V.bgImg === 'none' && V.svgOk && !V.hasOldEmoji && V.hfs === '24px' && V.pfs === '16px' && ratio(V.hFg, V.bg) >= 4.5 && ratio(V.pFg, V.bg) >= 4.5 && (am ? AM.test(V.title) : V.title === 'Waiting for approval'), JSON.stringify(V && [V.bgImg, V.svgOk, V.hasOldEmoji, V.hfs, V.pfs, V.title]));
        t(tg + 'buttons are 52px, flat, ONE gold (' + (gold && gold.map(x => x.t).join()) + ')', V && V.btns.every(x => x.h >= 52 && x.img === 'none') && gold.length === 1 && ratio(gold[0].fg, gold[0].bg) >= 4.5, JSON.stringify(V && V.btns));
        t(tg + 'the gold button is ' + (sc === 'open' ? '"Fix my documents"' : '"Check again"') + ' and Check again and Sign out exist', V && V.btns.some(x => x.a === 'again') && V.btns.some(x => x.a === 'out') && (sc === 'open' ? gold[0].a === 'fix' : gold[0].a === 'again'), JSON.stringify(V && V.btns.map(x => [x.a, x.bg])));
        if (sc === 'open') t(tg + 'the admin needs box is amber and readable, names selfie and licence photo and the note', V && V.need && ratio(V.need.fg, V.need.bg) >= 4.5 && /selfie|\u1230\u120d\u134a/.test(V.need.t) && /daylight/.test(V.need.t), JSON.stringify(V && V.need));
        t(tg + 'no emoji, no gradient, no red, text 13px+, no sideways scroll', A && !A.emoji && A.grad.length === 0 && A.red.length === 0 && A.small.length === 0 && !A.scrollX, JSON.stringify(A && [A.emoji, A.grad, A.red, A.small, A.scrollX]));
        t(tg + 'no page errors (' + r.errs.slice(0, 2).join(' | ') + ')', r.errs.length === 0);
      } catch (e) { t(tg + 'test run', false, String(e).slice(0, 240)); }
      await r.ctx.close();
    }
  }
  { const r = await load(b, HOST, 390, 'light', 'en', 'open'); const p = r.p; try {   // the panel and the banner
      const bn = await p.evaluate(() => { const e = document.getElementById('dfx'); if (!e) return null; const cs = getComputedStyle(e), bt = [...e.querySelectorAll('button')]; return { bg: cs.backgroundColor, img: cs.backgroundImage, fg: getComputedStyle(e.querySelector('b')).color, tt: getComputedStyle(e.querySelector('.dfx-t')).color, h: bt.map(x => Math.round(x.getBoundingClientRect().height)), goBg: getComputedStyle(e.querySelector('button.go')).backgroundColor, goImg: getComputedStyle(e.querySelector('button.go')).backgroundImage, title: e.querySelector('b').textContent.trim(), fs: getComputedStyle(e.querySelector('.dfx-t')).fontSize }; });
      t('the "Please fix your documents" banner is flat and amber, 44px buttons, flat gold Fix now, 14px text readable', bn && bn.img === 'none' && bn.goImg === 'none' && bn.h.every(x => x >= 44) && GOLD.test(bn.goBg) && ratio(bn.fg, bn.bg) >= 4.5 && ratio(bn.tt, bn.bg) >= 4.5 && bn.fs === '14px' && bn.title === 'Please fix your documents', JSON.stringify(bn));
      await p.evaluate(() => etelDriverWaitFix(['vehicle_photos'])); await p.waitForSelector('#dwp .dwp-b', { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(400);
      const P = await p.evaluate(() => { const w = document.getElementById('dwp'); if (!w) return null; const cs = e => getComputedStyle(e), b = w.querySelector('.dwp-b'), h = w.querySelector('h3'), slots = [...w.querySelectorAll('.dwp-s')], go = w.querySelector('button.go'), no = w.querySelector('button.no'), ins = [...w.querySelectorAll('input[type=file]')];
        return { role: w.getAttribute('role'), modal: w.getAttribute('aria-modal'), bg: cs(b).backgroundColor, img: cs(b).backgroundImage, hfs: cs(h).fontSize, hFg: cs(h).color, slots: slots.map(s => [Math.round(s.getBoundingClientRect().height), cs(s.querySelector('b')).textTransform, cs(s.querySelector('small')).textTransform, cs(s.querySelector('small')).color, cs(s).backgroundColor]), goH: Math.round(go.getBoundingClientRect().height), goBg: cs(go).backgroundColor, goFg: cs(go).color, goImg: cs(go).backgroundImage, noH: Math.round(no.getBoundingClientRect().height), inputsHidden: ins.every(i => i.hidden || cs(i).display === 'none'), n: ins.length }; });
      const PA = await p.evaluate(AUDIT, '#dwp');
      t('the vehicle pictures panel: dialog, flat, 20px title readable, three 64px slots (not upper case), ONE gold Send pictures 52px, Cancel 52px, file fields hidden', P && P.role === 'dialog' && P.modal === 'true' && P.img === 'none' && P.hfs === '20px' && ratio(P.hFg, P.bg) >= 4.5 && P.slots.length === 3 && P.slots.every(s => s[0] >= 64 && s[1] === 'none' && s[2] === 'none' && ratio(s[3], s[4]) >= 4.5) && P.goH >= 52 && P.noH >= 52 && P.goImg === 'none' && ratio(P.goFg, P.goBg) >= 4.5 && P.inputsHidden && P.n === 3, JSON.stringify(P));
      t('the panel has no emoji, no gradient, no red, text 13px+', PA && !PA.emoji && PA.grad.length === 0 && PA.red.length === 0 && PA.small.length === 0, JSON.stringify(PA && [PA.emoji, PA.grad, PA.red, PA.small]));
      await p.click('#dwp [data-dwp="save"]'); await p.waitForTimeout(300); const m = await p.evaluate(() => { const e = document.getElementById('dwp-msg'); return { t: e.textContent, c: getComputedStyle(e).color, bg: getComputedStyle(document.querySelector('#dwp .dwp-b')).backgroundColor }; });
      t('saving with no pictures: "Add all three pictures first." in amber, readable (' + m.c + ')', /Add all three pictures first/.test(m.t) && ratio(m.c, m.bg) >= 4.5, JSON.stringify(m));
      await p.click('#dwp [data-dwp="close"]'); await p.waitForTimeout(400); t('Cancel closes the panel', await p.evaluate(() => !document.getElementById('dwp')));
    } catch (e) { t('panel run', false, String(e).slice(0, 240)); } await r.ctx.close(); }
  { const r = await load(b, HOST, 390, 'light', 'en', 'sent'); try { const v = await r.p.evaluate(() => { const box = document.getElementById('dw-box'), btns = [...box.querySelectorAll('.dw-b')].map(x => x.getAttribute('data-dw')); return { note: (box.querySelector('.dw-note') || {}).textContent, btns }; });
      t('fix sent: "You sent new details. The admin will check them." and no Fix button', /You sent new details/.test(v.note || '') && v.btns.join() === 'again,out', JSON.stringify(v)); } catch (e) { t('sent run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  { const r = await load(b, HOST, 390, 'light', 'en', 'none'); const p = r.p; try { const n0 = r.calls.profile; await p.click('#dw-box [data-dw="again"]'); await p.waitForTimeout(1200); t('Check again asks the server again (' + n0 + ' -> ' + r.calls.profile + ')', r.calls.profile > n0);
      await p.click('#dw-box [data-dw="out"]').catch(() => {}); t('Sign out is a real button that does not break the page', r.errs.length === 0, r.errs.join('|')); } catch (e) { t('again run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  { const r = await load(b, HOST, 1366, 'light', 'en', 'open', 760); try { const v = await r.p.evaluate(() => { const i = document.querySelector('#dw-box .dw-in'); return i && { w: Math.round(i.getBoundingClientRect().width), fs: getComputedStyle(i.querySelector('.dw-h')).fontSize }; });
      t('desktop 1366: the card stays narrow (420px) and styled', v && v.w <= 420 && v.fs === '24px', JSON.stringify(v)); } catch (e) { t('desktop run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  await b.close(); srv.close();
  console.log('PASS ' + pass + ' / FAIL ' + fails.length); fails.forEach(f => console.log('FAIL: ' + f)); process.exit(fails.length ? 1 : 0);
})();
