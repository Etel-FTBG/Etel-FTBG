// Runs the REAL tracker sketch (device/etel_track_tracker.ino) on this computer with a fake modem, a fake GPS and a fake clock,
// talking to the REAL server code. It checks: points arrive once, in order, with the right time; points saved while the
// mobile network was down arrive later in one batch; a wrong key is reported and nothing is lost.
// NOT a test of real hardware, of the GPS parsing, of the SIM800L or of the antenna. Needs g++ and php.
//   node EtelTrack/tools/sketch_check/run.js
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const root = path.join(__dirname, '..', '..');
const PORT = 8120, BASE = 'http://127.0.0.1:' + PORT, KEY = 'sketch-setup-key-123456';
let fails = 0, passes = 0;
function check(n, c, x) { if (c) { passes++; console.log('  ok   ' + n); } else { fails++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); } }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function startServer() {
  const dbFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'trk-sk-')), 's.sqlite');
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: Object.assign({}, process.env, { TRK_DRIVER: 'sqlite', TRK_SQLITE: dbFile, TRK_SETUP_KEY: KEY }), stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
  const api = async (action, data, token) => (await (await fetch(BASE + '/api/boot.php?action=' + action, { method: 'POST', headers: token ? { 'X-Track-Token': token } : {}, body: JSON.stringify(data || {}) })).json());
  await api('setup', { key: KEY, name: 'Admin', email: 'a@x.et', password: 'a-long-password-1' });
  const T = (await api('login', { email: 'a@x.et', password: 'a-long-password-1' })).data.token;
  const v = await api('vehicle_save', { plate: 'BENCH-1', speed_limit: 80 }, T);
  return { srv, api, T, vid: v.data.id, code: v.data.device_code, key: v.data.device_key };
}
function build(out, code, key, extra) {
  execFileSync('g++', ['-std=c++17', ...(extra || []), '-x', 'c++', '-I', path.join(__dirname, 'stubs'), '-DHOST="127.0.0.1"', '-DTEST_HOST_PORT=' + PORT, '-DDEVICE_ID="' + code + '"', '-DDEVICE_KEY="' + key + '"',
    path.join(__dirname, 'host_main.cpp'), '-o', out], { stdio: 'inherit' });
}
function runSketch(exe, args) { return execFileSync(exe, args.map(String), { env: { TZ: 'UTC' } }).toString(); }

(async () => {
  try { execFileSync('g++', ['--version'], { stdio: 'ignore' }); } catch (e) { console.log('g++ not found: skipped'); process.exit(0); }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'trk-skx-'));
  let s = await startServer();
  try {
    console.log('Sketch with the right key (network down from second 60 to 110)');
    const exe = path.join(tmp, 'good'); build(exe, s.code, s.key);
    const t0 = Math.floor(Date.now() / 1000) - 400;
    const out = runSketch(exe, [t0, 260, 60, 110]);
    check('the sketch builds and runs', /END nbuf=/.test(out), out.slice(-200));
    const end = out.match(/END nbuf=(\d+) restarts=(\d+) http_calls=(\d+) http_fail=(\d+)/);
    check('nothing is left waiting in memory at the end', end && +end[1] === 0, end && end[0]);
    check('the modem was not restarted for a short outage', end && +end[2] === 1, end && end[0]);
    check('the waiting points went out together: fewer requests (8) than points (13), none failed', end && +end[3] < 13 && +end[4] === 0, end && end[0]);
    let r = await s.api('history', { id: s.vid, from: t0, to: t0 + 300 }, s.T);
    const pts = r.data.points;
    check('13 points arrived (6 of them were saved during the outage)', pts.length === 13, pts.length);
    const ts = pts.map(p => p[0]);
    check('no point before the GPS fix (second 20) and none twice', ts[0] === t0 + 20 && new Set(ts).size === ts.length, ts.slice(0, 3).map(x => x - t0));
    check('driving points are 10 seconds apart', ts.slice(0, 12).every((x, i) => i === 0 || x - ts[i - 1] === 10), ts.map(x => x - t0));
    check('the stopped car sends again only after the long parked interval', ts[12] - ts[11] >= 110, ts[12] - ts[11]);
    check('speed and position are right (40 km/h, going north)', Math.abs(pts[5][3] - 40) < 0.2 && pts[11][1] > pts[0][1] && Math.abs(pts[11][2] - 38.47) < 0.0001, pts[5]);
    r = await s.api('maint_list', { vehicle_id: s.vid }, s.T);
    check('the server odometer is about the driven distance (1.2 km)', r.data.odo_km >= 1 && r.data.odo_km <= 2, r.data.odo_km);
    r = await s.api('fleet_live', {}, s.T);
    const lv = r.data.vehicles.filter(v => v.plate === 'BENCH-1')[0];
    check('the vehicle shows as seen by the server', lv && lv.last_ts === ts[12], lv);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  s.srv.kill();
  s = await startServer();
  try {
    console.log('Sketch with a WRONG key');
    const exe = path.join(tmp, 'bad'); build(exe, s.code, 'wrongwrongwrongwrongwrong');
    const t0 = Math.floor(Date.now() / 1000) - 400;
    const out = runSketch(exe, [t0, 260, -1, -1]);
    const end = out.match(/END nbuf=(\d+) restarts=(\d+)/);
    check('the sketch tells you the code or key is wrong', /WRONG tracker code or key/.test(out));
    check('the points are kept (not lost) while the key is wrong', end && +end[1] === 13, end && end[0]);
    let r = await s.api('history', { id: s.vid, from: t0, to: t0 + 300 }, s.T);
    check('the server saved nothing', r.data.points.length === 0, r.data.points.length);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  s.srv.kill();
  s = await startServer();
  try {
    console.log('Emergency button');
    const exe = path.join(tmp, 'sos'); build(exe, s.code, s.key, ['-DPIN_SOS=12']);
    const t0 = Math.floor(Date.now() / 1000) - 400;
    runSketch(exe, [t0, 260, 0, 30, 5, 90]);
    const r = await s.api('alerts_list', { status: 'all', vehicle_id: s.vid, type: 'sos' }, s.T);
    const al = r.data.alerts.slice().sort((a, b) => a.ts - b.ts);
    check('emergency button, check 1', al.length === 2, al);
    check('emergency button, check 2', al[0] && Math.abs(al[0].ts - (t0 + 5)) <= 2 && /place not known/.test(al[0].message) && al[0].lat === 0, al[0]);
    check('emergency button, check 3', al[1] && Math.abs(al[1].ts - (t0 + 90)) <= 2 && al[1].lat > 7.05, al[1]);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  s.srv.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
