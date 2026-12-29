// EtelTrack late alert test: an alert that arrives late still reaches the open page, and a tracker with a wrong clock.
// Starts its own PHP server with a throw-away SQLite file.   Run:  node EtelTrack/tests/api_late_alert_test.js
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trklate-'));
const PORT = 8156, BASE = 'http://127.0.0.1:' + PORT, KEY = 'test-setup-key-123456';
let fails = 0, passes = 0;
function check(name, cond, extra) {
  if (cond) { passes++; console.log('  ok   ' + name); }
  else { fails++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 400) : '')); }
}
const env = Object.assign({}, process.env, { TRK_DRIVER: 'sqlite', TRK_SQLITE: path.join(dir, 't.sqlite'), TRK_SETUP_KEY: KEY, TRK_MAIL_FILE: path.join(dir, 'mail.jsonl') });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const now = () => Math.floor(Date.now() / 1000);
async function api(action, data, token) {
  const r = await fetch(BASE + '/api/boot.php?action=' + action, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { 'X-Track-Token': token } : {}), body: JSON.stringify(data || {}) });
  return r.json();
}
const dev = async (q) => { const r = await fetch(BASE + '/api/device.php?' + q); return { status: r.status, text: await r.text() }; };

(async () => {
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: env, stdio: 'ignore' });
  try {
    for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
    await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'long-password-1' })).data.token;
    const mk = async (plate, extra) => { const x = await api('vehicle_save', Object.assign({ plate: plate, speed_limit: 60 }, extra || {}), T); return { id: x.data.id, q: 'id=' + x.data.device_code + '&key=' + x.data.device_key + '&' }; };
    const alerts = async (v) => (await api('alerts_list', { status: 'all', vehicle_id: v.id, type: 'sos' }, T)).data.alerts;
    const speeding = async (n) => { for (let i = 0; i < n; i++) { const v = await mk('FAST-' + Math.random().toString(36).slice(2, 7)); await dev(v.q + 'lat=7.06&lng=38.47&spd=120&ign=1'); } };

    console.log('New alerts since the last one seen');
    const a = await mk('LATE-1');
    await speeding(6);
    const seen = (await api('fleet_live', {}, T)).data.latest_alert_id;
    await dev(a.q + 'lat=7.0601&lng=38.4701&sos=1&ts=' + (now() - 600));
    let l = (await api('alerts_list', { status: 'open', since_id: seen, limit: 5 }, T)).data.alerts;
    check('only alerts newer than the last one seen', l.length === 1 && l[0].type === 'sos' && l[0].id > seen, l);
    await speeding(6);
    l = (await api('alerts_list', { status: 'open', since_id: seen, limit: 5 }, T)).data.alerts;
    check('an emergency comes first, also with many newer alerts', l.length === 5 && l[0].type === 'sos', l.map(x => x.type));
    l = (await api('alerts_list', { status: 'open', limit: 5 }, T)).data.alerts;
    check('without since_id the list is by time, as before', l.length === 5 && l.every((x, i) => !i || x.ts <= l[i - 1].ts) && l[0].type === 'speed', l.map(x => x.type));
    const ag = await api('agency_save', { name: 'Agency B' }, T);
    const u = await api('user_save', { name: 'B', email: 'b@x.et', password: 'long-password-2', role: 'viewer', agency_id: ag.data && ag.data.id }, T);
    const TB = (await api('login', { email: 'b@x.et', password: 'long-password-2' })).data;
    const lb = TB && (await api('alerts_list', { status: 'open', since_id: 0, limit: 50 }, TB.token)).data;
    check('another agency gets none of them', lb && lb.alerts.length === 0, [ag, u, lb]);

    console.log('Tracker with a wrong clock');
    const w = await mk('CLOCK-1');
    const old = 1000000000;
    const d = await dev(w.q + 'lat=7.0600&lng=38.4700&sos=1&ts=' + old);
    let s = await alerts(w);
    check('saved with the server time', d.status === 200 && s.length === 1 && Math.abs(s[0].ts - now()) < 10, s);
    check('says that the tracker clock looks wrong', s.length === 1 && /tracker clock looks wrong/.test(s[0].message) && !/arrived late/.test(s[0].message), s);
    await dev(w.q + 'lat=7.0600&lng=38.4700&sos=1&ts=' + old);
    check('the same press sent again: still one alert', (await alerts(w)).length === 1);
    require('child_process').execFileSync('php', ['-r', 'require "' + path.join(root, 'api/lib/core.php') + '"; q("UPDATE trk_alerts SET ts = ts - 400 WHERE type = \'sos\' AND ts > 1500000000");'], { env: env });
    await dev(w.q + 'lat=7.0600&lng=38.4700&sos=1&ts=' + old);
    check('a press later with the same wrong time is a new alert', (await alerts(w)).length === 2, await alerts(w));
    const n = await mk('CLOCK-2');
    await dev(n.q + 'lat=7.0500&lng=38.4600&spd=0&ts=' + (now() - 60));
    await dev(n.q + 'lat=0&lng=0&sos=1&ts=' + old);
    s = await alerts(n);
    check('no GPS and a wrong clock: the last GPS place is used', s.length === 1 && Math.abs(s[0].lat - 7.05) < 1e-6 && /last GPS place/.test(s[0].message), s);
    const k = await mk('LATE-2');
    await dev(k.q + 'lat=7.0600&lng=38.4700&sos=1&ts=' + (now() - 7200));
    s = await alerts(k);
    check('a normal late press keeps its own time', s.length === 1 && Math.abs(s[0].ts - (now() - 7200)) < 10 && /arrived late/.test(s[0].message), s);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  srv.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
