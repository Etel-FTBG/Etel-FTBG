/* Browser test for Premium M2 (Connect & Pay accounts page + Telegram row). Run by hand, not in CI.
 *   BASE=http://localhost:8801 BASE_OLD=http://localhost:8802 H=/path/to/rendered node EtelId/tests/ui_premium_m2.js
 * H holds before-portal-m2.html (the OLD portal from main) and after-portal.html (the NEW portal). BASE_OLD serves a checkout of main.
 * The same scripted visits run on both: the requests they send must be IDENTICAL. Then the new page and sheet are checked for look and keyboard. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', BASE_OLD = process.env.BASE_OLD || 'http://localhost:8802', H = process.env.H;
const rd = f => fs.readFileSync(H + '/' + f, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const small = (sel) => { const out = []; const wk = document.createTreeWalker(document.querySelector(sel), NodeFilter.SHOW_TEXT); let n; while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || e.closest('svg')) continue; const q = e.getBoundingClientRect(); if (!q.width || !q.height || getComputedStyle(e).display === 'none') continue; if (parseFloat(getComputedStyle(e).fontSize) < 13) out.push(n.nodeValue.trim().slice(0, 14)); } return out; };
const META_IG = { label: 'Instagram', mono: 'IG', color: '#c13584' };
const L1 = { id: 1, link_type: 'social', platform: 'instagram', label: 'Instagram', account_value: 'hana_k', account_name: '', meta: META_IG };
const L2 = { id: 2, link_type: 'bank', platform: 'cbe', label: 'CBE', account_value: '1000123456789', account_name: 'Hana K', meta: { label: 'CBE', mono: 'CB', color: '#702082' } };
const PLAT = { social: { instagram: { label: 'Instagram', mono: 'IG', color: '#c13584' }, telegram: { label: 'Telegram', mono: 'TG' } }, bank: { cbe: { label: 'CBE', mono: 'CB' }, abyssinia: { label: 'Abyssinia', mono: 'AB' } } };
function reply(extra) { return Object.assign({
  etelid_links_list: { success: true, data: { platforms: PLAT, links: [L1], is_admin: false } },
  etelid_links_save: { success: true, data: { links: [L1, L2] } },
  etelid_links_delete: { success: true, data: { links: [] } },
  etelid_get_telegram_link: { success: true, data: { url: 'https://t.me/etel_bot?start=abc', already_linked: false } } }, extra || {}); }
async function open(b, file, w, h, theme, lang, rep) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} window.__opened = []; window.open = function (u) { window.__opened.push(u); return null; }; }, [theme, lang]);
  const p = await ctx.newPage(); const posts = [], errs = []; let dialog = 0;
  p.on('pageerror', e => errs.push(String(e).slice(0, 100))); p.on('dialog', d => { dialog++; d.accept(); });
  const R = rep || reply();
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: rd(file) }));
  await p.route('**/admin-ajax.php', r => { const body = r.request().postData() || ''; posts.push(body); const act = (body.match(/action=([a-z_0-9]+)/) || [])[1]; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(R[act] || { success: false, data: { message: 'mock' } }) }); });
  await p.goto((file.indexOf('before') === 0 ? BASE_OLD : BASE) + '/__page.html', { waitUntil: 'load' }); await p.waitForTimeout(700);
  return [ctx, p, posts, errs, () => dialog];
}
const W = (p, ms) => p.waitForTimeout(ms || 350);
const S = {
  links: {
    old: async p => { await p.evaluate(() => { document.getElementById('eid-more').open = true; });
      await p.click('#p-link-add-toggle'); await W(p); await p.selectOption('#p-link-platform', { index: 0 }); await p.fill('#p-link-value', 'new_handle'); await p.click('#p-link-save-btn'); await W(p, 500);
      await p.click('#p-link-add-toggle'); await W(p); await p.click('#p-link-type-bank'); await p.selectOption('#p-link-platform', { index: 1 }); await p.fill('#p-link-account-name', 'Hana K'); await p.fill('#p-link-value', '1000987654321'); await p.click('#p-link-save-btn'); await W(p, 500);
      await p.click('#p-links-list .p-link-row >> nth=0 >> button >> nth=0'); await W(p); await p.fill('#p-link-value', 'edited_handle'); await p.click('#p-link-save-btn'); await W(p, 500);
      await p.click('#p-links-list .p-link-row >> nth=0 >> button >> nth=1'); await W(p, 500); },
    new: async p => { await p.evaluate(() => window.eidView('accounts')); await W(p, 500);
      await p.click('#eid-ac-add'); await W(p); await p.selectOption('#p-link-platform', { index: 0 }); await p.fill('#p-link-value', 'new_handle'); await p.click('#eid-lk-save'); await W(p, 500);
      await p.click('#eid-ac-add'); await W(p); await p.click('#eid-lk-bank'); await p.selectOption('#p-link-platform', { index: 1 }); await p.fill('#p-link-account-name', 'Hana K'); await p.fill('#p-link-value', '1000987654321'); await p.click('#eid-lk-save'); await W(p, 500);
      await p.click('#eid-ac-list .eid-ac-row >> nth=0'); await W(p); await p.fill('#p-link-value', 'edited_handle'); await p.click('#eid-lk-save'); await W(p, 500);
      await p.click('#eid-ac-list .eid-ac-row >> nth=0'); await W(p); await p.click('#eid-lk-del'); await p.click('#eid-lk-del'); await W(p, 500); } },
  tg: {
    old: async p => { await p.evaluate(() => { document.getElementById('eid-more').open = true; }); await p.click('.p-action[onclick="openTelegramLink()"]'); await W(p, 400); },
    new: async p => { await p.evaluate(() => window.eidView('profile')); await W(p); await p.click('#eid-tg-btn'); await W(p, 400); } },
  tgLinked: {
    old: async p => { await p.evaluate(() => { document.getElementById('eid-more').open = true; }); await p.click('.p-action[onclick="openTelegramLink()"]'); await W(p, 400); },
    new: async p => { await p.evaluate(() => window.eidView('profile')); await W(p); await p.click('#eid-tg-btn'); await W(p, 300); await p.click('#eid-tg-btn'); await W(p, 300); } },
};
(async () => {
  const b = await chromium.launch();
  /* 1. SAME REQUESTS, old page and new page */
  for (const [k, rep, label] of [['links', null, 'accounts (list, add social, add bank, edit, remove)'], ['tg', null, 'Telegram link (not linked yet)'], ['tgLinked', reply({ etelid_get_telegram_link: { success: true, data: { url: 'https://t.me/etel_bot?start=zzz', already_linked: true } } }), 'Telegram link (already linked: asks, then opens)']]) {
    const [c1, p1, q1, e1] = await open(b, 'before-portal-m2.html', 390, 844, 'light', 'en', rep); await S[k].old(p1); const o1 = await p1.evaluate(() => window.__opened); await c1.close();
    const [c2, p2, q2, e2] = await open(b, 'after-portal.html', 390, 844, 'light', 'en', rep); await S[k].new(p2); const o2 = await p2.evaluate(() => window.__opened); await c2.close();
    const noList = a => a.filter(x => !/etelid_links_list/.test(x)); /* the old card asked for the list at page load; the new page asks when it opens */
    const A = k === 'links' ? q1 : noList(q1), B = k === 'links' ? q2 : noList(q2);
    t(A.length >= 1 && JSON.stringify(A) === JSON.stringify(B), `${label}: the new page sends EXACTLY the same ${B.length} request(s) as the old card (same actions, fields, order)`);
    if (k !== 'links') t(JSON.stringify(o1) === JSON.stringify(o2) && o2.length === 1, `${label}: opens the same Telegram address once: ${o2[0]}`);
    t(e2.length === 0, `${label}: no script error on the new page ` + JSON.stringify(e2));
  }
  /* 2. the new page and the sheet: look and keyboard */
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am']) {
        const tag = `${vn} ${theme} ${lang}: `;
        const [ctx, p, posts, errs] = await open(b, 'after-portal.html', w, h, theme, lang);
        await p.evaluate(() => window.eidView('card')); await W(p);
        t(await p.evaluate(() => { const a = document.querySelector('.eid-mc-acc'); const q = a.getBoundingClientRect(); return q.height >= 44 && q.width > 200; }), tag + 'the Card page has the "Connect & Pay accounts" row (44px+)');
        await p.click('.eid-mc-acc'); await W(p, 600);
        const r = await p.evaluate(() => { const v = document.getElementById('eid-accounts-view'); const tiny = []; v.querySelectorAll('button,a').forEach(e => { const q = e.getBoundingClientRect(); if (q.width > 0 && q.height > 0 && q.height < 43.5) tiny.push((e.id || e.className) + ' ' + Math.round(q.height)); });
          return { view: document.documentElement.getAttribute('data-eid-view'), hash: location.hash, shown: getComputedStyle(v).display !== 'none', homeHidden: getComputedStyle(document.getElementById('eid-home')).display === 'none', rows: v.querySelectorAll('.eid-ac-row').length, tiny, ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, adm: document.getElementById('p-logos-admin-btn').hidden }; });
        t(r.view === 'accounts' && r.hash === '#accounts' && r.shown && r.homeHidden, tag + 'the accounts page opens on #accounts and hides Home');
        t(r.rows === 1 && r.tiny.length === 0 && !r.ox && r.adm, tag + 'one saved account listed, every button 44px+, no sideways scroll, admin logos button hidden for a member ' + JSON.stringify(r.tiny));
        t((await p.evaluate(small, '#eid-accounts-view')).length === 0, tag + 'no text under 13px');
        t(posts.filter(x => /etelid_links_list/.test(x)).length === 1, tag + 'the list is requested once, when the page opens');
        await p.click('#eid-ac-add'); await W(p, 500);
        const s = await p.evaluate(() => { const sh = document.getElementById('eid-sh-link'), q = sh.querySelector('.eid-sheet-box').getBoundingClientRect(); const tiny = []; sh.querySelectorAll('button,input,select').forEach(e => { const b = e.getBoundingClientRect(); if (b.width > 0 && b.height > 0 && b.height < 43.5) tiny.push((e.id || e.className) + ' ' + Math.round(b.height)); }); return { vis: !sh.hidden, onTop: sh.contains(document.elementFromPoint(innerWidth / 2, Math.min(innerHeight - 5, q.top + 30))), inView: q.bottom <= innerHeight + 1, tiny, opts: document.getElementById('p-link-platform').options.length, del: document.getElementById('eid-lk-del').hidden, nameRow: document.getElementById('eid-lk-name-row').hidden, focusIn: sh.contains(document.activeElement) }; });
        t(s.vis && s.onTop && s.inView && s.focusIn && s.opts === 2 && s.del && s.nameRow && s.tiny.length === 0, tag + 'add sheet: on top, inside the screen, focus inside, Social platforms listed, no Remove button, holder name hidden ' + JSON.stringify(s.tiny));
        t((await p.evaluate(small, '#eid-sh-link')).length === 0, tag + 'add sheet: no text under 13px');
        await p.click('#eid-lk-bank'); t(await p.evaluate(() => !document.getElementById('eid-lk-name-row').hidden && document.getElementById('p-link-platform').options.length === 2 && document.getElementById('eid-lk-bank').getAttribute('aria-pressed') === 'true'), tag + 'Bank shows the holder-name field and bank list');
        await p.click('#eid-lk-save'); await W(p, 150);
        t(await p.evaluate(() => document.getElementById('eid-sh-link-msg').classList.contains('err') && document.getElementById('eid-sh-link-msg').textContent.length > 5) && !posts.some(x => /links_save/.test(x)), tag + 'empty save shows a message and sends nothing');
        await p.keyboard.press('Escape'); await W(p, 150);
        t(await p.evaluate(() => document.getElementById('eid-sh-link').hidden && document.activeElement && document.activeElement.id === 'eid-ac-add'), tag + 'Escape closes the sheet; focus goes back to the Add button');
        t(errs.length === 0, tag + 'no script error ' + JSON.stringify(errs));
        await ctx.close();
      }
  /* 3. states: error, empty, XSS, admin, remove-needs-two-taps, Telegram on the Profile page */
  { const [ctx, p] = await open(b, 'after-portal.html', 390, 844, 'light', 'en', reply({ etelid_links_list: { success: false, data: {} } }));
    await p.evaluate(() => window.eidView('accounts')); await W(p, 500);
    t(await p.evaluate(() => /Could not load/.test(document.getElementById('eid-ac-list').textContent)), 'error: a failed list shows "Could not load your accounts."'); await ctx.close(); }
  { const [ctx, p] = await open(b, 'after-portal.html', 390, 844, 'light', 'en', reply({ etelid_links_list: { success: true, data: { platforms: PLAT, links: [], is_admin: true } } }));
    await p.evaluate(() => window.eidView('accounts')); await W(p, 500);
    t(await p.evaluate(() => /No accounts added yet/.test(document.getElementById('eid-ac-list').textContent) && !document.getElementById('p-logos-admin-btn').hidden), 'empty: a friendly empty state; the admin sees the Platform logos button'); await ctx.close(); }
  { const evil = { id: 9, link_type: 'social', platform: 'instagram', label: '<img src=x onerror=window.__x=1>', account_value: '<b>hi</b>', account_name: '', meta: { label: 'x', mono: '<i>', logo: '' } };
    const [ctx, p] = await open(b, 'after-portal.html', 390, 844, 'light', 'en', reply({ etelid_links_list: { success: true, data: { platforms: PLAT, links: [evil], is_admin: false } } }));
    await p.evaluate(() => window.eidView('accounts')); await W(p, 500);
    t(await p.evaluate(() => !document.querySelector('#eid-ac-list img') && !document.querySelector('#eid-ac-list b b') && window.__x === undefined && document.querySelector('#eid-ac-list .eid-ac-tx b').textContent.indexOf('<img') === 0), 'safety: account names and values from the server are shown as plain text, never as HTML'); await ctx.close(); }
  { const [ctx, p, posts, , dlg] = await open(b, 'after-portal.html', 390, 844, 'light', 'en');
    await p.evaluate(() => window.eidView('accounts')); await W(p, 400); await p.click('#eid-ac-list .eid-ac-row >> nth=0'); await W(p);
    t(await p.evaluate(() => !document.getElementById('eid-lk-del').hidden && document.getElementById('eid-sh-link-t').textContent === 'Edit account' && document.getElementById('p-link-value').value === 'hana_k'), 'edit: the sheet is filled with the saved account and has a Remove button');
    await p.click('#eid-lk-del'); await W(p, 100);
    t(!posts.some(x => /links_delete/.test(x)) && dlg() === 0 && await p.evaluate(() => /Tap again/.test(document.getElementById('eid-lk-del').textContent)), 'remove: the first tap only asks "Tap again" (no pop-up, nothing sent)'); await ctx.close(); }
  { const [ctx, p] = await open(b, 'after-portal.html', 390, 844, 'light', 'en', reply({ etelid_get_telegram_link: { success: false, data: { message: 'Telegram is off.' } } }));
    await p.evaluate(() => window.eidView('profile')); await W(p); await p.click('#eid-tg-btn'); await W(p, 300);
    t(await p.evaluate(() => /Telegram is off/.test(document.getElementById('eid-tg-msg').textContent) && document.getElementById('eid-tg-msg').classList.contains('err') && !window.__opened.length), 'Telegram: a server error is shown on the page and nothing opens');
    t(await p.evaluate(() => { const q = document.getElementById('eid-tg-btn').getBoundingClientRect(); return q.height >= 44; }), 'Telegram: the button is 44px+'); await ctx.close(); }
  await b.close(); process.exit(bad ? 1 : 0);
})();
