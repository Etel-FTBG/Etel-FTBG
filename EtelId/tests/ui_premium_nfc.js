/* Browser test for the Premium v2 NFC tap page (run by hand, not in CI).
 *   BASE=http://localhost:8801 H=/path/to/rendered node EtelId/tests/ui_premium_nfc.js
 * H holds after-nfc.html (new template), before-nfc.html (OLD template from main), both rendered with a WordPress-stub harness, and faces.json
 * (the public and owner card html). The same scripted visits run on the old and the new page and the requests must be IDENTICAL.
 * Light/dark, English/Amharic, 390px/1440px. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', H = process.env.H;
const rd = f => fs.readFileSync(H + '/' + f, 'utf8');
const faces = JSON.parse(rd('faces.json'));
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const small = () => { const out = []; const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || /^(SCRIPT|STYLE|OPTION)$/.test(e.tagName) || e.closest('svg,#etel-lang-sheet,#eid-theme-fab')) continue; const q = e.getBoundingClientRect(); if (!q.width || !q.height || getComputedStyle(e).display === 'none') continue; if (parseFloat(getComputedStyle(e).fontSize) < 13) out.push(n.nodeValue.trim().slice(0, 14)); } return out; };
const REVEAL = { success: true, data: { name: 'Hana Bekele', etel_id: 'E-2026-00007', tier: 'standard', photo_url: '', capabilities: { delivery: false, driver_status: false }, is_owner: false, card_front_html: faces.public.front, card_back_html: faces.public.back, links: [{ label: 'Etel Pay', link_type: 'bank', account_value: '1000123', mono: 'EP', color: '#0F7552' }, { label: 'Web', link_type: 'url', url: 'https://etel.et', mono: 'W' }] } };
const REPLIES = {
  payout: { etelid_nfc_start: { success: true, data: { payout_done: true, message: 'Payment sent.' } } },
  ride: { etelid_nfc_start: { success: true, data: { ride_started: true, message: 'Trip started.' } } },
  madeya: { etelid_nfc_start: { success: true, data: { station_pending: true, action_token: 'AT1', driver_name: 'Abel', stations: [{ id: 3, station_name: 'Hawassa Main' }, { id: 4, station_name: 'Piassa' }] } }, etelid_nfc_madeya_station_confirm: { success: true, data: { madeya_register_done: true, message: 'Registered in queue.' } } },
  pickup: { etelid_nfc_start: { success: true, data: { action_token: 'AT2', orders: [{ id: 11, order_code: 'ORD-11', from_zone: 'Bole', to_zone: 'Piassa' }, { id: 12, vendor_name: 'Shoe shop', amount: 450 }] } }, etelid_nfc_confirm: { success: true, data: { message: 'Pickup confirmed.' } } },
};
async function visit(b, file, w, h, theme, lang, replies, scenario) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
  const p = await ctx.newPage(); const posts = []; let dialog = false; p.on('dialog', d => { dialog = true; d.dismiss(); });
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: rd(file) }));
  await p.route('**/admin-ajax.php', r => { const body = r.request().postData() || ''; posts.push(body); const act = (body.match(/action=([a-z_]+)/) || [])[1]; const rep = (replies || {})[act] || (act === 'etelid_nfc_reveal' ? REVEAL : { success: false, data: { message: 'mock' } }); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rep) }); });
  await p.goto(BASE + '/__page.html', { waitUntil: 'load' }); await p.waitForTimeout(500);
  const out = await scenario(p, posts); out.dialog = dialog; await ctx.close(); return out;
}
const reveal = async p => { await p.fill('#nfc-gate-ident', '0911223344'); await p.fill('#nfc-gate-pass', 'pw-secret'); await p.click('#nfc-gate-submit'); await p.waitForTimeout(500); };
const scenarios = {
  payout: async (p, posts) => { await reveal(p); await p.click('[data-stage="etelpay_payout"]'); await p.fill('#nfc-charge-amount', '25.5'); await p.fill('#nfc-charge-note', 'lunch'); await p.fill('#nfc-charge-pin', '1234'); await p.click('#nfc-charge-amount-next'); await p.waitForTimeout(400); return { posts: posts.slice(), msg: await p.evaluate(() => document.getElementById('nfc-done-msg').textContent), cls: await p.evaluate(() => document.getElementById('nfc-done-msg').className) }; },
  ride: async (p, posts) => { await reveal(p); await p.click('[data-stage="ride_start"]'); await p.waitForTimeout(400); return { posts: posts.slice(), msg: await p.evaluate(() => document.getElementById('nfc-done-msg').textContent) }; },
  madeya: async (p, posts) => { await reveal(p); await p.click('[data-stage="etelmadeya_register"]'); await p.waitForTimeout(400); const list = await p.evaluate(() => Array.from(document.querySelectorAll('#nfc-madeya-station-list .nfc-order')).map(e => e.textContent)); await p.click('#nfc-madeya-station-list .nfc-order >> nth=1'); await p.waitForTimeout(400); return { posts: posts.slice(), list, msg: await p.evaluate(() => document.getElementById('nfc-done-msg').textContent) }; },
  pickup: async (p, posts) => { await reveal(p); await p.click('[data-stage="pickup"]'); await p.waitForTimeout(400); const list = await p.evaluate(() => Array.from(document.querySelectorAll('#nfc-order-list .nfc-order')).map(e => e.textContent)); await p.click('#nfc-order-list .nfc-order >> nth=0'); await p.waitForTimeout(400); return { posts: posts.slice(), list, msg: await p.evaluate(() => document.getElementById('nfc-done-msg').textContent) }; },
};
(async () => {
  const b = await chromium.launch();
  /* 1. SAME REQUESTS, old page and new page */
  for (const k of Object.keys(scenarios)) {
    const o = await visit(b, 'before-nfc.html', 390, 844, 'light', 'en', REPLIES[k], scenarios[k]); const n = await visit(b, 'after-nfc.html', 390, 844, 'light', 'en', REPLIES[k], scenarios[k]);
    t(o.posts.length >= 2 && JSON.stringify(o.posts) === JSON.stringify(n.posts), `${k}: the new page sends EXACTLY the same ${n.posts.length} requests as the old page (sign-in, then the service)`);
    t(o.msg === n.msg && JSON.stringify(o.list || []) === JSON.stringify(n.list || []), `${k}: the same words and the same list are shown (${JSON.stringify(n.msg)})`);
  }
  { const n = await visit(b, 'after-nfc.html', 390, 844, 'light', 'en', REPLIES.payout, scenarios.payout);
    t(/action=etelid_nfc_reveal&nonce=n0nce&token=tok123&identifier=0911223344&password=pw-secret/.test(n.posts[0]) && /action=etelid_nfc_start/.test(n.posts[1]) && /amount=25.5/.test(n.posts[1]) && /payer_pin=1234/.test(n.posts[1]) && !n.dialog, 'sign-in call carries the card token, the nonce and the scanner login; payout call carries amount, note and PIN; no pop-up'); }
  /* 2. gate: nothing shown before sign-in, wrong password message */
  { const r = await visit(b, 'after-nfc.html', 390, 844, 'light', 'en', { etelid_nfc_reveal: { success: false, data: { message: 'Incorrect Etel-ID or password.' } } }, async (p) => { await p.fill('#nfc-gate-ident', 'x'); await p.fill('#nfc-gate-pass', 'y'); await p.click('#nfc-gate-submit'); await p.waitForTimeout(400); return { txt: await p.evaluate(() => document.body.innerText), msg: await p.evaluate(() => document.getElementById('nfc-gate-msg').textContent), revealed: await p.evaluate(() => document.getElementById('nfc-revealed').getBoundingClientRect().width > 0), btn: await p.evaluate(() => document.getElementById('nfc-gate-submit').disabled) }; });
    t(!r.revealed && /Incorrect/.test(r.msg) && !r.btn && !/Hana|Bekele|E-2026/.test(r.txt), 'a refused sign-in: the message shows, the card and services stay hidden, the button works again'); }
  /* 3. look */
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am']) {
        const tag = `${vn} ${theme} ${lang}: `;
        await visit(b, 'after-nfc.html', w, h, theme, lang, REPLIES.pickup, async (p) => {
          const tiny = async () => p.evaluate(() => { const o = []; document.querySelectorAll('button,a,input:not([type=hidden]):not([type=checkbox]),.nfc-link-item,.nfc-order,.np-remember').forEach(e => { const q = e.getBoundingClientRect(); if (q.width > 0 && q.height > 0 && q.height < 43.5 && !e.closest('#etel-lang-btn,#etel-lang-sheet,#eid-theme-fab')) o.push((e.id || e.className) + ' ' + Math.round(q.height)); }); return o; });
          const g = await p.evaluate(() => ({ ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, fam: getComputedStyle(document.body).fontFamily.slice(0, 20), hero: getComputedStyle(document.querySelector('.brand-hero')).backgroundImage }));
          t(!g.ox && /Outfit/.test(g.fam) && g.hero === 'none', tag + 'sign-in screen: Outfit font, flat hero (no gradient), no sideways scroll');
          t((await tiny()).length === 0 && (await p.evaluate(small)).length === 0, tag + 'sign-in screen: every field and button 44px+, text 13px+ ' + JSON.stringify((await tiny()).slice(0, 3)));
          await reveal(p);
          const r = await p.evaluate(() => { const rows = Array.from(document.querySelectorAll('.nfc-svc-row')).filter(e => e.getBoundingClientRect().width > 0); return { rows: rows.length, minH: Math.min.apply(null, rows.map(e => e.getBoundingClientRect().height)), ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, links: document.querySelectorAll('.nfc-link-item').length, card: !!document.querySelector('#nfc-card-front .eid-card'), grad: rows.some(e => /gradient/.test(getComputedStyle(e).backgroundImage)) }; });
          t(r.rows === 6 && r.minH >= 72 && !r.ox && r.links === 2 && r.card && !r.grad, tag + 'services: 6 rows shown (2 hidden by the scanner\'s roles), each 72px+, flat, 2 link tiles, the public card, no sideways scroll');
          t((await tiny()).length === 0 && (await p.evaluate(small)).length === 0, tag + 'services screen: every row and tile 44px+, text 13px+ ' + JSON.stringify((await tiny()).slice(0, 3)));
          await p.click('[data-stage="pickup"]'); await p.waitForTimeout(400);
          t((await tiny()).length === 0 && (await p.evaluate(small)).length === 0 && await p.evaluate(() => document.querySelectorAll('#nfc-order-list .nfc-order').length === 2), tag + 'order list: 44px+, text 13px+');
          await p.click('#nfc-step-orders .nfc-back'); await p.waitForTimeout(150);
          await p.click('[data-stage="etelpay_payout"]'); await p.waitForTimeout(150);
          t((await tiny()).length === 0 && (await p.evaluate(small)).length === 0 && await p.evaluate(() => document.getElementById('nfc-charge-pin-wrap').getBoundingClientRect().width > 0), tag + 'amount screen: the PIN field shows for a payout, sizes fine');
          return {};
        });
      }
  await b.close(); process.exit(bad ? 1 : 0);
})();
