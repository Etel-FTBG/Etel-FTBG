/* Browser test: admin-editable Amharic. Run by hand.  BASE=http://localhost:8801 H=/path node EtelId/tests/ui_am_fix.js
 * H holds am-admin.html (portal rendered for the admin). 1) a correction served by the page script wins over the built word, whichever
 * file arrives first; 2) the editor dialog lists, searches, saves and resets words. */
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', H = process.env.H; let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const base = JSON.parse(fs.readFileSync(__dirname + '/../data/am-base.json', 'utf8'));
const WORDS = Object.keys(base.etelid).filter(k => k.length < 30 && !/[{<]/.test(k)).slice(0, 60);
const ES = (s) => s.replace(/[^\x00-\x7f]/g, c => '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4));
async function pageWithFix(b, fixBody, delayAm, delayFix) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { try { localStorage.setItem('etel_lang', 'am'); localStorage.setItem('theme', 'light'); } catch (e) {} });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(H + '/am-admin.html', 'utf8').replace('data-walk-am="1"', 'data-walk-am="1" data-fix="/EtelId/__fix.js?v=1"') }));
  await p.route('**/__fix.js**', async r => { if (delayFix) await new Promise(x => setTimeout(x, delayFix)); r.fulfill({ status: 200, contentType: 'application/javascript', body: fixBody }); });
  if (delayAm) await p.route('**/i18n/am.js**', async r => { await new Promise(x => setTimeout(x, delayAm)); r.continue(); });
  await p.route('**/admin-ajax.php', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true,"data":{}}' }));
  await p.goto(BASE + '/__page.html'); await p.waitForTimeout(1800);
  return [ctx, p, errs];
}
(async () => {
  const b = await chromium.launch();
  /* 1. a correction wins */
  const fixText = '\u1230\u120b\u121d-FIXED';
  const key = 'Show my QR'; const built = base.etelid[key];
  for (const [label, dAm, dFix] of [['fix arrives last', 0, 300], ['fix arrives before the built dictionary', 600, 0], ['no correction file at all', 0, 0]]) {
    const body = label.startsWith('no') ? '/* no Amharic corrections */\n' : 'EtelLangs.fix("am",' + JSON.stringify({ [key]: fixText }).replace(/[^\x00-\x7f]/g, c => ES(c)) + ');';
    const [c, p, e] = await pageWithFix(b, body, dAm, dFix);
    const txt = await p.evaluate(() => document.querySelector('#eid-home').innerText);
    if (label.startsWith('no')) t(txt.indexOf(built) >= 0 && txt.indexOf('FIXED') < 0, `${label}: the built Amharic word shows (${built})`);
    else t(txt.indexOf('FIXED') >= 0 && txt.indexOf(built) < 0, `${label}: the corrected word shows and the built one does not`);
    t(e.length === 0, `${label}: no script error ${JSON.stringify(e)}`); await c.close();
  }
  { const [c, p] = await pageWithFix(b, 'EtelLangs.fix("am",{"Verify now":"x"});', 0, 0);
    t(await p.evaluate(() => typeof EtelLangs.fix === 'function' && typeof EtelLangs.add === 'function'), 'EtelLangs.fix exists next to add'); await c.close(); }
  /* 2. the editor */
  const state = { edits: {}, saves: [], lists: [] };
  const rowsOf = (q, group, show, page) => { let w = group === 'all' ? Object.assign({}, base.shared, base.etelid) : base.etelid; let rows = Object.keys(w).map(en => ({ en, base: w[en], edit: state.edits[en] || '' })).filter(r => (show !== 'edited' || r.edit) && (!q || r.en.toLowerCase().indexOf(q.toLowerCase()) >= 0 || (r.edit || r.base).indexOf(q) >= 0)); const pages = Math.max(1, Math.ceil(rows.length / 25)); page = Math.max(1, Math.min(pages, page)); return { rows: rows.slice((page - 1) * 25, page * 25), total: rows.length, page, pages, edited_total: Object.keys(state.edits).length }; };
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = `${vn} ${theme} ${lang}: `; state.edits = {}; state.saves = []; state.lists = [];
    const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
    await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(H + '/am-admin.html', 'utf8') }));
    await p.route('**/admin-ajax.php', r => { const body = decodeURIComponent((r.request().postData() || '').replace(/\+/g, ' ')); const g = k => ((body.match(new RegExp('(?:^|&)' + k + '=([^&]*)')) || [])[1] || ''); const act = g('action'); let out = { success: true, data: {} };
      if (act === 'etelid_panel_am_list') { state.lists.push(body); out = { success: true, data: rowsOf(g('q'), g('group'), g('show'), parseInt(g('page') || '1', 10)) }; }
      if (act === 'etelid_panel_am_save') { state.saves.push(body); const en = g('en'), am = g('am'); if (am === '' || am === base.etelid[en]) delete state.edits[en]; else state.edits[en] = am; out = { success: true, data: { en, base: base.etelid[en], edit: state.edits[en] || '', edited_total: Object.keys(state.edits).length } }; }
      if (act === 'etelid_panel_am_export') out = { success: true, data: { tsv: Object.keys(state.edits).map(k => k + '\t' + state.edits[k]).join('\n'), count: Object.keys(state.edits).length } };
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(out) }); });
    await p.goto(BASE + '/__page.html'); await p.waitForTimeout(700);
    await p.evaluate(() => window.eidView('admin')); await p.waitForTimeout(150); await p.click('#eid-admin-view button[data-fn="openAmharicModal"]'); await p.waitForTimeout(700);
    const s = await p.evaluate(() => { const m = document.getElementById('eid-am-modal'), q = m.querySelector('.eap-box').getBoundingClientRect(); return { vis: getComputedStyle(m).display === 'flex', rows: m.querySelectorAll('.eap-amrow').length, role: m.getAttribute('role'), inW: q.left >= -1 && q.right <= innerWidth + 1, ta: Math.round(m.querySelector('.eap-amin').getBoundingClientRect().height), save: m.querySelector('.eap-amrow .eap-btn-gold').disabled, lang: m.querySelector('.eap-amin').lang, count: document.getElementById('eid-am-count').textContent }; });
    t(s.vis && s.rows === 25 && s.role === 'dialog' && s.inW && s.ta >= 48 && s.save && s.lang === 'am' && /words/.test(s.count), tag + 'the editor lists 25 words, Save is off until you change something, the field is Amharic text ' + JSON.stringify(s));
    const en0 = await p.evaluate(() => document.querySelector('.eap-amrow .eap-t').textContent);
    await p.fill('.eap-amrow .eap-amin', '\u1230\u120b\u121d\u1275'); 
    t(await p.evaluate(() => !document.querySelector('.eap-amrow .eap-btn-gold').disabled && /Not saved/.test(document.querySelector('.eap-amst').textContent)), tag + 'typing turns Save on and says "Not saved yet"');
    await p.click('.eap-amrow .eap-btn-gold'); await p.waitForTimeout(400);
    t(state.saves.length === 1 && state.saves[0].indexOf('en=' + en0) >= 0 && state.edits[en0] === '\u1230\u120b\u121d\u1275' && await p.evaluate(() => /Corrected by you/.test(document.querySelector('.eap-amst').textContent) && !document.querySelector('.eap-amrow .eap-btn-ghost').hidden), tag + 'Save sends the English word and the new Amharic; the row says "Corrected by you" and offers the way back');
    await p.fill('#eid-am-q', 'Print'); await p.waitForTimeout(700);
    t(state.lists[state.lists.length - 1].indexOf('q=Print') >= 0 && await p.evaluate(() => document.querySelectorAll('.eap-amrow').length >= 1 && document.querySelectorAll('.eap-amrow').length < 25), tag + 'search narrows the list');
    await p.fill('#eid-am-q', ''); await p.selectOption('#eid-am-show', 'edited'); await p.waitForTimeout(500);
    t(await p.evaluate(() => document.querySelectorAll('.eap-amrow').length === 1), tag + '"Only my corrections" shows just the one');
    await p.click('.eap-amrow .eap-btn-ghost'); await p.waitForTimeout(400);
    t(Object.keys(state.edits).length === 0 && await p.evaluate(() => /Back to the built word/.test(document.querySelector('.eap-amst').textContent)), tag + '"Back to the built word" removes the correction');
    await p.selectOption('#eid-am-show', 'all'); await p.selectOption('#eid-am-group', 'all'); await p.waitForTimeout(500);
    t(await p.evaluate(() => /3\d\d\d words/.test(document.getElementById('eid-am-count').textContent) && !document.getElementById('eid-am-pager').hidden), tag + '"All words" lists the Delivery words too, with pages');
    await p.click('#eid-am-next'); await p.waitForTimeout(400);
    t(await p.evaluate(() => /Page 2 of/.test(document.getElementById('eid-am-pg').textContent)), tag + 'Next goes to page 2');
    const a = await p.evaluate(() => { const bad = []; document.querySelectorAll('#eid-am-modal button,#eid-am-modal input,#eid-am-modal select,#eid-am-modal textarea').forEach(e => { const q = e.getBoundingClientRect(); if (q.width > 0 && q.height > 0 && q.height < 43.5) bad.push((e.id || e.className) + ' ' + Math.round(q.height)); }); return { bad, ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 }; });
    t(a.bad.length === 0 && !a.ox, tag + 'every button and field is 44px+, no sideways scroll ' + JSON.stringify(a.bad.slice(0, 3)));
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    t(await p.evaluate(() => getComputedStyle(document.getElementById('eid-am-modal')).display === 'none') && errs.length === 0, tag + 'Escape closes it, no script error ' + JSON.stringify(errs)); await ctx.close();
  }
  { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const p = await ctx.newPage();
    await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(H + '/am-admin.html', 'utf8') }));
    await p.route('**/admin-ajax.php', r => { const b2 = r.request().postData() || ''; let out = { success: true, data: { rows: [{ en: 'Hello', base: 'x', edit: '' }], total: 1, page: 1, pages: 1, edited_total: 0 } }; if (/am_save/.test(b2)) out = { success: false, data: { message: 'Keep the same marks as the English, like {n} or {t}, exactly as they are.' } }; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(out) }); });
    await p.goto(BASE + '/__page.html'); await p.waitForTimeout(600); await p.evaluate(() => openAmharicModal()); await p.waitForTimeout(400); await p.fill('.eap-amin', 'zz'); await p.click('.eap-amrow .eap-btn-gold'); await p.waitForTimeout(400);
    t(await p.evaluate(() => /Keep the same marks/.test(document.getElementById('eid-am-msg').textContent) && document.getElementById('eid-am-msg').classList.contains('err') && !document.querySelector('.eap-amrow .eap-btn-gold').disabled), 'a refusal from the server (for example a dropped {n}) is shown and Save works again'); await ctx.close(); }
  await b.close(); process.exit(bad ? 1 : 0);
})();
