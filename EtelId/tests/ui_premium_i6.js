/* Browser test for Premium I6: Connected apps and "who looked at your details" (run by hand, not in CI).
 *   BASE=http://localhost:8801 PORTAL_HTML=/path/portal.html node EtelId/tests/ui_premium_i6.js
 * PORTAL_HTML = templates/portal.php rendered with a WordPress-stub harness (a sample access log). Light + dark, English + Amharic, 390px + 1440px. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801';
const html = fs.readFileSync(process.env.PORTAL_HTML, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
(async () => {
  const b = await chromium.launch();
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am']) {
        const tag = `${vn} ${theme} ${lang}: `;
        const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
        await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
        const p = await ctx.newPage(); const calls = [];
        await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
        await p.route('**/admin-ajax.php', r => { calls.push(r.request().postData() || ''); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: false, data: { message: 'mock' } }) }); });
        await p.goto(BASE + '/__page.html#apps', { waitUntil: 'load' }); await p.waitForTimeout(600);
        const o = await p.evaluate(() => {
          const vis = e => { if (!e) return false; const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 && getComputedStyle(e).display !== 'none'; };
          const v = document.getElementById('eid-apps-view'); const r = {};
          r.view = document.documentElement.getAttribute('data-eid-view'); r.show = vis(v); r.home = vis(document.getElementById('eid-home'));
          r.tab = (document.querySelector('.eid-home-tabs a.on') || { getAttribute: () => '' }).getAttribute('data-view');
          const cards = v.querySelectorAll('.eid-ap-card'); r.apps = cards[0].querySelectorAll('.eid-ap-row').length; r.log = cards[1].querySelectorAll('.eid-ap-row').length;
          r.txt = v.innerText;
          const small = []; const wk = document.createTreeWalker(v, NodeFilter.SHOW_TEXT); let n;
          while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!vis(e) || e.closest('svg')) continue; if (parseFloat(getComputedStyle(e).fontSize) < 13) small.push(n.nodeValue.trim().slice(0, 14)); }
          r.small = small;
          const tiny = []; v.querySelectorAll('button,a').forEach(e => { if (vis(e) && e.getBoundingClientRect().height < 43.5) tiny.push(e.className + e.tagName); }); r.tiny = tiny;
          r.overflowX = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
          return r;
        });
        t(o.view === 'apps' && o.show && !o.home && o.tab === 'apps', tag + '#apps opens Connected apps (Home hidden, tab active)');
        t(o.apps === 2, tag + 'two apps listed (Delivery, Pay), not staff or you (' + o.apps + ')');
        t(o.log === 4, tag + '"Who looked" has 4 groups: Delivery, staff, Pay, you (' + o.log + ')');
        t(/ETEL Delivery/.test(o.txt) && /ETEL Pay/.test(o.txt) && /Etel staff/.test(o.txt) && /\b6\b/.test(o.txt), tag + 'names the apps, says Etel staff, and counts 6');
        t(!/EG-2026-00001/.test(o.txt) && !/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/.test(o.txt), tag + 'no staff Etel-ID and no IP on the page');
        t(o.small.length === 0 && o.tiny.length === 0 && !o.overflowX, tag + 'text 13px+, 44px targets, no sideways scroll ' + JSON.stringify(o.small.concat(o.tiny).slice(0, 3)));
        if (lang === 'am') t(/[\u1200-\u137F]/.test(o.txt) && /ተመልክቷል|አረጋግጧል|አትሟል/.test(o.txt), tag + 'Amharic sentences appear (draft)');
        t(calls.filter(x => /action=etelid_(devices|profile|webauthn_register|2fa)/.test(x)).length === 0, tag + 'opening the page sends no change request');
        await p.click('.eid-apps-view .eid-sec-go'); await p.waitForTimeout(200);
        t(await p.evaluate(() => document.documentElement.getAttribute('data-eid-view') === 'home'), tag + '"Open your ETEL apps" goes to Home');
        await p.click('.eid-home-sec a'); await p.waitForTimeout(200);
        t(await p.evaluate(() => document.documentElement.getAttribute('data-eid-view') === 'apps'), tag + 'Home "Connected apps" link opens this page');
        await ctx.close();
      }
  await b.close(); process.exit(bad ? 1 : 0);
})();
