/* Browser test for the privacy step. Run by hand, not in CI.
 *   BASE=http://localhost:8801 H=/path/to/rendered node EtelId/tests/ui_privacy_step.js
 * H holds priv-pfu.html (Edit profile page) and priv-portal.html (portal) rendered with a WordPress stub.
 * 1. Edit profile: Company, Role and Department are shown read-only and are NOT sent.
 * 2. My NFC card: unfreezing asks for the password (nothing is sent without it); freezing stays one tap with no password. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', H = process.env.H;
const rd = f => fs.readFileSync(H + '/' + f, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const ST = (o) => ({ success: true, data: Object.assign({ has_card: true, frozen: false, tap_count: 3, last_tapped: '2026-12-28 09:10:00', today: { taps: 0, services: 0, received_etb: 0, paid_etb: 0 }, limit: 0, spent_today: 0, events: [] }, o || {}) });
async function open(b, file, w, h, theme, lang, rep) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
  const p = await ctx.newPage(); const posts = [], errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: rd(file) }));
  await p.route('**/admin-ajax.php', r => { const body = r.request().postData() || ''; posts.push(body); const act = (body.match(/(?:^|&)action=([a-z_0-9]+)/) || body.match(/name="action"\r\n\r\n([a-z_0-9]+)/) || [])[1]; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify((rep || {})[act] || { success: true, data: {} }) }); });
  await p.goto(BASE + '/__page.html', { waitUntil: 'load' }); await p.waitForTimeout(700);
  return [ctx, p, posts, errs];
}
const W = (p, ms) => p.waitForTimeout(ms || 400);
(async () => {
  const b = await chromium.launch();
  /* 1. Edit profile */
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']]) for (const theme of ['light', 'dark']) {
    const tag = `${vn} ${theme}: `; const [c, p, posts, e] = await open(b, 'priv-pfu.html', w, h, theme, 'en', { etelid_profile_update: { success: true, data: { message: 'ok' } } });
    const r = await p.evaluate(() => { const g = id => document.getElementById(id); return { ro: ['pf-r-co', 'pf-r-role', 'pf-r-dept'].map(i => !!g(i) && g(i).readOnly && !g(i).name), named: document.querySelectorAll('[name=role],[name=department],[name=primary_company_slug]').length, heading: /Set by Etel staff/.test(document.body.textContent), tiny: ['pf-r-co', 'pf-r-role', 'pf-r-dept'].filter(i => g(i).getBoundingClientRect().height < 43.5).length, ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 }; });
    t(r.ro.every(Boolean) && r.named === 0 && r.heading, tag + 'Edit profile: Company, Role and Department are read-only, have no field name, and say "Set by Etel staff"');
    t(r.tiny === 0 && !r.ox, tag + 'they are 44px+ high, no sideways scroll');
    await p.click('#pf-submit-btn'); await W(p, 600);
    const body = decodeURIComponent((posts.find(x => /etelid_profile_update/.test(x)) || '').replace(/\+/g, ' '));
    t(!!body && !/role|department|primary_company_slug/.test(body.replace(/current_password/g, '')), tag + 'the saved request does NOT contain role, department or company ' + (body ? '' : '(no request!)'));
    t(e.length === 0, tag + 'no script error ' + JSON.stringify(e)); await c.close();
  }
  /* 2. My NFC card: unfreeze needs the password */
  const FROZEN = ST({ frozen: true });
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = `${vn} ${theme} ${lang}: `;
    const [c, p, posts, e] = await open(b, 'priv-portal.html', w, h, theme, lang, { etelid_nfc_owner_state: FROZEN, etelid_nfc_owner_freeze: { success: false, data: { message: 'Your current password is not correct.' } } });
    await p.evaluate(() => window.eidView('nfc')); await W(p, 700);
    const s = await p.evaluate(() => { const row = document.getElementById('eid-nm-pwrow'), i = document.getElementById('eid-nm-pw'); const q = i.getBoundingClientRect(); return { shown: !row.hidden && q.width > 0, h: Math.round(q.height), type: i.type, ac: i.autocomplete, label: !!document.querySelector('label[for=eid-nm-pw]') }; });
    t(s.shown && s.h >= 48 && s.type === 'password' && s.ac === 'current-password' && s.label, tag + 'a frozen card shows a labelled password field (48px)' + JSON.stringify(s));
    await p.click('#p-nfc-freeze'); await W(p, 200);
    t(posts.filter(x => /nfc_owner_freeze/.test(x)).length === 0 && await p.evaluate(() => document.getElementById('eid-nm-msg').classList.contains('err') && !document.getElementById('p-nfc-freeze').classList.contains('armed')), tag + 'tapping Unfreeze with no password only shows a message: nothing is sent, the button is not armed');
    await p.fill('#eid-nm-pw', 'wrongpass'); await p.click('#p-nfc-freeze'); await W(p, 150);
    t(await p.evaluate(() => document.getElementById('p-nfc-freeze').classList.contains('armed')), tag + 'with a password, the first tap arms the button ("Tap again")');
    await p.click('#p-nfc-freeze'); await W(p, 500);
    const fz = posts.filter(x => /nfc_owner_freeze/.test(x));
    t(fz.length === 1 && /freeze=0/.test(fz[0]) && /current_password=wrongpass/.test(fz[0]), tag + 'the second tap sends freeze=0 with current_password');
    t(await p.evaluate(() => /not correct/.test(document.getElementById('eid-nm-msg').textContent) && document.getElementById('eid-nm-msg').classList.contains('err') && !document.getElementById('p-nfc-freeze').disabled && document.getElementById('eid-nm-pw').value === 'wrongpass'), tag + 'a wrong password shows the server message, the button works again and the field keeps what was typed');
    t(e.length === 0, tag + 'no script error ' + JSON.stringify(e)); await c.close();
  }
  { const [c, p, posts] = await open(b, 'priv-portal.html', 390, 844, 'light', 'en', { etelid_nfc_owner_state: ST(), etelid_nfc_owner_freeze: ST({ frozen: true }) });
    await p.evaluate(() => window.eidView('nfc')); await W(p, 600);
    t(await p.evaluate(() => document.getElementById('eid-nm-pwrow').hidden), 'an active card shows NO password field');
    await p.click('#p-nfc-freeze'); await p.click('#p-nfc-freeze'); await W(p, 500);
    const fz = posts.filter(x => /nfc_owner_freeze/.test(x));
    t(fz.length === 1 && /freeze=1/.test(fz[0]) && !/current_password/.test(fz[0]), 'FREEZING is still two taps and sends no password'); 
    t(await p.evaluate(() => !document.getElementById('eid-nm-pwrow').hidden), 'after it is frozen the password field appears'); await c.close(); }
  await b.close(); process.exit(bad ? 1 : 0);
})();
