// EtelTrack TR0a test: alert reliability. Starts its own PHP server with a throw-away SQLite file.
// Run:  node EtelTrack/tests/api_tr0a_test.js
//       MySQL: the same TRK_DRIVER=mysql TRK_DB_* settings as api_test.js (needs an EMPTY database)
const { spawn, execFileSync, execFile } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trk0a-'));
const dbFile = path.join(dir, 't.sqlite'), mailFile = path.join(dir, 'mail.jsonl');
const PORT = 8130, HOOKPORT = 8131, BASE = 'http://127.0.0.1:' + PORT;
const KEY = 'test-setup-key-123456', TCK = 'traccar-test-key-0123456789ab';
let fails = 0, passes = 0;
function check(name, cond, extra) {
  if (cond) { passes++; console.log('  ok   ' + name); }
  else { fails++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); }
}
const env = Object.assign({}, process.env, { TRK_DRIVER: process.env.TRK_DRIVER || 'sqlite', TRK_SQLITE: dbFile, TRK_SETUP_KEY: KEY, TRK_MAIL_FILE: mailFile, TRK_HOOK_LOCAL: '1', TRK_TRACCAR_KEY: TCK });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const now = () => Math.floor(Date.now() / 1000);
async function api(action, data, token) {
  const r = await fetch(BASE + '/api/boot.php?action=' + action, {
    method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { 'X-Track-Token': token } : {}), body: JSON.stringify(data || {})
  });
  const j = await r.json(); j._status = r.status; return j;
}
async function dev(q) { const r = await fetch(BASE + '/api/device.php?' + q); return { status: r.status, text: await r.text() }; }
// PHP inside the app (to fill the send queue directly, or to run the queue with a small limit)
function php(code, arg) {
  const lib = (f) => 'require_once "' + path.join(root, 'api', 'lib', f) + '";';
  return execFileSync('php', ['-r', lib('core.php') + lib('notify.php') + code].concat(arg === undefined ? [] : [JSON.stringify(arg)]), { env: env }).toString().trim();
}
const sql = (s, args) => JSON.parse(php('$a = json_decode($argv[1], true); $st = q($a[0], $a[1]); echo json_encode(stripos($a[0], "SELECT") === 0 ? $st->fetchAll() : $st->rowCount());', [s, args || []]));
const runCron = () => new Promise(res => execFile('php', [path.join(root, 'api', 'cron.php')], { env: env }, (e, out) => res(String(out))));
const mails = () => fs.existsSync(mailFile) ? fs.readFileSync(mailFile, 'utf8').trim().split('\n').filter(Boolean).map(x => JSON.parse(x)) : [];
const addRows = (n, uid, channel, dest, ts, tries) => sql('INSERT INTO trk_outbox (user_id, channel, dest, subject, body, ts, tries) WITH RECURSIVE c(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM c WHERE i < ' + (n | 0) + ') SELECT ?, ?, ?, ?, ?, ?, ? FROM c',
  [uid, channel, dest, 'filler', 'filler', ts, tries || 0]);

(async () => {
  const hits = [];
  const recv = require('http').createServer((rq, rs) => {
    let b = ''; rq.on('data', c => b += c); rq.on('end', () => { hits.push(b); setTimeout(() => { rs.statusCode = 200; rs.end('ok'); }, 1200); });
  }).listen(HOOKPORT, '127.0.0.1');
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: env, stdio: 'ignore' });
  try {
    for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
    await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'long-password-1' })).data.token;
    let r = await api('notify_save', { mail_on: 1, tg_on: 0, min_sev: 'all' }, T);
    check('(the admin wants every alert by email)', r.success, r);
    const uid = sql('SELECT id FROM trk_users WHERE email = ?', ['admin@x.et'])[0].id;
    const mk = async (plate, extra) => {
      const x = await api('vehicle_save', Object.assign({ plate: plate, speed_limit: 60 }, extra || {}), T);
      return { id: x.data.id, code: x.data.device_code, key: x.data.device_key, plate: plate };
    };
    const q = (v, rest) => 'id=' + v.code + '&key=' + v.key + '&' + rest;
    const alerts = async (v, type) => (await api('alerts_list', { status: 'all', vehicle_id: v.id, type: type || 'sos' }, T)).data.alerts;
    const hhmm = (ts) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Addis_Ababa', hour: '2-digit', minute: '2-digit', hour12: false }).format(ts * 1000);
    // the message says the time, and the date too when the press was before midnight
    const says = (msg, words, ts) => new RegExp(words + ' (\\d{4}-\\d\\d-\\d\\d )?' + hhmm(ts)).test(msg);
    const queued = (like) => sql('SELECT * FROM trk_outbox WHERE body LIKE ?', ['%' + like + '%']);

    console.log('SOS intake A');
    const a = await mk('SOS-1');
    const t1 = now() - 100;
    await dev(q(a, 'lat=7.0600&lng=38.4700&spd=0&ign=1&ts=' + t1));
    await sleep(1100);
    let d = await dev(q(a, 'lat=0&lng=0&sos=1'));
    check('SOS intake A, check 1', d.status === 200 && /^OK,\d+$/.test(d.text), d);
    let al = await alerts(a);
    check('SOS intake A, check 2', al.length === 1 && al[0].severity === 'critical' && says(al[0].message, 'last GPS place,', t1) && Math.abs(al[0].lat - 7.06) < 1e-6, al);
    check('SOS intake A, check 3', sql('SELECT COUNT(*) AS n FROM trk_positions WHERE vehicle_id = ? AND ABS(lat) < 0.001', [a.id])[0].n == 0 && Math.abs(sql('SELECT last_lat AS n FROM trk_vehicles WHERE id = ?', [a.id])[0].n - 7.06) < 1e-6);
    const b = await mk('SOS-2');
    d = await dev(q(b, 'sos=1'));
    al = await alerts(b);
    check('SOS intake A, check 4', d.status === 200 && al.length === 1 && /place not known/.test(al[0].message) && al[0].lat === 0 && al[0].lng === 0, [d, al]);
    check('SOS intake A, check 5', sql('SELECT COUNT(*) AS n FROM trk_positions WHERE vehicle_id = ?', [b.id])[0].n == 0);
    d = await dev(q(b, 'lat=0&lng=0'));
    check('SOS intake A, check 6', d.status === 422 && d.text === 'ERR,no valid point', d);

    console.log('SOS intake B');
    const c = await mk('SOS-3');
    await dev(q(c, 'lat=7.0600&lng=38.4700&spd=5&ign=1&ts=' + (now() - 2)));
    d = await dev(q(c, 'lat=7.0601&lng=38.4701&spd=5&ign=1&sos=1'));
    check('SOS intake B, check 1', d.status === 200 && (await alerts(c)).length === 1, d);

    console.log('SOS intake C');
    const e = await mk('SOS-4');
    const same = now() - 30;
    await dev(q(e, 'lat=7.0600&lng=38.4700&ts=' + same));
    await sleep(1100);
    d = await dev(q(e, 'lat=7.0600&lng=38.4700&sos=1&ts=' + same));
    check('SOS intake C, check 1', d.status === 200 && (await alerts(e)).length === 1, d);

    const f = await mk('SOS-5');
    await dev(q(f, 'lat=7.0600&lng=38.4700&ts=' + (now() - 10)));
    await sleep(1100);
    const press = now() - 600;
    d = await dev(q(f, 'lat=7.0500&lng=38.4600&sos=1&ts=' + press));
    al = await alerts(f);
    check('SOS intake C, check 2', d.status === 200 && al.length === 1 && al[0].ts === press && says(al[0].message, 'pressed', press), [d, al]);
    await sleep(1100);
    d = await dev(q(f, 'lat=7.0500&lng=38.4600&sos=1&ts=' + press));
    check('SOS intake C, check 3', d.status === 200 && (await alerts(f)).length === 1, d);
    await sleep(1100);
    await dev(q(f, 'lat=7.0500&lng=38.4600&sos=1&ts=' + (press + 40)));
    check('SOS intake C, check 4', (await alerts(f)).length === 1);
    await sleep(1100);
    await dev(q(f, 'lat=7.0500&lng=38.4600&sos=1&ts=' + (press + 200)));
    check('SOS intake C, check 5', (await alerts(f)).length === 2);
    const g = await mk('SOS-6');
    const old = now() - 5 * 86400;
    d = await dev(q(g, 'lat=7.0500&lng=38.4600&sos=1&ts=' + old));
    check('SOS intake C, check 6', d.status === 200 && (await alerts(g)).length === 1 && sql('SELECT COUNT(*) AS n FROM trk_positions WHERE vehicle_id = ?', [g.id])[0].n == 0, d);
    const h = await mk('SOS-7');
    const br = await fetch(BASE + '/api/device.php', { method: 'POST', body: JSON.stringify({ id: h.code, key: h.key, points: [{ ts: 0, lat: 0, lng: 0, sos: 1 }, { ts: now() - 5, lat: 7.06, lng: 38.47 }] }) });
    check('SOS intake C, check 7', br.status === 200 && (await alerts(h)).length === 1);

    console.log('SOS intake D (Traccar)');
    const i = await mk('SOS-8');
    const oldFix = new Date((now() - 7200) * 1000).toISOString();
    const tc = await fetch(BASE + '/api/traccar.php?key=' + TCK, { method: 'POST', body: JSON.stringify({ device: { uniqueId: i.code },
      position: { valid: false, latitude: 9.9, longitude: 39.9, fixTime: oldFix, deviceTime: new Date().toISOString(), attributes: { alarm: 'sos' } } }) });
    al = await alerts(i);
    check('SOS intake D Traccar, check 1', tc.status === 200 && al.length === 1 && /place not known/.test(al[0].message) && al[0].lat === 0, al);
    check('SOS intake D Traccar, check 2', sql('SELECT COUNT(*) AS n FROM trk_positions WHERE vehicle_id = ?', [i.id])[0].n == 0);

    console.log('Alert queue A');
    const w = await mk('QUE-1');
    sql('DELETE FROM trk_outbox');
    addRows(45, uid, 'email', 'admin@x.et', now() - 3 * 86400);
    await dev(q(w, 'lat=7.06&lng=38.47&spd=95&ign=1'));
    check('Alert queue A, check 1', queued('QUE-1 at 95').length === 1);
    sql('DELETE FROM trk_outbox');
    addRows(45, uid, 'email', 'admin@x.et', now());
    const w2 = await mk('QUE-2');
    await dev(q(w2, 'lat=7.06&lng=38.47&spd=95&ign=1'));
    check('(with 45 fresh ones a warning is still held back)', queued('QUE-2 at 95').length === 0);
    await dev(q(w2, 'lat=0&lng=0&sos=1'));
    check('Alert queue A, check 2', queued('QUE-2: EMERGENCY').length === 1);

    console.log('Alert queue B (webhooks)');
    r = await api('hook_save', { name: 'Other system', url: 'http://127.0.0.1:' + HOOKPORT + '/slow' }, T);
    const hk = String(r.data.id);
    sql('DELETE FROM trk_outbox');
    addRows(110, 0, 'webhook', hk, now() - 3 * 86400);
    const w3 = await mk('QUE-3');
    await dev(q(w3, 'lat=7.06&lng=38.47&spd=95&ign=1'));
    check('Alert queue B webhooks, check 1', queued('QUE-3 at 95').filter(x => x.channel === 'webhook').length === 1);
    sql('DELETE FROM trk_outbox');
    addRows(110, 0, 'webhook', hk, now());
    const w4 = await mk('QUE-4');
    await dev(q(w4, 'lat=0&lng=0&sos=1'));
    const hb = queued('QUE-4: EMERGENCY').filter(x => x.channel === 'webhook');
    check('Alert queue B webhooks, check 2', hb.length === 1);
    check('Alert queue B webhooks, check 3', hb.length === 1 && JSON.parse(hb[0].body).data.lat === null && JSON.parse(hb[0].body).data.lng === null, hb[0] && hb[0].body);

    console.log('Alert queue C');
    sql('DELETE FROM trk_outbox'); sql('UPDATE trk_hooks SET active = 0');
    const w5 = await mk('ORD-1');
    await dev(q(w5, 'lat=7.06&lng=38.47&spd=95&ign=1'));
    await sleep(1100);
    await dev(q(w5, 'lat=7.0601&lng=38.4701&spd=10&ign=1&sos=1'));
    fs.rmSync(mailFile, { force: true });
    php('trk_outbox_run(1, 0);');
    check('Alert queue C, check 1', mails().length === 1 && /CRITICAL/.test(mails()[0].subject), mails().map(x => x.subject));

    console.log('Alert queue D');
    sql('DELETE FROM trk_outbox'); sql('UPDATE trk_hooks SET active = 1');
    ['race-1', 'race-2', 'race-3'].forEach(x => sql('INSERT INTO trk_outbox (user_id, channel, dest, subject, body, ts) VALUES (0, ?, ?, ?, ?, ?)', ['webhook', hk, 'alert', x, now()]));
    hits.length = 0;
    await Promise.all([runCron(), runCron()]);
    const n = (x) => hits.filter(y => y === x).length;
    check('Alert queue D, check 1', n('race-1') === 1 && n('race-2') === 1 && n('race-3') === 1, hits.filter(y => /race/.test(y)));
    let claimed = false;
    try { sql('DELETE FROM trk_outbox'); sql('INSERT INTO trk_outbox (user_id, channel, dest, subject, body, ts, tries, claim_ts) VALUES (0, ?, ?, ?, ?, ?, 1, ?)', ['webhook', hk, 'alert', 'held', now(), now()]);
      sql('INSERT INTO trk_outbox (user_id, channel, dest, subject, body, ts, tries, claim_ts) VALUES (0, ?, ?, ?, ?, ?, 1, ?)', ['webhook', hk, 'alert', 'crashed', now() - 900, now() - 900]); claimed = true; } catch (x) { }
    hits.length = 0;
    await runCron();
    check('Alert queue D, check 2', claimed && n('held') === 0, hits);
    check('Alert queue D, check 3', claimed && n('crashed') === 1, hits);

    console.log('System check: the every-minute job and the backup');
    sql('DELETE FROM trk_outbox');
    try { sql('DELETE FROM trk_state'); } catch (x) { }
    fs.rmSync(env.TRK_DRIVER === 'mysql' ? path.join(root, 'api', 'data', 'backups') : path.join(dir, 'backups'), { recursive: true, force: true });
    r = await api('backup_list', {}, T);
    check('before any run: no time is shown', r.success && r.data.system && r.data.system.cron_last === 0 && r.data.system.cron_late === true, r.data.system);
    await runCron();
    r = await api('backup_list', {}, T);
    check('after a run: the time is saved and it is not late', r.data.system && now() - r.data.system.cron_last < 60 && r.data.system.cron_late === false, r.data.system);
    try { sql('UPDATE trk_state SET v = ? WHERE k = ?', [now() - 301, 'cron_last']); } catch (x) { }
    r = await api('backup_list', {}, T);
    check('a last run older than 5 minutes is late', r.data.system && r.data.system.cron_late === true, r.data.system);
    await api('backup_run', {}, T);
    r = await api('backup_list', {}, T);
    check('the time of the last good backup is saved', r.data.system && now() - r.data.system.backup_last < 60, r.data.system);
    const ag = (await api('agency_save', { name: 'Unit A' }, T)).data.id;
    await api('user_save', { name: 'Agency Admin', email: 'aa@x.et', role: 'admin', agency_id: ag, password: 'agency-pass-123' }, T);
    const AT = (await api('login', { email: 'aa@x.et', password: 'agency-pass-123' })).data.token;
    r = await api('backup_list', {}, AT);
    check('an agency admin gets nothing of it (403)', r._status === 403 && !r.data, r);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  srv.kill(); recv.close();
  if (env.TRK_DRIVER === 'mysql') { fs.rmSync(path.join(root, 'api', 'data', 'backups'), { recursive: true, force: true }); }
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
