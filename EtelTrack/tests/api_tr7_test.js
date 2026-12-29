// EtelTrack TR7 test: "stay signed in" and the shared link. Starts its own PHP server.
// Run:  node EtelTrack/tests/api_tr7_test.js   (MySQL: the same TRK_DB_* settings as api_test.js, EMPTY database)
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trk7-'));
const PORT = 8320, BASE = 'http://127.0.0.1:' + PORT, KEY = 'test-setup-key-123456';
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
const lasts = (tok) => Number(php('echo q_val("SELECT expires FROM trk_sessions WHERE token_hash = ?", array($a[0]));', [crypto.createHash('sha256').update(tok).digest('hex')])) - now();
const totp = (secret) => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = ''; for (const c of secret) bits += A.indexOf(c).toString(2).padStart(5, '0'); const k = Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2))); const m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(Math.floor(now() / 30))); const h = crypto.createHmac('sha1', k).update(m).digest(); const o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0'); };
const near = (v, want) => Math.abs(v - want) < 120;

(async () => {
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: env, stdio: 'ignore' });
  try {
    for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
    await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'long-password-1' });
    const cred = { email: 'admin@x.et', password: 'long-password-1' };
    const plain = await api('login', cred), kept = await api('login', Object.assign({ stay: 1 }, cred));
    const T = plain.data.token, K = kept.data.token;
    check('without "stay signed in": 12 hours, as before', near(lasts(T), 43200), lasts(T));
    check('with it: 30 days', near(lasts(K), 30 * 86400) && near(kept.data.expires - now(), 30 * 86400), lasts(K));
    check('and it works', (await api('me', {}, K)).success);

    await api('password_change', { old: 'long-password-1', new: 'long-password-2' }, T);
    check('changing the password ends the other remembered sign-ins', (await api('me', {}, K))._status === 401);
    cred.password = 'long-password-2';
    const K2 = (await api('login', Object.assign({ stay: 1 }, cred))).data.token;
    await api('logout', {}, K2);
    check('"Sign out" ends it', (await api('me', {}, K2))._status === 401);

    const s = await api('totp_setup', {}, T);
    const secret = s.data.secret;
    await api('totp_confirm', { code: totp(secret) }, T);
    const first = await api('login', Object.assign({ stay: 1 }, cred));
    check('two-step stays: the password alone gives no sign-in, also with "stay"', first.success && first.data.need_2fa === true && !first.data.token, first);
    php('q("UPDATE trk_users SET totp_last = 0");');
    const done = await api('login_totp', { ticket: first.data.ticket, code: totp(secret), stay: 1 });
    check('after the code: 30 days', done.success && near(lasts(done.data.token), 30 * 86400), done);
    check('the sign-in is written in the audit log with "stays signed in"', Number(php('echo q_val("SELECT COUNT(*) FROM trk_audit WHERE action = ? AND detail LIKE ?", array("login", "%stays signed in%"));')) >= 1);

    const agB = (await api('agency_save', { name: 'Unit B' }, T)).data.id;
    const v = (await api('vehicle_save', { plate: 'AAA-1', label: 'Truck', driver_name: 'Secret Driver', phone: '+251900000000' }, T)).data.id;
    const sh = await api('share_create', { vehicle_id: v, hours: 1 }, T);
    const out = await (await fetch(BASE + '/api/share.php?t=' + sh.data.token)).text();
    check('the shared link gives no driver name or phone', /AAA-1/.test(out) && !/Secret Driver|251900000000|driver|phone/i.test(out), out);
    await api('user_save', { name: 'B', email: 'b@x.et', role: 'officer', agency_id: agB, password: 'other-pass-123' }, T);
    const BT = (await api('login', { email: 'b@x.et', password: 'other-pass-123', stay: 1 })).data.token;
    const bl = await api('share_list', { vehicle_id: v }, BT);
    check('a remembered sign-in of another agency sees nothing of this vehicle', !(bl.success && bl.data.shares.length) && !(await api('vehicle_profile', { id: v }, BT)).success, bl);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  srv.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
