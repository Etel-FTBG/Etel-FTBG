// EtelTrack alarms test: engine start/stop, and a vehicle that does not come back to its area.
// Run:  node EtelTrack/tests/api_alarms_test.js   (MySQL: the same TRK_DB_* settings as api_test.js, EMPTY database)
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trka-'));
const PORT = 8260, BASE = 'http://127.0.0.1:' + PORT, KEY = 'test-setup-key-123456';
let fails = 0, passes = 0;
function check(name, cond, extra) {
  if (cond) { passes++; console.log('  ok   ' + name); }
  else { fails++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 300) : '')); }
}
const env = Object.assign({}, process.env, { TRK_DRIVER: process.env.TRK_DRIVER || 'sqlite', TRK_SQLITE: path.join(dir, 't.sqlite'), TRK_SETUP_KEY: KEY });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const now = () => Math.floor(Date.now() / 1000);
const api = async (a, d, t) => { const x = await fetch(BASE + '/api/boot.php?action=' + a, { method: 'POST', headers: t ? { 'X-Track-Token': t } : {}, body: JSON.stringify(d || {}) }); const j = await x.json(); j._status = x.status; return j; };
const sql = (s, args) => JSON.parse(execFileSync('php', ['-r', 'require "' + path.join(root, 'api', 'lib', 'core.php') + '"; $a = json_decode($argv[1], true); $st = q($a[0], $a[1]); echo json_encode(stripos($a[0], "SELECT") === 0 ? $st->fetchAll() : 1);', JSON.stringify([s, args || []])], { env: env }).toString());
const cron = () => execFileSync('php', [path.join(root, 'api', 'cron.php')], { env: env }).toString();

(async () => {
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: env, stdio: 'ignore' });
  try {
    for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
    await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'long-password-1' })).data.token;
    const agA = (await api('agency_save', { name: 'Unit A' }, T)).data.id, agB = (await api('agency_save', { name: 'Unit B' }, T)).data.id;
    const user = async (email, role, ag) => { await api('user_save', { name: email, email: email, role: role, agency_id: ag, password: 'agency-pass-123' }, T); return (await api('login', { email: email, password: 'agency-pass-123' })).data.token; };
    const O = await user('o@x.et', 'officer', agA), AA = await user('aa@x.et', 'admin', agA), BA = await user('ba@x.et', 'admin', agB);
    const mk = async (plate) => (await api('vehicle_save', { plate: plate, agency_id: agA }, T)).data;
    const dev = async (v, lat, extra) => { await fetch(BASE + '/api/device.php?id=' + v.device_code + '&key=' + v.device_key + '&lat=' + lat + '&lng=38.47&spd=20' + (extra === undefined ? '&ign=1' : extra)); await sleep(1100); };
    const alerts = async (v, type) => (await api('alerts_list', { status: 'all', vehicle_id: v.id, type: type }, T)).data.alerts;
    const back = (v, min) => sql('UPDATE trk_gf_state SET out_since = ? WHERE vehicle_id = ?', [now() - min * 60, v.id]);
    const loud = async (t) => ((await api('fleet_live', {}, t || T)).data.emergencies || []);

    console.log('A vehicle that does not come back');
    let r = await api('geo_save', { name: 'Work area', shape: 'circle', data: { lat: 7.0, lng: 38.47, r: 500 }, rule: 'exit', escalate_min: 5, agency_id: agA }, T);
    const zid = r.data.id;
    let z = (await api('geo_list', {}, T)).data.zones.find(x => x.id === zid);
    check('the zone keeps "warn again after 5 minutes"', z && z.escalate_min === 5, z);
    await api('geo_save', { id: zid, name: 'Work area', shape: 'circle', data: { lat: 7.0, lng: 38.47, r: 500 }, rule: 'exit', agency_id: agA }, T);
    check('saving without it keeps it', (await api('geo_list', {}, T)).data.zones.find(x => x.id === zid).escalate_min === 5);
    const a = await mk('AAA-1');
    await dev(a, 7.000); await dev(a, 7.020);
    check('leaving gives the first warning', (await alerts(a, 'geo_exit')).length === 1 && (await alerts(a, 'breach')).length === 0);
    cron();
    check('not yet: no second warning before 5 minutes', (await alerts(a, 'breach')).length === 0);
    back(a, 6); cron(); cron();
    let b = await alerts(a, 'breach');
    check('after 5 minutes: one second warning', b.length === 1 && b[0].severity === 'warning' && /second warning/.test(b[0].message), b);
    check('which is not yet the loud alarm', (await loud()).length === 0);
    back(a, 11); cron(); cron();
    b = await alerts(a, 'breach');
    check('after 10 minutes: the loud alarm, once', b.filter(x => x.severity === 'critical').length === 1, b);
    let l = await loud(O);
    check('it is on the alarm screen of that agency', l.length === 1 && l[0].type === 'breach' && l[0].plate === 'AAA-1', l);
    check('another agency does not see it', (await loud(BA)).length === 0);
    await api('alert_ack', {}, T);
    check('"mark all as seen" does not close it', (await loud()).length === 1);
    r = await api('alert_ack', { id: l[0] && l[0].id }, O);
    check('an officer takes it', r.data && r.data.mine === true, r);

    console.log('It comes back');
    const c = await mk('CCC-1');
    await dev(c, 7.000); await dev(c, 7.020); back(c, 11); cron(); back(c, 11); cron();
    check('(the loud alarm is on)', (await loud()).filter(x => x.plate === 'CCC-1').length === 1, await loud());
    await dev(c, 7.001);
    check('back in the area: the alarm stops by itself and it is noted', (await loud()).filter(x => x.plate === 'CCC-1').length === 0 && (await alerts(c, 'breach_back')).length === 1, await alerts(c, 'breach_back'));
    back(c, 30); cron();
    check('no more warnings after that', (await alerts(c, 'breach')).length === 2);
    await api('geo_save', { id: zid, name: 'Work area', shape: 'circle', data: { lat: 7.0, lng: 38.47, r: 500 }, rule: 'exit', escalate_min: 0, agency_id: agA }, T);
    const e = await mk('EEE-1');
    await dev(e, 7.000); await dev(e, 7.020); back(e, 60); cron();
    check('a zone without it works as before: one warning only', (await alerts(e, 'geo_exit')).length === 1 && (await alerts(e, 'breach')).length === 0);

    console.log('Engine start and stop');
    const g = await mk('GGG-1');
    await dev(g, 7.0, '&ign=0'); await dev(g, 7.0, '&ign=1');
    check('off unless switched on', (await alerts(g, 'engine_on')).length === 0);
    r = await api('vehicle_alarm_save', { id: g.id, engine_alarm: 1 }, AA);
    check('an agency admin switches it on', r.success, r);
    await dev(g, 7.0, '&ign=0'); await dev(g, 7.0, '&ign=1');
    check('engine stopped and engine started', (await alerts(g, 'engine_off')).length === 1 && (await alerts(g, 'engine_on')).length === 1);
    const h = await mk('HHH-1'); await api('vehicle_alarm_save', { id: h.id, engine_alarm: 1 }, T);
    await dev(h, 7.0, '&spd=30'.replace('&spd=30', '')); await dev(h, 7.0, '');
    check('a tracker without the engine wire raises no engine alarm (no guessing)', (await alerts(h, 'engine_on')).length === 0 && (await alerts(h, 'engine_off')).length === 0);
    const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Addis_Ababa', hour: '2-digit', hour12: false }).format(new Date())) % 24;
    await api('vehicle_alarm_save', { id: g.id, engine_alarm: 2, engine_from: (hour + 2) % 24, engine_to: (hour + 4) % 24 }, T);
    await dev(g, 7.0, '&ign=0');
    check('outside the chosen hours: nothing', (await alerts(g, 'engine_off')).length === 1);
    await api('vehicle_alarm_save', { id: g.id, engine_alarm: 2, engine_from: (hour + 23) % 24, engine_to: (hour + 2) % 24 }, T);
    await sleep(61000);
    await dev(g, 7.0, '&ign=1');
    check('inside the chosen hours (also over midnight): it rings', (await alerts(g, 'engine_on')).length === 2);
    r = await api('vehicle_alarm_save', { id: g.id, engine_alarm: 0 }, BA);
    check('another agency cannot change it (404)', r._status === 404, r);
    r = await api('vehicle_alarm_save', { id: g.id, engine_alarm: 0 }, O);
    check('an officer cannot change it (403)', r._status === 403, r);
    const p = (await api('vehicle_profile', { id: g.id }, T)).data.vehicle;
    check('the vehicle page shows the setting', p.engine_alarm === 2, p.engine_alarm);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  srv.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
