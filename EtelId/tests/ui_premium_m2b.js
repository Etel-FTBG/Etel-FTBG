/* Browser test for Premium M2 part 2 (My NFC card page + Add to Home Screen on the Profile page). Run by hand, not in CI.
 *   BASE=http://localhost:8801 BASE_OLD=http://localhost:8802 H=/path/to/rendered node EtelId/tests/ui_premium_m2b.js
 * H holds before-portal-m2b.html (OLD portal, main) and after-portal.html (NEW portal). BASE_OLD serves a checkout of main.
 * The same scripted visits run on both: the requests must be IDENTICAL, and the web-app manifest must be the same. Then the look is checked. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', BASE_OLD = process.env.BASE_OLD || 'http://localhost:8802', H = process.env.H;
const rd = f => fs.readFileSync(H + '/' + f, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const small = (sel) => { const out = []; const wk = document.createTreeWalker(document.querySelector(sel), NodeFilter.SHOW_TEXT); let n; while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || e.closest('svg')) continue; const q = e.getBoundingClientRect(); if (!q.width || !q.height || getComputedStyle(e).display === 'none') continue; if (parseFloat(getComputedStyle(e).fontSize) < 13) out.push(n.nodeValue.trim().slice(0, 14)); } return out; };
const EV = [{ kind: 'tap', summary: 'Card tapped at Etel Shop', created_at: '2026-12-28 09:10:00' }, { kind: 'paid', summary: 'Paid 120 ETB', created_at: '2026-12-27 18:00:00' }, { kind: 'freeze', summary: 'Card frozen', created_at: '2026-12-20 08:00:00' }];
const ST = (o) => ({ success: true, data: Object.assign({ has_card: true, frozen: false, tap_count: 12, last_tapped: '2026-12-28 09:10:00', today: { taps: 2, services: 1, received_etb: 150.5, paid_etb: 40 }, limit: 0, spent_today: 0, events: EV }, o || {}) });
function reply(extra) { return Object.assign({
  etelid_nfc_owner_state: ST(),
  etelid_nfc_owner_limit: ST({ limit: 500, spent_today: 40 }),
  etelid_nfc_owner_freeze: ST({ frozen: true }) }, extra || {}); }
async function open(b, file, w, h, theme, lang, rep, ua) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', userAgent: ua });
  await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
  const p = await ctx.newPage(); const posts = [], errs = []; let dialog = 0;
  p.on('pageerror', e => errs.push(String(e).slice(0, 100))); p.on('dialog', d => { dialog++; d.accept(); });
  const R = rep || reply();
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: rd(file) }));
  await p.route('**/admin-ajax.php', r => { const body = r.request().postData() || ''; posts.push(body); const act = (body.match(/action=([a-z_0-9]+)/) || [])[1]; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(R[act] || { success: false, data: { message: 'mock' } }) }); });
  await p.goto((file.indexOf('before') === 0 ? BASE_OLD : BASE) + '/__page.html', { waitUntil: 'load' }); await p.waitForTimeout(700);
  return [ctx, p, posts, errs, () => dialog];
}
const W = (p, ms) => p.waitForTimeout(ms || 350);
const nfcScript = {
  old: async p => { await p.evaluate(() => { document.getElementById('eid-more').open = true; }); await W(p, 400); await p.fill('#p-nfc-limit', '500'); await p.click('#p-nfc-limit-save'); await W(p, 500); await p.click('#p-nfc-freeze'); await p.click('#p-nfc-freeze'); await W(p, 500); },
  new: async p => { await p.evaluate(() => window.eidView('nfc')); await W(p, 600); await p.fill('#p-nfc-limit', '500'); await p.click('#p-nfc-limit-save'); await W(p, 500); await p.click('#p-nfc-freeze'); await p.click('#p-nfc-freeze'); await W(p, 500); } };
const manifestOf = p => p.evaluate(() => { const l = document.querySelector('link[rel="manifest"]'); return l ? decodeURIComponent(l.href.replace(/^data:application\/manifest\+json,/, '')) : ''; });
(async () => {
  const b = await chromium.launch();
  /* 1. SAME REQUESTS */
  { const [c1, p1, q1, e1] = await open(b, 'before-portal-m2b.html', 390, 844, 'light', 'en'); await nfcScript.old(p1); await c1.close();
    const [c2, p2, q2, e2] = await open(b, 'after-portal.html', 390, 844, 'light', 'en'); await nfcScript.new(p2); await c2.close();
    t(q1.length === 3 && JSON.stringify(q1) === JSON.stringify(q2), `NFC card (state, save limit 500, freeze): the new page sends EXACTLY the same ${q2.length} request(s) as the old panel`);
    t(e2.length === 0, 'NFC card: no script error ' + JSON.stringify(e2)); }
  { const rep = reply({ etelid_nfc_owner_state: ST({ frozen: true }), etelid_nfc_owner_freeze: ST({ frozen: false }) });
    const [c1, p1, q1] = await open(b, 'before-portal-m2b.html', 390, 844, 'light', 'en', rep); await p1.evaluate(() => { document.getElementById('eid-more').open = true; }); await W(p1, 400); await p1.click('#p-nfc-freeze'); await p1.click('#p-nfc-freeze'); await W(p1, 400); await c1.close();
    const [c2, p2, q2] = await open(b, 'after-portal.html', 390, 844, 'light', 'en', rep); await p2.evaluate(() => window.eidView('nfc')); await W(p2, 500); await p2.click('#p-nfc-freeze'); await p2.click('#p-nfc-freeze'); await W(p2, 400); await c2.close();
    t(JSON.stringify(q1) === JSON.stringify(q2) && /freeze=0/.test(q2[1]), 'NFC card: unfreeze sends the same requests (freeze=0)'); }
  /* add to home screen: same manifest, same behaviour */
  for (const [ua, name] of [[undefined, 'Android / desktop'], ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1', 'iPhone']]) {
    const [c1, p1] = await open(b, 'before-portal-m2b.html', 390, 844, 'light', 'en', null, ua);
    const [c2, p2] = await open(b, 'after-portal.html', 390, 844, 'light', 'en', null, ua);
    await p2.evaluate(() => window.eidView('profile')); await W(p2);
    const norm = x => x.replace(/localhost:880\d/g, 'HOST'); /* the two pages are served from two ports */
    const m1 = norm(await manifestOf(p1)), m2 = norm(await manifestOf(p2));
    t(m1 !== '' && m1 === m2, `Add to Home Screen (${name}): the web-app manifest is identical to the old one`);
    const s1 = await p1.evaluate(() => Array.from(document.querySelectorAll('#p-a2hs-body li')).map(x => x.textContent)), s2 = await p2.evaluate(() => Array.from(document.querySelectorAll('#p-a2hs-body li')).map(x => x.textContent));
    t(s1.length === 3 && JSON.stringify(s1) === JSON.stringify(s2), `Add to Home Screen (${name}): the same 3 steps: ${s2[0]}`);
    await c1.close(); await c2.close(); }
  { const [c, p] = await open(b, 'after-portal.html', 390, 844, 'light', 'en'); await p.evaluate(() => window.eidView('profile')); await W(p);
    await p.evaluate(() => { const e = new Event('beforeinstallprompt'); window.__pr = 0; e.prompt = function () { window.__pr++; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); }); await W(p, 200);
    const g = await p.evaluate(() => { const bt = document.getElementById('p-a2hs-btn'); return bt ? bt.getBoundingClientRect().height : 0; });
    t(g >= 44, 'Add to Home Screen: when the browser offers install, an Install button (44px+) appears');
    await p.click('#p-a2hs-btn'); await W(p, 200);
    t(await p.evaluate(() => window.__pr === 1 && !document.getElementById('p-a2hs-btn')), 'Add to Home Screen: tapping it calls the browser prompt once, then the button goes'); await c.close(); }
  /* 2. look: phone/desktop x light/dark x en/am */
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am']) {
        const tag = `${vn} ${theme} ${lang}: `;
        const [ctx, p, posts, errs] = await open(b, 'after-portal.html', w, h, theme, lang);
        await p.evaluate(() => window.eidView('card')); await W(p);
        t(await p.evaluate(() => { const a = document.querySelector('.eid-mc-acc[href="#nfc"]'); const q = a.getBoundingClientRect(); return q.height >= 44; }), tag + 'the Card page has the "Manage my NFC card" row (44px+)');
        await p.click('.eid-mc-acc[href="#nfc"]'); await W(p, 700);
        const r = await p.evaluate(() => { const v = document.getElementById('eid-nfcm-view'); const tiny = []; v.querySelectorAll('button,input').forEach(e => { const q = e.getBoundingClientRect(); if (q.width > 0 && q.height > 0 && q.height < 43.5) tiny.push((e.id || e.className) + ' ' + Math.round(q.height)); });
          return { view: document.documentElement.getAttribute('data-eid-view'), hash: location.hash, shown: getComputedStyle(v).display !== 'none', homeHidden: getComputedStyle(document.getElementById('eid-home')).display === 'none', body: !document.getElementById('eid-nm-body').hidden, ev: v.querySelectorAll('.eid-nm-ev').length, svgs: v.querySelectorAll('.eid-nm-ev svg').length, tiny, ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, taps: document.getElementById('eid-nm-t-recv').textContent, pill: document.getElementById('eid-nm-pill').className }; });
        t(r.view === 'nfc' && r.hash === '#nfc' && r.shown && r.homeHidden && r.body, tag + 'the NFC page opens on #nfc and hides Home');
        t(r.ev === 3 && r.svgs === 3 && r.tiny.length === 0 && !r.ox && /on/.test(r.pill), tag + '3 activity rows with icons, every button and field 44px+, no sideways scroll ' + JSON.stringify(r.tiny));
        t((await p.evaluate(small, '#eid-nfcm-view')).length === 0, tag + 'no text under 13px');
        t(posts.filter(x => /nfc_owner_state/.test(x)).length === 1, tag + 'the state is requested once, when the page opens');
        await p.click('#p-nfc-freeze'); await W(p, 100);
        t(await p.evaluate(() => document.getElementById('p-nfc-freeze').classList.contains('armed')) && !posts.some(x => /nfc_owner_freeze/.test(x)), tag + 'first tap on Freeze only arms it (nothing sent)');
        t(errs.length === 0, tag + 'no script error ' + JSON.stringify(errs));
        await ctx.close();
      }
  /* 3. states */
  { const [ctx, p] = await open(b, 'after-portal.html', 390, 844, 'light', 'en', reply({ etelid_nfc_owner_state: { success: true, data: { has_card: false } } })); await p.evaluate(() => window.eidView('nfc')); await W(p, 500);
    t(await p.evaluate(() => /no active NFC card/.test(document.getElementById('eid-nm-state').textContent) && document.getElementById('eid-nm-body').hidden), 'no card: a friendly message, no controls'); await ctx.close(); }
  { const [ctx, p] = await open(b, 'after-portal.html', 390, 844, 'light', 'en', reply({ etelid_nfc_owner_state: { success: false, data: {} } })); await p.evaluate(() => window.eidView('nfc')); await W(p, 500);
    t(await p.evaluate(() => /Could not load/.test(document.getElementById('eid-nm-state').textContent)), 'error: a failed load shows "Could not load your card"'); await ctx.close(); }
  { const evil = ST({ events: [{ kind: '<b>x</b>', summary: '<img src=x onerror=window.__x=1>', created_at: 'not a date' }] });
    const [ctx, p] = await open(b, 'after-portal.html', 390, 844, 'light', 'en', reply({ etelid_nfc_owner_state: evil })); await p.evaluate(() => window.eidView('nfc')); await W(p, 500);
    t(await p.evaluate(() => !document.querySelector('#eid-nm-events img') && window.__x === undefined && document.querySelector('#eid-nm-events .eid-nm-ev span:nth-child(2)').textContent.indexOf('<img') === 0), 'safety: activity text from the server is shown as plain text, never as HTML'); await ctx.close(); }
  { const [ctx, p] = await open(b, 'after-portal.html', 390, 844, 'light', 'en', reply({ etelid_nfc_owner_state: ST({ limit: 500, spent_today: 40, frozen: true }), etelid_nfc_owner_limit: { success: false, data: { message: 'Limit too high.' } }, etelid_nfc_owner_freeze: { success: false, data: { message: 'Not allowed.' } } }));
    await p.evaluate(() => window.eidView('nfc')); await W(p, 500);
    t(await p.evaluate(() => /Used today: 40 of 500 ETB/.test(document.getElementById('eid-nm-lim-txt').textContent) && document.getElementById('p-nfc-limit').value === '500' && /Unfreeze/.test(document.getElementById('p-nfc-freeze').textContent) && /Frozen/.test(document.getElementById('eid-nm-pill').textContent)), 'frozen card with a limit: pill, "Used today: 40 of 500 ETB", field filled, button says Unfreeze');
    await p.click('#p-nfc-limit-save'); await W(p, 300);
    t(await p.evaluate(() => /Limit too high/.test(document.getElementById('eid-nm-lim-msg').textContent) && document.getElementById('eid-nm-lim-msg').classList.contains('err') && !document.getElementById('p-nfc-limit-save').disabled), 'limit error: the server message is shown and Save works again');
    await p.click('#p-nfc-freeze'); await p.click('#p-nfc-freeze'); await W(p, 300);
    t(await p.evaluate(() => /Not allowed/.test(document.getElementById('eid-nm-msg').textContent) && !document.getElementById('p-nfc-freeze').disabled && /Unfreeze my card/.test(document.getElementById('p-nfc-freeze').textContent)), 'freeze error: the server message is shown and the button is back'); await ctx.close(); }
  await b.close(); process.exit(bad ? 1 : 0);
})();
