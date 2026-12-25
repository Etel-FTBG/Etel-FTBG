/* Browser test for Premium I8: Lost card (run by hand, not in CI).
 *   BASE=http://localhost:8801 H=/path/to/rendered/files node EtelId/tests/ui_premium_i8.js
 * H holds after-portal.html (card active) and after-portal-blocked.html (card blocked), rendered from the real templates
 * with a WordPress-stub harness. The server is mocked. Light/dark, English/Amharic, 390px/1440px. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', H = process.env.H;
const rd = f => fs.readFileSync(H + '/' + f, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const small = () => { const out = []; const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || /^(SCRIPT|STYLE|OPTION)$/.test(e.tagName) || e.closest('svg,#etel-lang-sheet,#eid-theme-fab')) continue; const q = e.getBoundingClientRect(); if (!q.width || !q.height || getComputedStyle(e).display === 'none') continue; if (parseFloat(getComputedStyle(e).fontSize) < 13) out.push(n.nodeValue.trim().slice(0, 14)); } return out; };
(async () => {
  const b = await chromium.launch();
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am']) {
        const tag = `${vn} ${theme} ${lang}: `;
        const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
        await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
        const p = await ctx.newPage(); const calls = []; let state = { has_card: true, blocked: false, reason: 'other', ordered: false };
        await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: rd('after-portal.html') }));
        await p.route('**/admin-ajax.php', r => { const body = r.request().postData() || ''; calls.push(body);
          if (/action=etelid_card_block/.test(body)) state = { has_card: true, blocked: true, reason: 'other', ordered: false };
          if (/action=etelid_card_reason/.test(body)) state.reason = decodeURIComponent((body.match(/reason=([^&]*)/) || [])[1] || 'other');
          if (/action=etelid_card_order/.test(body)) state.ordered = true;
          r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: state }) }); });
        /* My card has the row, and it opens the view */
        await p.goto(BASE + '/__page.html#card', { waitUntil: 'load' }); await p.waitForTimeout(500);
        const row = await p.evaluate(() => { const a = document.querySelector('.eid-mc-lost'); if (!a) return null; const q = a.getBoundingClientRect(); return { h: q.height, vis: q.width > 0 }; });
        t(row && row.vis && row.h >= 44, tag + 'My card shows "Lost your card? Block it now" (44px)');
        await p.click('.eid-mc-lost'); await p.waitForTimeout(300);
        t(await p.evaluate(() => document.documentElement.getAttribute('data-eid-view') === 'lost' && location.hash === '#lost'), tag + 'it opens the Lost card view (#lost)');
        const a0 = await p.evaluate(() => { const bt = document.getElementById('eid-lost-block'); const q = bt.getBoundingClientRect(); const cs = getComputedStyle(bt);
          return { h: q.height, vis: q.width > 0, bg: cs.backgroundColor, orderVis: document.getElementById('eid-lost-order').getBoundingClientRect().width > 0, ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 }; });
        t(a0.vis && a0.h >= 44 && a0.bg === 'rgb(179, 38, 30)' && !a0.orderVis && !a0.ox, tag + 'active card: one red "Block my card" button, 44px+, no order yet, no sideways scroll');
        t((await p.evaluate(small)).length === 0, tag + 'text 13px+');
        /* one tap blocks (no confirm dialog) */
        let dialog = false; p.on('dialog', d => { dialog = true; d.dismiss(); });
        await p.click('#eid-lost-block'); await p.waitForTimeout(400);
        t(!dialog, tag + 'blocking needs no pop-up (one tap)');
        t(calls.some(x => /action=etelid_card_block/.test(x) && /nonce=/.test(x) && !/member/.test(x)), tag + 'sends the block with the nonce and no member id');
        const a1 = await p.evaluate(() => ({ st: document.getElementById('eid-lost-view').getAttribute('data-state'), blockVis: document.getElementById('eid-lost-block').getBoundingClientRect().width > 0, orderVis: document.getElementById('eid-lost-order').getBoundingClientRect().width > 0, chips: document.querySelectorAll('.eid-lost-chip').length, chipH: Math.min.apply(null, Array.from(document.querySelectorAll('.eid-lost-chip')).map(e => e.getBoundingClientRect().height)) }));
        t(a1.st === 'blocked' && !a1.blockVis && a1.orderVis && a1.chips === 4 && a1.chipH >= 43.5, tag + 'now blocked: the block button is gone, 4 reasons (44px) and "Order a new card" show');
        await p.click('.eid-lost-chip[data-reason="stolen"]'); await p.waitForTimeout(300);
        t(await p.evaluate(() => document.querySelector('.eid-lost-chip.on').getAttribute('data-reason') === 'stolen' && document.querySelector('.eid-lost-chip.on').getAttribute('aria-checked') === 'true'), tag + 'choosing a reason marks it');
        await p.click('#eid-lost-order'); await p.waitForTimeout(300);
        t(await p.evaluate(() => document.getElementById('eid-lost-ordered').getBoundingClientRect().width > 0 && document.getElementById('eid-lost-order').getBoundingClientRect().width === 0), tag + 'ordering shows "We got your request" and hides the button');
        t((await p.evaluate(small)).length === 0, tag + 'blocked view: text 13px+');
        await ctx.close();
        /* a page loaded with an already blocked card shows the blocked state straight away */
        const c2 = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' }); const p2 = await c2.newPage();
        await p2.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: rd('after-portal-blocked.html') }));
        await p2.goto(BASE + '/__page.html#lost', { waitUntil: 'load' }); await p2.waitForTimeout(400);
        t(await p2.evaluate(() => document.getElementById('eid-lost-view').getAttribute('data-state') === 'blocked' && document.getElementById('eid-lost-block').getBoundingClientRect().width === 0), tag + 'a blocked card opens straight on the blocked screen');
        await c2.close();
      }
  await b.close(); process.exit(bad ? 1 : 0);
})();
