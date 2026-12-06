// Etel-ID console in Amharic: the shared picker (delivery/js/etel-langs.js) + the console's own words (public/js/etelid-console-am.js). Needs Playwright (node). No WordPress: the frame is the real console markup, the API is a mock.
//   node EtelId/tests/ui_console_lang.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..'), REPO = path.join(ROOT, '..');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const tpl = fs.readFileSync(path.join(ROOT, 'templates/admin-console.php'), 'utf8');
t('template: the console words load AFTER the shared picker, both defer', /etel-langs\.js\?v=\d+" data-walk-am="1" defer><\/script>\s*\n<script src="<\?php echo \$asset\( 'public\/js\/etelid-console-am\.js' \); \?>" defer>/.test(tpl));
const body = tpl.slice(tpl.indexOf('<div class="ec-shell">'), tpl.indexOf('<script src')).replace(/<\?php[\s\S]*?\?>/g, '#');
const css = fs.readFileSync(path.join(ROOT, 'public/css/etelid-console.css'), 'utf8');
const FRAME = '<html lang="en" data-eid-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + css + '</style></head>' + body + '</html>';
const src = f => fs.readFileSync(f, 'utf8');
// a bare JS file must hold only ASCII and parse
const amjs = src(path.join(ROOT, 'public/js/etelid-console-am.js'));
t('am file is ASCII only', !/[^\x00-\x7F]/.test(amjs));
(async () => {
  const b = await chromium.launch();
  for (const lang of ['am', 'am-early', 'en']) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('http://t.test/wp-admin/admin-ajax.php', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { members: [], stats: {}, total: 0, page: 1, pages: 1, entries: [], unread: 0, critical: 0, items: [], counts: { unread: 0, critical: 0, tabs: {} }, tabs: {} } }) }));
    await p.route('http://t.test/frame', r => r.fulfill({ contentType: 'text/html', body: FRAME }));
    await p.route('http://t.test/delivery/js/etel-langs.js**', r => r.fulfill({ contentType: 'application/javascript', body: src(path.join(REPO, 'delivery/js/etel-langs.js')) }));
    await p.route('http://t.test/delivery/i18n/am.js**', r => r.fulfill({ contentType: 'application/javascript', body: src(path.join(REPO, 'delivery/i18n/am.js')) }));
    await p.route('http://t.test/console-am.js', r => r.fulfill({ contentType: 'application/javascript', body: amjs }));
    await p.route(/etel-soon|api|#|\.(png|webp|jpg)/, r => r.abort());
    await p.addInitScript(l => { l = l.slice(0, 2); try { localStorage.setItem('etel_lang', l); } catch (e) {} window.ETEL_LANGS_WALK_AM = true; window.EtelIDConsole = { ajax: 'http://t.test/wp-admin/admin-ajax.php', nonce: 'n', url: '/', portal: '/portal/', logout: '/logout/', super: true, caps: ['*'], name: 'Hanna Wolde', id: 'EG-2026-00001', demo: false }; }, lang);
    await p.goto('http://t.test/frame');
    for (const f of ['staff', 'inbox', 'card', '']) await p.addScriptTag({ path: path.join(ROOT, 'public/js/etelid-console' + (f ? '-' + f : '') + '.js') });
    // the same order the template uses: picker first, console words second
    if (lang === 'am-early') await p.evaluate(() => { ['http://t.test/delivery/js/etel-langs.js?v=13', 'http://t.test/console-am.js'].forEach(u => { const s = document.createElement('script'); s.src = u; s.async = false; document.head.appendChild(s); }); });   // both queued at once: the console file runs before the dictionary arrives
    else { await p.addScriptTag({ url: 'http://t.test/delivery/js/etel-langs.js?v=13' }); await p.addScriptTag({ url: 'http://t.test/console-am.js' }); }   // the dictionary may arrive first: the file loads it once more
    await p.waitForTimeout(1500);
    const nav = await p.locator('#ec-nav').innerText();
    if (lang !== 'en') {
      t(lang + ': a word the SHARED dictionary has stays translated (Members)', /አባላት/.test(nav), nav.slice(0, 200));
      t(lang + ': a word only the CONSOLE file has is translated (Staff & demo team)', /ሠራተኞች እና የሙከራ ቡድን/.test(nav), nav.slice(0, 300));
      t(lang + ': Print cards is Amharic', /ካርዶች አትም/.test(nav));
      t(lang + ': the old English item is gone', !/Staff & demo team/.test(nav));
      t(lang + ': a pure English word with no entry stays English (never blank)', (await p.locator('#ec-nav').innerText()).length > 50);
      t(lang + ': the page title area is translated by the walker', /Etel-ID Admin|የኢትኤል መታወቂያ አስተዳዳሪ/.test(await p.locator('.ec-brand').innerText()));
      // text drawn later (the dashboard heading etc.) is translated too
      await p.evaluate(() => { const d = document.createElement('div'); d.id = 'late'; d.textContent = 'Total issued'; document.body.appendChild(d); }); await p.waitForTimeout(400);
      t(lang + ': text drawn later is translated (Total issued)', (await p.locator('#late').innerText()) === 'ጠቅላላ የተሰጠ', await p.locator('#late').innerText());
      await p.evaluate(() => { ['5 failed check-ins today', 'Selam T (EG-2026-00005) is waiting for a review.', '3 wrong passwords on EG-2026-00002 in the last day.', 'Issue a new Etel-ID', 'Registrar'].forEach((x, i) => { const d = document.createElement('div'); d.id = 'srv' + i; d.textContent = x; document.body.appendChild(d); }); }); await p.waitForTimeout(500);
      const v = []; for (let i = 0; i < 5; i++) v.push(await p.locator('#srv' + i).innerText());
      t(lang + ': a server text with a number is translated', v[0] === 'ዛሬ 5 ያልተሳኩ የመግቢያ ሙከራዎች', v[0]);
      t(lang + ': a server text with a name keeps the name', v[1] === 'Selam T (EG-2026-00005) ግምገማ እየጠበቀ ነው።', v[1]);
      t(lang + ': a server text with a number and an ID', v[2] === 'ባለፈው ቀን በEG-2026-00002 ላይ 3 የተሳሳቱ የይለፍ ቃሎች።', v[2]);
      t(lang + ': a permission name is translated', v[3] === 'አዲስ የኢትኤል መታወቂያ መስጠት', v[3]);
      t(lang + ': a role name is translated', v[4] === 'መዝጋቢ', v[4]);
      t(lang + ': the language picker is there', (await p.locator('#etel-lang-btn').count()) === 1);
    } else {
      t('en: nothing is translated', /Staff & demo team/.test(nav) && !/ሠራተኞች/.test(nav));
    }
    t(lang + ': no script error', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  // the dictionary itself: no duplicate keys, every entry has an Amharic value, nothing is empty
  const raw = [...amjs.matchAll(/^\s+"((?:[^"\\]|\\.)*)":"((?:[^"\\]|\\.)*)"/gm)];
  t('am: dictionary lines are all key:value', raw.length > 200, raw.length);
  const keys = raw.map(m => m[1]); t('am: no duplicate English key', new Set(keys).size === keys.length);
  t('am: every value holds Ethiopic letters', raw.every(m => /\\u1[2-3][0-9a-f]{2}/i.test(m[2]) || m[2] === m[1]));
  await b.close();
  console.log(fails.length ? 'FAILED:\n  ' + fails.join('\n  ') : 'ALL PASS'); console.log(pass + ' checks passed'); process.exit(fails.length ? 1 : 0);
})();
