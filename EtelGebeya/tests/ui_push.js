// Run by hand: NODE_PATH=/opt/node22/lib/node_modules node EtelGebeya/tests/ui_push.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), vm = require('vm');
let P = 0, F = 0; const t = (ok, n) => { if (ok) P++; else { F++; console.log('FAIL: ' + n); } };

// ---- the service worker, run in a fake worker scope
async function worker(ak, fetchImpl) {
  const shown = [], listeners = {}, calls = [];
  const self = { addEventListener: (n, f) => { listeners[n] = f; }, skipWaiting() {}, clients: { claim() {}, matchAll: async () => [], openWindow: async (u) => { calls.push(['open', u]); } },
    registration: { scope: 'https://shop.etel.et/', showNotification: async (title, o) => { shown.push([title, o]); } } };
  const indexedDB = { open() { const rq = {}; setTimeout(() => { rq.result = { createObjectStore() {}, transaction: () => ({ objectStore: () => ({ get() { const g = {}; setTimeout(() => { g.result = ak; g.onsuccess && g.onsuccess(); }, 0); return g; } }) }) }; rq.onsuccess && rq.onsuccess(); }, 0); return rq; } };
  const fetchCalls = [];
  const ctx = { self, indexedDB, URL, encodeURIComponent, fetch: (u, o) => { fetchCalls.push([u, o]); return fetchImpl(u, o); } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'admin-sw.js'), 'utf8'), ctx);
  let waiting; await listeners.push({ waitUntil: (p) => { waiting = p; } }); await waiting;
  return { shown, fetchCalls, click: async () => { let w; listeners.notificationclick({ notification: { close() {} }, waitUntil: (p) => { w = p; } }); await w; }, calls };
}

(async () => {
  const good = async () => ({ json: async () => ({ ok: true, data: { title: 'Etel Gebeya', body: '2 open dispute(s) need an answer (+1 more)' } }) });
  let w = await worker('a'.repeat(48), good);
  t(w.shown.length === 1 && /open dispute/.test(w.shown[0][1].body), 'worker shows the text the server gave');
  t(w.fetchCalls[0][0].indexOf('action=push_latest') > 0 && /ak=a{48}/.test(w.fetchCalls[0][1].body), 'worker asks with the alert key');
  t(!JSON.stringify(w.fetchCalls[0][1]).match(/X-Auth|Authorization|token/i), 'worker sends no session token');
  w = await worker('', good);
  t(w.shown.length === 1 && /Open the admin/.test(w.shown[0][1].body) && w.fetchCalls.length === 0, 'no alert key: generic text, no request');
  w = await worker('b'.repeat(48), async () => { throw new Error('offline'); });
  t(w.shown.length === 1 && /Open the admin/.test(w.shown[0][1].body), 'offline: generic text');
  w = await worker('c'.repeat(48), async () => ({ json: async () => ({ ok: false, error: 'Unknown phone' }) }));
  t(/Open the admin/.test(w.shown[0][1].body), 'server refuses: generic text');
  await w.click();
  t(w.calls[0] && w.calls[0][1] === 'https://shop.etel.et/admin.html#notifications', 'click opens admin.html#notifications');

  // ---- the card in the page
  const js = fs.readFileSync(path.join(__dirname, '..', 'admin-push.js'), 'utf8');
  const b = await chromium.launch();
  async function page(support, perm) {
    const pg = await b.newPage();
    await pg.route('https://shop.etel.et/**', (r) => r.fulfill({ contentType: 'text/html', body: '<body><div id="app" style="display:flex"><div id="panel-notifications"><div id="notif-root"></div></div></div></body>' }));
    await pg.goto('https://shop.etel.et/admin.html');
    await pg.evaluate(([support, perm]) => {
      window.log = []; window.sub = null;
      window.api = async (a, p) => { log.push([a, JSON.stringify(p || {})]); if (a === 'push_key') return { ok: true, data: { key: 'BAAA' } }; if (a === 'push_subscribe') return { ok: true, data: { ak: 'f'.repeat(48) } }; if (a === 'push_test') return { ok: true, data: { reached: 1 } }; return { ok: true, data: { removed: 1 } }; };
      window.loadNotifPanel = () => {};
      if (support) {
        const reg = { pushManager: { getSubscription: async () => sub, subscribe: async (o) => { log.push(['subscribe', o.userVisibleOnly]); sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/XYZ', unsubscribe: async () => { sub = null; return true; } }; return sub; } } };
        Object.defineProperty(navigator, 'serviceWorker', { value: { getRegistration: async () => reg, register: async (u) => { log.push(['register', u]); return reg; }, ready: Promise.resolve(reg) }, configurable: true });
        window.PushManager = function () {};
        window.Notification = { permission: perm, requestPermission: async () => { Notification.permission = perm === 'denied' ? 'denied' : 'granted'; return Notification.permission; } };
      } else { Object.defineProperty(navigator, 'serviceWorker', { value: undefined, configurable: true }); delete window.PushManager; }
    }, [support, perm]);
    await pg.addScriptTag({ content: js });
    return pg;
  }
  let pg = await page(false, 'default'); await pg.evaluate(() => egPushCard());
  t(/cannot get phone alerts/.test(await pg.textContent('#eg-push-box')), 'no support: honest message');
  pg = await page(true, 'denied'); await pg.evaluate(() => egPushCard());
  t(/blocked/.test(await pg.textContent('#eg-push-box')), 'blocked: tells how to allow');
  pg = await page(true, 'default'); await pg.evaluate(() => egPushCard()); await pg.waitForSelector('#ph-on');
  await pg.click('#ph-on'); await pg.waitForSelector('#ph-test');
  const log = await pg.evaluate(() => log.map(x => x[0]));
  t(JSON.stringify(log) === JSON.stringify(['push_key', 'register', 'subscribe', 'push_subscribe']), 'turn on: key, register worker, subscribe, tell server: ' + log);
  t(await pg.evaluate(() => log.find(x => x[0] === 'register')[1]) === 'admin-sw.js', 'registers admin-sw.js');
  t(/Phone alerts are on/.test(await pg.textContent('#eg-push-box')), 'shows ON');
  const ak = await pg.evaluate(() => new Promise(r => { const q = indexedDB.open('eg-push', 1); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('ak'); g.onsuccess = () => r(g.result); }; }));
  t(ak === 'f'.repeat(48), 'alert key kept in IndexedDB for the worker');
  t(!(await pg.evaluate(() => JSON.stringify(localStorage))).includes('f'.repeat(48)), 'alert key not in localStorage');
  await pg.click('#ph-test'); await pg.waitForFunction(() => /Test alert sent/.test(document.getElementById('eg-push-box').textContent));
  t(await pg.evaluate(() => log.some(x => x[0] === 'push_test')), 'test button asks the server');
  await pg.click('#ph-off'); await pg.waitForSelector('#ph-on');
  t(await pg.evaluate(() => log.some(x => x[0] === 'push_unsubscribe')), 'turn off tells the server');
  const ak2 = await pg.evaluate(() => new Promise(r => { const q = indexedDB.open('eg-push', 1); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('ak'); g.onsuccess = () => r(g.result); }; }));
  t(ak2 === undefined, 'turn off forgets the alert key');
  await b.close();
  console.log('passed ' + P + ', failed ' + F); process.exit(F ? 1 : 0);
})();
