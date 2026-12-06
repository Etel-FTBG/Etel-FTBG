// Etel-ID console phone alerts: the card on the Notifications page (turn on / off / test / blocked / unsupported) and the service worker. Needs Playwright (node).
// No WordPress: the frame is the real console markup, the API is a mock, the browser's push parts are faked.
//   node EtelId/tests/ui_console_push.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const vm = require('vm');
const ROOT = path.join(__dirname, '..');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const src = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const tpl = src('templates/admin-console.php');
const body = tpl.slice(tpl.indexOf('<div class="ec-shell">'), tpl.indexOf('<script src')).replace(/<\?php[\s\S]*?\?>/g, '#');
const css = src('public/css/etelid-console.css');
const FRAME = '<html data-eid-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + css + '</style></head>' + body + '</html>';
const KEY = 'BEl62iUYgUivxIkv69yViEuiBIa-ib37J8xQmrgsvLK6-uFoa4Vz2pSnxHbm9YdqGP-YDmZFSkPIuTlUgNp2oQQ';   // a public key shaped like a real one (87 characters)

(async () => {
  const b = await chromium.launch();
  // fake browser parts: permission, service worker, push manager; every call is written to window.__log
  const fake = o => {
    window.__log = []; const L = x => window.__log.push(x);
    let sub = o.sub ? { endpoint: 'https://fcm.googleapis.com/fcm/send/EXISTING', unsubscribe: () => { L('unsubscribe'); sub = null; return Promise.resolve(true); } } : null;
    const pm = { getSubscription: () => Promise.resolve(sub), subscribe: opts => { L({ subscribe: { userVisibleOnly: opts.userVisibleOnly, keyLen: opts.applicationServerKey.length, first: opts.applicationServerKey[0] } }); sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/NEW', unsubscribe: () => { L('unsubscribe'); sub = null; return Promise.resolve(true); } }; return Promise.resolve(sub); } };
    const reg = { pushManager: pm };
    if (o.nosupport) { try { delete navigator.serviceWorker; } catch (e) {} Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }); }
    else Object.defineProperty(navigator, 'serviceWorker', { value: { getRegistration: () => Promise.resolve(sub ? reg : undefined), register: (u, op) => { L({ register: u, scope: op.scope }); return Promise.resolve(reg); }, ready: Promise.resolve(reg) }, configurable: true });
    window.PushManager = o.nosupport ? undefined : function () {};
    let perm = o.perm;
    window.Notification = { get permission() { return perm; }, requestPermission: () => { L('requestPermission'); if (perm === 'default') perm = o.answer || 'granted'; return Promise.resolve(perm); } };
  };
  const cases = [
    { n: 'off, allow', o: { perm: 'default', answer: 'granted' } },
    { n: 'already on', o: { perm: 'granted', sub: true } },
    { n: 'blocked', o: { perm: 'denied' } },
    { n: 'unsupported (e.g. iPhone in a tab)', o: { perm: 'default', nosupport: true } },
    { n: 'user says no', o: { perm: 'default', answer: 'denied' } }
  ];
  for (const c of cases) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    const calls = [];
    await p.route('http://t.test/wp-admin/admin-ajax.php**', r => {
      const post = r.request().postData() || ''; const f = {}; post.replace(/name="([a-z_]+)"\r\n\r\n([^\r]*)/g, (m, k, v) => { f[k] = v; }); const act = f.action || '';
      calls.push({ act, post, f });
      const data = act === 'etelid_push_key' ? { key: KEY, phones: 0 } : act === 'etelid_push_test' ? { reached: 1 } : act.indexOf('etelid_push') === 0 ? { phones: 1 } : { members: [], stats: {}, total: 0, page: 1, pages: 1, entries: [], unread: 0, critical: 0, items: [], counts: { unread: 0, critical: 0, tabs: { all: 0, unread: 0, security: 0, identity: 0, checkin: 0 } }, tabs: { all: 'All', unread: 'Unread', security: 'Security', identity: 'Identity', checkin: 'Check-ins' } };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
    });
    await p.route('http://t.test/frame', r => r.fulfill({ contentType: 'text/html', body: FRAME }));
    await p.route(/#|\.(png|webp|jpg)/, r => r.abort());
    await p.addInitScript(fake, c.o);
    await p.addInitScript(() => { window.EtelIDConsole = { ajax: 'http://t.test/wp-admin/admin-ajax.php', nonce: 'n', url: '/', portal: '/portal/', logout: '/logout/', super: true, caps: ['*'], name: 'Hanna Wolde', id: 'EG-2026-00001', demo: false }; });
    await p.goto('http://t.test/frame');
    for (const f of ['staff', 'inbox', 'card', 'push', '']) await p.addScriptTag({ path: path.join(ROOT, 'public/js/etelid-console' + (f ? '-' + f : '') + '.js') });
    await p.waitForTimeout(500);
    await p.evaluate(() => { location.hash = '#notifications'; }); await p.waitForTimeout(700);   // the hash opens the Notifications page (a tap on an alert does this)
    const card = () => p.locator('#nt-push').innerText();
    t(c.n + ': the card is on the Notifications page, above the list', (await p.locator('#nt-push').count()) === 1 && (await p.evaluate(() => { const a = document.getElementById('nt-push'), d = document.getElementById('nt-dyn'); return !!(a.compareDocumentPosition(d) & 4); })));
    const txt = await card();
    if (c.n.startsWith('off')) {
      t(c.n + ': says it is off and offers the button', /Turn on phone alerts/.test(txt));
      await p.click('#np-on'); await p.waitForTimeout(700);
      const log = await p.evaluate(() => window.__log);
      t(c.n + ': asked for permission', log.indexOf('requestPermission') >= 0);
      const reg = log.filter(x => x && x.register)[0];
      t(c.n + ': registered the worker from the server address, scope /', reg && /action=etelid_sw$/.test(reg.register) && reg.scope === '/', JSON.stringify(reg));
      const sb = log.filter(x => x && x.subscribe)[0];
      t(c.n + ': subscribed with userVisibleOnly and the 65 byte public key', sb && sb.subscribe.userVisibleOnly === true && sb.subscribe.keyLen === 65 && sb.subscribe.first === 4, JSON.stringify(sb));
      t(c.n + ': told the server (key, then subscribe with the endpoint)', calls.map(x => x.act).filter(a => a.indexOf('etelid_push') === 0).join() === 'etelid_push_key,etelid_push_subscribe' && calls.filter(x => x.act === 'etelid_push_subscribe')[0].f.endpoint === 'https://fcm.googleapis.com/fcm/send/NEW');
      t(c.n + ': the nonce goes with every call', calls.filter(x => x.act.indexOf('etelid_push') === 0).every(x => x.f.nonce === 'n'));
      t(c.n + ': now says ON with test and turn off', /ON for this phone/.test(await card()) && (await p.locator('#np-test').count()) === 1 && (await p.locator('#np-off').count()) === 1);
      await p.click('#np-test'); await p.waitForTimeout(400);
      t(c.n + ': the test button calls the server', calls.some(x => x.act === 'etelid_push_test'));
      await p.click('#np-off'); await p.waitForTimeout(500);
      t(c.n + ': turning off unsubscribes the phone and tells the server', (await p.evaluate(() => window.__log)).indexOf('unsubscribe') >= 0 && calls.some(x => x.act === 'etelid_push_unsubscribe' && x.f.endpoint === 'https://fcm.googleapis.com/fcm/send/NEW'));
      t(c.n + ': back to the Turn on button', /Turn on phone alerts/.test(await card()));
    } else if (c.n === 'already on') {
      t(c.n + ': shows ON at once (no click needed)', /ON for this phone/.test(txt));
      t(c.n + ': never asked for permission or subscribed on its own', (await p.evaluate(() => window.__log)).length === 0);
    } else if (c.n === 'blocked') {
      t(c.n + ': explains how to allow it, no button', /blocked/i.test(txt) && (await p.locator('#np-on').count()) === 0);
    } else if (c.n.startsWith('unsupported')) {
      t(c.n + ': explains the home screen step for iPhone', /home screen/.test(txt) && (await p.locator('#np-on').count()) === 0);
    } else {
      t(c.n + ': stays off and says how to allow it', /Turn on phone alerts|blocked/.test(txt));
      await p.click('#np-on'); await p.waitForTimeout(500);
      t(c.n + ': after Block it shows the blocked text and nothing was sent to the server', /blocked/i.test(await card()) && !calls.some(x => x.act === 'etelid_push_subscribe'));
    }
    t(c.n + ': no script error', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  await b.close();

  // ---- the service worker file, run in a fake worker ----
  function runWorker(fetchImpl) {
    const ev = {}, shown = [], opened = [], focused = [];
    const self = { addEventListener: (n, f) => { ev[n] = f; }, skipWaiting() {}, clients: { claim() { return Promise.resolve(); }, matchAll: () => Promise.resolve(self.__wins), openWindow: u => { opened.push(u); return Promise.resolve(); } },
      registration: { showNotification: (title, opts) => { shown.push({ title, opts }); return Promise.resolve(); } }, __wins: [] };
    const sandbox = { self, fetch: fetchImpl, EID: null };
    vm.createContext(sandbox);
    vm.runInContext('var EID={"ajax":"https://id.etel.et/wp-admin/admin-ajax.php","console":"https://id.etel.et/console/","icon":"https://id.etel.et/i.webp"};\n' + src('public/js/etelid-sw.js'), sandbox);
    return { ev, shown, opened, self, focused };
  }
  const waitUntil = async (w, name, extra) => { let p; w.ev[name](Object.assign({ waitUntil: x => { p = x; }, notification: { close() {}, data: {} } }, extra || {})); await p; };
  { let url = '', init = null;
    const w = runWorker((u, i) => { url = u; init = i; return Promise.resolve({ json: () => Promise.resolve({ success: true, data: { title: 'Etel-ID: Test period is ON', body: 'Demo accounts can sign in.', count: 1, url: 'https://id.etel.et/console/' } }) }); });
    await waitUntil(w, 'push');
    t('worker: asks the server for the text, with the session cookie', /action=etelid_push_latest$/.test(url) && init.credentials === 'include' && init.cache === 'no-store', url);
    t('worker: shows what the server said, with the logo and one tag', w.shown.length === 1 && w.shown[0].title === 'Etel-ID: Test period is ON' && w.shown[0].opts.body === 'Demo accounts can sign in.' && w.shown[0].opts.icon === 'https://id.etel.et/i.webp' && w.shown[0].opts.tag === 'etelid-alerts' && w.shown[0].opts.renotify === true, JSON.stringify(w.shown)); }
  { const w = runWorker(() => Promise.reject(new Error('offline'))); await waitUntil(w, 'push');
    t('worker: when the server cannot be reached it STILL shows a plain alert (a push must always show something)', w.shown.length === 1 && w.shown[0].title === 'Etel-ID'); }
  { const w = runWorker(() => Promise.resolve({ json: () => Promise.resolve({ success: false }) })); await waitUntil(w, 'push');
    t('worker: a refused answer (signed out) shows the plain alert, no details', w.shown.length === 1 && w.shown[0].title === 'Etel-ID' && !/Demo/.test(w.shown[0].opts.body)); }
  { const w = runWorker(() => Promise.resolve({})); await waitUntil(w, 'notificationclick', { notification: { close() {}, data: { url: 'https://id.etel.et/console/' } } });
    t('worker: a tap opens the console on the Notifications page', w.opened.length === 1 && w.opened[0] === 'https://id.etel.et/console/#notifications', JSON.stringify(w.opened)); }
  { const w = runWorker(() => Promise.resolve({})); let nav = '', foc = 0; w.self.__wins = [{ url: 'https://id.etel.et/console/', navigate: u => { nav = u; return Promise.resolve(); }, focus: () => { foc++; return Promise.resolve(); } }];
    await waitUntil(w, 'notificationclick', { notification: { close() {}, data: {} } });
    t('worker: a tap with the console already open goes to that tab instead of opening another', foc === 1 && w.opened.length === 0 && /#notifications$/.test(nav), nav); }
  t('worker file: ASCII, no cookies or tokens in it', !/[^\x00-\x7F]/.test(src('public/js/etelid-sw.js')) && !/document\.cookie|etelid_session/.test(src('public/js/etelid-sw.js')));

  console.log(fails.length ? 'FAILED:\n  ' + fails.join('\n  ') : 'ALL PASS'); console.log(pass + ' checks passed'); process.exit(fails.length ? 1 : 0);
})();
