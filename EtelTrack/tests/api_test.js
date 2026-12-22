// EtelTrack API test. Starts its own PHP server with a throw-away SQLite file.
// Run:  node EtelTrack/tests/api_test.js            (SQLite, default)
//       TRK_DRIVER=mysql TRK_DB_HOST=127.0.0.1 TRK_DB_PORT=3399 TRK_DB_NAME=trk TRK_DB_USER=trk TRK_DB_PASS=... node ...   (MySQL, needs an EMPTY database)
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const root = path.join(__dirname, '..');
const dbFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'trk-')), 't.sqlite');
const PORT = 8099, BASE = 'http://127.0.0.1:' + PORT;
const KEY = 'test-setup-key-123456';
let fails = 0, passes = 0;
function check(name, cond, extra) {
  if (cond) { passes++; console.log('  ok   ' + name); }
  else { fails++; console.log('  FAIL ' + name + (extra ? '  -> ' + JSON.stringify(extra) : '')); }
}
async function api(action, data, token) {
  const r = await fetch(BASE + '/api/boot.php?action=' + action, {
    method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { 'X-Track-Token': token } : {}),
    body: JSON.stringify(data || {})
  });
  const j = await r.json(); j._status = r.status; return j;
}
async function dev(q) { const r = await fetch(BASE + '/api/device.php?' + q); return { status: r.status, text: await r.text() }; }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

(async () => {
  const EKEY = 'test-etelid-key-0123456789abcd';
  const baseEnv = Object.assign({}, process.env, process.env.TRK_DRIVER === 'mysql' ? { TRK_SETUP_KEY: KEY } : { TRK_DRIVER: 'sqlite', TRK_SQLITE: dbFile, TRK_SETUP_KEY: KEY });
  const mailFile = path.join(path.dirname(dbFile), 'mail.jsonl');
  const tgEnv = { TRK_TG_TOKEN: 'test-tg-token-0123456789', TRK_TG_BASE: 'http://127.0.0.1:8105/bot/', TRK_MAIL_FILE: mailFile };
  const tg = spawn('php', ['-S', '127.0.0.1:8105', path.join(__dirname, 'mock_telegram.php')], { stdio: 'ignore' });
  const mock = spawn('php', ['-S', '127.0.0.1:8100', path.join(__dirname, 'mock_etelid.php')], { stdio: 'ignore' });
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], {
    env: Object.assign({}, baseEnv, { TRK_ETELID_KEY: EKEY, TRK_ETELID_BASE: 'http://127.0.0.1:8100/service/', TRK_TRACCAR_KEY: 'traccar-test-key-0123456789ab', TRK_HOOK_LOCAL: '1', TRK_BACKUP_KEY: 'backup-key-0123456789abcdef' }, tgEnv), stdio: 'ignore'
  });
  try {
    for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }

    console.log('Setup and sign in');
    let r = await api('setup_status');
    check('setup_status before setup', r.success && r.data.tables_ready === false, r);
    r = await api('setup', { key: 'wrong-key-wrong-key', name: 'A', email: 'a@x.et', password: 'longpassword1' });
    check('setup refuses a wrong key', r._status === 403, r);
    r = await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'short' });
    check('setup refuses a short password', !r.success, r);
    r = await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'long-password-1' });
    check('setup creates first admin', r.success, r);
    r = await api('setup', { key: KEY, name: 'Again', email: 'b@x.et', password: 'long-password-1' });
    check('setup cannot run twice', r._status === 409, r);
    r = await api('fleet_live');
    check('live needs sign-in (401)', r._status === 401, r);
    r = await api('login', { email: 'admin@x.et', password: 'wrong-password-x' });
    check('wrong password refused', r._status === 401, r);
    r = await api('login', { email: 'admin@x.et', password: 'long-password-1' });
    check('login works', r.success && /^[a-f0-9]{64}$/.test(r.data.token), r);
    const T = r.data.token;

    console.log('Demo and vehicles');
    r = await api('demo_start', {}, T);
    check('demo starts with 12 vehicles', r.success && r.data.vehicles === 12, r);
    r = await api('demo_start', {}, T);
    check('demo cannot start twice', !r.success, r);
    r = await api('fleet_live', {}, T);
    check('live lists 12 vehicles', r.success && r.data.vehicles.length === 12, r.data && r.data.summary);
    check('summary counts add up', r.success && r.data.summary.total === 12);
    const veh = r.data.vehicles[0];
    check('vehicle has position and status', veh.lat > 6.9 && veh.lat < 7.2 && veh.status === 'moving', veh);
    r = await api('history', { id: veh.id, from: Math.floor(Date.now() / 1000) - 3600 }, T);
    check('history returns points and distance', r.success && r.data.points.length > 100 && r.data.stats.distance_km > 5, r.data && r.data.stats);
    r = await api('report', {}, T);
    check('report has a row per vehicle', r.success && r.data.rows.length === 12 && r.data.totals.distance_km > 20, r.data && r.data.totals);
    r = await api('alerts_list', { status: 'open' }, T);
    check('demo alerts exist', r.success && r.data.alerts.length >= 3, r);
    r = await api('demo_stop', {}, T);
    check('demo stops and removes vehicles', r.success && r.data.removed === 12, r);

    console.log('Real device flow');
    r = await api('vehicle_save', { plate: 'et-12345', label: 'Test car', vtype: 'car', speed_limit: 60 }, T);
    check('vehicle created with a one-time key', r.success && /^TRK-\d{5}$/.test(r.data.device_code) && r.data.device_key.length === 24, r);
    const vid = r.data.id, code = r.data.device_code, key = r.data.device_key;
    r = await api('vehicle_save', { plate: 'ET-12345' }, T);
    check('duplicate plate refused', !r.success, r);
    let d = await dev('id=' + code + '&key=wrong&lat=7.06&lng=38.47');
    check('device with wrong key gets 403', d.status === 403 && d.text.indexOf('ERR') === 0, d);
    d = await dev('id=' + code + '&key=' + key + '&lat=0&lng=0');
    check('no-fix point (0,0) is refused', d.status === 422, d);
    d = await dev('id=' + code + '&key=' + key + '&lat=7.0600&lng=38.4700&spd=20&ign=1&bat=80');
    check('good point accepted, server time returned', d.status === 200 && /^OK,\d+$/.test(d.text), d);
    r = await api('fleet_live', {}, T);
    let v = r.data.vehicles.find(x => x.id === vid);
    check('vehicle shows moving at the sent spot', v && v.status === 'moving' && Math.abs(v.lat - 7.06) < 1e-6 && v.bat === 80, v);

    console.log('Rules');
    await sleep(1100);
    d = await dev('id=' + code + '&key=' + key + '&lat=7.0601&lng=38.4701&spd=95&ign=1&bat=10&sos=1');
    check('speeding point accepted', d.status === 200, d);
    r = await api('alerts_list', { status: 'open', vehicle_id: vid }, T);
    const types = r.data.alerts.map(a => a.type).sort().join(',');
    check('speed, battery and sos alerts raised', types === 'battery,sos,speed', types);
    await sleep(1100);
    await dev('id=' + code + '&key=' + key + '&lat=7.0602&lng=38.4702&spd=99&ign=1&bat=10&sos=1');
    r = await api('alerts_list', { status: 'open', vehicle_id: vid }, T);
    check('repeat speeding does not flood (debounced)', r.data.alerts.length === 3, r.data.alerts.length);

    r = await api('geo_save', { name: 'Test zone', shape: 'circle', data: { lat: 7.0700, lng: 38.4800, r: 500 }, rule: 'both' }, T);
    check('circle zone saved', r.success, r);
    const gid = r.data.id;
    r = await api('geo_save', { name: 'Bad', shape: 'polygon', data: { points: [[1, 1], [2, 2]] } }, T);
    check('polygon with 2 corners refused', !r.success, r);
    await sleep(1100);
    await dev('id=' + code + '&key=' + key + '&lat=7.0603&lng=38.4703&spd=10&ign=1');   // outside: first state, silent
    await sleep(1100);
    await dev('id=' + code + '&key=' + key + '&lat=7.0700&lng=38.4800&spd=10&ign=1');   // inside: enter
    await sleep(1100);
    await dev('id=' + code + '&key=' + key + '&lat=7.0900&lng=38.4800&spd=10&ign=1');   // outside: exit
    r = await api('alerts_list', { status: 'all', vehicle_id: vid, type: 'geo_enter' }, T);
    check('enter alert raised', r.data.alerts.length === 1, r.data.alerts);
    r = await api('alerts_list', { status: 'all', vehicle_id: vid, type: 'geo_exit' }, T);
    check('exit alert raised', r.data.alerts.length === 1, r.data.alerts);

    console.log('Batch of saved points');
    const now = Math.floor(Date.now() / 1000);
    const pts = [now - 400, now - 380, now - 360].map((t, i) => ({ ts: t, lat: 7.05 + i * 0.001, lng: 38.47, spd: 30 }));
    let br = await fetch(BASE + '/api/device.php?fmt=json', { method: 'POST', body: JSON.stringify({ id: code, key: key, points: pts }) });
    let bj = await br.json();
    check('batch accepted', bj.success === true, bj);
    r = await api('history', { id: vid, from: now - 500, to: now + 60 }, T);
    check('batch points are in the history', r.data.points.filter(p => p[0] <= now - 360).length === 3, r.data.points.length);

    console.log('Roles and scope');
    r = await api('agency_save', { name: 'Test Police Unit' }, T);
    const agId = r.data.id;
    r = await api('agency_save', { name: 'Test Health Unit' }, T);
    const ag2 = r.data.id;
    r = await api('vehicle_save', { plate: 'HB-1', agency_id: ag2 }, T);
    const hbVeh = r.data.id;
    r = await api('user_save', { name: 'Viewer One', email: 'viewer@x.et', role: 'viewer', agency_id: agId, password: 'viewer-pass-123' }, T);
    check('viewer created', r.success, r);
    r = await api('user_save', { name: 'Officer One', email: 'officer@x.et', role: 'officer', agency_id: agId, password: 'officer-pass-123' }, T);
    const officerId = r.data.id;
    r = await api('login', { email: 'viewer@x.et', password: 'viewer-pass-123' });
    const VT = r.data.token;
    r = await api('vehicle_save', { plate: 'NOPE-1' }, VT);
    check('viewer cannot add vehicles (403)', r._status === 403, r);
    r = await api('alert_ack', { id: 1 }, VT);
    check('viewer cannot acknowledge alerts (403)', r._status === 403, r);
    r = await api('users_list', {}, VT);
    check('viewer cannot list users (403)', r._status === 403, r);
    r = await api('fleet_live', {}, VT);
    check('agency viewer sees none of the national vehicles', r.success && r.data.vehicles.length === 0, r.data.vehicles.length);
    r = await api('vehicle_get', { id: hbVeh }, VT);
    check('agency viewer cannot open another agency vehicle (404)', r._status === 404, r);
    r = await api('login', { email: 'officer@x.et', password: 'officer-pass-123' });
    const OT = r.data.token;
    r = await api('geo_save', { name: 'Police zone', shape: 'circle', data: { lat: 7.0, lng: 38.4, r: 300 } }, OT);
    check('officer can add a zone for own agency', r.success, r);
    r = await api('geo_delete', { id: gid }, OT);
    check('officer cannot delete a national zone (404)', r._status === 404, r);
    r = await api('audit_list', {}, T);
    check('audit log records actions', r.success && r.data.rows.length > 10, r.data && r.data.rows.length);
    r = await api('user_save', { id: 1, name: 'National Admin', email: 'admin@x.et', role: 'viewer', agency_id: 0 }, T);
    check('last national admin cannot be demoted', !r.success, r);
    r = await api('user_delete', { id: officerId }, T);
    check('user can be deleted', r.success, r);
    r = await api('fleet_live', {}, OT);
    check('deleted user session is dead (401)', r._status === 401, r);

    console.log('Profiles: drivers, vehicle profile, documents');
    r = await api('fleet_live', {}, T);
    if (r.data.vehicles.filter(v => v.plate.indexOf('DEMO-') === 0).length === 0) { r = await api('demo_start', {}, T); }
    r = await api('drivers_list', {}, T);
    check('demo has 12 drivers', r.success && r.data.drivers.length === 12, r.data && r.data.drivers && r.data.drivers.length);
    check('a late licence shows as expired, an ending one as soon',
      r.data.drivers.filter(d => d.license_status === 'expired').length === 1 && r.data.drivers.filter(d => d.license_status === 'soon').length === 1);
    check('drivers are linked to vehicles', r.data.drivers.every(d => d.vehicle_id > 0 && d.plate.indexOf('DEMO-') === 0));
    const demoVeh = r.data.drivers[0].vehicle_id;
    r = await api('vehicle_profile', { id: demoVeh }, T);
    check('vehicle profile has make, driver and 4 papers', r.success && r.data.vehicle.make !== '' && r.data.driver && r.data.docs.length >= 3 && r.data.stats.days === 7, r);
    r = await api('docs_due', {}, T);
    check('papers that are late or ending are listed', r.success && r.data.due.length >= 3 && r.data.due.some(x => x.status === 'expired'), r.data);
    r = await api('driver_save', { name: 'Test Driver', phone: '0911000000', agency_id: agId, license_no: 'L-1', license_expiry: now + 5 * 86400, vehicle_id: 0, etel_id: 'ET-1001' }, T);
    check('driver is added', r.success, r);
    const drvId = r.data.id;
    r = await api('driver_save', { name: 'Bad', etel_id: 'no spaces allowed!' }, T);
    check('bad EtelID text is refused', !r.success, r);
    r = await api('driver_save', { id: drvId, name: 'Test Driver', agency_id: agId, photo: 'not-a-picture' }, T);
    check('a photo that is not a picture is refused', !r.success, r);
    const tiny = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    r = await api('driver_save', { id: drvId, name: 'Test Driver', agency_id: agId, license_no: 'L-1', license_expiry: now + 5 * 86400, photo: tiny }, T);
    check('a small picture is saved', r.success, r);
    r = await api('driver_get', { id: drvId }, T);
    check('driver profile returns the photo and licence status', r.success && r.data.driver.photo === tiny && r.data.driver.license_status === 'soon', r.data && r.data.driver);
    r = await api('driver_save', { id: drvId, name: 'Test Driver', agency_id: agId, vehicle_id: hbVeh }, T);
    check('driver cannot be put in a vehicle of another agency', !r.success, r);
    r = await api('vehicle_save', { plate: 'PL-1', agency_id: agId }, T);
    const plVeh = r.data.id;
    r = await api('driver_save', { id: drvId, name: 'Test Driver', agency_id: agId, vehicle_id: plVeh }, T);
    check('driver is put in a vehicle of the same agency', r.success, r);
    r = await api('driver_get', { id: drvId }, T);
    check('driver profile shows the vehicle', r.success && r.data.vehicle && r.data.vehicle.id === plVeh, r.data && r.data.vehicle);
    r = await api('vehicle_profile', { id: plVeh }, T);
    check('vehicle profile shows the driver', r.success && r.data.driver && r.data.driver.id === drvId && r.data.vehicle.driver_name === 'Test Driver', r.data && r.data.driver);
    r = await api('vehicle_profile_save', { id: plVeh, make: 'Toyota', model: 'Hilux', year: 1900 }, T);
    check('a year before 1950 is refused', !r.success, r);
    r = await api('vehicle_profile_save', { id: plVeh, make: 'Toyota', model: 'Hilux', year: 2021, color: 'White', vin: 'abc123', fuel: 'diesel', seats: 5, photo: tiny }, T);
    check('vehicle profile is saved', r.success, r);
    r = await api('vehicle_profile', { id: plVeh }, T);
    check('vehicle profile keeps the new fields', r.data.vehicle.make === 'Toyota' && r.data.vehicle.vin === 'ABC123' && r.data.vehicle.photo === tiny, r.data.vehicle);
    r = await api('doc_save', { owner_type: 'vehicle', owner_id: plVeh, doc_type: 'insurance', number: 'I-1', issued: now - 86400, expiry: now - 3600 }, T);
    check('a document is added', r.success, r);
    const docId = r.data.id;
    r = await api('doc_save', { owner_type: 'vehicle', owner_id: plVeh, doc_type: 'insurance', issued: now, expiry: now - 86400 }, T);
    check('expiry before issue date is refused', !r.success, r);
    r = await api('vehicle_profile', { id: plVeh }, T);
    check('late document shows as expired', r.data.docs.length === 1 && r.data.docs[0].status === 'expired', r.data.docs);
    r = await api('doc_save', { id: docId, owner_type: 'vehicle', owner_id: plVeh, doc_type: 'insurance', number: 'I-2', expiry: now + 90 * 86400 }, T);
    r = await api('vehicle_profile', { id: plVeh }, T);
    check('document can be changed', r.data.docs[0].number === 'I-2' && r.data.docs[0].status === 'ok', r.data.docs);
    r = await api('driver_save', { name: 'Nope' }, VT);
    check('viewer cannot add a driver (403)', r._status === 403, r);
    r = await api('user_save', { name: 'Officer Two', email: 'officer2@x.et', role: 'officer', agency_id: agId, password: 'officer-pass-456' }, T);
    r = await api('login', { email: 'officer2@x.et', password: 'officer-pass-456' });
    const OT2 = r.data.token;
    r = await api('driver_save', { name: 'Nope' }, OT2);
    check('officer cannot add a driver (403)', r._status === 403, r);
    r = await api('drivers_list', {}, VT);
    check('agency viewer sees only own agency drivers', r.success && r.data.drivers.length === 1 && r.data.drivers[0].id === drvId, r.data && r.data.drivers);
    r = await api('driver_save', { name: 'Health Driver', agency_id: ag2 }, T);
    const hDrv = r.data.id;
    r = await api('driver_get', { id: hDrv }, VT);
    check('agency viewer cannot open another agency driver (404)', r._status === 404, r);
    r = await api('vehicle_profile', { id: hbVeh }, VT);
    check('agency viewer cannot open another agency vehicle profile (404)', r._status === 404, r);
    r = await api('doc_save', { owner_type: 'vehicle', owner_id: plVeh, doc_type: 'insurance' }, VT);
    check('viewer cannot add a document (403)', r._status === 403, r);
    r = await api('doc_delete', { id: docId }, T);
    check('document is deleted', r.success, r);
    r = await api('driver_delete', { id: drvId }, T);
    check('driver is deleted', r.success, r);
    r = await api('vehicle_profile', { id: plVeh }, T);
    check('vehicle has no driver after the driver is deleted', r.data.driver === null && r.data.vehicle.driver_id === 0, r.data.vehicle);

    r = await api('demo_stop', {}, T);
    r = await api('drivers_list', {}, T);
    check('removing the demo also removes demo drivers', r.success && r.data.drivers.every(d => !d.is_demo), r.data && r.data.drivers.length);
    r = await api('docs_due', {}, T);
    check('and their papers are gone from the due list', r.success && r.data.due.every(x => x.owner.indexOf('DEMO-') !== 0), r.data);

    console.log('Phase 2: sign in with EtelID');
    r = await api('setup_status');
    check('setup_status says EtelID is on', r.success && r.data.etelid === true, r);
    r = await api('user_save', { name: 'Abel Officer', etel_id: 'et-100', role: 'officer', agency_id: agId }, T);
    check('person added by EtelID only (no email, no password)', r.success, r);
    const eoId = r.data.id;
    r = await api('users_list', {}, T);
    check('team list shows the EtelID in capitals', r.data.users.some(x => x.id === eoId && x.etel_id === 'ET-100'), r.data.users);
    r = await api('user_save', { name: 'Copy', etel_id: 'ET-100', role: 'viewer', agency_id: agId }, T);
    check('same EtelID cannot be linked twice', !r.success, r);
    r = await api('user_save', { name: 'Odd', etel_id: 'no spaces!', role: 'viewer' }, T);
    check('bad EtelID text is refused', !r.success, r);
    r = await api('user_save', { name: 'Nobody', role: 'viewer' }, T);
    check('a person needs an email or an EtelID', !r.success, r);
    r = await api('login', { email: 'et-100@etelid.invalid', password: 'good-pass-123' });
    check('EtelID-only person cannot sign in by password', r._status === 401, r);
    r = await api('login_etelid', { identifier: 'ET-100', password: 'wrong-wrong-1' });
    check('wrong EtelID password: generic 401', r._status === 401 && r.message === 'EtelID or password is not correct', r);
    r = await api('login_etelid', { identifier: 'ET-999', password: 'good-pass-123' });
    check('unknown EtelID: the same generic 401', r._status === 401 && r.message === 'EtelID or password is not correct', r);
    r = await api('login_etelid', { identifier: 'ET-100', password: '' });
    check('empty password refused', !r.success, r);
    r = await api('login_etelid', { identifier: 'ET-100', password: 'good-pass-123' });
    check('EtelID sign-in works for a linked person', r.success && /^[a-f0-9]{64}$/.test(r.data.token) && r.data.user.role === 'officer' && r.data.user.agency_id === agId, r);
    const ET = r.data.token;
    r = await api('me', {}, ET);
    check('EtelID session can be used (me)', r.success && r.data.role === 'officer', r);
    r = await api('vehicle_save', { plate: 'NOPE-2' }, ET);
    check('EtelID officer keeps officer limits (403)', r._status === 403, r);
    r = await api('login_etelid', { identifier: '+251911000100', password: 'good-pass-123' });
    check('phone number works as the identifier', r.success && r.data.user.id === eoId, r);
    r = await api('login_etelid', { identifier: 'ET-400', password: 'good-pass-123' });
    check('valid EtelID with no Etel Track access is refused (403)', r._status === 403 && /no access/.test(r.message), r);
    r = await api('user_save', { name: 'Caleb', etel_id: 'ET-300', role: 'viewer', agency_id: agId }, T);
    r = await api('login_etelid', { identifier: 'ET-300', password: 'good-pass-123' });
    check('suspended EtelID message is passed on (403)', r._status === 403 && /suspended/.test(r.message), r);
    r = await api('user_save', { name: 'Beza', etel_id: 'ET-200', role: 'viewer', agency_id: agId }, T);
    r = await api('login_etelid', { identifier: 'ET-200', password: 'good-pass-123' });
    check('two-step: asks for the code', r._status === 401 && r.requires_2fa === true, r);
    r = await api('login_etelid', { identifier: 'ET-200', password: 'good-pass-123', totp_code: '000000' });
    check('two-step: wrong code asks again', r._status === 401 && r.requires_2fa === true, r);
    r = await api('login_etelid', { identifier: 'ET-200', password: 'good-pass-123', totp_code: '123456' });
    check('two-step: right code signs in', r.success && r.data.user.role === 'viewer', r);
    r = await api('etelid_lookup', { identifier: 'ET-100' }, T);
    check('lookup returns only four fields', r.success && r.data.full_name === 'Abel Tesfaye' && Object.keys(r.data).sort().join() === 'etel_id,full_name,phone,status', r);
    r = await api('etelid_lookup', { identifier: 'ET-999' }, T);
    check('lookup: unknown EtelID is 404', r._status === 404, r);
    r = await api('etelid_lookup', { identifier: 'ET-100' }, ET);
    check('officer cannot use lookup (403)', r._status === 403, r);
    r = await api('user_save', { id: eoId, name: 'Abel Officer', etel_id: 'ET-100', role: 'officer', agency_id: agId, active: 0 }, T);
    check('person can be switched off', r.success, r);
    r = await api('login_etelid', { identifier: 'ET-100', password: 'good-pass-123' });
    check('a switched-off person cannot sign in with EtelID (403)', r._status === 403, r);
    r = await api('audit_list', {}, T);
    check('audit log records EtelID sign-ins and denials', r.data.rows.some(x => x.detail === 'Signed in with EtelID') && r.data.rows.some(x => x.action === 'login_denied'), r.data.rows.slice(0, 5));
    // a second server without the key: EtelID must be off
    const srv2 = spawn('php', ['-S', '127.0.0.1:8101', '-t', root], { env: Object.assign({}, baseEnv, { TRK_ETELID_KEY: '' }), stdio: 'ignore' });
    await sleep(700);
    const j2 = await (await fetch('http://127.0.0.1:8101/api/boot.php?action=setup_status', { method: 'POST', body: '{}' })).json();
    check('without a key EtelID is off', j2.success && j2.data.etelid === false, j2);
    const r3 = await fetch('http://127.0.0.1:8101/api/boot.php?action=login_etelid', { method: 'POST', body: JSON.stringify({ identifier: 'ET-100', password: 'good-pass-123' }) });
    check('without a key EtelID sign-in is refused (503)', r3.status === 503, r3.status);
    srv2.kill();
    // a wrong key at the EtelID side: the sign-in must fail closed, not let anyone in
    const srv3 = spawn('php', ['-S', '127.0.0.1:8102', '-t', root], { env: Object.assign({}, baseEnv, { TRK_ETELID_KEY: 'a-wrong-key-a-wrong-key-1234', TRK_ETELID_BASE: 'http://127.0.0.1:8100/service/' }), stdio: 'ignore' });
    await sleep(700);
    await api('user_save', { id: eoId, name: 'Abel Officer', etel_id: 'ET-100', role: 'officer', agency_id: agId, active: 1 }, T);
    const r4 = await fetch('http://127.0.0.1:8102/api/boot.php?action=login_etelid', { method: 'POST', body: JSON.stringify({ identifier: 'ET-100', password: 'good-pass-123' }) });
    const j4 = await r4.json();
    check('a wrong service key never signs anyone in', !j4.success && !(j4.data && j4.data.token), j4);
    srv3.kill();

    console.log('Phase 3: alerts to people and PDF report');
    const TG = 'http://127.0.0.1:8105/';
    await fetch(TG + '_reset');
    const sent = async () => (await (await fetch(TG + '_sent')).json());
    const mails = () => fs.existsSync(mailFile) ? fs.readFileSync(mailFile, 'utf8').trim().split('\n').filter(Boolean).map(x => JSON.parse(x)) : [];
    const runCron = () => execFileSync('php', [path.join(root, 'api', 'cron.php')], { env: Object.assign({}, baseEnv, tgEnv) }).toString();
    r = await fetch(BASE + '/api/boot.php?action=notify_get'); check('notify needs sign-in (401)', r.status === 401);
    r = await api('notify_get', {}, T);
    check('notify_get: Telegram is set up, nothing linked yet', r.success && r.data.telegram_server === true && r.data.tg_linked === false && r.data.email === 'admin@x.et' && r.data.mail_on === 0, r);
    r = await api('notify_save', { mail_on: 0, tg_on: 1, min_sev: 'warning' }, T);
    check('cannot turn Telegram on before connecting', !r.success, r);
    r = await api('notify_save', { mail_on: 1, tg_on: 0, min_sev: 'bogus' }, T);
    check('bad alert level refused', !r.success, r);
    r = await api('notify_tg_check', {}, T);
    check('check without a code is refused', !r.success, r);
    r = await api('notify_tg_link', {}, T);
    check('link gives a code and the bot name', r.success && /^[A-F0-9]{8}$/.test(r.data.code) && r.data.bot === 'EtelTrackTestBot', r);
    const tgCode = r.data.code;
    await fetch(TG + '_push?chat=555&text=hello');
    r = await api('notify_tg_check', {}, T);
    check('a message without the code does not link', !r.success, r);
    await fetch(TG + '_push?chat=-100777&type=group&text=' + tgCode);
    r = await api('notify_tg_check', {}, T);
    check('the code in a group chat does not link', !r.success, r);
    await fetch(TG + '_push?chat=4242&text=' + encodeURIComponent('/start ' + tgCode));
    r = await api('notify_tg_check', {}, T);
    check('private message with the code links Telegram', r.success, r);
    let s1 = await sent();
    check('a confirmation is sent to the chat', s1.length === 1 && s1[0].chat === '4242', s1);
    r = await api('notify_get', {}, T);
    check('Telegram shows linked and on', r.data.tg_linked === true && r.data.tg_on === 1, r.data);
    r = await api('notify_save', { mail_on: 1, tg_on: 1, min_sev: 'warning', report_on: 1 }, T);
    check('settings saved', r.success, r);
    // a second person in another agency who wants email
    r = await api('user_save', { name: 'Health Officer', email: 'health@x.et', role: 'officer', agency_id: ag2, password: 'health-pass-1234' }, T);
    let HO = (await api('login', { email: 'health@x.et', password: 'health-pass-1234' })).data.token;
    r = await api('notify_save', { mail_on: 1, tg_on: 0, min_sev: 'all' }, HO);
    check('another person saves email alerts', r.success, r);
    // a real alert from a device
    r = await api('vehicle_save', { plate: 'NT-1', agency_id: agId, speed_limit: 50 }, T);
    const ntCode = r.data.device_code, ntKey = r.data.device_key;
    await dev('id=' + ntCode + '&key=' + ntKey + '&lat=7.06&lng=38.47&spd=20&ign=1');
    await sleep(1200);
    await dev('id=' + ntCode + '&key=' + ntKey + '&lat=7.0601&lng=38.4701&spd=90&ign=1');
    r = await api('notify_get', {}, T);
    check('the alert is queued, not yet sent', r.data.recent.some(x => /NT-1/.test(x.body) && x.sent_ts === 0), r.data.recent);
    let out = runCron();
    check('cron sends the queue', /queue: sent [1-9]/.test(out), out);
    let s2 = await sent();
    check('Telegram got the speed alert', s2.some(x => x.chat === '4242' && /NT-1 at 90 km\/h/.test(x.text) && /openstreetmap/.test(x.text)), s2);
    let m1 = mails();
    check('email got the speed alert with a WARNING subject', m1.some(x => x.to === 'admin@x.et' && /WARNING/.test(x.subject) && /NT-1/.test(x.subject)), m1);
    check('a person of another agency gets nothing about it', !m1.some(x => x.to === 'health@x.et'), m1);
    const nS = (await sent()).length, nM = mails().length;
    out = runCron();
    check('nothing is sent twice', (await sent()).length === nS && mails().length === nM, out);
    // level: critical only
    r = await api('notify_save', { mail_on: 1, tg_on: 1, min_sev: 'critical' }, T);
    await sleep(1200);
    await dev('id=' + ntCode + '&key=' + ntKey + '&lat=7.0602&lng=38.4702&spd=10&ign=1&bat=9&sos=1');
    runCron();
    let s3 = await sent();
    check('critical-only: the emergency arrives', s3.some(x => /EMERGENCY/.test(x.text)), s3);
    check('critical-only: the battery warning does not', !s3.some(x => /battery/.test(x.text)), s3);
    // test message and unlink
    r = await api('notify_test', {}, T);
    check('test message goes to both channels', r.success && r.data.sent === 2 && r.data.failed === 0, r);
    r = await api('notify_tg_unlink', {}, T);
    r = await api('notify_get', {}, T);
    check('unlink turns Telegram off', r.data.tg_linked === false && r.data.tg_on === 0, r.data);
    // a person with no email cannot turn email on
    r = await api('login_etelid', { identifier: 'ET-200', password: 'good-pass-123', totp_code: '123456' });
    const E2 = r.data.token;
    r = await api('notify_save', { mail_on: 1, tg_on: 0, min_sev: 'warning' }, E2);
    check('EtelID-only person (no email) cannot turn on email', !r.success && /email/.test(r.message), r);
    r = await api('notify_get', {}, E2);
    check('their email shows as empty', r.success && r.data.email === '', r.data);
    // PDF report
    r = await api('report_pdf', { from: Math.floor(Date.now() / 1000) - 7 * 86400 }, T);
    const pdfBytes = Buffer.from(r.data.pdf_b64, 'base64'), pdfTxt = pdfBytes.toString('latin1');
    check('PDF report: real PDF with a title and the vehicle', r.success && pdfTxt.startsWith('%PDF-1.4') && pdfTxt.trim().endsWith('%%EOF') && /Fleet report/.test(pdfTxt) && /NT-1/.test(pdfTxt) && /\.pdf$/.test(r.data.name), pdfTxt.slice(0, 40));
    fs.writeFileSync(path.join(path.dirname(dbFile), 'report.pdf'), pdfBytes);
    r = await api('report_pdf', { from: Math.floor(Date.now() / 1000) - 7 * 86400 }, HO);
    const hoPdf = Buffer.from(r.data.pdf_b64, 'base64').toString('latin1');
    check('PDF of an agency person has only that agency (title and no NT-1)', /Test Health Unit/.test(hoPdf) && !/NT-1/.test(hoPdf), hoPdf.slice(0, 60));
    r = await api('report_pdf', { from: 1, to: Math.floor(Date.now() / 1000) }, T);
    check('PDF range over 31 days refused', !r.success, r);
    r = await api('report_mail_me', {}, T);
    const m2 = mails().filter(x => /Fleet report/.test(x.subject));
    check('report is emailed with a PDF attached', r.success && m2.length === 1 && /\.pdf$/.test(m2[0].att) && m2[0].att_bytes > 800, m2);
    r = await api('report_mail_me', {}, E2);
    check('no email address: report mail refused', !r.success, r);
    r = await fetch(BASE + '/api/cron.php');
    check('cron cannot be run from the web without a key (403)', r.status === 403, r.status);
    r = await api('user_delete', { id: (await api('users_list', {}, T)).data.users.filter(x => x.email === 'health@x.et')[0].id }, T);
    check('a person can be deleted after using notifications', r.success, r);

    console.log('Email through our own mailbox (SMTP)');
    // A tiny pretend mail server (plain, localhost only). It accepts one login and keeps what it receives.
    const got = { msgs: [], auth: [] };
    const net = require('net');
    const onSock = (sock) => {
      let mode = 'cmd', user = null, buf = '', data = '', from = '', rcpt = '';
      sock.write('220 mock ESMTP\r\n');
      sock.on('data', (chunk) => {
        buf += chunk.toString('latin1');
        let i;
        while ((i = buf.indexOf('\r\n')) >= 0) {
          const line = buf.slice(0, i); buf = buf.slice(i + 2);
          if (mode === 'data') { if (line === '.') { got.msgs.push({ from, rcpt, data }); mode = 'cmd'; sock.write('250 queued\r\n'); } else { data += line + '\r\n'; } continue; }
          if (mode === 'user') { user = Buffer.from(line, 'base64').toString(); mode = 'pass'; sock.write('334 UGFzc3dvcmQ6\r\n'); continue; }
          if (mode === 'pass') { const pw = Buffer.from(line, 'base64').toString(); mode = 'cmd'; got.auth.push([user, pw]); sock.write(user === 'alerts@etel.test' && pw === 'mailbox-pass-1' ? '235 ok\r\n' : '535 5.7.8 bad credentials\r\n'); continue; }
          const c = line.toUpperCase();
          if (c.startsWith('EHLO')) { sock.write('250-mock\r\n250 AUTH LOGIN\r\n'); }
          else if (c === 'AUTH LOGIN') { mode = 'user'; sock.write('334 VXNlcm5hbWU6\r\n'); }
          else if (c.startsWith('MAIL FROM:')) { from = line.slice(10); sock.write('250 ok\r\n'); }
          else if (c.startsWith('RCPT TO:')) { rcpt = line.slice(8); sock.write('250 ok\r\n'); }
          else if (c === 'DATA') { mode = 'data'; data = ''; sock.write('354 go\r\n'); }
          else if (c === 'QUIT') { sock.write('221 bye\r\n'); sock.end(); }
          else { sock.write('250 ok\r\n'); }
        }
      });
    };
    const smtp = net.createServer(onSock);
    await new Promise(res => smtp.listen(8107, '127.0.0.1', res));
    const smtpEnv = (pw) => ({ TRK_SMTP_HOST: '127.0.0.1', TRK_SMTP_PORT: '8107', TRK_SMTP_SECURE: 'none', TRK_SMTP_USER: 'alerts@etel.test', TRK_SMTP_PASS: pw, TRK_TG_TOKEN: 'test-tg-token-0123456789', TRK_TG_BASE: 'http://127.0.0.1:8105/bot/' });
    const srvS = spawn('php', ['-S', '127.0.0.1:8103', '-t', root], { env: Object.assign({}, baseEnv, smtpEnv('mailbox-pass-1')), stdio: 'ignore' });
    const srvB = spawn('php', ['-S', '127.0.0.1:8108', '-t', root], { env: Object.assign({}, baseEnv, smtpEnv('wrong-pass')), stdio: 'ignore' });
    await sleep(900);
    const apiAt = async (port, action, data, token) => (await (await fetch('http://127.0.0.1:' + port + '/api/boot.php?action=' + action, { method: 'POST', headers: { 'X-Track-Token': token }, body: JSON.stringify(data || {}) })).json());
    r = await apiAt(8103, 'notify_get', {}, T);
    check('page says mails come from the mailbox', r.success && r.data.mail_smtp === true && r.data.mail_from === 'alerts@etel.test', r.data);
    r = await apiAt(8103, 'report_mail_me', {}, T);
    check('report mail goes through the mailbox (SMTP)', r.success && got.msgs.length === 1, r);
    const gm = got.msgs[0] || { data: '', from: '', rcpt: '' };
    check('logged in with the mailbox user and password', got.auth.length >= 1 && got.auth[0][0] === 'alerts@etel.test' && got.auth[0][1] === 'mailbox-pass-1', got.auth);
    check('sender is the mailbox, recipient is the person', /alerts@etel\.test/.test(gm.from) && /admin@x\.et/.test(gm.rcpt), [gm.from, gm.rcpt]);
    check('message has From, To, Date, Message-ID, Subject and a PDF', /^From: Etel Track <alerts@etel\.test>/m.test(gm.data) && /^Date: /m.test(gm.data) && /^Message-ID: <[a-f0-9]+@etel\.test>/m.test(gm.data) && /^Subject: =\?UTF-8\?B\?/m.test(gm.data) && /application\/pdf/.test(gm.data) && /filename="etel-track-report-/.test(gm.data), gm.data.slice(0, 400));
    r = await apiAt(8108, 'report_mail_me', {}, T);
    check('wrong mailbox password: clear error, no password in it', !r.success && /SMTP: 535/.test(r.message) && !/wrong-pass/.test(JSON.stringify(r)), r);
    // The real-world way: SSL on port 465 (self-made certificate, so verification is switched off for this test only)
    const tlsMod = require('tls'), cdir = path.dirname(dbFile);
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost', '-keyout', path.join(cdir, 'k.pem'), '-out', path.join(cdir, 'c.pem')], { stdio: 'ignore' });
    const smtpTls = tlsMod.createServer({ key: fs.readFileSync(path.join(cdir, 'k.pem')), cert: fs.readFileSync(path.join(cdir, 'c.pem')) }, onSock);
    await new Promise(res => smtpTls.listen(8109, '127.0.0.1', res));
    const srvT = spawn('php', ['-S', '127.0.0.1:8110', '-t', root], { env: Object.assign({}, baseEnv, smtpEnv('mailbox-pass-1'), { TRK_SMTP_PORT: '8109', TRK_SMTP_SECURE: 'ssl', TRK_SMTP_NOVERIFY: '1' }), stdio: 'ignore' });
    await sleep(900);
    r = await apiAt(8110, 'notify_test', {}, T);
    check('SSL (port 465 style) mailbox login and send works', got.msgs.length === 2, [r, got.msgs.length]);
    r = await apiAt(8110, 'report_mail_me', {}, T);
    srvT.kill(); smtpTls.close();
    srvS.kill(); srvB.kill(); smtp.close();

    console.log('Phase 4: trips, driver score, service reminders');
    // the server's day is the Addis Ababa day (UTC+3), whatever time zone this computer is in
    const dayStart = (() => { const d = new Date(Date.now() + 3 * 3600 * 1000); return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / 1000) - 3 * 3600; })();
    const nowS = Math.floor(Date.now() / 1000);
    const cronEnv = Object.assign({}, baseEnv, tgEnv, { TRK_CRON_FORCE: '1', TRK_HOOK_LOCAL: '1' });
    const runCron2 = () => execFileSync('php', [path.join(root, 'api', 'cron.php')], { env: cronEnv }).toString();
    async function sendPoints(code, key, pts) {
      for (let i = 0; i < pts.length; i += 100) {
        const j = await (await fetch(BASE + '/api/device.php?fmt=json', { method: 'POST', body: JSON.stringify({ id: code, key: key, points: pts.slice(i, i + 100) }) })).json();
        if (!j.success) { return false; }
      }
      return true;
    }
    r = await api('vehicle_save', { plate: 'CARE-1', agency_id: agId, speed_limit: 50 }, T);
    const cVid = r.data.id, cCode = r.data.device_code, cKey = r.data.device_key;
    r = await api('driver_save', { name: 'Care Driver', agency_id: agId, vehicle_id: cVid }, T);
    const cDrv = r.data.id;
    r = await api('geo_save', { name: 'Care Depot', shape: 'circle', data: { lat: 7.05, lng: 38.47, r: 300 }, rule: 'both' }, T);
    check('Phase 4 setup (vehicle, driver, zone)', cVid > 0 && cDrv > 0 && r.success, r);
    if (nowS - dayStart < 3000) {
      console.log('  skip trips and score checks (it is within 50 minutes after midnight; the data would cross two days)');
    } else {
      const t0 = nowS - 2300, pts = [];
      const lat = (i) => 7.05 + i * 0.0005;
      for (let i = 0; i < 240; i++) {       // trip A: 20 minutes
        let spd = 40; if (i >= 60 && i < 72) { spd = 75; } if (i === 100) { spd = 60; } if (i === 101) { spd = 10; } if (i === 150) { spd = 20; } if (i === 151) { spd = 65; }
        pts.push({ ts: t0 + i * 5, lat: lat(i), lng: 38.47, spd: spd, ign: 1 });
      }
      for (let i = 0; i < 120; i++) { pts.push({ ts: t0 + (240 + i) * 5, lat: lat(239), lng: 38.47, spd: 0, ign: 0 }); }   // 10 minutes standing
      for (let i = 0; i < 60; i++) { pts.push({ ts: t0 + (360 + i) * 5, lat: lat(239 + i), lng: 38.47, spd: 40, ign: 1 }); }   // trip B: 5 minutes
      check('driving points accepted', await sendPoints(cCode, cKey, pts));
      r = await api('maint_list', { vehicle_id: cVid }, T);
      check('odometer adds up the driven distance', r.success && Math.abs(r.data.odo_km - 16.6) <= 1, r.data);
      r = await api('trips_list', { vehicle_id: cVid, days: 1 }, T);
      check('two trips found (the 10 minute stop splits them)', r.success && r.data.trips.length === 2, r.data.trips && r.data.trips.map(x => [x.start_ts - t0, x.km]));
      const tA = r.data.trips[1], tB = r.data.trips[0];
      check('trip A: start time, distance, duration, top speed', tA.start_ts === t0 && Math.abs(tA.km - 13.3) < 0.6 && Math.abs(tA.dur - 1195) < 30 && tA.max_speed === 75, tA);
      check('trip A starts in the Depot zone', tA.start_zone === 'Care Depot' && tA.end_zone === '', [tA.start_zone, tA.end_zone]);
      check('trip B is the later, shorter one', tB.start_ts > tA.end_ts && tB.km > 2.5 && tB.km < 4, tB);
      r = await api('score_get', { vehicle_id: cVid, days: 7 }, T);
      const sc = r.data.score;
      check('score: distance, one harsh brake, one harsh acceleration', r.success && Math.abs(sc.km - 16.6) < 1 && sc.brakes === 1 && sc.accels === 1, sc);
      check('score: speeding time is counted and the grade is poor', sc.over_pct > 3 && sc.score >= 40 && sc.score <= 65 && sc.grade === 'poor', sc);
      r = await api('score_get', { driver_id: cDrv, days: 7 }, T);
      check('the driver gets the same score as the vehicle', r.success && r.data.score.score === sc.score && r.data.score.km === sc.km, r);
      r = await api('scores_list', {}, T);
      check('scores list has the driver and is complete', r.success && r.data.scores[cDrv] && r.data.scores[cDrv].score === sc.score && r.data.complete === true, r);
    }
    // yesterday's driving, posted late (history only), is found by the score and by the cron job
    r = await api('vehicle_save', { plate: 'CARE-2', agency_id: agId, speed_limit: 80 }, T);
    const c2 = r.data;
    const ptsY = []; for (let i = 0; i < 90; i++) { ptsY.push({ ts: dayStart - 43200 + i * 10, lat: 7.1 + i * 0.0008, lng: 38.5, spd: 60, ign: 1 }); }
    check('yesterday points accepted', await sendPoints(c2.device_code, c2.device_key, ptsY));
    out = runCron2();
    r = await api('score_get', { vehicle_id: c2.id, days: 7 }, T);
    check('yesterday counts for the score (about 7.6 km, a good driver)', r.success && Math.abs(r.data.score.km - 7.7) < 1 && r.data.score.grade === 'good', r.data.score);
    // permissions
    r = await api('user_save', { name: 'Care Health', email: 'carehealth@x.et', role: 'officer', agency_id: ag2, password: 'care-health-pass-1' }, T);
    HO = (await api('login', { email: 'carehealth@x.et', password: 'care-health-pass-1' })).data.token;
    r = await api('score_get', { vehicle_id: cVid }, HO);
    check('another agency cannot see the score (404)', r._status === 404, r);
    r = await api('trips_list', { vehicle_id: cVid }, HO);
    check('another agency cannot see the trips (404)', r._status === 404, r);
    // service reminders
    r = await api('maint_save', { vehicle_id: cVid, title: 'Oil change', every_km: 5000, every_days: 180 }, T);
    const mOil = r.data.id;
    r = await api('maint_save', { vehicle_id: cVid, title: 'Brakes', every_km: 5000, last_odo: -6000 }, T);
    const mBr = r.data.id;
    r = await api('maint_save', { vehicle_id: cVid, title: 'Tyres', every_km: 100 }, T);
    r = await api('maint_save', { vehicle_id: cVid, title: 'Nothing' }, T);
    check('a reminder needs an interval', !r.success, r);
    r = await api('maint_list', { vehicle_id: cVid }, T);
    const st = {}; r.data.items.forEach(x => { st[x.title] = x; });
    check('oil is ok, brakes are due, tyres are coming up', st['Oil change'].status === 'ok' && st['Brakes'].status === 'due' && st['Tyres'].status === 'soon', r.data.items.map(x => [x.title, x.status, x.left_km]));
    check('days left are counted too', st['Oil change'].left_days === 180 || st['Oil change'].left_days === 179, st['Oil change']);
    r = await api('maint_due', {}, T);
    check('the due list has brakes first, then tyres', r.success && r.data.due.length >= 2 && r.data.due[0].title === 'Brakes', r.data.due);
    out = runCron2();
    r = await api('alerts_list', { status: 'open', type: 'maint' }, T);
    check('cron raises one alert for brakes and one for tyres', r.success && r.data.alerts.filter(a => /Brakes is due/.test(a.message)).length === 1 && r.data.alerts.filter(a => /Tyres is coming up/.test(a.message)).length === 1, r.data.alerts.map(a => a.message));
    runCron2();
    r = await api('alerts_list', { status: 'open', type: 'maint' }, T);
    check('a second run does not repeat the alerts', r.data.alerts.filter(a => /Brakes is due/.test(a.message)).length === 1, r.data.alerts.length);
    r = await api('maint_done', { id: mBr }, T);
    r = await api('maint_list', { vehicle_id: cVid }, T);
    check('marking brakes done starts counting again', r.data.items.filter(x => x.title === 'Brakes')[0].status === 'ok', r.data.items);
    r = await api('odo_set', { vehicle_id: cVid, km: 45000 }, T);
    r = await api('maint_list', { vehicle_id: cVid }, T);
    check('odometer set to the dashboard reading; reminders keep their progress', r.data.odo_km === 45000 && r.data.items.filter(x => x.title === 'Oil change')[0].status === 'ok' && r.data.items.filter(x => x.title === 'Tyres')[0].status === 'soon', r.data);
    r = await api('maint_save', { id: mOil, vehicle_id: cVid, title: 'Oil change', every_km: 5000, every_days: 180, note: 'Use 5W-30' }, T);
    check('a reminder can be edited', r.success, r);
    r = await api('maint_list', { vehicle_id: cVid }, HO);
    check('another agency cannot see service reminders (404)', r._status === 404, r);
    r = await api('maint_delete', { id: mBr }, T);
    check('a reminder can be deleted', r.success, r);
    // papers: an expiring paper raises one alert
    r = await api('doc_save', { owner_type: 'vehicle', owner_id: cVid, doc_type: 'insurance', number: 'CI-1', issued: nowS - 86400, expiry: nowS + 5 * 86400 }, T);
    runCron2(); runCron2();
    r = await api('alerts_list', { status: 'open', type: 'paper' }, T);
    check('an expiring paper raises exactly one alert', r.success && r.data.alerts.filter(a => /CARE-1: Insurance expires in/.test(a.message)).length === 1, r.data.alerts.map(a => a.message));
    r = await api('maint_save', { vehicle_id: cVid, title: 'X', every_km: 5 }, { x: 1 });
    check('no token: refused', r._status === 401 || !r.success);

    console.log('Phase 5: Traccar link and sensors');
    const TCK = 'traccar-test-key-0123456789ab';
    const tcPost = async (body, key) => { const x = await fetch(BASE + '/api/traccar.php' + (key === null ? '' : '?key=' + (key || TCK)), { method: 'POST', body: JSON.stringify(body) }); return Object.assign(await x.json(), { _status: x.status }); };
    const posOf = (uid, o) => ({ device: { uniqueId: uid }, position: Object.assign({ valid: true, latitude: 7.06, longitude: 38.48, speed: 10, course: 90, fixTime: new Date().toISOString(), attributes: {} }, o) });
    r = await api('vehicle_save', { plate: 'TCR-1', agency_id: agId, speed_limit: 60 }, T);
    const tVid = r.data.id;
    r = await tcPost(posOf('358000000000001'), null);
    check('Traccar link: no key is refused', r._status === 403, r);
    r = await tcPost(posOf('358000000000001'), 'wrong-wrong-wrong-wrong-wrong');
    check('Traccar link: wrong key is refused', r._status === 403, r);
    r = await tcPost(posOf('358000000000001'));
    check('Traccar link: unknown tracker is refused (404)', r._status === 404, r);
    r = await api('vehicle_profile_save', { id: tVid, imei: '358000000000001', temp_max: 8 }, T);
    check('tracker ID (IMEI) and temperature limit are saved', r.success, r);
    r = await api('vehicle_profile', { id: tVid }, T);
    check('profile shows the tracker ID', r.data.vehicle.imei === '358000000000001' && r.data.vehicle.temp_max === 8, r.data.vehicle);
    r = await api('vehicle_save', { plate: 'TCR-2', agency_id: agId, speed_limit: 60 }, T);
    const tVid2 = r.data.id;
    r = await api('vehicle_profile_save', { id: tVid2, imei: '358000000000001' }, T);
    check('the same tracker ID cannot be used twice', !r.success, r);
    r = await tcPost(posOf('358000000000001', { speed: 50, attributes: { ignition: true, batteryLevel: 80, fuel: 70, temp1: 5.5, power: 12.4, door: false } }));
    check('Traccar position is accepted', r.success, r);
    r = await api('fleet_live', {}, T);
    const lv = r.data.vehicles.filter(x => x.plate === 'TCR-1')[0];
    check('speed is converted from knots (50 kn = 92.6 km/h)', lv && Math.abs(lv.speed - 92.6) < 0.2 && lv.ign === 1 && lv.bat === 80, lv);
    r = await api('sens_get', { vehicle_id: tVid }, T);
    check('sensor values are stored', r.success && r.data.latest.fuel.v === 70 && r.data.latest.temp.v === 5.5 && r.data.latest.pwr.v === 12.4 && r.data.latest.door.v === 0, r.data);
    r = await api('alerts_list', { status: 'open' }, T);
    check('no sensor alert yet', r.data.alerts.filter(a => /TCR-1/.test(a.message) && /fuel|power|temperature|door/.test(a.message)).length === 0, r.data.alerts.map(a => a.message));
    await sleep(1200);
    r = await tcPost(posOf('358000000000001', { latitude: 7.0601, speed: 0, fixTime: new Date().toISOString(), attributes: { ignition: false, fuel: 40, temp1: 11, power: 2.1, door: true } }));
    check('second Traccar position is accepted', r.success, r);
    r = await api('alerts_list', { status: 'open' }, T);
    const sm = r.data.alerts.filter(a => /TCR-1/.test(a.message)).map(a => a.type);
    check('fuel drop, power cut, high temperature and door alerts are raised', ['fuel', 'power', 'temp', 'door'].every(x => sm.indexOf(x) >= 0), sm);
    r = await api('sens_get', { vehicle_id: tVid }, T);
    check('sensor history has the readings', r.data.series.fuel.length === 2 && r.data.series.door.length === 2, r.data.series);
    await sleep(1200);
    r = await tcPost(posOf('358000000000001', { attributes: { fuel: 10, power: 1 } }));
    r = await api('alerts_list', { status: 'open' }, T);
    check('alerts are not repeated within their cooldown', r.data.alerts.filter(a => /TCR-1/.test(a.message) && a.type === 'fuel').length === 1 && r.data.alerts.filter(a => a.type === 'power' && /TCR-1/.test(a.message)).length === 1);
    r = await tcPost({ device: { uniqueId: 'x' }, position: { valid: false } });
    check('Traccar position without a GPS fix is ignored', r._status === 404 || r.success, r);
    r = await api('traccar_info', {}, T);
    check('traccar_info says the link is on', r.success && r.data.enabled === true && r.data.url.indexOf('/api/traccar.php?key=') > 0 && r.data.vehicles === 1 && JSON.stringify(r).indexOf(TCK) < 0, r);
    // plain device endpoint takes sensors too
    r = await api('vehicle_save', { plate: 'TCR-3', agency_id: agId, speed_limit: 60 }, T);
    const d3 = await dev('id=' + r.data.device_code + '&key=' + r.data.device_key + '&lat=7.07&lng=38.49&spd=5&fuel=55&temp=20&pwr=13&door=1');
    check('the plain device endpoint accepts sensor values', d3.text.indexOf('OK') === 0, d3);
    r = await api('sens_get', { vehicle_id: r.data.id }, T);
    check('plain device sensor values are shown', r.success && r.data.latest.fuel.v === 55 && r.data.latest.door.v === 1, r.data);
    r = await api('traccar_info', {}, HO);
    check('traccar_info is for admins only', !r.success && r._status === 403, r);
    r = await api('sens_get', { vehicle_id: tVid }, HO);
    check('another agency cannot read the sensors (404)', r._status === 404, r);

    console.log('Phase 6: share links, API keys, webhooks');
    const cryptoM = require('crypto');
    // The receiver lives in this process, so the cron worker must run without blocking it
    const runCronA = () => new Promise(res => require('child_process').execFile('php', [path.join(root, 'api', 'cron.php')], { env: cronEnv }, (e, out) => res(out)));
    const hits = [];
    const whRecv = require('http').createServer((rq, rs) => {
      let b = ''; rq.on('data', c => b += c); rq.on('end', () => { hits.push({ url: rq.url, h: rq.headers, body: b }); rs.statusCode = rq.url === '/fail' ? 500 : 200; rs.end('ok'); });
    }).listen(8110, '127.0.0.1');
    const whSig = (body, secret) => 'sha256=' + cryptoM.createHmac('sha256', secret).update(body).digest('hex');
    const getJ = async (u, h) => { const x = await fetch(BASE + u, { headers: h || {} }); return Object.assign(await x.json(), { _status: x.status }); };
    r = await api('vehicle_save', { plate: 'CON-1', agency_id: agId, speed_limit: 30 }, T);
    const kVid = r.data.id, kCode = r.data.device_code, kKey = r.data.device_key;
    await dev('id=' + kCode + '&key=' + kKey + '&lat=7.1&lng=38.5&spd=12&ign=1');
    r = await api('vehicle_save', { plate: 'CON-2', agency_id: ag2, speed_limit: 30 }, T);
    const k2Vid = r.data.id;

    // share links
    r = await api('share_create', { vehicle_id: kVid, hours: 2, label: 'For the manager' }, T);
    const shTok = r.data.token, shId = r.data.id;
    check('share link is made (32 character token)', r.success && /^[a-f0-9]{32}$/.test(shTok), r);
    r = await getJ('/api/share.php?t=' + shTok);
    check('share page data: plate, position and status only', r.success && r.data.plate === 'CON-1' && Math.abs(r.data.lat - 7.1) < 0.001 && !('driver_name' in r.data) && !('phone' in r.data) && !('agency_id' in r.data) && r.data.expires > r.data.now, r);
    r = await getJ('/api/share.php?t=' + 'a'.repeat(32));
    check('a wrong share token is refused (404)', r._status === 404, r);
    r = await api('share_create', { vehicle_id: k2Vid, hours: 1 }, HO);
    const shHealth = r.data && r.data.token;
    check('another agency can share its own vehicle', r.success, r);
    r = await api('share_create', { vehicle_id: kVid, hours: 1 }, HO);
    check('an agency cannot share a vehicle of another agency (404)', r._status === 404, r);
    r = await api('share_list', { vehicle_id: kVid }, T);
    check('share list shows the active link with 1 view', r.success && r.data.shares.length === 1 && r.data.shares[0].views === 1 && r.data.shares[0].label === 'For the manager', r.data);
    r = await api('share_list', {}, HO);
    check('an agency only lists its own links', r.success && r.data.shares.length === 1 && r.data.shares[0].plate === 'CON-2', r.data);
    r = await api('share_revoke', { id: shId }, HO);
    check('an agency cannot revoke a link of another agency (404)', r._status === 404, r);
    r = await api('share_revoke', { id: shId }, T);
    r = await getJ('/api/share.php?t=' + shTok);
    check('a revoked link has ended (410)', r._status === 410, r);

    // API keys
    r = await getJ('/api/v1.php?r=vehicles');
    check('API: no key is refused (401)', r._status === 401, r);
    r = await api('apikey_create', { name: 'City system' }, HO);
    check('an officer cannot make API keys', !r.success && r._status === 403, r);
    r = await api('apikey_create', { name: 'City system', agency_id: 0 }, T);
    const apiKey = r.data.key, apiId = r.data.id;
    check('API key is made (etk_ + 32 hex)', /^etk_[a-f0-9]{32}$/.test(apiKey), r);
    r = await getJ('/api/v1.php?r=vehicles', { 'X-Api-Key': apiKey });
    const allVeh = r.data.vehicles;
    check('API: national key lists allVeh vehicles with live data', r.success && allVeh.some(x => x.plate === 'CON-1' && x.status && x.lat !== undefined) && allVeh.some(x => x.plate === 'CON-2'), r._status);
    r = await getJ('/api/v1.php?r=vehicle&id=' + kVid, { Authorization: 'Bearer ' + apiKey });
    check('API: Bearer header works and one vehicle is returned', r.success && r.data.vehicle.plate === 'CON-1', r);
    r = await getJ('/api/v1.php?r=positions&id=' + kVid, { 'X-Api-Key': apiKey });
    check('API: positions are returned', r.success && r.data.points.length >= 1 && r.data.points[0].lat === 7.1, r);
    r = await getJ('/api/v1.php?r=alerts&since=0&limit=5', { 'X-Api-Key': apiKey });
    check('API: alerts are returned', r.success && Array.isArray(r.data.alerts), r);
    r = await getJ('/api/v1.php?r=trips&id=' + kVid + '&days=1', { 'X-Api-Key': apiKey });
    check('API: trips are returned', r.success && Array.isArray(r.data.trips), r);
    r = await getJ('/api/v1.php?r=nonsense', { 'X-Api-Key': apiKey });
    check('API: unknown resource gives 400', r._status === 400, r);
    r = await api('apikey_create', { name: 'Health only', agency_id: ag2 }, T);
    const hKey = r.data.key;
    r = await getJ('/api/v1.php?r=vehicles', { 'X-Api-Key': hKey });
    check('API: an agency key sees only its agency', r.success && r.data.vehicles.length >= 1 && r.data.vehicles.every(x => x.agency_id === ag2), r.data.vehicles && r.data.vehicles.map(x => x.plate));
    r = await getJ('/api/v1.php?r=vehicle&id=' + kVid, { 'X-Api-Key': hKey });
    check('API: an agency key cannot read another agency (404)', r._status === 404, r);
    r = await api('apikey_list', {}, T);
    check('API key list shows names and last use, never the key', r.success && r.data.keys.length === 2 && JSON.stringify(r).indexOf(apiKey) < 0 && r.data.keys.some(k => k.name === 'City system' && k.last_ts > 0), r.data);
    r = await api('apikey_delete', { id: apiId }, T);
    r = await getJ('/api/v1.php?r=vehicles', { 'X-Api-Key': apiKey });
    check('API: a deleted key stops working (401)', r._status === 401, r);

    // webhooks
    const whUrl = (u) => execFileSync('php', ['-r', 'require "' + path.join(root, 'api', 'lib', 'connect.php') + '"; $c = trk_hook_url_check($argv[1]); echo $c[0] ? "ok" : $c[1];', u], { env: Object.assign({}, process.env, { TRK_HOOK_LOCAL: '' }) }).toString();
    check('webhook address: http is refused', /https/.test(whUrl('http://example.com/x')), whUrl('http://example.com/x'));
    check('webhook address: a private address is refused', /private/.test(whUrl('https://127.0.0.1/x')) && /private/.test(whUrl('https://10.0.0.5/x')) && /private/.test(whUrl('https://192.168.1.9/x')), whUrl('https://127.0.0.1/x'));
    r = await api('hook_save', { name: 'Bad', url: 'ftp://x.et/y' }, T);
    check('webhook with a bad address is refused', !r.success, r);
    r = await api('hook_save', { name: 'All alerts', url: 'http://127.0.0.1:8110/all' }, HO);
    check('an officer cannot make webhooks', !r.success && r._status === 403, r);
    r = await api('hook_save', { name: 'All alerts', url: 'http://127.0.0.1:8110/all', agency_id: 0 }, T);
    const hk1 = r.data.id, whSec = r.data.secret;
    check('webhook is made and the secret is shown once', r.success && /^whsec_[a-f0-9]{32}$/.test(whSec), r);
    r = await api('hook_save', { name: 'Critical only', url: 'http://127.0.0.1:8110/crit', min_sev: 'critical' }, T);
    const hk2 = r.data.id;
    r = await api('hook_save', { name: 'Broken receiver', url: 'http://127.0.0.1:8110/fail', types: 'speed' }, T);
    const hk3 = r.data.id;
    r = await api('hook_list', {}, T);
    check('webhook list never shows the secret', r.success && r.data.hooks.length === 3 && JSON.stringify(r).indexOf(whSec) < 0, r.data);
    r = await api('hook_test', { id: hk1 }, T);
    const whPing = hits.filter(g => g.url === '/all' && g.h['x-etel-event'] === 'ping')[0];
    check('test whPing is received with a valid signature', r.success && r.data.sent === true && whPing && whPing.h['x-etel-signature'] === whSig(whPing.body, whSec) && JSON.parse(whPing.body).event === 'ping', [r.data, whPing && whPing.h]);
    r = await api('hook_test', { id: hk3 }, T);
    check('a receiver that answers 500 is reported', r.success && r.data.sent === false && /500/.test(r.data.message), r.data);
    await sleep(1200);
    await dev('id=' + kCode + '&key=' + kKey + '&lat=7.1005&lng=38.5&spd=95&ign=1');
    await runCronA();
    const whEv = hits.filter(g => g.url === '/all' && g.h['x-etel-event'] === 'alert')[0];
    const whEvB = whEv ? JSON.parse(whEv.body) : null;
    check('a speed alert is sent to the webhook, signed', whEv && whEv.h['x-etel-signature'] === whSig(whEv.body, whSec) && whEvB.data.type === 'speed' && whEvB.data.plate === 'CON-1' && whEvB.data.severity === 'warning', whEv && whEv.body);
    check('the critical-only webhook did not get a warning', hits.filter(g => g.url === '/crit').length === 0, hits.map(g => g.url));
    check('the speed-type webhook was tried', hits.filter(g => g.url === '/fail' && g.h['x-etel-event'] === 'alert').length >= 1);
    r = await api('hook_list', {}, T);
    const hkl = r.data.hooks;
    check('webhook list shows last answer and failures', hkl.filter(x => x.id === hk1)[0].last_code === 200 && hkl.filter(x => x.id === hk3)[0].fails >= 1, hkl);
    const nA = hits.length;
    await sleep(1200);
    await dev('id=' + kCode + '&key=' + kKey + '&lat=7.1010&lng=38.5&spd=2&ign=0&sos=1');
    await runCronA();
    check('a critical alert reaches the critical-only webhook', hits.filter(g => g.url === '/crit' && JSON.parse(g.body).data.type === 'sos').length === 1, hits.slice(nA).map(g => g.url));
    r = await api('hook_save', { id: hk1, name: 'All alerts', url: 'http://127.0.0.1:8110/all', active: 0 }, T);
    const nB = hits.length;
    await sleep(1200);
    await dev('id=' + kCode + '&key=' + kKey + '&lat=7.1020&lng=38.5&spd=2&ign=0&sos=1');
    r = await api('hook_delete', { id: hk2 }, T); r = await api('hook_delete', { id: hk3 }, T);
    await runCronA();
    check('a switched-off webhook gets nothing', hits.slice(nB).filter(g => g.url === '/all').length === 0);
    r = await api('hook_rotate', { id: hk1 }, T);
    check('webhook secret can be changed', r.success && /^whsec_/.test(r.data.secret) && r.data.secret !== whSec, r);
    r = await api('hook_delete', { id: hk1 }, T);
    r = await api('hook_list', {}, T);
    check('webhooks can be deleted', r.success && r.data.hooks.length === 0, r.data);
    whRecv.close();

    console.log('Phase 7: two-step login');
    const b32dec = (x) => { const al = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = ''; for (const c of x) { bits += al.indexOf(c).toString(2).padStart(5, '0'); } const o = []; for (let i = 0; i + 8 <= bits.length; i += 8) { o.push(parseInt(bits.slice(i, i + 8), 2)); } return Buffer.from(o); };
    const totpAt = (secret, step) => { const sb = Buffer.alloc(8); sb.writeUInt32BE(step, 4); const h = cryptoM.createHmac('sha1', b32dec(secret)).update(sb).digest(); const o = h[19] & 15;
      return String((((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1000000).padStart(6, '0'); };
    const stepNow = () => Math.floor(Date.now() / 30000);
    r = await api('user_save', { name: 'Two Step', email: 'twostep@x.et', role: 'officer', agency_id: agId, password: 'two-step-pass-1' }, T);
    const tsId = r.data.id;
    r = await api('login', { email: 'twostep@x.et', password: 'two-step-pass-1' });
    const TS1 = r.data.token;
    check('login without two-step still gives a token', r.success && /^[a-f0-9]{64}$/.test(TS1) && r.data.must_2fa === false, r);
    r = await api('sec_status', {}, TS1);
    check('security status: two-step is off, this device is listed', r.success && r.data.totp_on === false && r.data.sessions.length === 1 && r.data.sessions[0].current === true, r.data);
    r = await api('totp_confirm', { code: '123456' }, TS1);
    check('confirm before set-up is refused', !r.success, r);
    r = await api('totp_setup', {}, TS1);
    const sec = r.data.secret;
    check('set-up gives a secret and an otpauth link', r.success && /^[A-Z2-7]{32}$/.test(sec) && r.data.uri.indexOf('otpauth://totp/Etel%20Track%3Atwostep%40x.et?secret=' + sec) === 0, r.data);
    r = await api('totp_confirm', { code: '000000' }, TS1);
    check('a wrong code does not turn it on', !r.success, r);
    r = await api('totp_confirm', { code: totpAt(sec, stepNow()) }, TS1);
    const rec = r.data.recovery;
    check('the right code turns it on and gives 8 recovery codes', r.success && rec.length === 8 && /^[a-z2-9]{4}-[a-z2-9]{4}$/.test(rec[0]), r);
    r = await api('sec_status', {}, TS1);
    check('status: on, 8 recovery codes left', r.data.totp_on === true && r.data.recovery_left === 8, r.data);
    r = await api('users_list', {}, T);
    check('the Team list shows who uses two-step', r.data.users.filter(x => x.email === 'twostep@x.et')[0].totp_on === 1);
    r = await api('login', { email: 'twostep@x.et', password: 'two-step-pass-1' });
    check('now the password alone gives NO token, only a ticket', r.success && r.data.need_2fa === true && !r.data.token && /^[a-f0-9]{48}$/.test(r.data.ticket), r);
    let tk = r.data.ticket;
    r = await api('login_totp', { ticket: tk, code: '111111' });
    check('a wrong code is refused (401)', r._status === 401 && !r.data, r);
    r = await api('login_totp', { ticket: 'f'.repeat(48), code: totpAt(sec, stepNow() + 1) });
    check('an unknown ticket is refused', r._status === 401 && r.restart === true, r);
    const goodCode = totpAt(sec, stepNow() + 1);   // the next 30 seconds are accepted too (phone clock a little fast); the step used for set-up is not
    r = await api('login_totp', { ticket: tk, code: goodCode });
    const TS2 = r.data && r.data.token;
    check('the right code gives the token', r.success && /^[a-f0-9]{64}$/.test(TS2), r);
    r = await api('login', { email: 'twostep@x.et', password: 'two-step-pass-1' });
    r = await api('login_totp', { ticket: r.data.ticket, code: goodCode });
    check('the same code cannot be used twice (replay)', r._status === 401, r);
    r = await api('login', { email: 'twostep@x.et', password: 'two-step-pass-1' });
    r = await api('login_totp', { ticket: r.data.ticket, code: rec[0] });
    const TS3 = r.data && r.data.token;
    check('a recovery code signs in', r.success && /^[a-f0-9]{64}$/.test(TS3), r);
    r = await api('login', { email: 'twostep@x.et', password: 'two-step-pass-1' });
    const tkR = r.data.ticket;
    r = await api('login_totp', { ticket: tkR, code: rec[0] });
    check('a recovery code works only once', r._status === 401, r);
    for (let i = 0; i < 4; i++) { r = await api('login_totp', { ticket: tkR, code: '22222' + i }); }
    r = await api('login_totp', { ticket: tkR, code: rec[1] });
    check('after 5 wrong codes the ticket is dead, even with a good code (429)', r._status === 429 && r.restart === true, r);
    r = await api('audit_list', {}, T);
    check('audit log has the failed two-step tries and the recovery sign-in', r.data.rows.some(x => x.action === 'login_2fa_failed') && r.data.rows.some(x => x.detail === 'Signed in with a recovery code'), r.data.rows.slice(0, 4));
    r = await api('sec_status', {}, TS3);
    check('status counts the used recovery codes (7 left)', r.data.recovery_left === 7, r.data);
    check('status lists the open sessions of this person', r.data.sessions.length >= 3, r.data.sessions.length);
    const other = r.data.sessions.filter(x => !x.current)[0].id;
    r = await api('session_revoke', { id: other }, TS3);
    check('one other device can be signed out', r.success, r);
    r = await api('session_revoke_others', {}, TS3);
    r = await api('me', {}, TS1);
    check('"sign out others" ends the other sessions', r._status === 401, r);
    r = await api('me', {}, TS3);
    check('...but not this one', r.success && r.data.totp_on === true, r);
    r = await api('totp_disable', { password: 'wrong-wrong-wrong', code: rec[2] }, TS3);
    check('turning off needs the right password', !r.success, r);
    r = await api('totp_disable', { password: 'two-step-pass-1', code: '000000' }, TS3);
    check('turning off needs a right code', !r.success, r);
    r = await api('recovery_new', { password: 'two-step-pass-1', code: '000000' }, TS3);
    check('new recovery codes need a current code', !r.success, r);
    r = await api('user_totp_reset', { id: tsId }, HO);
    check('an officer cannot reset two-step of others', !r.success && r._status === 403, r);
    r = await api('user_totp_reset', { id: tsId }, T);
    check('an admin can reset two-step of a person who lost the phone', r.success, r);
    r = await api('me', {}, TS3);
    check('the reset signs that person out everywhere', r._status === 401, r);
    r = await api('login', { email: 'twostep@x.et', password: 'two-step-pass-1' });
    check('after the reset the password alone works again', r.success && /^[a-f0-9]{64}$/.test(r.data.token), r);
    const TS4 = r.data.token;
    r = await api('totp_setup', {}, TS4); const sec2 = r.data.secret;
    r = await api('totp_confirm', { code: totpAt(sec2, stepNow()) }, TS4);
    const rec2 = r.data.recovery;
    r = await api('totp_disable', { password: 'two-step-pass-1', code: rec2[0] }, TS4);
    check('a person can turn two-step off with password and a recovery code', r.success, r);
    r = await api('sec_status', {}, TS4);
    check('...and it is off', r.data.totp_on === false && r.data.recovery_left === 0, r.data);
    r = await api('user_totp_reset', { id: 1 }, T);
    check('an admin cannot reset their own two-step here', !r.success, r);

    // the rule "two-step is required" (set in the config file)
    const srvP = spawn('php', ['-S', '127.0.0.1:8103', '-t', root], { env: Object.assign({}, baseEnv, { TRK_REQUIRE_2FA: 'all', TRK_ETELID_KEY: EKEY, TRK_ETELID_BASE: 'http://127.0.0.1:8100/service/' }), stdio: 'ignore' });
    await sleep(800);
    const apiP = async (action, data, token) => (await (await fetch('http://127.0.0.1:8103/api/boot.php?action=' + action, { method: 'POST', headers: token ? { 'X-Track-Token': token } : {}, body: JSON.stringify(data || {}) })).json());
    r = await apiP('login', { email: 'twostep@x.et', password: 'two-step-pass-1' });
    const TP = r.data.token;
    check('required: a person without two-step gets a limited session (must_2fa)', r.success && r.data.must_2fa === true, r);
    r = await apiP('fleet_live', {}, TP);
    check('required: normal pages are refused until two-step is set up (403)', r.success === false && r.must_2fa === true, r);
    r = await apiP('me', {}, TP);
    check('required: me still works and says what is missing', r.success && r.data.must_2fa === true, r);
    r = await apiP('totp_disable', {}, TP);
    r = await apiP('totp_setup', {}, TP); const sec3 = r.data.secret;
    r = await apiP('totp_confirm', { code: totpAt(sec3, stepNow()) }, TP);
    const rec3 = r.data.recovery;
    r = await apiP('fleet_live', {}, TP);
    check('required: after set-up the pages open', r.success, r);
    r = await apiP('totp_disable', { password: 'two-step-pass-1', code: rec3[0] }, TP);
    check('required: it cannot be turned off again (403)', !r.success && r.status !== 200, r);
    r = await apiP('login_etelid', { identifier: 'ET-100', password: 'good-pass-123' });
    check('required: EtelID sign-in is not blocked (EtelID has its own two-step)', r.success && r.data.must_2fa === false, r);
    r = await apiP('fleet_live', {}, r.data.token);
    check('required: an EtelID session opens the pages', r.success, r);
    srvP.kill();
    await api('user_totp_reset', { id: tsId }, T);

    console.log('Phase 7: backups, retention, who looked');
    const BKEY = 'backup-key-0123456789abcdef';
    const bdir = process.env.TRK_DRIVER === 'mysql' ? path.join(root, 'api', 'data', 'backups') : path.join(path.dirname(dbFile), 'backups');
    const phpq = (code, env) => execFileSync('php', ['-r', 'require "' + path.join(root, 'api', 'lib', 'core.php') + '"; ' + code], { env: Object.assign({}, baseEnv, env || {}) }).toString().trim();
    const restoreCli = (file, extra, env) => { try { return { code: 0, out: execFileSync('php', [path.join(root, 'api', 'restore.php'), file].concat(extra), { env: Object.assign({}, baseEnv, { TRK_BACKUP_KEY: BKEY }, env || {}) }).toString() }; } catch (e) { return { code: e.status, out: String(e.stdout) }; } };
    // the cron worker made backups in the earlier parts of this test: start this part with none
    if (fs.existsSync(bdir)) { fs.readdirSync(bdir).filter(f => /\.etkbak/.test(f)).forEach(f => fs.unlinkSync(path.join(bdir, f))); }
    r = await api('vehicle_save', { plate: 'BAK-1', agency_id: agId, speed_limit: 40 }, T);
    const bakVid = r.data.id;
    r = await api('backup_list', {}, HO);
    check('backups are for national admins only (403)', r._status === 403, r);
    r = await api('backup_list', {}, T);
    check('no backup yet: the list says so and warns', r.success && r.data.backups.length === 0 && r.data.stale === true && r.data.encrypted_on === true, r.data);
    r = await api('backup_run', {}, T);
    const bFile = r.data.file;
    check('a backup is made (encrypted, because a key is set)', r.success && /\.etkbak\.enc$/.test(bFile) && r.data.rows > 10, r);
    r = await api('backup_list', {}, T);
    check('the list shows it, no warning, and the retention rules', r.data.backups.length === 1 && r.data.backups[0].encrypted === true && r.data.stale === false && r.data.retention.alerts === 365 && r.data.retention.audit === 730, r.data);
    const dl = await fetch(BASE + '/api/boot.php?action=backup_download', { method: 'POST', headers: { 'X-Track-Token': T }, body: JSON.stringify({ name: bFile }) });
    const bytes = Buffer.from(await dl.arrayBuffer());
    check('the backup downloads, and the file does not show the data (encrypted)', dl.status === 200 && bytes.slice(0, 8).toString() === 'ETKENC1\n' && bytes.indexOf('admin@x.et') < 0 && bytes.indexOf('BAK-1') < 0, bytes.length);
    // decrypt it here, the way the restore program does, to see what is inside
    const zlib = require('zlib');
    const salt = bytes.slice(8, 24), dkey = cryptoM.pbkdf2Sync(BKEY, salt, 100000, 32, 'sha256');
    let off = 24, idx = 0; const parts = [];
    while (off + 4 <= bytes.length) {
      const len = bytes.readUInt32BE(off), iv = bytes.slice(off + 4, off + 16), tag = bytes.slice(off + 16, off + 32), ct = bytes.slice(off + 32, off + 32 + len);
      const dc = cryptoM.createDecipheriv('aes-256-gcm', dkey, iv); dc.setAAD(Buffer.from([0, 0, 0, idx++])); dc.setAuthTag(tag);
      const pt = Buffer.concat([dc.update(ct), dc.final()]); off += 32 + len;
      if (pt.toString() === 'ETK-END') { break; } parts.push(pt);
    }
    const lines = zlib.gunzipSync(Buffer.concat(parts)).toString().trim().split('\n').map(x => JSON.parse(x));
    check('inside: a header, every row, and an end mark with the counts', lines[0].etel_track_backup === 1 && lines[lines.length - 1].end === true && lines.filter(x => x.t === 'trk_vehicles' && x.r.plate === 'BAK-1').length === 1 && lines[lines.length - 1].counts.trk_vehicles === lines.filter(x => x.t === 'trk_vehicles').length, lines[lines.length - 1]);
    check('sessions, failed-login records and the send queue are not in the backup', !lines.some(x => ['trk_sessions', 'trk_attempts', 'trk_outbox', 'trk_login2'].indexOf(x.t) >= 0));
    // go wrong, then restore
    r = await api('vehicle_delete', { id: bakVid }, T);
    r = await api('vehicle_get', { id: bakVid }, T);
    check('(the vehicle is deleted after the backup)', !r.success, r);
    let rs = restoreCli(path.join(bdir, bFile), []);
    check('restore refuses to run without --yes', rs.code === 1 && /--yes/.test(rs.out), rs);
    rs = restoreCli(path.join(bdir, bFile), ['--yes'], { TRK_BACKUP_KEY: 'another-wrong-key-0123456789' });
    check('restore with a wrong key is refused', rs.code === 2 && /decrypt/.test(rs.out), rs);
    const tam = Buffer.from(bytes); tam[tam.length - 40] ^= 1;
    fs.writeFileSync(path.join(bdir, 'etel-track-20200101-000000-aaaaaa.etkbak.enc'), tam);
    rs = restoreCli(path.join(bdir, 'etel-track-20200101-000000-aaaaaa.etkbak.enc'), ['--yes']);
    check('a changed (tampered) backup is refused', rs.code === 2 && /decrypt/.test(rs.out), rs);
    rs = restoreCli(path.join(bdir, bFile), ['--yes']);
    check('restore works with the right key', rs.code === 0 && /trk_vehicles: \d+/.test(rs.out), rs);
    r = await api('vehicle_get', { id: bakVid }, T);
    check('the deleted vehicle is back after the restore', r.success && r.data.vehicle.plate === 'BAK-1', r);
    r = await api('me', {}, T);
    check('people who were signed in stay signed in', r.success, r);
    r = await api('login', { email: 'twostep@x.et', password: 'two-step-pass-1' });
    check('and the restored users can sign in', r.success && !!r.data.token, r);
    // plain backup by the cron worker (it has no key), then damage it
    await runCronA();
    const plain = fs.readdirSync(bdir).filter(f => /\.etkbak$/.test(f))[0];
    check('the night worker also makes a backup (plain here: no key in its settings)', !!plain, fs.readdirSync(bdir));
    if (plain) {
      const pb = fs.readFileSync(path.join(bdir, plain));
      fs.writeFileSync(path.join(bdir, 'cut.etkbak'), pb.slice(0, Math.floor(pb.length / 2)));
      rs = restoreCli(path.join(bdir, 'cut.etkbak'), ['--yes']);
      check('a backup that is cut short is refused (nothing is changed)', rs.code === 2, rs);
      rs = restoreCli(path.join(bdir, plain), ['--yes']);
      check('a plain backup restores', rs.code === 0, rs);
      fs.unlinkSync(path.join(bdir, 'cut.etkbak'));
    }
    r = await api('backup_delete', { name: 'etel-track-20200101-000000-aaaaaa.etkbak.enc' }, T);
    check('a backup can be deleted', r.success, r);
    r = await api('backup_download', { name: '../../config.php' }, T);
    check('a wrong file name is refused (no path tricks)', r._status === 404, r);

    // retention: old rows go, recent rows stay
    const old = Math.floor(Date.now() / 1000) - 800 * 86400, recent = Math.floor(Date.now() / 1000) - 5 * 86400;
    phpq('q("INSERT INTO trk_audit (user_id, user_name, action, detail, ip, ts) VALUES (0, \'x\', \'old_test\', \'old\', \'\', ' + old + ')"); q("INSERT INTO trk_audit (user_id, user_name, action, detail, ip, ts) VALUES (0, \'x\', \'recent_test\', \'recent\', \'\', ' + recent + ')");' +
      'q("INSERT INTO trk_alerts (vehicle_id, type, severity, message, lat, lng, ts) VALUES (' + bakVid + ', \'speed\', \'warning\', \'old alert\', 0, 0, ' + (old) + ')");' +
      'q("INSERT INTO trk_positions (vehicle_id, ts, lat, lng, speed, heading, ign, bat) VALUES (' + bakVid + ', ' + (old) + ', 7, 38, 0, 0, 0, 0)");' +
      'q("INSERT INTO trk_positions (vehicle_id, ts, lat, lng, speed, heading, ign, bat) VALUES (' + bakVid + ', ' + recent + ', 7, 38, 0, 0, 0, 0)");');
    const cnt = (sql) => parseInt(phpq('echo q_val("' + sql + '");'), 10);
    check('(test rows are in)', cnt("SELECT COUNT(*) FROM trk_audit WHERE action = 'old_test'") === 1 && cnt('SELECT COUNT(*) FROM trk_positions WHERE vehicle_id = ' + bakVid) === 2);
    await runCronA();
    check('retention: old audit, alert and GPS rows are deleted', cnt("SELECT COUNT(*) FROM trk_audit WHERE action = 'old_test'") === 0 && cnt("SELECT COUNT(*) FROM trk_alerts WHERE message = 'old alert'") === 0 && cnt('SELECT COUNT(*) FROM trk_positions WHERE vehicle_id = ' + bakVid + ' AND ts < ' + (old + 86400)) === 0);
    check('retention: recent rows stay', cnt("SELECT COUNT(*) FROM trk_audit WHERE action = 'recent_test'") === 1 && cnt('SELECT COUNT(*) FROM trk_positions WHERE vehicle_id = ' + bakVid) === 1);
    r = await api('audit_list', {}, T);
    check('the clean-up is written in the audit log', r.data.rows.some(x => x.action === 'retention' && /trk_audit/.test(x.detail)), r.data.rows.slice(0, 3));
    r = await api('backup_list', {}, T);
    check('the list shows when the clean-up last ran', r.data.retention.last_run > 0, r.data.retention);

    // who looked at what
    r = await api('driver_save', { name: 'Looked At', agency_id: agId }, T);
    const lkId = r.data.id;
    await api('driver_get', { id: lkId }, T); await api('driver_get', { id: lkId }, T);
    r = await api('history', { id: kVid, from: recent, to: recent + 3600 }, T); const hr = r; await api('history', { id: kVid, from: recent, to: recent + 3600 }, T);
    await api('report', { from: recent, to: recent + 86400 }, T);
    await api('report_pdf', { from: recent, to: recent + 86400 }, T);
    r = await api('audit_list', {}, T);
    const av = (a) => r.data.rows.filter(x => x.action === a);
    check('who looked: a driver profile is written once, not twice (10 minute rule)', av('view_driver').filter(x => x.detail === 'Looked At').length === 1, av('view_driver'));
    check('who looked: a route view is written with plate and times', av('view_route').filter(x => /^CON-1 /.test(x.detail)).length === 1, [hr._status, hr.message, av('view_route')]);
    check('who looked: report views are written', av('view_report').length >= 2, av('view_report'));
    check('who looked: it says who (name)', av('view_driver')[0].user_name === 'National Admin');
    if (process.env.TRK_DRIVER === 'mysql') { fs.rmSync(bdir, { recursive: true, force: true }); }

    console.log('Sign-out and brute force');
    r = await api('logout', {}, T);
    r = await api('fleet_live', {}, T);
    check('token dead after logout', r._status === 401, r);
    let blocked = false;
    for (let i = 0; i < 12; i++) { r = await api('login', { email: 'admin@x.et', password: 'bad-guess-' + i }); if (r._status === 429) { blocked = true; break; } }
    check('too many wrong passwords are blocked (429)', blocked);
    r = await fetch(BASE + '/api/boot.php?action=nonsense');
    check('unknown action 404', r.status === 404);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  srv.kill(); mock.kill(); tg.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
