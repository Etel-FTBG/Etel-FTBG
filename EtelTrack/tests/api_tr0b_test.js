// EtelTrack TR0b test. Starts its own PHP server with a throw-away SQLite file.
// Run:  node EtelTrack/tests/api_tr0b_test.js
//       MySQL: the same TRK_DRIVER=mysql TRK_DB_* settings as api_test.js (needs an EMPTY database)
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trk0b-'));
const dbFile = path.join(dir, 't.sqlite'), mailFile = path.join(dir, 'mail.jsonl');
const PORT = 8150, BASE = 'http://127.0.0.1:' + PORT, KEY = 'test-setup-key-123456';
let fails = 0, passes = 0;
function check(name, cond, extra) {
  if (cond) { passes++; console.log('  ok   ' + name); }
  else { fails++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 400) : '')); }
}
const env = Object.assign({}, process.env, { TRK_DRIVER: process.env.TRK_DRIVER || 'sqlite', TRK_SQLITE: dbFile, TRK_SETUP_KEY: KEY, TRK_MAIL_FILE: mailFile, TRK_HOOK_LOCAL: '1' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const now = () => Math.floor(Date.now() / 1000);
async function api(action, data, token) {
  const r = await fetch(BASE + '/api/boot.php?action=' + action, {
    method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { 'X-Track-Token': token } : {}), body: JSON.stringify(data || {})
  });
  const j = await r.json(); j._status = r.status; return j;
}
async function dev(q) { const r = await fetch(BASE + '/api/device.php?' + q); return { status: r.status, text: await r.text() }; }
function php(code, arg) {
  const lib = (f) => 'require_once "' + path.join(root, 'api', 'lib', f) + '";';
  return execFileSync('php', ['-d', 'memory_limit=1G', '-r', lib('core.php') + lib('notify.php') + lib('geo.php') + lib('care.php') + code].concat(arg === undefined ? [] : [JSON.stringify(arg)]), { env: env, maxBuffer: 1 << 26 }).toString().trim();
}
const sql = (s, args) => JSON.parse(php('$a = json_decode($argv[1], true); $st = q($a[0], $a[1]); echo json_encode(stripos($a[0], "SELECT") === 0 ? $st->fetchAll() : $st->rowCount());', [s, args || []]));
const mails = () => fs.existsSync(mailFile) ? fs.readFileSync(mailFile, 'utf8').trim().split('\n').filter(Boolean).map(x => JSON.parse(x)) : [];

(async () => {
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: env, stdio: 'ignore' });
  try {
    for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
    await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'long-password-1' })).data.token;
    const mk = async (plate, extra) => {
      const x = await api('vehicle_save', Object.assign({ plate: plate, speed_limit: 60 }, extra || {}), T);
      return { id: x.data.id, code: x.data.device_code, key: x.data.device_key, plate: plate };
    };
    const q = (v, rest) => 'id=' + v.code + '&key=' + v.key + '&' + rest;
    const status = async (v) => (await api('fleet_live', {}, T)).data.vehicles.find(x => x.id === v.id);

    console.log('Long periods: nothing is cut');
    const big = await mk('BIG-1');
    const N = 61000, start = now() - 6.5 * 86400;
    // 9 seconds apart, driving north and south; two stops of 10 minutes placed across the 5000 and 40000 marks
    php('$a = json_decode($argv[1], true); $p = db(); $p->beginTransaction(); $st = $p->prepare("INSERT INTO trk_positions (vehicle_id, ts, lat, lng, speed, heading, ign, bat) VALUES (?,?,?,?,?,0,1,-1)");' +
      'for ($i = 0; $i < $a[1]; $i++) { $stop = ($i >= 4970 && $i < 5030) || ($i >= 39970 && $i < 40030); $k = $i % 2000; $lat = 7.0 + ($k < 1000 ? $k : 2000 - $k) * 0.0003; $st->execute(array($a[0], $a[2] + $i * 9, $stop ? 7.01 : $lat, 38.47, $stop ? 0 : 12)); } $p->commit();', [big.id, N, start]);
    const full = JSON.parse(php('$a = json_decode($argv[1], true); echo json_encode(trk_trip_stats(q_all("SELECT ts, lat, lng, speed FROM trk_positions WHERE vehicle_id = ? ORDER BY ts", array($a[0]))));', [big.id]));
    const fullTrips = JSON.parse(php('$a = json_decode($argv[1], true); echo json_encode(trk_trips_from_rows(q_all("SELECT ts, lat, lng, speed FROM trk_positions WHERE vehicle_id = ? ORDER BY ts", array($a[0])), time()));', [big.id]));
    let r = await api('report', { from: start - 10, to: now() }, T);
    let row = r.data && r.data.rows.find(x => x.id === big.id);
    check('report: every point, the same distance, moving time and stops as one full read', row && row.points === N && Math.abs(row.distance_km - full.distance_km) < 0.11 && row.moving_sec === full.moving_sec && row.stops === full.stops.length, [row, { km: full.distance_km, mv: full.moving_sec, s: full.stops.length }]);
    r = await api('history', { id: big.id, from: start - 10, to: now() }, T);
    check('replay: the same numbers, and the route reaches the last point', r.data && r.data.stats.points === N && r.data.stats.distance_km === full.distance_km && r.data.points.length === 2500 && r.data.points[2499][0] === start + (N - 1) * 9 && r.data.points[0][0] === start, r.data && [r.data.stats.points, r.data.stats.distance_km, r.data.points.length]);
    r = await api('vehicle_profile', { id: big.id }, T);
    const st7 = r.data && r.data.stats;
    check('vehicle page (7 days): the same distance', st7 && st7.distance_km > full.distance_km - 1, st7);
    r = await api('trips_list', { vehicle_id: big.id, days: 31 }, T);
    check('trips: the newest trip is there', r.data && r.data.trips.length > 0 && r.data.trips[0].end_ts === fullTrips[fullTrips.length - 1].end_ts, r.data && r.data.trips[0]);

    console.log('Parked without an engine wire');
    const p1 = await mk('PRK-1'), p2 = await mk('PRK-2'), p3 = await mk('PRK-3');
    const pt = (v, ago, spd, extra) => dev(q(v, 'lat=7.06&lng=38.47&spd=' + spd + '&ts=' + (now() - ago) + (extra || '')));
    await pt(p1, 100, 30); await sleep(1100); await pt(p1, 5, 0);
    let v = await status(p1);
    check('stood for less than 5 minutes: engine on, stopped', v.status === 'idle', v.status);
    await pt(p2, 400, 30); await sleep(1100); await pt(p2, 5, 0);
    v = await status(p2);
    check('not moved for 5 minutes and no engine signal: Parked', v.status === 'parked' && v.ign === 0, v.status);
    await sleep(1100); await pt(p2, 1, 30);
    check('it moves again: Moving', (await status(p2)).status === 'moving');
    await pt(p3, 400, 30, '&ign=1'); await sleep(1100); await pt(p3, 5, 0, '&ign=1');
    check('a tracker that sends the engine signal works as before', (await status(p3)).status === 'idle');

    console.log('Zones for chosen vehicle types');
    const car = await mk('ZON-C', { vtype: 'car' }), truck = await mk('ZON-T', { vtype: 'truck' });
    const data = { lat: 7.20, lng: 38.60, r: 300 };
    r = await api('geo_save', { name: 'Trucks only', shape: 'circle', data: data, rule: 'enter', vtypes: ['truck'] }, T);
    const zid = r.data.id;
    let z = (await api('geo_list', {}, T)).data.zones.find(x => x.id === zid);
    check('the zone keeps its types', z && JSON.stringify(z.vtypes) === '["truck"]', z);
    const drive = async () => {
      for (const x of [car, truck]) { await dev(q(x, 'lat=7.21&lng=38.60&spd=10&ign=1')); }
      await sleep(1100);
      for (const x of [car, truck]) { await dev(q(x, 'lat=7.20&lng=38.60&spd=10&ign=1')); }
      await sleep(1100);
    };
    await drive();
    const entered = async (x) => (await api('alerts_list', { status: 'all', vehicle_id: x.id, type: 'geo_enter' }, T)).data.alerts.length;
    check('only the truck raises an alert', await entered(truck) === 1 && await entered(car) === 0, [await entered(truck), await entered(car)]);
    r = await api('geo_save', { id: zid, name: 'Renamed', shape: 'circle', data: data, rule: 'enter' }, T);
    z = (await api('geo_list', {}, T)).data.zones.find(x => x.id === zid);
    check('saving without types keeps them', z && JSON.stringify(z.vtypes) === '["truck"]', z);
    await api('geo_save', { id: zid, name: 'All', shape: 'circle', data: data, rule: 'enter', vtypes: [] }, T);
    z = (await api('geo_list', {}, T)).data.zones.find(x => x.id === zid);
    await drive();
    check('set to all vehicles: the car raises an alert too', z && Array.isArray(z.vtypes) && z.vtypes.length === 0 && await entered(car) === 1, [z, await entered(car)]);
    r = await api('geo_save', { name: 'Bad', shape: 'circle', data: data, vtypes: ['rocket'] }, T);
    check('an unknown type is refused', !r.success, r);
    const ag = (await api('agency_save', { name: 'Unit A' }, T)).data.id;
    await api('user_save', { name: 'Agency Officer', email: 'ao@x.et', role: 'officer', agency_id: ag, password: 'agency-pass-123' }, T);
    await api('user_save', { name: 'Agency Admin', email: 'aa@x.et', role: 'admin', agency_id: ag, password: 'agency-pass-123' }, T);
    const OT = (await api('login', { email: 'ao@x.et', password: 'agency-pass-123' })).data.token;
    const AT = (await api('login', { email: 'aa@x.et', password: 'agency-pass-123' })).data.token;
    r = await api('geo_save', { id: zid, name: 'x', shape: 'circle', data: data, vtypes: ['car'] }, OT);
    check('another agency cannot change the types (404)', r._status === 404, r);

    console.log('Demo fleet battery');
    await api('demo_start', {}, T);
    sql('UPDATE trk_vehicles SET created = ?, last_ts = ?, bat_alert_ts = 0 WHERE is_demo = 1', [now() - 40 * 3600, now() - 60]);
    const bats = () => sql("SELECT COUNT(*) AS n FROM trk_alerts a JOIN trk_vehicles v ON v.id = a.vehicle_id WHERE v.is_demo = 1 AND a.type = 'battery'")[0].n;
    const before = Number(bats());
    const live = (await api('fleet_live', {}, T)).data.vehicles.filter(x => x.is_demo);
    check('after 40 hours the demo batteries are recharged and raise no alerts', live.length === 12 && live.every(x => x.bat > 15) && Number(bats()) === before, [live.map(x => x.bat), before, bats()]);
    await api('demo_stop', {}, T);

    console.log('Security case A');
    await api('user_save', { name: 'Viewer', email: 'v@x.et', role: 'viewer', agency_id: ag, password: 'viewer-pass-123' }, T);
    const VT = (await api('login', { email: 'v@x.et', password: 'viewer-pass-123' })).data.token;
    for (let i = 0; i < 8; i++) { await api('password_change', { old: 'guess-' + i, new: 'another-pass-123' }, VT); }
    r = await api('password_change', { old: 'viewer-pass-123', new: 'another-pass-123' }, VT);
    check('case A1', r._status === 429 && !r.success, r);
    r = await api('password_change', { old: 'agency-pass-123', new: 'agency-pass-456' }, AT);
    check('case A2 (another person is not affected)', r.success, r);
    sql('DELETE FROM trk_attempts');
    r = await api('password_change', { old: 'viewer-pass-123', new: 'another-pass-123' }, VT);
    check('case A3 (works again later)', r.success, r);

    console.log('Security case B');
    const sh = await mk('SHR-1');
    await dev(q(sh, 'lat=7.0100&lng=38.47&spd=20&ign=1&ts=' + (now() - 1800)));
    await sleep(1100);
    await dev(q(sh, 'lat=7.0200&lng=38.47&spd=20&ign=1&ts=' + (now() - 900)));
    r = await api('share_create', { vehicle_id: sh.id, hours: 2 }, T);
    const tok = r.data.token;
    await sleep(1100);
    await dev(q(sh, 'lat=7.0300&lng=38.47&spd=20&ign=1'));
    const share = await (await fetch(BASE + '/api/share.php?t=' + tok)).json();
    check('case B1', share.success && share.data.trail.length === 1 && Math.abs(share.data.trail[0][0] - 7.03) < 1e-6 && Math.abs(share.data.lat - 7.03) < 1e-6, share.data);

    console.log('Setup page warning');
    r = await api('fleet_live', {}, T);
    check('a national admin is told that setup.html is still there', r.data.setup_file === 1, r.data.setup_file);
    r = await api('fleet_live', {}, AT);
    check('an agency admin is not', !r.data.setup_file, r.data.setup_file);
    r = await api('fleet_live', {}, VT);
    check('a viewer is not', !r.data.setup_file, r.data.setup_file);

    console.log('Alert queue E');
    sql('DELETE FROM trk_outbox');
    const uid = sql("SELECT id FROM trk_users WHERE email = 'admin@x.et'")[0].id;
    const row2 = (body, sev, tries, ts, claim, channel, dest) => sql('INSERT INTO trk_outbox (user_id, channel, dest, subject, body, ts, tries, sev, claim_ts) VALUES (?,?,?,?,?,?,?,?,?)',
      [uid, channel || 'email', dest || 'admin@x.et', body, body, ts || now(), tries, sev, claim || 0]);
    const get = (body) => sql('SELECT * FROM trk_outbox WHERE body = ?', [body])[0];
    fs.rmSync(mailFile, { force: true });
    row2('em-3', 3, 3); row2('warn-3', 1, 3); row2('em-old', 3, 3, now() - 2 * 86400);
    php('trk_outbox_run(10, 0);');
    let got = mails().map(x => x.subject).sort().join(',');
    check('queue E1', got === 'em-3', got);
    sql('DELETE FROM trk_outbox');
    const hk = String((await api('hook_save', { name: 'Down', url: 'http://127.0.0.1:1/down' }, T)).data.id);
    row2('em-down', 3, 0, now(), 0, 'webhook', hk);
    for (let i = 0; i < 3; i++) { php('trk_outbox_run(10, 0);'); }
    let m = get('em-down');
    check('queue E2', Number(m.tries) === 3 && Number(m.sent_ts) === 0, m);
    php('trk_outbox_run(10, 0);');
    check('queue E3', Number(get('em-down').tries) === 3, get('em-down'));
    sql('UPDATE trk_outbox SET claim_ts = ? WHERE body = ?', [now() - 301, 'em-down']);
    php('trk_outbox_run(10, 0);');
    check('queue E4', Number(get('em-down').tries) === 4, get('em-down'));
    sql('DELETE FROM trk_outbox'); fs.rmSync(mailFile, { force: true });
    row2('em-retrying', 3, 9, now() - 3600); row2('em-new', 3, 0);
    php('trk_outbox_run(1, 0);');
    check('queue E5', mails().length === 1 && mails()[0].subject === 'em-new', mails().map(x => x.subject));
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  srv.kill();
  if (env.TRK_DRIVER === 'mysql') { fs.rmSync(path.join(root, 'api', 'data', 'backups'), { recursive: true, force: true }); }
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
