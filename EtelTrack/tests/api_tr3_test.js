// EtelTrack TR3 test: emergencies and grouped alerts. Starts its own PHP server.
// Run:  node EtelTrack/tests/api_tr3_test.js   (MySQL: the same TRK_DB_* settings as api_test.js, EMPTY database)
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trk3-'));
const PORT = 8220, BASE = 'http://127.0.0.1:' + PORT, KEY = 'test-setup-key-123456';
let fails = 0, passes = 0;
function check(name, cond, extra) {
  if (cond) { passes++; console.log('  ok   ' + name); }
  else { fails++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 300) : '')); }
}
const env = Object.assign({}, process.env, { TRK_DRIVER: process.env.TRK_DRIVER || 'sqlite', TRK_SQLITE: path.join(dir, 't.sqlite'), TRK_SETUP_KEY: KEY, PHP_CLI_SERVER_WORKERS: '4' });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const now = () => Math.floor(Date.now() / 1000);
const api = async (a, d, t) => { const x = await fetch(BASE + '/api/boot.php?action=' + a, { method: 'POST', headers: t ? { 'X-Track-Token': t } : {}, body: JSON.stringify(d || {}) }); const j = await x.json(); j._status = x.status; return j; };
const sql = (s, args) => JSON.parse(execFileSync('php', ['-r', 'require "' + path.join(root, 'api', 'lib', 'core.php') + '"; $a = json_decode($argv[1], true); $st = q($a[0], $a[1]); echo json_encode(stripos($a[0], "SELECT") === 0 ? $st->fetchAll() : 1);', JSON.stringify([s, args || []])], { env: env }).toString());

(async () => {
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: env, stdio: 'ignore' });
  try {
    for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
    await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'long-password-1' })).data.token;
    const agA = (await api('agency_save', { name: 'Health Unit' }, T)).data.id, agB = (await api('agency_save', { name: 'Other Unit' }, T)).data.id;
    const user = async (name, role, ag) => {
      await api('user_save', { name: name, email: name.toLowerCase().replace(/ /g, '.') + '@x.et', role: role, agency_id: ag, password: 'agency-pass-123' }, T);
      return (await api('login', { email: name.toLowerCase().replace(/ /g, '.') + '@x.et', password: 'agency-pass-123' })).data.token;
    };
    const O1 = await user('Officer One', 'officer', agA), O2 = await user('Officer Two', 'officer', agA), V = await user('Viewer A', 'viewer', agA), OB = await user('Officer B', 'officer', agB);
    const mk = async (plate, ag) => (await api('vehicle_save', { plate: plate, agency_id: ag, speed_limit: 60 }, T)).data;
    const a = await mk('AMB-1', agA), b = await mk('OTH-1', agB);
    const dev = async (v, rest) => { await fetch(BASE + '/api/device.php?id=' + v.device_code + '&key=' + v.device_key + rest); await sleep(1100); };
    await dev(a, '&lat=7.06&lng=38.47&spd=10&ign=1');
    await dev(a, '&lat=7.06&lng=38.47&spd=10&ign=1&sos=1');
    const em = async (t) => (await api('fleet_live', {}, t)).data;

    console.log('Emergencies');
    let d = await em(O1);
    const e = d.emergencies && d.emergencies[0];
    check('the live answer lists the open emergency with place and time', d.emergencies && d.emergencies.length === 1 && e.plate === 'AMB-1' && Math.abs(e.lat - 7.06) < 1e-6 && now() - e.ts < 60, d.emergencies);
    check('a viewer sees it too', ((await em(V)).emergencies || []).length === 1);
    check('another agency does not', Array.isArray((await em(OB)).emergencies) && (await em(OB)).emergencies.length === 0);
    let r = await api('alert_ack', { id: e && e.id }, V);
    check('a viewer cannot take it (403)', r._status === 403, r);
    r = await api('alert_ack', { id: e && e.id }, OB);
    check('another agency cannot take it (404)', r._status === 404, r);
    r = await api('alert_ack', {}, O1);
    check('"mark all as seen" leaves the emergency open', ((await em(O1)).emergencies || []).length === 1, r.data);
    const [p1, p2] = await Promise.all([api('alert_ack', { id: e && e.id }, O1), api('alert_ack', { id: e && e.id }, O2)]);
    const win = [p1, p2].filter(x => x.data && x.data.mine === true), lose = [p1, p2].filter(x => x.data && x.data.mine === false);
    check('two press at once: one wins, the other is told the winner\'s name', win.length === 1 && lose.length === 1 && /^Officer (One|Two)$/.test(win[0].data.ack_by) && lose[0].data.ack_by === win[0].data.ack_by, [p1.data, p2.data]);
    d = await em(V);
    check('then everybody sees who took it and when', d.emergencies && d.emergencies.length === 0 && d.handled && d.handled.length === 1 && d.handled[0].ack_by === (win[0] && win[0].data.ack_by) && now() - d.handled[0].ack_ts < 60, d.handled);
    check('the audit log has it once', sql("SELECT COUNT(*) AS n FROM trk_audit WHERE action = 'emergency_handle'")[0].n == 1);

    console.log('Small alerts are one line with a count');
    sql('DELETE FROM trk_alerts');
    const vid = a.id, t = now();
    const add = (v, type, sev, ts) => sql('INSERT INTO trk_alerts (vehicle_id, type, severity, message, lat, lng, ts) VALUES (?,?,?,?,7,38,?)', [v, type, sev, type + ' at ' + ts, ts]);
    add(vid, 'speed', 'warning', t - 30); add(vid, 'speed', 'warning', t - 20); add(vid, 'speed', 'warning', t - 10);
    add(vid, 'speed', 'warning', t - 3 * 86400); add(vid, 'battery', 'warning', t - 5);
    add(vid, 'fuel', 'critical', t - 50); add(vid, 'fuel', 'critical', t - 40);
    add(vid, 'sos', 'critical', t - 60); add(b.id, 'speed', 'warning', t - 1);
    const groups = async (tok, extra) => (await api('alerts_list', Object.assign({ grouped: 1, status: 'open' }, extra || {}), tok)).data.groups || [];
    let g = await groups(O1);
    const speed = g.filter(x => x.type === 'speed');
    check('3 speed alerts of one day are one line with 3; another day is its own line', speed.length === 2 && speed[0].n === 3 && speed[1].n === 1 && speed[0].message === 'speed at ' + (t - 10), speed);
    check('critical alerts and emergencies are never grouped', g.filter(x => x.type === 'fuel' && x.n === 1).length === 2 && g.filter(x => x.type === 'sos' && x.n === 1).length === 1, g.map(x => x.type + x.n));
    check('emergency first', g[0] && g[0].type === 'sos', g[0]);
    check('only my agency', g.every(x => x.plate === 'AMB-1'), g.map(x => x.plate));
    r = await api('alert_ack', { ids: speed[0] ? speed[0].ids : [] }, OB);
    check('another agency marks nothing', r.data && r.data.count === 0, r);
    r = await api('alert_ack', { ids: speed[0] ? speed[0].ids : [] }, V);
    check('a viewer cannot mark (403)', r._status === 403, r);
    r = await api('alert_ack', { ids: speed[0].ids }, O1);
    check('"Mark as seen" marks all of the line', r.data && r.data.count === 3, r.data);
    const sosId = g.filter(x => x.type === 'sos')[0].ids[0];
    r = await api('alert_ack', { ids: [sosId] }, O1);
    check('a list of ids never closes an emergency', r.data && r.data.count === 0, r.data);
    g = await groups(O1, { status: 'all' });
    const seen = g.filter(x => x.type === 'speed' && x.ack_ts > 0);
    check('the seen line shows who and keeps the count', seen.length === 1 && seen[0].n === 3 && seen[0].ack_by === 'Officer One', seen);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  srv.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
