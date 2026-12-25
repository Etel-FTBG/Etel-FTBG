/* Browser test for Premium I2: premium card + Home (run by hand, not in CI).
 *   BASE=http://localhost:8801 PORTAL_HTML=/path/portal.html node EtelId/tests/ui_premium_i2.js
 * PORTAL_HTML = templates/portal.php rendered with a small WordPress-stub harness (scratch folder, never committed).
 * Light + dark, English + Amharic, 390px phone + 1440px desktop. Also reduced motion. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801';
const html = fs.readFileSync(process.env.PORTAL_HTML, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }

async function open(b, w, h, theme, lang, reduce) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', reducedMotion: reduce ? 'reduce' : 'no-preference' });
  await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
  const p = await ctx.newPage();
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
  await p.route('**/admin-ajax.php', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: false, data: { message: 'mock' } }) }));
  await p.goto(BASE + '/__page.html', { waitUntil: 'load' });
  await p.waitForTimeout(600);
  return [ctx, p];
}

(async () => {
  const b = await chromium.launch();
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am']) {
        const tag = `${vn} ${theme} ${lang}: `;
        const [ctx, p] = await open(b, w, h, theme, lang, false);
        const o = await p.evaluate(() => {
          const r = {}; const vis = e => { const q = e.getBoundingClientRect(); const cs = getComputedStyle(e); return q.width > 0 && q.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
          const cards = Array.from(document.querySelectorAll('.eid-card')).filter(vis);
          r.cards = cards.length;
          const c = cards[0]; if (c) { const q = c.getBoundingClientRect(); r.ratio = q.width / q.height; r.cardW = q.width; }
          const small = []; const wk = document.createTreeWalker(document.querySelector('#eid-home'), NodeFilter.SHOW_TEXT); let n;
          while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!vis(e) || e.closest('svg')) continue; if (parseFloat(getComputedStyle(e).fontSize) < 13) small.push(e.className + ' ' + n.nodeValue.trim().slice(0, 18)); }
          document.querySelectorAll('.eid-home-tabs a').forEach(e => { if (parseFloat(getComputedStyle(e).fontSize) < 13) small.push('tab'); });
          r.small = small;
          const tiny = []; document.querySelectorAll('.eid-act,.eid-btn-gold,.eid-home-tabs a,.eid-app').forEach(e => { if (!vis(e)) return; const q = e.getBoundingClientRect(); if (q.height < 43.5) tiny.push(e.className + ' ' + Math.round(q.height)); });
          r.tiny = tiny;
          r.overflowX = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
          r.tabs = (function () { const e = document.querySelector('.eid-home-tabs'); return !!e && vis(e); })();
          r.txt = document.querySelector('#eid-home').innerText;
          r.gold = (function () { const e = document.querySelector('.eid-act-main'); return e ? getComputedStyle(e).backgroundColor : ''; })();
          r.fab = !!document.getElementById('etelai-bubble') || !!document.getElementById('etel-help-fab');
          r.card2 = (function () { const e = document.querySelector('.eid-card-name,.eid-card-nm b'); return e ? getComputedStyle(e).fontFamily : ''; })();
          return r;
        });
        t(o.cards === 1, tag + 'one premium card on Home');
        t(Math.abs(o.ratio - 358 / 226) < 0.03, tag + 'card shape is a bank card (' + (o.ratio || 0).toFixed(2) + ')');
        t(o.small.length === 0, tag + 'no text under 13px in Home ' + JSON.stringify(o.small.slice(0, 3)));
        t(o.tiny.length === 0, tag + 'touch targets 44px ' + JSON.stringify(o.tiny.slice(0, 3)));
        t(!o.overflowX, tag + 'no sideways scroll');
        t(o.tabs === true, tag + (vn === 'phone' ? 'bottom tabs shown' : 'menu shown (left side rail on desktop, since I9)'));
        t(o.gold === 'rgb(246, 194, 43)', tag + 'Show my QR is the gold main action');
        t(!o.fab, tag + 'no floating bubble over the page');
        t(/Outfit|Noto/.test(o.card2), tag + 'card font is Outfit');
        if (lang === 'en') t(/Hello, Sample/.test(o.txt) && /Your ETEL apps/.test(o.txt) && /Show my QR/.test(o.txt), tag + 'English greeting, apps and actions');
        else t(/ሰላም/.test(o.txt) && /QR አሳይ/.test(o.txt) && /የETEL መተግበሪያዎች/.test(o.txt), tag + 'Amharic greeting, actions and apps (draft words)');
        /* full screen QR */
        await p.click('.eid-act-main'); await p.waitForTimeout(150);
        t(await p.evaluate(() => { const e = document.getElementById('eid-qr-ov'); const q = e.getBoundingClientRect(); return !e.hidden && q.width >= innerWidth - 1 && q.height >= innerHeight - 1 && getComputedStyle(e).backgroundColor === 'rgb(255, 255, 255)' && !!e.querySelector('.eid-qr-img'); }), tag + 'Show my QR opens a white full screen QR');
        await p.keyboard.press('Escape'); await p.waitForTimeout(100);
        t(await p.evaluate(() => document.getElementById('eid-qr-ov').hidden), tag + 'Escape closes the QR screen');
        /* share link */
        await p.evaluate(() => { window.__shared = 0; navigator.share = function () { window.__shared++; return Promise.resolve(); }; });
        await p.click('#eid-share'); t(await p.evaluate(() => window.__shared === 1), tag + 'Share link uses the phone share sheet');
        /* the old tools are still reachable */
        await p.click('#eid-more > summary'); await p.waitForTimeout(150);
        t(await p.evaluate(() => { const e = document.querySelector('#eid-more .p-actions'); const q = e && e.getBoundingClientRect(); return !!q && q.height > 40; }), tag + 'More tools opens the old tiles');
        t(await p.evaluate(() => document.querySelectorAll('#eid-more .p-action').length >= 10 && !!document.querySelector('#eid-more [onclick*="openTwoFaModal"]') && !!document.querySelector('#eid-more [onclick*="flipCard"]')), tag + 'old tools (print, two-step, flip card ... 10+ tiles) are still there');
        /* the last content is not hidden behind the tabs */
        if (vn === 'phone') {
          await p.evaluate(() => { document.querySelector('#eid-more').removeAttribute('open'); window.scrollTo(0, document.body.scrollHeight); });
          await p.waitForTimeout(150);
          t(await p.evaluate(() => { const s = document.querySelector('#eid-more > summary').getBoundingClientRect(); const tb = document.querySelector('.eid-home-tabs').getBoundingClientRect(); return s.bottom <= tb.top + 1; }), tag + 'last block is not covered by the tab bar');
        }
        await ctx.close();
      }
  /* tilt moves the shine; reduced motion keeps it still */
  for (const reduce of [false, true]) {
    const [ctx, p] = await open(b, 390, 844, 'light', 'en', reduce);
    await p.evaluate(() => { const e = new Event('deviceorientation'); e.gamma = 25; e.beta = 0; window.dispatchEvent(e); });
    await p.waitForTimeout(250);
    const v = await p.evaluate(() => ({ tx: parseFloat(getComputedStyle(document.querySelector('.eid-card')).getPropertyValue('--eid-tx') || '0'), anim: getComputedStyle(document.querySelector('.eid-card-shine')).animationName }));
    if (!reduce) t(Math.abs(v.tx) > 0.3, 'tilt: the shine moves with the phone (--eid-tx=' + v.tx + ')');
    else t(v.tx === 0 && v.anim === 'none', 'reduced motion: the shine stays still and has no animation');
    await ctx.close();
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})();
