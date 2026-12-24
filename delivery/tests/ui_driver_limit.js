// Driver app D9 (Phase 2 Over the cash limit, picture 12), the REAL driver page with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_limit.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_limit.js   (fails on the old code)   ONE=1 = 390 / light / English only
// At 360/390/430 wide, light and dark, English and Amharic, the driver owes ETB 520 and the limit is ETB 500:
//  Home and Money show ONE clear card: red note "Cash trips are paused" (the only red), what is owed and the limit, "trips paid in the app still come", the ways the admin turned on as chips
//  (first chosen), ONE gold button "Pay ETB 520 now" that opens the Top up on the chosen way with 520 filled in; the plain debt bar and the gold Go online are not shown/gold while it shows
//  not blocked: no card, plain bar, gold Go online; no ways: text, button still there; ways failed: no chips, button there; after the Top up closes the debt is asked again
//  text 13px+, targets 44px+, no emoji, no gradient, contrast AA, no sideways scroll, no page errors, desktop 1366 styled and centred
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end('no'); } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(fs.readFileSync(p)); });
const WAYS = [{ key: 'etelpay', phone: '0911000000' }, { key: 'chapa' }, { key: 'bank', banks: [{ bank: 'CBE', account_name: 'Etel', account_number: '1000123' }] }, { key: 'cash', details: 'Etel office, Hawassa' }];
async function load(b, HOST, W, theme, lang, sc, H) {
  const ctx = await b.newContext({ viewport: { width: W, height: H || 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'driver', roles: ['driver'], name: 'Tesfaye M', phone: '0911000218' })); }, [lang, theme]);
  const p = await ctx.newPage(); const errs = []; let debtCalls = 0; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  await p.route('**/api/boot.php**', async r => { const u = new URL(r.request().url()); let a = u.searchParams.get('action'); if (!a) { try { a = JSON.parse(r.request().postData() || '{}').action; } catch (e) {} }
    const j = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
    if (a === 'get_patch_info') return j({ version: 'v27' });
    if (a === 'driver_get_debt') { debtCalls++; return j(sc === 'ok' ? { owed: 180, limit: 500, blocked: false } : { owed: 520, limit: 500, blocked: true }); }
    if (a === 'driver_topup_ways') { if (sc === 'waysfail') return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' }); return j({ ways: sc === 'noways' ? [] : WAYS }); }
    j({}); });
  await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3500);
  await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  await p.waitForFunction(() => document.getElementById('d2-home'), null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(2500);
  return { p, ctx, errs, debtCalls: () => debtCalls };
}
const lum = c => { const m = c.match(/[\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const AUDIT = id => { const root = document.getElementById(id); if (!root) return null; const vis = e => e && e.offsetParent !== null; const cs = e => getComputedStyle(e); const small = [], grad = [], red = [], r0 = root.getBoundingClientRect();
  root.querySelectorAll('*').forEach(e => { const c = cs(e); if (/gradient/.test(c.backgroundImage)) grad.push(e.className); if (vis(e)) { const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(c.fontSize) < 13) small.push(e.className + ':' + c.fontSize); } });
  const note = root.querySelector('.d9-note'), nb = note && cs(note), nt = note && note.querySelector('b'), chips = [...root.querySelectorAll('.d9-chip')], pay = root.querySelector('.d9-pay'), cp = pay && cs(pay);
  const redish = c => { const m = c.match(/[\d.]+/g); return m && (m[3] === undefined || +m[3] > 0.5) && +m[0] > 130 && +m[1] < 120 && +m[2] < 120; };
  [...chips, pay].forEach(e => { if (e && (redish(cs(e).backgroundColor) || redish(cs(e).color))) red.push(e.className); });
  return { vis: vis(root), w: Math.round(r0.width), top: Math.round(r0.top), text: root.textContent, noteBg: nb && nb.backgroundColor, noteFg: nt && cs(nt).color, noteB: nt && nt.textContent.trim(), noteSpans: note && [...note.querySelectorAll('.d9-nt span')].map(x => cs(x).color),
    chips: chips.map(c => ({ t: c.textContent.trim(), on: c.getAttribute('aria-checked'), h: Math.round(c.getBoundingClientRect().height), w: Math.round(c.getBoundingClientRect().width) })), pay: pay && { t: pay.textContent.replace(/\s+/g, ' ').trim(), bg: cp.backgroundColor, fg: cp.color, h: Math.round(pay.getBoundingClientRect().height), img: cp.backgroundImage },
    small, grad, red, emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(root.textContent), font: cs(root).fontFamily, cardBg: cs(root).backgroundColor, barScale: (root.querySelector('.d9-bar i') || {}).style && root.querySelector('.d9-bar i').style.transform,
    scrollX: document.documentElement.scrollWidth > innerWidth + 2, none: (root.querySelector('.d9-none') || {}).textContent, dBlocked: document.body.classList.contains('d9-blocked') }; };
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/driver/index.html'), 'utf8');
  t('driver/index.html loads driver-limit.css and driver-limit.js', /driver-limit\.css/.test(idx) && /driver-limit\.js/.test(idx));
  for (const W of (process.env.ONE ? [390] : [360, 390, 430])) for (const theme of (process.env.ONE ? ['light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? ['en'] : ['en', 'am'])) {
    const tag = W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
    const r = await load(b, HOST, W, theme, lang, 'blocked'); const p = r.p;
    try {
      await p.waitForFunction(() => { const e = document.getElementById('d9-limit-home'); return e && !e.hidden && e.querySelector('.d9-chip'); }, null, { timeout: 12000 }).catch(() => {});
      const H = await p.evaluate(AUDIT, 'd9-limit-home'); const extra = await p.evaluate(() => { const vis = e => e && e.offsetParent !== null; const plain = document.getElementById('etel-debt-note'); const go = document.querySelector('#d2-home [data-a="go"]'), g = go && getComputedStyle(go);
        const gold = [...document.querySelectorAll('#d2-home button, #d9-limit-home button')].filter(e => vis(e) && /rgb\(2[0-9]{2}, 1[5-9][0-9], \d{1,2}\)|rgb\(24[0-9], 19[0-9], 4[0-9]\)/.test(getComputedStyle(e).backgroundColor)).length;
        return { inHome: !!document.getElementById('d2-home').contains(document.getElementById('d9-limit-home')), plainHidden: !plain || !vis(plain), goBg: g && g.backgroundColor, gold }; });
      t(tag + 'the card shows on Home, inside the Home block, and the plain debt bar is hidden', H && H.vis && extra.inHome && extra.plainHidden && H.dBlocked, JSON.stringify(H && [H.vis, extra, H.dBlocked]));
      t(tag + 'red note says "Cash trips are paused" (' + (H && H.noteB) + ')', H && (am ? /[\u1200-\u137f]/.test(H.noteB) : H.noteB === 'Cash trips are paused'), JSON.stringify(H && H.noteB));
      t(tag + 'the note shows ETB 520 owed and the ETB 500 limit, and that app trips still come', H && /ETB 520/.test(H.text) && /ETB 500/.test(H.text) && (am ? true : /Trips paid in the app still come\./.test(H.text)), JSON.stringify(H && H.text));
      t(tag + 'note text is readable on the red box (AA): title ' + (H && H.noteFg) + ' on ' + (H && H.noteBg), H && ratio(H.noteFg, H.noteBg) >= 4.5 && H.noteSpans.every(c => ratio(c, H.noteBg) >= 4.5), JSON.stringify(H && [H.noteFg, H.noteSpans, H.noteBg]));
      t(tag + 'four chips (the ways the admin turned on), the first is chosen, each 44px+', H && H.chips.length === 4 && H.chips[0].on === 'true' && H.chips.slice(1).every(c => c.on === 'false') && H.chips.every(c => c.h >= 44 && c.w >= 44), JSON.stringify(H && H.chips));
      t(tag + 'ONE gold button "Pay ETB 520 now", 52px, readable, flat', H && H.pay && /ETB 520/.test(H.pay.t) && H.pay.h >= 52 && H.pay.img === 'none' && ratio(H.pay.fg, H.pay.bg) >= 4.5 && (am ? /[\u1200-\u137f]/.test(H.pay.t) : H.pay.t === 'Pay ETB 520 now'), JSON.stringify(H && H.pay));
      t(tag + 'only one gold button on Home while blocked (Go online is not gold: ' + (extra && extra.goBg) + ')', extra && extra.gold === 1, JSON.stringify(extra));
      t(tag + 'red is only in the note (not in chips or the button), no emoji, no gradient, Outfit', H && H.red.length === 0 && !H.emoji && H.grad.length === 0 && /Outfit/.test(H.font), JSON.stringify(H && [H.red, H.emoji, H.grad, H.font]));
      t(tag + 'all text 13px+, no sideways scroll (' + (H && H.small.join()) + ')', H && H.small.length === 0 && !H.scrollX);
      t(tag + 'the bar shows 100 percent full (owed above the limit)', H && /scaleX\(1\)/.test(H.barScale || ''), JSON.stringify(H && H.barScale));
      // pick the second way, press Pay: the Top up opens on that way with 520 filled in
      await p.click('#d9-limit-home .d9-chip[data-way="chapa"]'); await p.waitForTimeout(300);
      const sel = await p.evaluate(() => [...document.querySelectorAll('#d9-limit-home .d9-chip')].map(c => c.getAttribute('aria-checked')).join());
      t(tag + 'a tap on a chip chooses it (' + sel + ')', sel === 'false,true,false,false', sel);
      await p.click('#d9-limit-home .d9-pay'); await p.waitForFunction(() => { const x = document.getElementById('tw-amt'); return x && x.value; }, null, { timeout: 8000 }).catch(() => {});
      const M = await p.evaluate(() => { const x = document.getElementById('tw-amt'), box = document.getElementById('drv-modal-box'); return { amt: x && x.value, text: box && box.textContent }; });
      t(tag + 'Pay opens the Top up on Card or mobile money with 520 filled in', M.amt === '520' && /Card or mobile money|\u12ab\u122d\u12f5/.test(M.text || ''), JSON.stringify([M.amt, (M.text || '').slice(0, 60)]));
      const before = r.debtCalls(); await p.evaluate(() => closeDriverModal()); await p.waitForTimeout(2500);
      t(tag + 'after the Top up closes the debt is asked again (' + before + ' -> ' + r.debtCalls() + ')', r.debtCalls() > before);
      await p.evaluate(() => switchPage('money')); await p.waitForTimeout(1500);
      const Mo = await p.evaluate(AUDIT, 'd9-limit-money'); const mplain = await p.evaluate(() => { const e = document.getElementById('etel-debt-note-money'); return !e || e.offsetParent === null; });
      t(tag + 'the same card shows on Money with the plain bar hidden', Mo && Mo.vis && /ETB 520/.test(Mo.text) && Mo.chips.length === 4 && Mo.pay && Mo.pay.h >= 52 && mplain, JSON.stringify(Mo && [Mo.vis, Mo.chips.length, mplain]));
      t(tag + 'no page errors (' + r.errs.slice(0, 2).join(' | ') + ')', r.errs.length === 0);
    } catch (e) { t(tag + 'test run', false, String(e).slice(0, 220)); }
    await r.ctx.close();
  }
  { const r = await load(b, HOST, 390, 'light', 'en', 'ok'); try { const v = await r.p.evaluate(() => { const vis = e => e && e.offsetParent !== null; const c = document.getElementById('d9-limit-home'), plain = document.getElementById('etel-debt-note'), go = document.querySelector('#d2-home [data-a="go"]');
      return { card: vis(c), plain: vis(plain) && /180/.test(plain.textContent), blocked: document.body.classList.contains('d9-blocked'), goBg: go && getComputedStyle(go).backgroundColor }; });
      t('not over the limit (180 of 500): no card, the plain bar shows, Go online stays gold (' + v.goBg + ')', !v.card && v.plain && !v.blocked && /rgb\(24[0-9]|rgb\(2[0-5][0-9], 19/.test(v.goBg || ''), JSON.stringify(v)); } catch (e) { t('ok run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  { const r = await load(b, HOST, 390, 'light', 'en', 'noways'); try { await r.p.waitForFunction(() => document.querySelector('#d9-limit-home .d9-none'), null, { timeout: 12000 }).catch(() => {}); const v = await r.p.evaluate(AUDIT, 'd9-limit-home');
      t('no top-up way open: the card says so, no chips, and Pay is still there', v && /No top-up ways are open now/.test(v.none || '') && v.chips.length === 0 && v.pay && /ETB 520/.test(v.pay.t), JSON.stringify(v && [v.none, v.chips.length])); } catch (e) { t('noways run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  { const r = await load(b, HOST, 390, 'light', 'en', 'waysfail'); try { await r.p.waitForTimeout(2500); const v = await r.p.evaluate(AUDIT, 'd9-limit-home');
      t('ways could not load: no chips, no wrong text, and Pay is still there', v && v.vis && v.chips.length === 0 && !v.none && v.pay && /ETB 520/.test(v.pay.t), JSON.stringify(v && [v.vis, v.chips.length, v.none])); } catch (e) { t('waysfail run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  { const r = await load(b, HOST, 1366, 'light', 'en', 'blocked', 760); try { await r.p.waitForFunction(() => document.querySelector('#d9-limit-home .d9-chip'), null, { timeout: 12000 }).catch(() => {}); const v = await r.p.evaluate(AUDIT, 'd9-limit-home');
      t('desktop 1366: styled (red note, flat gold Pay) and not wider than 640px', v && v.vis && v.w <= 640 && v.noteBg !== 'rgba(0, 0, 0, 0)' && v.pay && v.pay.img === 'none', JSON.stringify(v && [v.vis, v.w, v.noteBg])); } catch (e) { t('desktop run', false, String(e).slice(0, 200)); } await r.ctx.close(); }
  await b.close(); srv.close();
  console.log('PASS ' + pass + ' / FAIL ' + fails.length); fails.forEach(f => console.log('FAIL: ' + f)); process.exit(fails.length ? 1 : 0);
})();
