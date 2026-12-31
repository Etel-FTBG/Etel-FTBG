// Run: node tests/nativeProfile.test.js (needs `npm ci`). The native Driver, step N4c: Profile, vehicle, documents, invite, help, settings.
// 1-6 the rules (profileLogic.ts), 7 every write is sent once (profileActions.ts), 8 the pages, 9 the rules of the project.
const fs = require('fs'); const path = require('path');
const { load, checker, root } = require('./helpers/loadTs');
const t = checker();
const read = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8'); } catch { return ''; } };
const err = (status, m) => Object.assign(new Error(m || 'x'), { status });
const H = load('src/driver/homeLogic.ts');
const E = load('src/calendar/ethiopic.ts');
const D = load('src/calendar/dateFormat.ts', { './ethiopic': E });
let P; let mod;
try {
  P = load('src/driver/profileLogic.ts', { '../calendar/dateFormat': D });
  mod = (boot) => load('src/driver/profileActions.ts', { '../api/client': { boot }, '../api/driver': { getDriverProfile: () => boot('driver_get_profile', {}) }, './homeLogic': H, './profileLogic': P });
  mod(async () => ({}));
} catch (e) { t.ok('the files of N4c load', false, e.message.split('\n')[0]); t.end(); }

// 1. The state of a document, the same rules as the web (30 days before the end = Soon).
const TODAY = '2026-12-31';
const doc = (o) => ({ status: 'valid', expiry_date: '2027-06-03', pending: null, ...o });
const st = (o) => P.docState(doc(o), TODAY).state;
t.ok('today in Hawassa, not in London', P.today(Date.UTC(2026, 11, 30, 21, 30)) === '2026-12-31' && P.today(Date.UTC(2026, 11, 30, 20, 30)) === '2026-12-30');
t.ok('OK, Soon at 30 days, also on the last day', st({}) === 'ok' && st({ expiry_date: '2027-01-31' }) === 'ok' && st({ expiry_date: '2027-01-30' }) === 'soon' && st({ expiry_date: TODAY }) === 'soon');
t.ok('expired and missing', st({ status: 'expired', expiry_date: '2026-12-01' }) === 'expired' && st({ status: 'unknown', expiry_date: null }) === 'missing' && P.docState(undefined, TODAY).state === 'missing');
t.ok('in review wins, with the date that was sent', st({ status: 'expired', pending: { requested_expiry_date: '2028-01-01' } }) === 'review' && P.docState(doc({ pending: { requested_expiry_date: '2028-01-01' } }), TODAY).date === '2028-01-01');
t.ok('the four documents of the server, the licence too', P.DOCS.map((d) => d.key).join() === 'insurance,technical_inspection,road_fund,driving_licence');
const docs = { insurance: doc({ expiry_date: '2027-01-10' }), technical_inspection: doc({}), road_fund: doc({ status: 'unknown', expiry_date: null }), driving_licence: doc({ pending: { requested_expiry_date: '2028-01-01' } }) };
t.ok('Home names what must be fixed, not what is in review', P.docsToFix(docs, TODAY).join() === 'insurance,road_fund');
t.ok('nothing loaded: Home says nothing', P.docsToFix(null, TODAY).length === 0);

// 2. The end date is typed as day, month, year in the calendar of the document.
t.ok('Gregorian', P.typedDate('3', '6', '2027', 'gregorian') === '2027-06-03');
t.ok('Ethiopian', P.typedDate('22', '4', '2019', 'ethiopian') === '2026-12-31', P.typedDate('22', '4', '2019', 'ethiopian'));
t.ok('not a date', P.typedDate('31', '2', '2027', 'gregorian') === null && P.typedDate('', '2', '2027', 'gregorian') === null && P.typedDate('1', '1', '27', 'gregorian') === null && P.typedDate('6', '13', '2018', 'ethiopian') === null);
const dp = (date, photo = 'x') => P.docProblem(date, photo, TODAY);
t.ok('what is missing is said', dp(null) === 'Type the end date that is on the document.' && dp('2026-12-30') === 'The end date must be today or later.' && dp('2027-01-01', '') === 'Add a photo of the document.' && dp(TODAY) === '');
t.ok('a year that cannot be true (Ethiopian and Gregorian mixed up)', dp('2060-01-01') === 'Check the year. Is it the right calendar?');

// 3. The vehicle.
const veh = { type: 'bajaj', make: 'TVS King', color: 'Blue', year: '2015', plate: '3-B 45218' };
t.ok('from the server to the form', JSON.stringify(P.vehicleForm({ vehicle_type: 'Bajaj', vehicle_make: 'TVS King', vehicle_color: 'Blue', vehicle_year: '2015', vehicle_plate: '3-B 45218' })) === JSON.stringify(veh) && P.vehicleForm({ vehicle_type: 'moto', vehicle_year: 0 }).year === '');
t.ok('names and pictures', P.vehicleName('bajaj') === 'Bajaj' && P.vehicleName('motorcycle') === 'Moto' && P.vehicleName('ev_car') === 'EV Car' && P.vehicleName('big_truck') === 'Big truck' && P.vehiclePic('motorcycle') === 'moto' && P.vehiclePic('big_truck') === '');
t.ok('the plate is needed', P.vehicleProblem({ ...veh, plate: ' ' }, veh, TODAY) === 'Write the plate number.');
t.ok('nothing changed: nothing is sent', P.vehicleProblem({ ...veh, plate: ' 3-b 45218 ' }, veh, TODAY) === 'You did not change anything.' && P.vehicleProblem({ ...veh, color: 'Red' }, veh, TODAY) === '');
t.ok('the year', P.vehicleProblem({ ...veh, year: '20' }, veh, TODAY) === 'Write the year with 4 numbers.' && P.vehicleProblem({ ...veh, year: '' }, veh, TODAY) === '');
t.ok('types of the server; an older server: the own type', P.vehicleTypes({ vehicle_types: ['bajaj', 'Qute'] }, 'bajaj').join() === 'bajaj,qute' && P.vehicleTypes({ vehicle_types: ['car'] }, 'bajaj').join() === 'car,bajaj' && P.vehicleTypes(null, 'moto').join() === 'moto');

// 4. The top of the page.
t.ok('first letters', P.initials('Tesfaye Mekonnen Alemu') === 'TM' && P.initials(' abel ') === 'A' && P.initials('') === '?');
t.ok('rating, trips, priority as on the web', JSON.stringify(P.numbers({ rating: 4.83, total_rides: '312', priority_score: '120' })) === '["4.8","312","+120"]' && JSON.stringify(P.numbers({ rating: 0 })) === '["-","0","+100"]');

// 5. "Please fix": the office asks for something.
const fx = (items, status = 'open') => P.fixView({ id: 5, items, note: 'Too dark', status });
t.ok('vehicle photos are sent in the app, the rest in the web form', fx(['vehicle_photos']).go === 'photos' && fx(['selfie']).go === 'web' && fx(['vehicle_photos', 'selfie']).go === 'web' && fx(['x']).words.length === 0);
t.ok('sent: only waiting', fx(['selfie'], 'resubmitted').go === '' && P.fixView(null) === null);

// 6. The extra job and the invite.
const job = (state, o) => P.jobView({ state, role: 'driver', is_ride_driver: true, can_apply: state === 'none' || state === 'rejected', note: '', ...o }, 'driver');
t.ok('ask only when the server allows it', job('none').ask === true && job('none', { can_apply: false }).ask === false && job('rejected').ask === true && job('pending').ask === false && job('suspended').ask === false);
t.ok('open Courier only when the account of the app may', job('approved').open === false && P.jobView({ state: 'approved', role: 'courier', is_ride_driver: true }, 'courier').open === true);
t.ok('not a ride driver, or nothing known: no card', job('none', { is_ride_driver: false }) === null && P.jobView(null, 'driver') === null);
t.ok('the invite link has no name and no phone', /role=driver&mode=register$/.test(P.INVITE_LINK));

(async () => {
  // 7. Each write goes ONCE. No answer = ask what is true now, never send again.
  const run = async (fn, args, answers) => {
    const calls = []; const bodies = [];
    const A = mod(async (action, body) => { calls.push(action); bodies.push(body); let a = answers[action]; if (Array.isArray(a)) a = a.length > 1 ? a.shift() : a[0]; if (a instanceof Error) throw a; return a === undefined ? {} : a; });
    let value, error; try { value = await A[fn](...args); } catch (e) { error = e; }
    return { calls, bodies, value, error, n: (a) => calls.filter((x) => x === a).length };
  };
  const D1 = ['insurance', '2027-12-01', 'https://x/uploads/driver_documents/doc_7_1.jpg'];
  let r = await run('sendDocOnce', D1, {});
  t.ok('document: the fields of the server', !r.error && r.calls.join() === 'driver_submit_compliance_document' && JSON.stringify(r.bodies[0]) === JSON.stringify({ doc_type: 'insurance', expiry_date: '2027-12-01', receipt_url: D1[2] }));
  r = await run('sendDocOnce', D1, { driver_submit_compliance_document: err(0), driver_get_compliance_status: { documents: { insurance: { pending: { requested_expiry_date: '2027-12-01' } } } } });
  t.ok('document: no answer, but it is in review', !r.error && r.n('driver_submit_compliance_document') === 1);
  r = await run('sendDocOnce', D1, { driver_submit_compliance_document: err(502), driver_get_compliance_status: { documents: { insurance: { pending: null } } } });
  t.ok('document: no answer and not there: said, not sent again', r.error && r.n('driver_submit_compliance_document') === 1);
  r = await run('sendDocOnce', D1, { driver_submit_compliance_document: err(400, 'You already have a submission') });
  t.ok('document: the words of the server', /already/.test(r.error.message) && r.calls.length === 1);

  r = await run('changeVehicleOnce', [{ ...veh, plate: ' 3-c 11 ' }], { driver_update_profile: { updated: false, vehicle_change_pending: true } });
  t.ok('vehicle: waits for the check', r.value === 'review' && r.calls.join() === 'driver_update_profile' && r.bodies[0].vehicle_plate === '3-C 11' && r.bodies[0].vehicle_type === 'bajaj' && r.bodies[0].license_number === undefined && Object.keys(r.bodies[0]).length === 5);
  r = await run('changeVehicleOnce', [veh], { driver_update_profile: { updated: true } });
  t.ok('vehicle: saved at once', r.value === 'saved');
  r = await run('changeVehicleOnce', [veh], { driver_update_profile: err(0), driver_get_pending_vehicle_change: { request: { status: 'pending', requested_vehicle_type: 'bajaj', requested_vehicle_plate: '3-B 45218', requested_vehicle_color: 'Blue' } } });
  t.ok('vehicle: no answer, but it waits', r.value === 'review' && r.n('driver_update_profile') === 1);
  r = await run('changeVehicleOnce', [veh], { driver_update_profile: err(0), driver_get_pending_vehicle_change: { request: { status: 'rejected', requested_vehicle_type: 'bajaj', requested_vehicle_plate: '3-B 45218', requested_vehicle_color: 'Blue' } } });
  t.ok('vehicle: an old request does not count', r.error && r.n('driver_update_profile') === 1);

  const three = { front: 'https://x/uploads/vehicle_photos/veh_1.jpg', side: 'https://x/uploads/vehicle_photos/veh_2.jpg', back: 'https://x/uploads/vehicle_photos/veh_3.jpg' };
  r = await run('savePhotosOnce', [three], {});
  t.ok('vehicle photos: three links', !r.error && r.calls.join() === 'vehicle_photos_save' && r.bodies[0].back === three.back);
  r = await run('savePhotosOnce', [three], { vehicle_photos_save: err(0), driver_get_profile: { driver: { vehicle_photo_front: three.front, vehicle_photo_side: three.side, vehicle_photo_back: three.back } } });
  t.ok('vehicle photos: no answer, but saved', !r.error && r.n('vehicle_photos_save') === 1);
  r = await run('savePhotosOnce', [three], { vehicle_photos_save: err(0), driver_get_profile: { driver: { vehicle_photo_front: 'old', vehicle_photo_side: 'old', vehicle_photo_back: 'old' } } });
  t.ok('vehicle photos: the older ones do not count', !!r.error);

  r = await run('askJobOnce', [], { driver_courier_apply: { status: { state: 'pending' } } });
  t.ok('extra job: asked', r.value.state === 'pending' && r.calls.join() === 'driver_courier_apply');
  r = await run('askJobOnce', [], { driver_courier_apply: err(0), driver_courier_status: { state: 'pending' } });
  t.ok('extra job: no answer, but it waits', r.value.state === 'pending' && r.n('driver_courier_apply') === 1);
  r = await run('askJobOnce', [], { driver_courier_apply: err(0), driver_courier_status: { state: 'none' } });
  t.ok('extra job: no answer and not asked', r.error && r.n('driver_courier_apply') === 1);

  r = await run('reportOnce', [71, '  The road is closed '], {});
  t.ok('a problem in a trip: once, with the trip', !r.error && JSON.stringify(r.bodies[0]) === JSON.stringify({ category: 'other', ride_id: 71, details: 'The road is closed' }));
  r = await run('reportOnce', [71, 'x'], { submit_ride_issue: err(0) });
  t.ok('a problem: no answer = an honest word', /We do not know/.test(r.error.message) && r.calls.length === 1);

  // 8. The pages are native now.
  t.ok('Profile opens the native page', JSON.stringify(H.nativePage('profile')) === '{"tab":"profile","page":"list"}');
  t.ok('no tab opens the web Driver any more', H.TABS.length === 5 && !H.TABS.some((x) => x.page) && !/onPage/.test(read('src/driver/DriverTabs.tsx')));
  const home = read('src/screens/DriverHomeScreen.tsx');
  t.ok('SOS stays over "Report a problem" in a trip', /<ProblemPage [^\n]*onSos=\{askSos\}/.test(home));
  t.ok('the web settings that are not in the app are one tap away', /openWeb\('profile'\)/.test(home));

  // 9. The rules of the project.
  const files = ['ProfilePage.tsx', 'DocPage.tsx', 'VehiclePage.tsx', 'PhotosPage.tsx', 'ProfileParts.tsx', 'ProblemPage.tsx', 'profileLogic.ts', 'profileActions.ts'];
  t.ok('the files are there', files.every((f) => read('src/driver/' + f).length > 100), files.filter((f) => !read('src/driver/' + f)).join());
  const writes = /'(driver_submit_compliance_document|driver_update_profile|vehicle_photos_save|driver_courier_apply|submit_ride_issue)'/;
  t.ok('writes live only in profileActions.ts', files.filter((f) => writes.test(read('src/driver/' + f))).join() === 'profileActions.ts');
  const api = read('src/api/client.ts'); const safe = api.slice(api.indexOf('RETRY_SAFE_ACTIONS'), api.indexOf('export class ApiError'));
  t.ok('no write is on the list of calls that are tried again', !writes.test(safe) && !/referral/.test(safe));
  t.ok('the pages are tried again when they only read', ['driver_get_fix_request', 'driver_get_pending_vehicle_change', 'driver_courier_status', 'ride_get_vehicle_types', 'vehicle_photos_get'].every((a) => safe.includes("'" + a + "'")));
  t.ok('a photo goes to its own folder on the server', /form\.append\('type', type\)/.test(read('src/api/upload.ts')) && P.DOCS.every((d) => d.photo === 'driver_' + d.key + '_photo') && /'topup_receipt'/.test(read('src/driver/TopUp.tsx')));
  t.ok('a photo needs no permission: the gallery is always there', /launchImageLibraryAsync/.test(read('src/driver/ProfileParts.tsx')));
  const pics = ['bajaj', 'qute', 'car', 'moto', 'ev_car', 'minibus'].map((n) => path.join(root, 'assets/vehicles', n + '.png'));
  t.ok('small vehicle pictures (they go over the air)', pics.every((f) => fs.existsSync(f)) && pics.reduce((n, f) => n + fs.statSync(f).size, 0) < 150000);
  t.end();
})();
