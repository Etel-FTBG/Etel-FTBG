/* Browser test for the Premium v2 [etelid_verify] widget (run by hand, not in CI).
 *   BASE=http://localhost:8801 H=/path/to/rendered node EtelId/tests/ui_premium_vform.js
 * H holds vform-blank/ok/sus/rev/none.html: the real templates/verify-form.php rendered with a small stub. Each one is put inside a pretend
 * website page whose own css is NASTY (big purple headings, dotted inputs, blue buttons, red text): the widget must look right anyway,
 * and must not change the host page. Light/dark, phone/desktop. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', H = process.env.H;
const rd = f => fs.readFileSync(H + '/' + f, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const HOST = (inner) => '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
  'body{font-family:"Times New Roman",serif;color:#c00;background:#fafaf0;margin:0;padding:16px;font-size:20px}h1,h2,h3{font-size:44px;color:purple;font-family:Georgia}p{color:#c00;font-size:22px;line-height:2}' +
  'input{border:4px dotted green;padding:2px;font-size:30px}button{background:blue;color:yellow;border:3px solid red;font-size:30px;padding:4px}a{color:orange;font-size:26px}label{color:teal;font-size:30px}.site-title{font-size:30px;color:#111}' +
  '</style></head><body><h1 class="site-title" id="host-h">My website</h1><p id="host-p">Some page text</p><div id="slot">' + inner + '</div><p id="host-p2">After the widget</p></body></html>';
(async () => {
  const b = await chromium.launch();
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark']) {
      const tag = `${vn} ${theme}: `;
      const open = async (name) => { const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' }); const p = await ctx.newPage();
        await p.addInitScript(th => { document.documentElement.setAttribute('data-eid-theme', th); }, theme);
        await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: HOST(rd('vform-' + name + '.html')) }));
        await p.goto(BASE + '/__page.html', { waitUntil: 'load' }); await p.waitForTimeout(400); return [ctx, p]; };
      const hostBefore = async p => p.evaluate(() => ['host-h', 'host-p', 'host-p2'].map(id => { const c = getComputedStyle(document.getElementById(id)); return c.fontSize + c.color + c.fontFamily; }).join('|'));
      /* blank */
      let [ctx, p] = await open('blank');
      const g = await p.evaluate(() => { const q = s => document.querySelector(s); const cs = e => getComputedStyle(e); const inp = q('.eid-vf-input'), btn = q('.eid-vf-btn'), h2 = q('.eid-vf-h'), box = q('.eid-vf');
        return { inH: inp.getBoundingClientRect().height, btnH: btn.getBoundingClientRect().height, inBorder: cs(inp).borderTopStyle, inFs: cs(inp).fontSize, btnBg: cs(btn).backgroundColor, btnColor: cs(btn).color, h2Fs: cs(h2).fontSize, h2Color: cs(h2).color, fam: cs(box).fontFamily.slice(0, 20), ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, boxW: box.getBoundingClientRect().width, lblFs: cs(q('.eid-vf-label')).fontSize }; });
      t(g.inH >= 47.5 && g.btnH >= 47.5 && g.inBorder === 'solid' && g.inFs === '16px' && g.btnBg === 'rgb(246, 194, 43)' && g.btnColor === 'rgb(6, 18, 48)' && g.h2Fs === '20px' && g.lblFs === '14px' && /Outfit/.test(g.fam) && !g.ox, tag + 'under a hostile website style the widget still looks right: 48px field and button, flat gold button, 20px heading, Outfit font, no sideways scroll');
      await ctx.close();
      /* the host page is not touched by the widget */
      { const [c1, p1] = await open('blank'); const withW = await hostBefore(p1); await c1.close();
        const ctx2 = await b.newContext({ viewport: { width: w, height: h } }); const p2 = await ctx2.newPage(); await p2.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: HOST('') })); await p2.goto(BASE + '/__page.html'); const without = await hostBefore(p2); await ctx2.close();
        t(withW === without, tag + 'the widget changes nothing on the website page around it (heading, text and font sizes and colours are the same as without the widget)'); }
      /* states */
      for (const [name, cls, txt] of [['ok', 'eid-vf-ok', 'Verified'], ['sus', 'eid-vf-warn', 'suspended'], ['rev', 'eid-vf-err', 'revoked'], ['none', 'eid-vf-err', 'No Etel-ID found']]) {
        [ctx, p] = await open(name);
        const r = await p.evaluate((c) => { const n = document.querySelector('.' + c); return { has: !!n, txt: n ? n.textContent : '', fs: n ? getComputedStyle(n).fontSize : '', cells: document.querySelectorAll('.eid-vf-cell').length, link: (document.querySelector('.eid-vf-link') || {}).href || '', lh: document.querySelector('.eid-vf-link') ? document.querySelector('.eid-vf-link').getBoundingClientRect().height : 0, ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 }; }, cls);
        t(r.has && r.txt.indexOf(txt) >= 0 && !r.ox && (name === 'none' ? r.cells === 0 : r.cells === 4 && /verify\/EG-2026-00007/.test(r.link) && r.lh >= 47.5), tag + `${name}: the right message (${txt}), ${name === 'none' ? 'no details' : '4 details and a 48px link to the verify page'}, no sideways scroll`);
        const small = await p.evaluate(() => { const o = []; document.querySelectorAll('.eid-vf *').forEach(e => { const q = e.getBoundingClientRect(); if (q.width > 0 && q.height > 0 && e.childElementCount === 0 && e.textContent.trim() && parseFloat(getComputedStyle(e).fontSize) < 13 && e.tagName !== 'use') o.push(e.textContent.trim().slice(0, 12)); }); return o; });
        t(small.length === 0, tag + `${name}: all widget text is 13px or more`);
        await ctx.close();
      }
      /* a lookup works (form is a GET with eid_q) */
      [ctx, p] = await open('blank');
      const form = await p.evaluate(() => { const f = document.querySelector('.eid-vf-form'); return { m: f.method, n: document.querySelector('.eid-vf-input').name, lbl: document.querySelector('.eid-vf-label').getAttribute('for') === document.querySelector('.eid-vf-input').id }; });
      t(form.m === 'get' && form.n === 'eid_q' && form.lbl, tag + 'the form is still a GET with the field eid_q, and the label belongs to the field');
      await ctx.close();
    }
  await b.close(); process.exit(bad ? 1 : 0);
})();
