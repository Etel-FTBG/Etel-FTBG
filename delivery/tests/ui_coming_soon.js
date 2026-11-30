// The Coming Soon page for the public (EtelGroup/js/etel-soon.js), on a mock site. No server needed.   node delivery/tests/ui_coming_soon.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const JS = fs.readFileSync(path.join(__dirname, '../../EtelGroup/js/etel-soon.js'), 'utf8');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
async function open(b, { url = '/delivery/customer.html', status, lang }) {
  const ctx = await b.newContext({ serviceWorkers: 'block' });
  if (lang) await ctx.addInitScript(l => { try { localStorage.setItem('etel_lang', l); } catch (e) { /* none */ } }, lang);
  const p = await ctx.newPage(); let asked = 0; const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('http://soon.test/**', r => {
    const u = new URL(r.request().url());
    if (u.pathname === '/EtelGroup/js/etel-soon.js') return r.fulfill({ contentType: 'application/javascript', body: JS });
    if (u.pathname === '/EtelGroup/api/soon_status.php') { asked++; return status === 'fail' ? r.fulfill({ status: 500, body: 'x' }) : r.fulfill({ contentType: 'application/json', body: JSON.stringify(status) }); }
    return r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><title>t</title></head><body><h2>Page</h2><script src="/EtelGroup/js/etel-soon.js"></script></body></html>' });
  });
  await p.goto('http://soon.test' + url);
  await p.waitForTimeout(500);
  const box = await p.evaluate(() => { const e = document.getElementById('etel-soon'); return e ? { text: e.innerText, link: (e.querySelector('a') || {}).getAttribute ? e.querySelector('a').getAttribute('href') : '', cover: getComputedStyle(e).position } : null; });
  await ctx.close();
  return { box, asked, errs };
}
(async () => {
  const b = await chromium.launch();
  let r = await open(b, { status: { on: true, allowed: false, message_en: 'Getting ready', message_am: 'AM-TEXT' } });
  t('stranger sees the Coming Soon page', !!r.box && /Getting ready/.test(r.box.text), JSON.stringify(r.box));
  t('page is full-screen', r.box && r.box.cover === 'fixed');
  t('there is a member sign-in link to EtelId', r.box && r.box.link === '/EtelId/login/', r.box && r.box.link);
  t('no page errors', r.errs.length === 0, r.errs.join('|'));

  r = await open(b, { status: { on: true, allowed: false, message_en: 'Getting ready', message_am: 'AM-TEXT' }, lang: 'am' });
  t('Amharic reader sees the Amharic message', !!r.box && /AM-TEXT/.test(r.box.text), JSON.stringify(r.box));

  r = await open(b, { status: { on: true, allowed: false, message_en: 'Getting ready', message_am: '' }, lang: 'am' });
  t('no Amharic message set: English is shown', !!r.box && /Getting ready/.test(r.box.text), JSON.stringify(r.box));

  r = await open(b, { status: { on: true, allowed: true } });
  t('allowed visitor sees no Coming Soon page', r.box === null);
  r = await open(b, { status: { on: false, allowed: true } });
  t('switch off: no Coming Soon page', r.box === null);
  r = await open(b, { status: 'fail' });
  t('status endpoint broken: fails open', r.box === null && r.errs.length === 0, r.errs.join('|'));

  r = await open(b, { url: '/EtelId/login/', status: { on: true, allowed: false, message_en: 'x' } });
  t('EtelId pages are never covered (people must sign in)', r.box === null && r.asked === 0, 'asked=' + r.asked);
  r = await open(b, { url: '/privacy.html', status: { on: true, allowed: false, message_en: 'x' } });
  t('privacy page stays readable', r.box === null && r.asked === 0);
  r = await open(b, { url: '/terms.html', status: { on: true, allowed: false, message_en: 'x' } });
  t('terms page stays readable', r.box === null);
  await b.close();
  console.log(pass + ' passed, ' + fails.length + ' failed');
  if (fails.length) { console.log(fails.join('\n')); process.exit(1); }
})();
