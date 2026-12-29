/* Browser test: the admin chooses which apps look "coming soon". Run by hand.  BASE=http://localhost:8801 H=/path node EtelId/tests/ui_apps_soon.js
 * H holds soon-admin.html (admin, pay + gebeya set as coming soon) and soon-admin-none.html (nothing set). */
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', H = process.env.H; let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const APPS = (on) => ['ride', 'delivery', 'driver', 'pay', 'gebeya', 'madeya'].map((s, i) => ({ slug: s, label: ['Ride', 'Delivery', 'Driver', 'Etel Pay', 'Etel Gebeya', 'Etel Madeya'][i], soon: on.indexOf(s) >= 0 }));
async function open(b, file, w, h, theme, lang, state) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
  const p = await ctx.newPage(); const posts = [], errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(H + '/' + file, 'utf8') }));
  await p.route('**/admin-ajax.php', r => { const body = r.request().postData() || ''; posts.push(body); const act = (body.match(/action=([a-z_0-9]+)/) || [])[1]; let out = { success: true, data: {} };
    if (act === 'etelid_panel_apps_soon_get') out = { success: true, data: { apps: APPS(state.on) } };
    if (act === 'etelid_panel_apps_soon_save') { const m = decodeURIComponent(body.match(/soon=([^&]*)/)[1]).split(',').filter(Boolean); state.on = m; out = state.fail ? { success: false, data: { message: 'Not authorized.' } } : { success: true, data: { apps: APPS(m), message: 'Saved.' } }; }
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(out) }); });
  await p.goto(BASE + '/__page.html'); await p.waitForTimeout(700);
  return [ctx, p, posts, errs];
}
(async () => {
  const b = await chromium.launch();
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = `${vn} ${theme} ${lang}: `;
    /* Home with two apps set as coming soon */
    let [c, p, , e] = await open(b, 'soon-admin.html', w, h, theme, lang, { on: [] });
    const r = await p.evaluate(() => { const soon = Array.from(document.querySelectorAll('.eid-app-soon')); const ok = Array.from(document.querySelectorAll('.eid-app:not(.eid-app-soon)')); return { soon: soon.length, tags: soon.filter(a => a.querySelector('.eid-app-tag')).length, dis: soon.filter(a => a.getAttribute('aria-disabled') === 'true' && a.getAttribute('href') === '#eid-apps').length, live: ok.length, liveTags: ok.filter(a => a.querySelector('.eid-app-tag')).length, liveLinks: ok.filter(a => /^https?:|^\//.test(a.getAttribute('href'))).length, tagH: soon[0] ? Math.round(soon[0].getBoundingClientRect().height) : 0 }; });
    t(r.soon === 2 && r.tags === 2 && r.dis === 2 && r.live === 4 && r.liveTags === 0 && r.liveLinks === 4, tag + 'Home: the two chosen apps show "Soon" and cannot be opened; the other four stay live ' + JSON.stringify(r));
    t(e.length === 0, tag + 'Home: no script error'); await c.close();
    /* the dialog */
    const state = { on: ['pay'] };
    [c, p, posts, e] = await open(b, 'soon-admin-none.html', w, h, theme, lang, state);
    await p.evaluate(() => window.eidView('admin')); await p.waitForTimeout(200); await p.click('#eid-admin-view button[data-fn="openAppsSoonModal"]'); await p.waitForTimeout(500);
    const d = await p.evaluate(() => { const m = document.getElementById('eid-apps-modal'), q = m.querySelector('.eap-box').getBoundingClientRect(); const boxes = Array.from(m.querySelectorAll('.eap-check')); return { vis: getComputedStyle(m).display === 'flex', n: boxes.length, checked: Array.from(m.querySelectorAll('input:checked')).map(i => i.value), h: Math.min.apply(null, boxes.map(x => Math.round(x.getBoundingClientRect().height))), inW: q.left >= -1 && q.right <= innerWidth + 1, role: m.getAttribute('role') }; });
    t(d.vis && d.n === 6 && d.checked.join() === 'pay' && d.h >= 44 && d.inW && d.role === 'dialog', tag + 'dialog: 6 apps, the saved one ticked, rows 44px+, labelled dialog ' + JSON.stringify(d));
    await p.click('.eap-check:nth-child(1)'); await p.click('.eap-check:nth-child(5)'); await p.click('#eid-apps-save'); await p.waitForTimeout(500);
    const sv = posts.filter(x => /apps_soon_save/.test(x));
    t(sv.length === 1 && /soon=ride%2Cpay%2Cgebeya|soon=ride,pay,gebeya/.test(sv[0]), tag + 'Save sends the ticked apps as one list (ride,pay,gebeya)');
    t(await p.evaluate(() => /Saved/.test(document.getElementById('eid-apps-msg').textContent) && document.querySelectorAll('#eid-apps-list input:checked').length === 3), tag + 'it says Saved and shows the three ticked');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    t(await p.evaluate(() => getComputedStyle(document.getElementById('eid-apps-modal')).display === 'none') && e.length === 0, tag + 'Escape closes it, no script error ' + JSON.stringify(e)); await c.close();
  }
  { const st = { on: [], fail: true }; const [c, p] = await open(b, 'soon-admin-none.html', 390, 844, 'light', 'en', st); await p.evaluate(() => openAppsSoonModal()); await p.waitForTimeout(400); await p.click('.eap-check:nth-child(2)'); await p.click('#eid-apps-save'); await p.waitForTimeout(400);
    t(await p.evaluate(() => /Not authorized/.test(document.getElementById('eid-apps-msg').textContent) && document.getElementById('eid-apps-msg').classList.contains('err') && !document.getElementById('eid-apps-save').disabled), 'a refusal is shown and Save works again'); await c.close(); }
  await b.close(); process.exit(bad ? 1 : 0);
})();
