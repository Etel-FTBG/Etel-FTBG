// Driver app R8: the "Your driver code" card (js/driver-hail-code.js + css/driver-hail-code.css, the real files). Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_hail_code.js      ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_hail_code.js  (fails on old code: the files do not exist)
// Checks: the code and its QR show above the Street Hail button; Copy code and Share link work; a driver who is not verified (403) sees no card; an error shows Try again;
// the loading line; Amharic; light and dark; 360 / 390 / 430; text 13px+, buttons 44px+, contrast 4.5:1, no sideways scroll, no page errors; driver/index.html loads both files.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? path.join(ROOT, 'delivery') : ROOT;
const rd = p => fs.existsSync(path.join(D, p)) ? fs.readFileSync(path.join(D, p), 'utf8') : '';
const JS = rd('js/driver-hail-code.js'), CSS = rd('css/driver-hail-code.css'), QR = rd('js/qrcode.min.js'), IDX = rd('driver/index.html');
t('driver/index.html loads the card script and its style', /driver-hail-code\.js/.test(IDX) && /driver-hail-code\.css/.test(IDX));
const PAGE = '<!doctype html><html><head><meta charset="utf-8"><style>:root{--sheet:#12121d;--sheet2:#191926;--line:rgba(255,255,255,.08);--text:#EDEDF5;--dim:#9A9AAE}body{margin:0;background:#0b0b12;color:#EDEDF5;font-family:Outfit,sans-serif}' +
  'body.light-mode{--sheet:#FFFFFF;--sheet2:#F7F4EE;--line:rgba(0,0,0,.1);--text:#1A1206;--dim:#5A5650;background:#F0EDE6;color:#1A1206}.wrap{padding:16px}.hail-btn-full{width:100%;padding:12px}</style><style>' + CSS + '</style></head><body><div class="wrap"><button class="hail-btn-full">Street Hail</button></div>' +
  '<script>window.__clip=[];window.__shared=null;navigator.clipboard={writeText:function(x){window.__clip.push(x);return Promise.resolve()}};navigator.share=function(o){window.__shared=o;return Promise.resolve()};</scr' + 'ipt><script>' + JS + '</scr' + 'ipt></body></html>';
async function run(b, W, theme, lang, resp, opts) {
  opts = opts || {}; const ctx = await b.newContext({ viewport: { width: W, height: 800 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await ctx.addInitScript(o => { try { if (o.token !== false) localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_lang', o.lang); } catch (e) {} }, { token: opts.token, lang });
  let asked = 0; await p.route('http://etel.test/delivery/js/qrcode.min.js*', r => r.fulfill({ contentType: 'application/javascript', body: QR }));
  await p.route('http://etel.test/delivery/driver/', r => r.fulfill({ contentType: 'text/html', body: PAGE }));
  await p.route('**/api/boot.php', async r => { asked++; if (opts.hold) await new Promise(x => setTimeout(x, opts.hold)); r.fulfill({ status: resp.status, contentType: 'application/json', body: JSON.stringify(resp.body) }); });
  await p.goto('http://etel.test/delivery/driver/'); if (theme === 'light') await p.evaluate(() => document.body.classList.add('light-mode'));
  await p.waitForTimeout(opts.hold ? 500 : 1500); return { p, ctx, errs, asked: () => asked };
}
const OK = { status: 200, body: { success: true, data: { code: '3B45', link: 'https://ride.etel.et/?hail=3B45' } } };
(async () => {
  const b = await chromium.launch();
  for (const W of [360, 390, 430]) for (const theme of ['dark', 'light']) for (const lang of ['en', 'am']) {
    const tag = W + '/' + theme + '/' + lang + ': '; const am = lang === 'am'; const r = await run(b, W, theme, lang, OK);
    const tx = s => r.p.evaluate(q => { const e = document.querySelector(q); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; }, s);
    t(tag + 'the card sits right above the Street Hail button', await r.p.evaluate(() => { const c = document.getElementById('hc-card'), b2 = document.querySelector('.hail-btn-full'); return !!c && c.nextElementSibling === b2; }));
    t(tag + 'the code 3B45 shows big, with the title', (await tx('.hc-code')) === '3B45' && (await tx('.hc-h')) === (am ? 'የእርስዎ የሹፌር ኮድ' : 'Your driver code'));
    t(tag + 'a QR picture is drawn for the sticker link', await r.p.evaluate(() => !!document.querySelector('#hc-qr canvas, #hc-qr img')));
    t(tag + 'the phone number / Etel Code way is still mentioned', (await tx('.hc-small')).length > 40);
    const sz = await r.p.evaluate(() => { const bad = []; const c = document.getElementById('hc-card'); c.querySelectorAll('*').forEach(e => { if (!e.getClientRects().length) return; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(getComputedStyle(e).fontSize) < 13) bad.push(e.className); }); const btn = [...c.querySelectorAll('button')].filter(e => e.getBoundingClientRect().height < 44).length; return [bad, btn, document.documentElement.scrollWidth > innerWidth + 1]; });
    t(tag + 'no text under 13px, buttons 44px+, no sideways scroll', sz[0].length === 0 && sz[1] === 0 && !sz[2], JSON.stringify(sz));
    const ct = await r.p.evaluate(() => { function P(s) { const m = String(s).match(/rgba?\(([^)]+)\)/); const a = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: a[0], g: a[1], b: a[2], a: a.length > 3 ? a[3] : 1 }; }
      function bg(el) { let base = { r: 255, g: 255, b: 255 }; const L = []; for (let e = el; e; e = e.parentElement) { const c = P(getComputedStyle(e).backgroundColor); if (c.a > 0) { L.push(c); if (c.a >= 1) break; } } for (let i = L.length - 1; i >= 0; i--) { const c = L[i]; base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a) }; } return base; }
      const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
      return ['.hc-h', '.hc-code', '.hc-sub', '.hc-btn:not(.hc-ghost)', '.hc-ghost'].map(s => { const e = document.querySelector(s); const f = P(getComputedStyle(e).color), g = bg(e); const a = lum(f), c2 = lum(g); return [s, (Math.max(a, c2) + .05) / (Math.min(a, c2) + .05)]; }); });
    t(tag + 'contrast 4.5:1', ct.every(c => c[1] >= 4.5), JSON.stringify(ct.filter(c => c[1] < 4.5)));
    if (W === 390 && theme === 'dark') {
      await r.p.click('[data-a="copy"]'); await r.p.waitForTimeout(200);
      t(tag + 'Copy code puts the code on the clipboard and says Copied', (await r.p.evaluate(() => window.__clip.join())) === '3B45' && (await tx('[data-a="copy"]')) === (am ? 'ተቀድቷል' : 'Copied'));
      await r.p.click('[data-a="share"]'); await r.p.waitForTimeout(200);
      t(tag + 'Share link shares the sticker link', (await r.p.evaluate(() => (window.__shared || {}).url)) === 'https://ride.etel.et/?hail=3B45');
      t(tag + 'the card asked the server once', r.asked() === 1, r.asked());
    }
    t(tag + 'no page errors', r.errs.length === 0, r.errs.join('|')); await r.ctx.close();
  }
  let r = await run(b, 390, 'dark', 'en', { status: 403, body: { success: false, message: 'Finish your driver verification first.' } });
  t('not verified (403): no card is shown', await r.p.evaluate(() => { const c = document.getElementById('hc-card'); return !c || c.hasAttribute('hidden') || getComputedStyle(c).display === 'none'; })); await r.ctx.close();
  r = await run(b, 390, 'dark', 'en', { status: 500, body: { success: false, message: 'x' } });
  t('error: a message and Try again', /Could not load your code/.test(await r.p.innerText('#hc-card')) && await r.p.locator('[data-a="retry"]').count() === 1); await r.ctx.close();
  r = await run(b, 390, 'dark', 'en', OK, { hold: 3000 });
  t('loading: a status line shows first', /Loading your code/.test(await r.p.innerText('#hc-card'))); await r.p.waitForTimeout(3300);
  t('loading: then the code', (await r.p.innerText('.hc-code')) === '3B45'); await r.ctx.close();
  r = await run(b, 390, 'dark', 'en', OK, { token: false });
  t('not signed in: no card content and the server is not asked', r.asked() === 0, r.asked()); await r.ctx.close();
  await b.close();
  if (fails.length) { console.log('ui_driver_hail_code: ' + pass + ' checks passed, ' + fails.length + ' FAILED:'); fails.slice(0, 30).forEach(f => console.log('  ' + f.slice(0, 300))); process.exit(1); }
  console.log('ui_driver_hail_code: ' + pass + ' checks passed');
})();
