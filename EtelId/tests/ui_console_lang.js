// Etel-ID language switcher (console + every page): the picker and dictionaries come from the plugin folder (same address as the page), so the main site's
// security rule (script-src 'self' + a short list) cannot block them. Needs Playwright (node). No WordPress: the frame is the real console markup, the API is a mock.
//   node EtelId/tests/ui_console_lang.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
// ---- wiring: every page that had the picker now loads it from the plugin folder; nothing loads it from another address
const pages = ['admin-console', 'apply-form', 'auth-page', 'portal', 'profile-update', 'reset-password', 'verify', 'nfc-profile'];
for (const p of pages) { const s = src('templates/' + p + '.php'); t(p + ': loads the picker from the plugin (etelid_langs_script)', s.includes('<?php etelid_langs_script(); ?>')); t(p + ': does NOT load it from another address', !/delivery\/js\/etel-langs\.js/.test(s)); }
const main = src('etel-id.php');
const helper = main.slice(main.indexOf('function etelid_langs_script()'), main.indexOf('\n}\n', main.indexOf('function etelid_langs_script()')));
t('helper: the picker address is the plugin address (ETELID_URL), not the main site', helper.includes("ETELID_URL . 'public/js/etel-langs.js?v='") && !helper.includes('etelid_sites_root'));
const tpl = src('templates/admin-console.php');
t('console: a place for the picker in the top bar', tpl.includes('data-etel-lang-host'));
for (const f of ['public/js/etel-langs.js', 'public/i18n/am.js', 'public/i18n/om.js', 'public/i18n/ti.js', 'public/i18n/so.js', 'public/i18n/aa.js']) t(f + ' exists and is ASCII only', fs.existsSync(path.join(ROOT, f)) && !/[^\x00-\x7F]/.test(src(f)));
t('the copy has no Coming Soon injection from another path', !/createElement\('script'\);s\.src='\/EtelGroup\/js\/etel-soon\.js/.test(src('public/js/etel-langs.js')));

const body = tpl.slice(tpl.indexOf('<div class="ec-shell">'), tpl.indexOf('<script src')).replace(/<\?php[\s\S]*?\?>/g, '#');
const css = src('public/css/etelid-console.css');
// the main site's rule, as sent by ethelmarket.com: scripts only from 'self' and a short list
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net https://unpkg.com https://esm.sh https://maps.googleapis.com https://maps.gstatic.com";
const frame = picker => '<html lang="en" data-eid-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + css + '</style></head>' + body +
  '<script>window.ETEL_LANGS_WALK_AM=true;window.EtelIDConsole={ajax:"http://t.test/wp-admin/admin-ajax.php",nonce:"n",url:"/",portal:"/portal/",logout:"/logout/",super:true,caps:["*"],name:"Hanna Wolde",id:"EG-2026-00001",demo:false};</script>' +
  ['staff', 'inbox', 'card', ''].map(f => '<script src="http://t.test/js/etelid-console' + (f ? '-' + f : '') + '.js"></script>').join('') + '<script src="' + picker + '" data-walk-am="1" defer></script></html>';

async function open(b, lang, picker) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('http://t.test/wp-admin/admin-ajax.php', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { members: [], stats: {}, total: 0, page: 1, pages: 1, entries: [], unread: 0, critical: 0, items: [], counts: { unread: 0, critical: 0, tabs: {} }, tabs: {} } }) }));
  await p.route('http://t.test/frame', r => r.fulfill({ contentType: 'text/html', headers: { 'content-security-policy': CSP }, body: frame(picker) }));
  for (const f of ['staff', 'inbox', 'card', '']) await p.route('http://t.test/js/etelid-console' + (f ? '-' + f : '') + '.js', r => r.fulfill({ contentType: 'application/javascript', body: src('public/js/etelid-console' + (f ? '-' + f : '') + '.js') }));
  // the plugin copy answers on the page's own address; the OLD place answers on another address
  await p.route('http://t.test/public/js/etel-langs.js**', r => r.fulfill({ contentType: 'application/javascript', body: src('public/js/etel-langs.js') }));
  await p.route('http://t.test/public/i18n/*.js**', r => r.fulfill({ contentType: 'application/javascript', body: src('public/i18n/' + r.request().url().split('/i18n/')[1].split('?')[0]) }));
  await p.route('http://main.test/delivery/js/etel-langs.js**', r => r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync(path.join(ROOT, '../delivery/js/etel-langs.js'), 'utf8') }));
  await p.route(/#|\.(png|webp|jpg)/, r => r.abort());
  await p.addInitScript(l => { try { if (!localStorage.getItem('etel_lang')) localStorage.setItem('etel_lang', l); } catch (e) {} }, lang);
  await p.goto('http://t.test/frame'); await p.waitForTimeout(1600);
  return { p, ctx, errs };
}

(async () => {
  const b = await chromium.launch();
  // 1. the cause: under the main site's rule the OLD address (another host) is blocked, the plugin copy is not
  { const o = await open(b, 'en', 'http://main.test/delivery/js/etel-langs.js?v=13');
    t('REGRESSION: from another host the picker is blocked by the rule (this is why no EtelID page had it)', !(await o.p.evaluate(() => !!window.EtelLangs))); await o.ctx.close(); }
  { const o = await open(b, 'en', 'http://t.test/public/js/etel-langs.js?v=1');
    t('from the plugin folder the picker loads under the same rule', await o.p.evaluate(() => !!window.EtelLangs && typeof EtelLangs.open === 'function'));
    t('en: the button is in the top bar slot', await o.p.evaluate(() => { const x = document.getElementById('etel-lang-btn'); return !!x && !!x.closest('[data-etel-lang-host]'); }));
    t('en: nothing is translated', /Staff & demo team/.test(await o.p.locator('#ec-nav').innerText()));
    // the person card's Language item opens the real list now (no more "not ready")
    await o.p.click('#ec-burger'); await o.p.waitForTimeout(400); await o.p.click('#pc-card'); await o.p.click('#pc-menu [data-pc=lang]'); await o.p.waitForTimeout(400);
    const n = await o.p.locator('#etel-lang-sheet .opt').count();
    t('the Language item opens the list of 6 languages', n === 6, String(n));
    t('no "not ready" message', !(await o.p.locator('.ec-toast.show').count()));
    t('en: no script error', o.errs.length === 0, o.errs.join(' | ')); await o.ctx.close(); }
  // 2. Amharic from the plugin's own dictionary: shared words + the Etel-ID words
  { const o = await open(b, 'am', 'http://t.test/public/js/etel-langs.js?v=1'); const nav = await o.p.locator('#ec-nav').innerText();
    t('am: a shared word is Amharic (Members)', /አባላት/.test(nav)); t('am: an Etel-ID word is Amharic (Staff & demo team)', /ሠራተኞች እና የሙከራ ቡድን/.test(nav)); t('am: Fayda register is Amharic', /የፋይዳ ምዝገባ/.test(nav));
    await o.p.evaluate(() => { ['5 failed check-ins today', 'Selam T (EG-2026-00005) is waiting for a review.', '3 wrong passwords on EG-2026-00002 in the last day.', 'Issue a new Etel-ID', 'Registrar', 'Total issued'].forEach((x, i) => { const d = document.createElement('div'); d.id = 'srv' + i; d.textContent = x; document.body.appendChild(d); }); }); await o.p.waitForTimeout(500);
    const v = []; for (let i = 0; i < 6; i++) v.push(await o.p.locator('#srv' + i).innerText());
    t('am: server text with a number', v[0] === 'ዛሬ 5 ያልተሳኩ የመግቢያ ሙከራዎች', v[0]); t('am: server text with a name', v[1] === 'Selam T (EG-2026-00005) ግምገማ እየጠበቀ ነው።', v[1]); t('am: number and ID', v[2] === 'ባለፈው ቀን በEG-2026-00002 ላይ 3 የተሳሳቱ የይለፍ ቃሎች።', v[2]);
    t('am: permission name', v[3] === 'አዲስ የኢትኤል መታወቂያ መስጠት', v[3]); t('am: role name', v[4] === 'መዝጋቢ', v[4]); t('am: text drawn later', v[5] === 'ጠቅላላ የተሰጠ', v[5]);
    // choosing a language in the list saves the choice
    await o.p.click('#etel-lang-btn'); await o.p.waitForTimeout(300); await o.p.click('#etel-lang-sheet .opt[data-code="om"]'); await o.p.waitForTimeout(200);
    t('choosing Oromo saves etel_lang=om', (await o.p.evaluate(() => localStorage.getItem('etel_lang'))) === 'om');
    t('am: no script error', o.errs.length === 0, o.errs.join(' | ')); await o.ctx.close(); }
  // 3. the generated dictionary
  const raw = [...src('public/i18n/am.js').matchAll(/^"((?:[^"\\]|\\.)*)":"((?:[^"\\]|\\.)*)"/gm)]; const keys = raw.map(m => m[1]);
  t('am dictionary: many lines, no duplicate key', raw.length > 2000 && new Set(keys).size === keys.length, raw.length);
  await b.close();
  console.log(fails.length ? 'FAILED:\n  ' + fails.join('\n  ') : 'ALL PASS'); console.log(pass + ' checks passed'); process.exit(fails.length ? 1 : 0);
})();
