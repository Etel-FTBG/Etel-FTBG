/* Browser test for Premium I9: desktop portal layout (run by hand, not in CI).
 *   BASE=http://localhost:8801 PORTAL_HTML=/path/after-portal.html node EtelId/tests/ui_premium_i9.js
 * Desktop 1440 and 1024: left menu, two-column Home, every page, banner contrast. Phone 390: bottom tabs, one column, as before.
 * Light/dark, English/Amharic. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801';
const html = fs.readFileSync(process.env.PORTAL_HTML, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const lum = c => { const m = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * m[0] + .7152 * m[1] + .0722 * m[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const small = () => { const out = []; const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || /^(SCRIPT|STYLE|OPTION)$/.test(e.tagName) || e.closest('svg,#etel-lang-sheet,#eid-theme-fab')) continue; const q = e.getBoundingClientRect(); if (!q.width || !q.height || getComputedStyle(e).display === 'none') continue; if (parseFloat(getComputedStyle(e).fontSize) < 13) out.push(n.nodeValue.trim().slice(0, 14)); } return out; };
(async () => {
  const b = await chromium.launch();
  for (const [w, h, vn] of [[1440, 900, 'desktop'], [1024, 768, 'laptop'], [390, 844, 'phone']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am']) {
        const tag = `${vn} ${theme} ${lang}: `;
        const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
        await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
        const p = await ctx.newPage();
        await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
        await p.route('**/admin-ajax.php', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: false, data: { message: 'mock' } }) }));
        await p.goto(BASE + '/__page.html', { waitUntil: 'load' }); await p.waitForTimeout(600);
        const nav = () => p.evaluate(() => { const n = document.querySelector('.eid-home-tabs'); const q = n.getBoundingClientRect(); const cs = getComputedStyle(n); const links = Array.from(n.querySelectorAll('a')).map(a => a.getBoundingClientRect()); const home = document.querySelector('.eid-home, .eid-mycard, .eid-security-view, .eid-profile-view, .eid-apps-view, .eid-emerg-view, .eid-lost-view'); const vis = Array.from(document.querySelectorAll('.eid-home, .eid-mycard, .eid-security-view, .eid-profile-view, .eid-apps-view')).filter(e => e.getBoundingClientRect().width > 0)[0].getBoundingClientRect();
          return { x: q.x, y: q.y, w: q.width, h: q.height, right: q.right, bottom: q.bottom, pos: cs.position, dir: cs.flexDirection, minLink: Math.min.apply(null, links.map(l => l.height)), on: (n.querySelector('a.on') || {}).textContent, n: links.length, vx: vis.x, vw: vis.width, ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, vh: window.innerHeight }; });
        const n0 = await nav();
        if (vn === 'phone') {
          t(n0.pos === 'fixed' && n0.dir === 'row' && n0.bottom >= n0.vh - 1 && n0.w >= 388, tag + 'phone: bottom tabs as before (fixed, one row, at the bottom)');
          t(n0.vw <= 390 && !n0.ox, tag + 'phone: one column, no sideways scroll');
        } else {
          t(n0.n === 5 && n0.dir === 'column' && n0.pos === 'sticky' && n0.right < n0.vx, tag + 'menu with 5 links is a sticky column to the LEFT of the page');
          t(n0.minLink >= 44, tag + 'menu links are 44px+ high (' + Math.round(n0.minLink) + ')');
          t(!n0.ox, tag + 'no sideways scroll');
          const hm = await p.evaluate(() => { const c = document.querySelector('.eid-home-l .eid-card').getBoundingClientRect(); const s = document.querySelector('.eid-home-r .eid-home-score').getBoundingClientRect(); return { cl: c.left, cr: c.right, sl: s.left, st: s.top, ct: c.top, cw: c.width }; });
          t(hm.sl >= hm.cr - 1 && Math.abs(hm.st - hm.ct) < 200, tag + 'Home: card on the left, security and apps on the right (two columns)');
          t(hm.cw >= 340, tag + 'card is big enough (' + Math.round(hm.cw) + 'px)');
          for (const v of ['security', 'card', 'apps', 'profile', 'emergency', 'lost', 'home']) {
            await p.evaluate(x => window.eidView(x), v); await p.waitForTimeout(150);
            const r = await p.evaluate(() => { const vis = Array.from(document.querySelectorAll('.eid-home, .eid-mycard, .eid-security-view, .eid-profile-view, .eid-apps-view, .eid-emerg-view, .eid-lost-view')).filter(e => e.getBoundingClientRect().width > 0); const q = vis[0].getBoundingClientRect(); const nv = document.querySelector('.eid-home-tabs').getBoundingClientRect(); return { n: vis.length, l: q.left, w: q.width, nr: nv.right, on: (document.querySelector('.eid-home-tabs a.on') || {}).getAttribute && document.querySelector('.eid-home-tabs a.on').getAttribute('data-view'), ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 }; });
            t(r.n === 1 && r.l > r.nr && r.w <= (v === 'home' ? 1000 : 722) && !r.ox, tag + `view ${v}: one page, right of the menu, readable width (${Math.round(r.w)}px)`);
          }
          await p.click('.eid-home-tabs a[data-view="security"]'); await p.waitForTimeout(200);
          t(await p.evaluate(() => document.documentElement.getAttribute('data-eid-view') === 'security' && document.querySelector('.eid-home-tabs a.on').getAttribute('data-view') === 'security'), tag + 'clicking Security in the menu opens it and marks it');
          const small1 = await p.evaluate(small); t(small1.length === 0, tag + 'text 13px+ ' + JSON.stringify(small1.slice(0, 3)));
        }
        /* the old banner: readable text */
        const bn = await p.evaluate(() => { const b = document.getElementById('etelid-pass2-banner'); if (!b) return null; const s = b.querySelector('span'); const a = b.querySelector('a'); const bb = b.getBoundingClientRect(); return { bg: getComputedStyle(b).backgroundColor, fg: getComputedStyle(s).color, abg: getComputedStyle(a).backgroundColor, afg: getComputedStyle(a).color, ah: a.getBoundingClientRect().height, grad: /gradient/.test(getComputedStyle(a).backgroundImage), fs: parseFloat(getComputedStyle(s).fontSize) }; });
        t(bn && ratio(bn.fg, bn.bg) >= 4.5 && ratio(bn.afg, bn.abg) >= 4.5 && !bn.grad && bn.ah >= 43.5 && bn.fs >= 13, tag + 'the "Etel Pay is locked" banner: text contrast 4.5+, flat button 44px' + (bn ? ' (' + ratio(bn.fg, bn.bg).toFixed(1) + ')' : ''));
        await ctx.close();
      }
  await b.close(); process.exit(bad ? 1 : 0);
})();
