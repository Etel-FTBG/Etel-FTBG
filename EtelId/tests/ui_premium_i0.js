/* Browser test for Premium I0 (run by hand, not in CI).
 *   BASE=http://localhost:8801 AUTH_HTML=/path/auth.html PORTAL_HTML=/path/portal.html node EtelId/tests/ui_premium_i0.js
 * BASE serves the repo root (php -S). The two HTML files are the sign-in and portal templates rendered with a
 * small WordPress-stub harness (kept in your scratch folder, never committed).
 * Runs light + dark, English + Amharic, 390px phone + 1440px desktop. Exit code 1 when a check fails. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801';
const pages = { auth: process.env.AUTH_HTML, portal: process.env.PORTAL_HTML };
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
(async () => {
  const b = await chromium.launch();
  for (const name of Object.keys(pages)) {
    if (!pages[name]) continue;
    const html = fs.readFileSync(pages[name], 'utf8');
    for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
      for (const theme of ['light', 'dark'])
        for (const lang of ['en', 'am']) {
          const tag = `${name} ${vn} ${theme} ${lang}: `;
          const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
          await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
          const p = await ctx.newPage();
          await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
          await p.goto(BASE + '/__page.html', { waitUntil: 'load' });
          await p.waitForTimeout(600);
          const r = await p.evaluate(() => {
            const out = {};
            out.fab = !!document.getElementById('etel-help-fab');
            const fe = Array.from(document.querySelectorAll('h1,h2,button,input,.p-nav-main')).find(e => e.getBoundingClientRect().width > 0); out.font = fe ? getComputedStyle(fe).fontFamily : '';
            // visible text smaller than 13px (ignore hidden, svg, script, style, the staff diagnostic panel and the ID card art: the card is redrawn in step I2)
            const small = [];
            const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            let n;
            while ((n = wk.nextNode())) {
              if (!n.nodeValue.trim()) continue;
              const el = n.parentElement;
              if (!el || /^(SCRIPT|STYLE|NOSCRIPT|OPTION)$/.test(el.tagName) || el.closest('svg,#eid-diag,[hidden],[class^="efc"],[class*=" efc"],[class^="ecb"],[class*=" ecb"],[class^="etelai"],#etelai-bubble *')) continue;
              const cs = getComputedStyle(el);
              if (cs.display === 'none' || cs.visibility === 'hidden') continue;
              const rc = el.getBoundingClientRect();
              if (!rc.width || !rc.height) continue;
              const fs = parseFloat(cs.fontSize);
              if (fs < 13) small.push(el.tagName + '.' + (el.className || '') + ' ' + fs + 'px "' + n.nodeValue.trim().slice(0, 24) + '"');
            }
            out.small = small.slice(0, 6); out.smallN = small.length;
            const help = document.querySelector('.eid-help-link');
            out.help = !!help && getComputedStyle(help.parentElement).position === 'static' && help.getBoundingClientRect().height >= 44;
            out.text = document.body.innerText;
            out.coinsNav = document.querySelectorAll('.p-nav-brand img[src*="coin"]').length;
            out.coinsHero = document.querySelectorAll('.p-hero img[src*="coin"]').length;
            out.dark = document.documentElement.getAttribute('data-eid-theme');
            const card = document.querySelector('.eid-auth-card');
            out.card = !!card;
            return out;
          });
          t(!r.fab, tag + 'no floating help button');
          t(/Outfit|Noto Sans Ethiopic/.test(r.font.split(',')[0] + r.font), tag + 'body font is Outfit family (' + r.font.split(',')[0] + ')');
          t(r.smallN === 0, tag + 'no visible text under 13px ' + JSON.stringify(r.small));
          t(r.help, tag + 'Help link is a normal 44px link in the page flow');
          t(!/etelgroup\.com/.test(r.text) && !/\bv\d+\.\d+\.\d+/.test(r.text), tag + 'no etelgroup.com and no version number in the page');
          if (name === 'portal') {
            t(r.coinsNav === 1, tag + 'one coin in the top bar (' + r.coinsNav + ')');
            t(r.coinsHero === 0, tag + 'no coin in the welcome card (' + r.coinsHero + ')');
            t(!/etel-delivery · member/i.test(r.text), tag + 'no raw "etel-delivery · member" text');
          }
          await ctx.close();
        }
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})();
