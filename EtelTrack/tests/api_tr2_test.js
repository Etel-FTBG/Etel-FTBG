// EtelTrack TR2 test: what the Live map needs from the server. Starts its own PHP server.
// Run:  node EtelTrack/tests/api_tr2_test.js   (MySQL: the same TRK_DB_* settings as api_test.js, EMPTY database)
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trk2-'));
const PORT = 8200, BASE = 'http://127.0.0.1:' + PORT, KEY = 'test-setup-key-123456';
let fails = 0, passes = 0;
function check(name, cond, extra) {
  if (cond) { passes++; console.log('  ok   ' + name); }
  else { fails++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 300) : '')); }
}
const env = Object.assign({}, process.env, { TRK_DRIVER: process.env.TRK_DRIVER || 'sqlite', TRK_SQLITE: path.join(dir, 't.sqlite'), TRK_SETUP_KEY: KEY });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const now = () => Math.floor(Date.now() / 1000);
const api = async (a, d, t) => { const x = await fetch(BASE + '/api/boot.php?action=' + a, { method: 'POST', headers: t ? { 'X-Track-Token': t } : {}, body: JSON.stringify(d || {}) }); const j = await x.json(); j._status = x.status; return j; };
const sql = (s, args) => execFileSync('php', ['-r', 'require "' + path.join(root, 'api', 'lib', 'core.php') + '"; $a = json_decode($argv[1], true); q($a[0], $a[1]);', JSON.stringify([s, args || []])], { env: env }).toString();

(async () => {
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: env, stdio: 'ignore' });
  try {
    for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
    await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'long-password-1' })).data.token;
    const agA = (await api('agency_save', { name: 'Health Unit' }, T)).data.id;
    const agB = (await api('agency_save', { name: 'Other Unit' }, T)).data.id;
    const x = (await api('vehicle_save', { plate: 'AMB-1', label: 'Ambulance 01', vtype: 'ambulance', agency_id: agA }, T)).data;
    const dev = async (ago, spd, ign, extra) => { await fetch(BASE + '/api/device.php?id=' + x.device_code + '&key=' + x.device_key + '&lat=7.06&lng=38.47&spd=' + spd + '&ign=' + ign + '&ts=' + (now() - ago) + (extra || '')); await sleep(1100); };
    const veh = async (t) => (await api('fleet_live', {}, t || T)).data.vehicles.find(v => v.id === x.id);

    console.log('Since when');
    await dev(200, 30, 1);
    let v = await veh();
    check('moving: no "since"; the agency name is there; no emergency', v.since === 0 && v.agency === 'Health Unit' && v.sos === 0, v);
    const stop = now() - 150;
    await fetch(BASE + '/api/device.php?id=' + x.device_code + '&key=' + x.device_key + '&lat=7.06&lng=38.47&spd=0&ign=1&ts=' + stop); await sleep(1100);
    v = await veh();
    check('stopped with engine on: since the first stopped point', v.status === 'idle' && v.since === stop, v);
    await dev(100, 0, 1);
    check('a later point does not move "since"', (await veh()).since === stop);
    const off = now() - 40;
    await fetch(BASE + '/api/device.php?id=' + x.device_code + '&key=' + x.device_key + '&lat=7.06&lng=38.47&spd=0&ign=0&ts=' + off); await sleep(1100);
    v = await veh();
    check('engine off: parked, since that point', v.status === 'parked' && v.since === off, v);
    await dev(10, 25, 1);
    check('moving again: "since" cleared', (await veh()).since === 0);
    sql('UPDATE trk_vehicles SET last_ts = ?, state_ts = ?, last_ign = 0 WHERE id = ?', [now() - 5000, now() - 9000, x.id]);
    const back = now() - 3;
    await fetch(BASE + '/api/device.php?id=' + x.device_code + '&key=' + x.device_key + '&lat=7.06&lng=38.47&spd=0&ign=0&ts=' + back); await sleep(1100);
    check('after a silence the old time is not carried over', (await veh()).since === back);

    console.log('Emergency mark');
    await dev(1, 0, 0, '&sos=1');
    v = await veh();
    check('an open emergency is marked on the vehicle', v.sos === 1, v);
    const al = (await api('alerts_list', { status: 'open', vehicle_id: x.id, type: 'sos' }, T)).data.alerts[0];
    await api('alert_ack', { id: al.id }, T);
    check('handled: the mark goes away', (await veh()).sos === 0);

    console.log('The vehicle card');
    const drv = (await api('driver_save', { name: 'Sample Driver', phone: '+251900000001', agency_id: agA, license_expiry: now() + 400 * 86400 }, T));
    check('(a driver is made)', drv.success, drv);
    await api('driver_save', { id: drv.data.id, name: 'Sample Driver', phone: '+251900000001', agency_id: agA, license_expiry: now() + 400 * 86400, vehicle_id: x.id }, T);
    let r = await api('vehicle_get', { id: x.id }, T);
    check('card: licence state, no papers recorded = "none", today\'s trips counted', r.data.driver && r.data.driver.license === 'ok' && r.data.papers === 'none' && typeof r.data.today.trips === 'number', r.data && [r.data.driver, r.data.papers, r.data.today]);
    await api('doc_save', { owner_type: 'vehicle', owner_id: x.id, doc_type: 'insurance', expiry: now() - 86400 }, T);
    r = await api('vehicle_get', { id: x.id }, T);
    check('card: an ended paper is shown as ended', r.data.papers === 'expired', r.data.papers);
    await api('user_save', { name: 'Other', email: 'b@x.et', role: 'viewer', agency_id: agB, password: 'other-pass-123' }, T);
    const BT = (await api('login', { email: 'b@x.et', password: 'other-pass-123' })).data.token;
    r = await api('vehicle_get', { id: x.id }, BT);
    check('another agency gets nothing (404, and not in its list)', r._status === 404 && !(await veh(BT)), r);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  srv.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
