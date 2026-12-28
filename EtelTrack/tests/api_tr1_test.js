// EtelTrack TR1 test: the "System check" numbers in the live answer. Starts its own PHP server.
// Run:  node EtelTrack/tests/api_tr1_test.js   (MySQL: the same TRK_DB_* settings as api_test.js, EMPTY database)
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trk1-'));
const PORT = 8180, BASE = 'http://127.0.0.1:' + PORT, KEY = 'test-setup-key-123456';
let fails = 0, passes = 0;
function check(name, cond, extra) {
  if (cond) { passes++; console.log('  ok   ' + name); }
  else { fails++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); }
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
    let s = (await api('fleet_live', {}, T)).data.system;
    check('nothing has run: it says so (never "all good" without data)', s && s.cron_last === 0 && s.cron_late === true && s.backup_last === 0 && s.backup_late === true && s.msg_failing === 0, s);
    execFileSync('php', [path.join(root, 'api', 'cron.php')], { env: Object.assign({}, env, { TRK_CRON_FORCE: '1' }) });
    s = (await api('fleet_live', {}, T)).data.system;
    check('after the job and a backup: real times, not late', s && now() - s.cron_last < 60 && s.cron_late === false && now() - s.backup_last < 60 && s.backup_late === false, s);
    sql("INSERT INTO trk_outbox (user_id, channel, dest, subject, body, ts, tries, err) VALUES (1, 'email', 'a@x.et', 's', 'b', ?, 1, 'could not send')", [now()]);
    s = (await api('fleet_live', {}, T)).data.system;
    check('a message that fails to send is counted', s && s.msg_failing === 1, s);
    const ag = (await api('agency_save', { name: 'Unit A' }, T)).data.id;
    for (const [email, role, agency] of [['aa@x.et', 'admin', ag], ['o@x.et', 'officer', ag], ['v@x.et', 'viewer', 0]]) {
      await api('user_save', { name: email, email: email, role: role, agency_id: agency, password: 'agency-pass-123' }, T);
      const t = (await api('login', { email: email, password: 'agency-pass-123' })).data.token;
      const r = await api('fleet_live', {}, t);
      check(role + (agency ? ' of an agency' : ' (national)') + ' gets the fleet but not the system numbers', r.success && !r.data.system, r.data && r.data.system);
    }
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  srv.kill();
  if (env.TRK_DRIVER === 'mysql') { fs.rmSync(path.join(root, 'api', 'data', 'backups'), { recursive: true, force: true }); }
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
