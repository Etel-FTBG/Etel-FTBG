/* Browser test for Premium I3: My card, full screen QR, Save to phone, print page (run by hand, not in CI).
 *   BASE=http://localhost:8801 PORTAL_HTML=/path/portal.html PRINT_HTML=/path/print.html node EtelId/tests/ui_premium_i3.js
 * The two HTML files are templates/portal.php and templates/print-page.php rendered with a WordPress-stub harness (scratch folder).
 * Light + dark, English + Amharic, 390px phone + 1440px desktop. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801';
const portal = fs.readFileSync(process.env.PORTAL_HTML, 'utf8');
const print = fs.readFileSync(process.env.PRINT_HTML, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }

async function open(b, html, w, h, theme, lang, hash, reduce) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', acceptDownloads: true, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {}
    window.__wl = 0; Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: function () { window.__wl++; return Promise.resolve({ release: function () {} }); } } }); }, [theme, lang]);
  const p = await ctx.newPage();
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
  await p.route('**/admin-ajax.php', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: false, data: { message: 'mock' } }) }));
  await p.goto(BASE + '/__page.html' + (hash || ''), { waitUntil: 'load' });
  await p.waitForTimeout(600);
  return [ctx, p];
}
const small = () => { const out = []; const vis = e => { const q = e.getBoundingClientRect(); const cs = getComputedStyle(e); return q.width > 0 && q.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
  const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || /^(SCRIPT|STYLE|OPTION)$/.test(e.tagName) || e.closest('svg,#etel-lang-sheet,#eid-theme-fab,#eid-more,.p-nav,#eid-home') || !vis(e)) continue; if (parseFloat(getComputedStyle(e).fontSize) < 13) out.push(e.className + ' ' + n.nodeValue.trim().slice(0, 16)); }
  return out; };

(async () => {
  const b = await chromium.launch();
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am']) {
        const tag = `${vn} ${theme} ${lang}: `;
        /* My card */
        let [ctx, p] = await open(b, portal, w, h, theme, lang, '#card');
        const o = await p.evaluate(() => {
          const r = {}; const root = document.documentElement;
          r.view = root.getAttribute('data-eid-view');
          const vis = e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 && getComputedStyle(e).display !== 'none'; };
          r.home = vis(document.getElementById('eid-home')); r.card = vis(document.getElementById('eid-mycard')); r.more = !!document.getElementById('eid-more') && vis(document.getElementById('eid-more'));
          r.tabOn = (document.querySelector('.eid-home-tabs a.on') || {}).getAttribute ? document.querySelector('.eid-home-tabs a.on').getAttribute('data-view') : '';
          r.faces = document.querySelectorAll('#eid-flip .eid-card').length;
          r.overflowX = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
          const tiny = []; document.querySelectorAll('#eid-mycard .eid-act,#eid-mycard .eid-mc-side,#eid-mycard .eid-mc-back').forEach(e => { if (e.getBoundingClientRect().height < 43.5) tiny.push(e.className); }); r.tiny = tiny;
          return r;
        });
        t(o.view === 'card' && o.card && !o.home && !o.more, tag + '#card opens My card (Home and More tools hidden)');
        t(o.tabOn === 'card', tag + 'Card tab is the active tab');
        t(o.faces === 2, tag + 'front and back of the one card');
        t(!o.overflowX && o.tiny.length === 0, tag + 'no sideways scroll, 44px targets ' + JSON.stringify(o.tiny));
        t((await p.evaluate(small)).length === 0, tag + 'no text under 13px in My card');
        const rot = async () => p.evaluate(() => getComputedStyle(document.querySelector('.eid-flip-in')).transform);
        const r0 = await rot(); await p.click('#eid-flip'); await p.waitForTimeout(800); const r1 = await rot();
        t(r0 === 'none' && /matrix3d\(-1/.test(r1), tag + 'tap flips the card to the back (' + r1.slice(0, 22) + ')');
        t(await p.evaluate(() => document.getElementById('eid-flip').getAttribute('data-side') === 'back'), tag + 'side marker is back');
        await p.click('.eid-mc-side'); await p.waitForTimeout(800);
        t(await p.evaluate(() => document.getElementById('eid-flip').getAttribute('data-side') === 'front' && getComputedStyle(document.querySelector('.eid-flip-in')).transform === 'none'), tag + 'Flip button turns it back');
        await p.focus('#eid-flip'); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
        t(await p.evaluate(() => document.getElementById('eid-flip').getAttribute('data-side') === 'back'), tag + 'keyboard Enter flips too');
        /* Save to phone */
        const dl = p.waitForEvent('download', { timeout: 8000 }).catch(() => null);
        await p.click('#eid-mycard .eid-act >> text=/./ >> nth=2'); const d = await dl;
        if (d) { const path = await d.path(); const buf = fs.readFileSync(path); const ok = buf.slice(0, 8).toString('hex') === '89504e470d0a1a0a'; const W = buf.readUInt32BE(16), H = buf.readUInt32BE(20);
          t(ok && W === 1432 && H === 904 && buf.length > 20000, tag + 'Save to phone downloads a real 1432x904 PNG (' + buf.length + ' bytes)'); }
        else t(false, tag + 'Save to phone downloads a PNG');
        /* back to Home */
        await p.click('#eid-mycard .eid-mc-back'); await p.waitForTimeout(100);
        t(await p.evaluate(() => document.documentElement.getAttribute('data-eid-view') === 'home' && getComputedStyle(document.getElementById('eid-home')).display !== 'none'), tag + 'back arrow returns to Home');
        await ctx.close();
        /* QR full screen from Home */
        [ctx, p] = await open(b, portal, w, h, theme, lang, '');
        await p.click('.eid-act-main'); await p.waitForTimeout(200);
        const q = await p.evaluate(() => { const e = document.getElementById('eid-qr-ov'); const bar = e.querySelector('.eid-qr-bar'); const bt = Array.from(bar.querySelectorAll('button')).map(x => x.getBoundingClientRect().height);
          return { open: !e.hidden, bg: getComputedStyle(e).backgroundColor, bar: bt, v: !!e.querySelector('.eid-qr-v'), name: !!e.querySelector('.eid-qr-box b'), wl: window.__wl, imgH: e.querySelector('.eid-qr-img').getBoundingClientRect().height, vh: innerHeight }; });
        t(q.open && q.bg === 'rgb(255, 255, 255)' && q.bar.length === 2 && q.bar.every(x => x >= 50), tag + 'white QR screen with a 2-button bottom bar');
        t(q.v && q.name && q.imgH > 200, tag + 'QR screen shows photo, name, big QR, Verified');
        t(q.wl >= 1, tag + 'QR screen asks to keep the screen on');
        await p.click('.eid-qr-bar button >> nth=0'); await p.waitForTimeout(200);
        t(await p.evaluate(() => document.getElementById('eid-qr-ov').hidden && document.documentElement.getAttribute('data-eid-view') === 'card'), tag + '"Show my card" closes the QR and opens My card');
        await ctx.close();
        /* print page */
        [ctx, p] = await open(b, print, w, h, theme, lang, '');
        const pr = await p.evaluate(() => ({ cards: document.querySelectorAll('.eid-pr .eid-card').length, txt: document.body.innerText, nav: !!document.querySelector('.eid-pr-nav'), overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 }));
        t(pr.cards === 2 && pr.nav && !pr.overflowX, tag + 'print page shows front and back in the card art');
        t(!/FIN|SN:|\+251|@/.test(pr.txt), tag + 'print page shows no FIN, serial, phone or email');
        t((await p.evaluate(small)).length === 0, tag + 'print page: no text under 13px');
        await p.click('#btn-front'); t(await p.evaluate(() => getComputedStyle(document.getElementById('p-slot-back')).display === 'none'), tag + 'Front hides the back');
        await p.click('#btn-both');
        if (vn === 'desktop' && theme === 'light' && lang === 'en') {
          await p.emulateMedia({ media: 'print' });
          const m = await p.evaluate(() => ({ w: document.querySelector('.eid-pr .eid-card').getBoundingClientRect().width, h: document.querySelector('.eid-pr .eid-card').getBoundingClientRect().height, nav: getComputedStyle(document.querySelector('.eid-pr-nav')).display }));
          t(Math.abs(m.w - 85.6 / 25.4 * 96) < 2 && Math.abs(m.h - 53.98 / 25.4 * 96) < 2 && m.nav === 'none', 'print media: card is 85.6 x 53.98 mm (' + m.w.toFixed(1) + ' x ' + m.h.toFixed(1) + ' px), buttons hidden');
          const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true });
          const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
          t(pages === 1, 'print: front and back fit on ONE A4 page (' + pages + ')');
        }
        await ctx.close();
      }
  /* reduced motion: flip is instant */
  const [ctx, p] = await open(b, portal, 390, 844, 'light', 'en', '#card', true);
  await p.click('#eid-flip'); await p.waitForTimeout(50);
  t(/matrix3d\(-1/.test(await p.evaluate(() => getComputedStyle(document.querySelector('.eid-flip-in')).transform)), 'reduced motion: the card turns at once');
  await ctx.close();
  await b.close();
  process.exit(bad ? 1 : 0);
})();
