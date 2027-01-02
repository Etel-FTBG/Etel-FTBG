// The Coming Soon page for the public (EtelGroup/js/etel-soon.js), on a mock site. No server needed.   node delivery/tests/ui_coming_soon.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const JS = fs.readFileSync(path.join(__dirname, '../../EtelGroup/js/etel-soon.js'), 'utf8');
const UI = fs.readFileSync(path.join(__dirname, '../../EtelGroup/js/etel-soon-ui.js'), 'utf8');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
async function open(b, { url = '/delivery/customer.html', status, lang, noui, force, reduce }) {
  const ctx = await b.newContext({ serviceWorkers: 'block', reducedMotion: reduce ? 'reduce' : 'no-preference' });
  if (lang) await ctx.addInitScript(l => { try { localStorage.setItem('etel_lang', l); } catch (e) { /* none */ } }, lang);
  const p = await ctx.newPage(); let asked = 0; const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('http://soon.test/**', r => {
    const u = new URL(r.request().url());
    if (u.pathname === '/EtelGroup/js/etel-soon.js') return r.fulfill({ contentType: 'application/javascript', body: JS });
    if (u.pathname === '/EtelGroup/js/etel-soon-ui.js') return noui ? r.abort() : r.fulfill({ contentType: 'application/javascript', body: UI });
    if (u.pathname.indexOf('/EtelGroup/icons/') === 0) return r.fulfill({ contentType: 'image/png', body: Buffer.from('iVBORw0KGgo=', 'base64') });
    if (u.pathname === '/EtelGroup/api/soon_status.php') { asked++; return status === 'fail' ? r.fulfill({ status: 500, body: 'x' }) : r.fulfill({ contentType: 'application/json', body: JSON.stringify(status) }); }
    return r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><meta charset="utf-8"><title>t</title></head><body><h2>Page</h2>' + (force ? '<script>window.__ETEL_SOON_FORCE=' + JSON.stringify(force) + ';</script>' : '') + '<script src="/EtelGroup/js/etel-soon.js"></script></body></html>' });
  });
  await p.goto('http://soon.test' + url);
  await p.waitForTimeout(500);
  const box = await p.evaluate(() => { const e = document.getElementById('etel-soon'); return e ? { text: e.innerText, sun: !!e.querySelector('.es-sun'), calls: [].map.call(e.querySelectorAll('a.es-call'), a => a.getAttribute('href')).join(' '), am: ((e.querySelector('h1 [lang=am]') || {}).textContent || ''), title: (e.querySelector('h1') || {}).textContent || '', img: !!e.querySelector('img'), apk: (e.querySelector('a.es-dl') || { getAttribute: () => '' }).getAttribute('href'), join: [].map.call(e.querySelectorAll('a[href="/EtelId/apply/"], a[href="/delivery/apply.html"]'), a => a.getAttribute('href')).join(' '), link: (e.querySelector('a[href^="/EtelId/login"]') || { getAttribute: () => '' }).getAttribute('href'), cover: getComputedStyle(e).position } : null; });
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
  t('sunrise screen: title in English and Amharic, emblem and sun', r.box && /Coming soon to Hawassa/.test(r.box.title) && /\u1260\u1245\u122D\u1265 \u1240\u1295/.test(r.box.am) && r.box.img && r.box.sun, JSON.stringify(r.box));
  t('drivers and couriers can call both support phones', r.box && r.box.calls === 'tel:+251961159999 tel:+251989184444', r.box && r.box.calls);
  t('everyone can get an Etel-ID, workers can register, and the gifts message is there', r.box && r.box.join === '/EtelId/apply/ /delivery/apply.html' && /gifts and benefits are coming/.test(r.box.text), r.box && r.box.join);
  t('a big "One app, all services" card downloads the ETEL app', r.box && /One app, all services/.test(r.box.text) && r.box.apk === '/delivery/apk/%E1%8A%A2E_Etel.apk', r.box && r.box.apk);
  t('the screen file is ASCII only', !/[^\x00-\x7F]/.test(UI));
  for (const [w, h] of [[360, 640], [390, 844], [844, 390], [1440, 900]]) {
    const pg = await b.newPage({ viewport: { width: w, height: h }, reducedMotion: 'reduce' });
    await pg.setContent('<!doctype html><body></body>'); await pg.addScriptTag({ content: UI });
    const m = await pg.evaluate(() => {
      window.EtelSoonUI.show({ message_en: 'Etel Group is getting ready. Coming soon.' });
      const r = document.getElementById('etel-soon'), q = s => r.querySelector(s).getBoundingClientRect(), i = r.querySelectorAll('.es-path i');
      return { wide: r.scrollWidth - r.clientWidth, msg: q('.es-msg').bottom, sun: q('.es-sun').top, path: i[i.length - 1].getBoundingClientRect().bottom, join: q('.es-join').top, sign: q('.es-sign').bottom + r.scrollTop <= r.scrollHeight };
    });
    t(w + 'x' + h + ': no sideways scroll, words stay clear of the sun and the light on the lake', m.wide <= 0 && m.msg <= m.sun && m.path <= m.join && m.sign, JSON.stringify(m));
    await pg.close();
  }
  { const pg = await b.newPage(); await pg.setContent('<!doctype html><body><a href="#under">under</a></body>'); await pg.addScriptTag({ content: UI });
    await pg.evaluate(() => window.EtelSoonUI.show({})); let inside = true;
    for (let i = 0; i < 5; i++) { await pg.keyboard.press('Tab'); inside = inside && await pg.evaluate(() => document.getElementById('etel-soon').contains(document.activeElement)); }
    await pg.keyboard.press('Shift+Tab'); inside = inside && await pg.evaluate(() => document.getElementById('etel-soon').contains(document.activeElement));
    t('Tab never reaches the covered page', inside); await pg.close(); }

  r = await open(b, { status: { on: true, allowed: false, message_en: 'Getting ready', message_am: 'AM-TEXT' }, lang: 'am' });
  t('Amharic reader sees the Amharic message', !!r.box && /AM-TEXT/.test(r.box.text), JSON.stringify(r.box));

  r = await open(b, { status: { on: true, allowed: false, message_en: 'Getting ready', message_am: '' }, lang: 'am' });
  t('no Amharic message set: English is shown', !!r.box && /Getting ready/.test(r.box.text), JSON.stringify(r.box));

  r = await open(b, { status: { on: true, allowed: false, message_en: 'Getting ready' }, noui: true });
  t('the screen file cannot load: the plain screen still covers the page', !!r.box && /Getting ready/.test(r.box.text) && r.box.link === '/EtelId/login/', JSON.stringify(r.box));
  r = await open(b, { status: { on: false, allowed: true }, force: { message_en: 'Forced msg', message_am: '' } });
  t('server page (force mode) shows the screen without asking the status endpoint', !!r.box && /Forced msg/.test(r.box.text) && r.asked === 0, JSON.stringify(r.box) + ' asked=' + r.asked);
  r = await open(b, { status: { on: true, allowed: false, message_en: 'Getting ready' }, reduce: true });
  t('reduce-motion visitor still sees the screen', !!r.box && /Getting ready/.test(r.box.text), JSON.stringify(r.box));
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
