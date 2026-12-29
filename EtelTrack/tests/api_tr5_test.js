// EtelTrack TR5 test: the report answer. Starts its own PHP server.
// Run:  node EtelTrack/tests/api_tr5_test.js   (MySQL: the same TRK_DB_* settings as api_test.js, EMPTY database)
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trk5-'));
const PORT = 8280, BASE = 'http://127.0.0.1:' + PORT, KEY = 'test-setup-key-123456';
let fails = 0, passes = 0;
function check(name, cond, extra) {
  if (cond) { passes++; console.log('  ok   ' + name); }
  else { fails++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra).slice(0, 300) : '')); }
}
const env = Object.assign({}, process.env, { TRK_DRIVER: process.env.TRK_DRIVER || 'sqlite', TRK_SQLITE: path.join(dir, 't.sqlite'), TRK_SETUP_KEY: KEY });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const now = () => Math.floor(Date.now() / 1000);
const api = async (a, d, t) => { const x = await fetch(BASE + '/api/boot.php?action=' + a, { method: 'POST', headers: t ? { 'X-Track-Token': t } : {}, body: JSON.stringify(d || {}) }); const j = await x.json(); j._status = x.status; return j; };
const php = (code, arg) => execFileSync('php', ['-r', 'require "' + path.join(root, 'api', 'lib', 'core.php') + '"; $a = json_decode($argv[1], true); ' + code, JSON.stringify(arg || [])], { env: env }).toString();
const day0 = Math.floor((now() + 10800) / 86400) * 86400 - 10800;   // midnight in Addis Ababa
// a drive of n points (30 s apart, about 100 m each), starting at ts
const drive = (vid, ts, n) => php('$p = db(); $p->beginTransaction(); for ($i = 0; $i < $a[2]; $i++) { q("INSERT INTO trk_positions (vehicle_id, ts, lat, lng, speed, heading, ign, bat) VALUES (?,?,?,38.47,12,0,1,-1)", array($a[0], $a[1] + $i * 30, 7 + $i * 0.0009)); } $p->commit();', [vid, ts, n]);

(async () => {
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: env, stdio: 'ignore' });
  try {
    for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
    await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'long-password-1' })).data.token;
    const agA = (await api('agency_save', { name: 'Unit A' }, T)).data.id, agB = (await api('agency_save', { name: 'Unit B' }, T)).data.id;
    const a = (await api('vehicle_save', { plate: 'AAA-1', agency_id: agA, speed_limit: 60 }, T)).data.id;
    const b = (await api('vehicle_save', { plate: 'BBB-1', agency_id: agB }, T)).data.id;
    drive(a, day0 - 2 * 86400 + 3600, 101);   // 2 days ago: about 10 km
    drive(a, day0 - 86400 + 3600, 61);        // yesterday: about 6 km
    drive(b, day0 - 86400 + 7200, 41);
    const from = day0 - 6 * 86400;
    const rep = async (t, extra) => (await api('report', Object.assign({ from: from, to: now() }, extra || {}), t || T)).data;

    let d = await rep();
    const days = d.days || [];
    const sum = days.reduce((s, x) => s + x.km, 0);
    check('every day of the period, and the days add up to the total', days.length === 7 && Math.abs(sum - d.totals.distance_km) < 0.4 && days[4].km > 9 && days[5].km > 9, days);
    check('a day without any GPS data is marked so (not just 0 km)', days.length === 7 && days[0].points === 0 && days[4].points === 101, days[0]);
    const ra = d.rows.find(x => x.id === a);
    check('trips per vehicle and in total, and a driving score', ra && ra.trips === 2 && d.totals.trips === 3 && ra.score > 60 && d.complete === true, [ra, d.totals.trips, d.complete]);
    check('nothing needs attention yet', Array.isArray(d.attention) && d.attention.length === 0, d.attention);
    check('no comparison without a full earlier week', d.compare === null, d.compare);

    await api('doc_save', { owner_type: 'vehicle', owner_id: a, doc_type: 'insurance', expiry: now() - 5 * 86400 }, T);
    await api('driver_save', { name: 'Sample', agency_id: agA, license_expiry: now() + 10 * 86400, vehicle_id: a }, T);
    await api('maint_save', { vehicle_id: a, title: 'Oil change', every_days: 1 }, T);
    php('q("UPDATE trk_maint SET created = ?, last_ts = ?", array(time() - 90000, time() - 90000));');
    php('q("INSERT INTO trk_alerts (vehicle_id, type, severity, message, ts) VALUES (?,?,?,?,?)", array($a[0], "speed", "warning", "x", time() - 3600));', [a]);
    d = await rep();
    const kinds = (d.attention || []).map(x => x.kind + ':' + x.level).sort().join(' ');
    check('needs attention: ended paper, licence ending, service due, speeding', kinds === 'licence:soon paper:expired service:due speed:warn', d.attention);
    check('the worst first', d.attention && d.attention[0] && d.attention[0].level === 'expired', d.attention);

    await api('user_save', { name: 'B', email: 'b@x.et', role: 'viewer', agency_id: agB, password: 'other-pass-123' }, T);
    const BT = (await api('login', { email: 'b@x.et', password: 'other-pass-123' })).data.token;
    let o = await rep(BT);
    check('another agency gets nothing of it', o.rows.length === 1 && o.rows[0].id === b && o.attention.length === 0 && o.totals.trips === 1 && o.days[4].km === 0, [o.rows.map(x => x.id), o.attention]);

    drive(a, day0 - 8 * 86400 + 3600, 201);   // last week: about 20 km
    d = await rep(T, { compare: 1 });
    check('still no comparison: one vehicle was not there for the whole earlier week', d.compare === null, d.compare);
    drive(a, from - 7 * 86400 + 60, 3); drive(b, from - 7 * 86400 + 60, 3);
    d = await rep(T, { compare: 1 });
    check('with a full earlier week: its distance, to compare', d.compare && d.compare.prev_km > 19 && d.compare.prev_km < 21, d.compare);
    d = await rep(T);
    check('not asked, not compared', d.compare === null, d.compare);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  srv.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
