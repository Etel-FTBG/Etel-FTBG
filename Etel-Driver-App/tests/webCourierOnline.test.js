// Run: node tests/webCourierOnline.test.js (needs `npm ci`). The web Courier tells the app when the courier is online, so location goes on with the screen off.
const vm = require('vm'); const fs = require('fs'); const path = require('path');
const { load, checker, root } = require('./helpers/loadTs');
const t = checker();
const W = load('src/hub/webBridge.ts');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function page(reply) {
  const msgs = [];
  const win = { addEventListener() {}, fetch: async () => new Response(JSON.stringify(reply.now)) };
  win.ReactNativeWebView = { postMessage: (s) => msgs.push(JSON.parse(s)) };
  vm.runInNewContext(W.BRIDGE_JS, { window: win, navigator: {}, localStorage: { getItem: () => 'tk' }, Response, Promise, Date, setTimeout, clearTimeout, JSON, Number, String });
  return { msgs, call: async (action) => { const r = await (await win.fetch('/delivery/api/boot.php?action=' + action, { headers: {} })).json(); await wait(5); return r; }, said: () => msgs.filter((m) => m.type === 'courier').map((m) => m.on).join() };
}
(async () => {
  const reply = { now: { success: true } }; let p = page(reply);
  const r = await p.call('courier_go_online'); t.ok('Go online is told to the app, and the page still gets its answer', p.said() === 'true' && r.success === true, p.said());
  await p.call('courier_go_offline'); t.ok('Go offline is told', p.said() === 'true,false', p.said());
  reply.now = { success: false }; await p.call('courier_go_online'); t.ok('a refused Go online is not', p.said() === 'true,false', p.said());
  for (const [status, want] of [['online', 'true'], ['busy', 'true'], ['offline', 'false']]) {
    p = page({ now: { success: true, data: { status } } }); await p.call('courier_get_profile'); t.ok('opening the page as a courier who is ' + status, p.said() === want, p.said());
  }
  p = page({ now: { success: true, data: {} } }); await p.call('courier_get_profile'); t.ok('no status, nothing said', p.said() === '');
  const host = fs.readFileSync(path.join(root, 'src/components/WebHost.tsx'), 'utf8');
  t.ok('the app starts or stops courier location from it, only when it changes', /appKey === 'courier' && msg\.type === 'courier'/.test(host) && /msg\.on !== getCompanyState\(\)\.online\.delivery/.test(host) && /followCompany\('delivery', !!msg\.on\)/.test(host));
  t.end();
})();
