// EtelTrack TR4 test: a day as trips. Starts its own PHP server.
// Run:  node EtelTrack/tests/api_tr4_test.js   (MySQL: the same TRK_DB_* settings as api_test.js, EMPTY database)
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trk4-'));
const PORT = 8240, BASE = 'http://127.0.0.1:' + PORT, KEY = 'test-setup-key-123456';
let fails = 0, passes = 0;
function check(name, cond, extra) {
  if (cond) { passes++; console.log('  ok   ' + name); }
  else { fails++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 300) : '')); }
}
const env = Object.assign({}, process.env, { TRK_DRIVER: process.env.TRK_DRIVER || 'sqlite', TRK_SQLITE: path.join(dir, 't.sqlite'), TRK_SETUP_KEY: KEY });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const now = () => Math.floor(Date.now() / 1000);
const api = async (a, d, t) => { const x = await fetch(BASE + '/api/boot.php?action=' + a, { method: 'POST', headers: t ? { 'X-Track-Token': t } : {}, body: JSON.stringify(d || {}) }); const j = await x.json(); j._status = x.status; return j; };

(async () => {
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: env, stdio: 'ignore' });
  try {
    for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
    await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'long-password-1' })).data.token;
    const agA = (await api('agency_save', { name: 'Health Unit' }, T)).data.id, agB = (await api('agency_save', { name: 'Other Unit' }, T)).data.id;
    const v = (await api('vehicle_save', { plate: 'AMB-1', agency_id: agA }, T)).data;
    // zones: one of the agency at the start of the day, one of ANOTHER agency at the far end
    await api('geo_save', { name: 'Health Bureau', shape: 'circle', data: { lat: 7.0000, lng: 38.47, r: 200 }, rule: 'both', agency_id: agA }, T);
    await api('geo_save', { name: 'Secret depot', shape: 'circle', data: { lat: 7.0540, lng: 38.47, r: 200 }, rule: 'both', agency_id: agB }, T);
    await api('geo_save', { name: 'Referral Hospital', shape: 'circle', data: { lat: 7.0270, lng: 38.47, r: 200 }, rule: 'both' }, T);
    // Trip 1: from the Bureau to the Hospital (with a 3 minute stop on the way), a 6 minute stop, trip 2: on to the far end
    const start = now() - 6 * 3600, pts = [];
    let t = start, lat = 7.0;
    const drive = (steps) => { for (let i = 0; i < steps; i++) { pts.push({ ts: t, lat: +lat.toFixed(5), lng: 38.47, spd: 33 }); t += 30; lat += 0.003 / 1.2; } };
    const stop = (sec) => { for (let s = 0; s < sec; s += 30) { pts.push({ ts: t, lat: +lat.toFixed(5), lng: 38.47, spd: 0 }); t += 30; } };
    drive(5); stop(180); drive(6); pts.push({ ts: t, lat: +lat.toFixed(5), lng: 38.47, spd: 0 }); t += 30; stop(360); drive(11);
    for (let i = 0; i < pts.length; i += 40) { const r = await fetch(BASE + '/api/device.php', { method: 'POST', body: JSON.stringify({ id: v.device_code, key: v.device_key, points: pts.slice(i, i + 40) }) }); await r.text(); await sleep(1100); }

    let r = await api('history', { id: v.id, from: start - 60, to: now() }, T);
    const trips = r.data.trips || [];
    check('the history answer has the trips, oldest first', trips.length === 2 && trips[0].start_ts < trips[1].start_ts, trips.map(x => [x.start_ts - start, x.end_ts - start]));
    check('a 3 minute stop does not end a trip; a stop of 5 minutes or more does', trips.length === 2 && trips[0].end_ts - trips[0].start_ts > 400 && trips[1].start_ts - trips[0].end_ts >= 300, trips.map(x => x.dur));
    check('each trip has its distance', trips.length === 2 && trips.every(x => x.km > 0.5), trips.map(x => x.km));
    check('place names come from our own zones', trips[0] && trips[0].start_zone === 'Health Bureau' && trips[0].end_zone === 'Referral Hospital', trips[0]);
    check('no zone = no name; another agency\'s zone is never named', trips[1] && trips[1].end_zone === '' && JSON.stringify(r.data).indexOf('Secret depot') < 0, trips[1]);
    check('nothing is cut here', r.data.more_trips === false, r.data.more_trips);
    await api('user_save', { name: 'B', email: 'b@x.et', role: 'viewer', agency_id: agB, password: 'other-pass-123' }, T);
    const BT = (await api('login', { email: 'b@x.et', password: 'other-pass-123' })).data.token;
    r = await api('history', { id: v.id, from: start - 60, to: now() }, BT);
    check('another agency gets nothing (404)', r._status === 404, r);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  srv.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
