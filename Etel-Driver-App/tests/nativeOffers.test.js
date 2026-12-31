// Run: node tests/nativeOffers.test.js (needs `npm ci`). The native Driver, step N4b: offers, group trips, the driver code, chats and news.
// 1-5 the rules (offersLogic.ts, chatLogic.ts), 6 the QR (qr.ts, read back with the reader of the web app), 7 every write is sent once, 8 the pages, 9 the rules of the project.
const fs = require('fs'); const path = require('path');
const { load, checker, root } = require('./helpers/loadTs');
const t = checker();
const read = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8'); } catch { return ''; } };
const err = (status, m) => Object.assign(new Error(m || 'x'), { status });
const H = load('src/driver/homeLogic.ts');
const R = load('src/driver/rideLogic.ts', { './homeLogic': H });
let O; let C; let Q; let mod;
try {
  O = load('src/driver/offersLogic.ts', { './homeLogic': H, './rideLogic': R });
  C = load('src/driver/chatLogic.ts');
  Q = load('src/driver/qr.ts');
  mod = (boot) => {
    const as = (r) => (r && typeof r === 'object' && 'id' in r ? r : null);
    return load('src/driver/offerActions.ts', { '../api/client': { boot }, '../api/ride': { asRide: as }, '../api/driver': { getDriverProfile: () => boot('driver_get_profile', {}) }, './homeLogic': H, './chatLogic': C, './offersLogic': O });
  };
  mod(async () => ({}));
} catch (e) { t.ok('the files of N4b load', false, e.message.split('\n')[0]); t.end(); }

// 1. Offers: only what the server sends, in its order.
const vip = { id: 9, pickup_address: 'Airport', dropoff_address: 'Haile Resort', trip_km: 12, fare: 650, from_driver_km: 2.1, eta_min: 5, waiting_s: 40, passenger_name: 'Selam', tags: [{ kind: 'vip', label: 'VIP', note: 'n' }] };
const area = { ...vip, id: 8, tags: [{ kind: 'area', label: 'Airport', note: '' }] };
const far = { ...vip, id: 7, tags: [] };
const pull = { no_position: false, offers: [vip, area], pull: [far] };
t.ok('two lists', O.offerLists(pull).special.map((x) => x.id).join() === '9,8' && O.offerLists(pull).far.map((x) => x.id).join() === '7');
t.ok('nothing yet, or an older server: empty lists', O.offerLists(null).special.length === 0 && O.offerLists({}).far.length === 0);
t.ok('star = VIP, pin = area, clock = waiting far from you', O.offerIcon(vip) === 'star-outline' && O.offerIcon(area) === 'location-outline' && O.offerIcon(far) === 'time-outline');
t.ok('find it again, or it is gone', O.findOffer(pull, 7).id === 7 && O.findOffer(pull, '9').id === 9 && O.findOffer(pull, 1) === null && O.findOffer(null, 9) === null);
t.ok('number on the tab', O.badge(0) === '' && O.badge(3) === '3' && O.badge(12) === '9+' && O.offerCount(pull) === 3 && O.offerCount(null) === 0);
t.ok('km and waiting time', O.km(12) === '12' && O.km('2.14') === '2.1' && O.km(undefined) === '0' && O.waited(40).join(' ') === '40 s' && O.waited(300).join(' ') === '5 min' && O.waited(-5).join(' ') === '0 s');

// 2. Group trips: who may do what (the same rules as the server).
const g = (o) => ({ id: 4, kind: 'driver', state: 'open', seats_total: 4, seats_left: 1, riders: 3, people: [{ user_id: 1 }], total_fare: 400, locked: false, depart_at: '2026-12-31 10:30:00', ...o });
t.ok('before the start: seats, remove, cancel, message', JSON.stringify(O.groupMay(g({}))) === '{"edit":true,"message":true}' && O.groupMay(g({ state: 'driver_coming' })).edit === true);
t.ok('on the trip: only a message', JSON.stringify(O.groupMay(g({ state: 'on_trip' }))) === '{"edit":false,"message":true}');
t.ok('no riders yet: nobody to write to', O.groupMay(g({ people: [] })).message === false);
t.ok('a group that a rider made: only look', JSON.stringify(O.groupMay(g({ kind: 'rider', state: 'driver_coming' }))) === '{"edit":false,"message":false}');
t.ok('a finished group is not shown', O.liveGroup(g({ state: 'done' })) === null && O.liveGroup(g({ state: 'expired' })) === null && O.liveGroup(g({ state: 'cancelled' })) === null && O.liveGroup(g({})).id === 4 && O.liveGroup(null) === null);
t.ok('words of each state', ['open', 'finding', 'driver_coming', 'on_trip'].every((s) => O.groupState(s).length > 5));
t.ok('when it leaves', O.leaves('2026-12-31 10:30:00') === '10:30' && O.leaves(null) === '');
t.ok('a message: 1 to 140 letters on one line', O.groupText('  a\n b ') === 'a b' && O.groupText('x'.repeat(200)).length === 140 && O.groupText('   ') === '');

// 3. Street Hail: link a rider by phone, Etel Code or EtelID.
const hail = (o) => O.hailProblem({ who: '0911223344', km: '5', open: false, place: { lat: 7, lng: 38 }, ...o });
t.ok('all good', hail({}) === '' && hail({ km: '', open: true }) === '' && hail({ km: '2.5' }) === '');
t.ok('who is missing', hail({ who: '  ' }) === 'Type the phone number or the Etel Code of the rider.');
t.ok('km is missing or wrong', ['', '0', 'abc', '101', '-3'].every((km) => hail({ km }) === 'Choose the km, or Open trip to count the km by GPS.'));
t.ok('no position: the pickup would be wrong', hail({ place: null }) === 'Your place is not known yet. Wait a moment and try again.');
t.ok('hail: over the limit, no answer, the words of the server', O.hailFailed(err(402)).pay === true && /We do not know/.test(O.hailFailed(err(0)).text) && O.hailFailed(err(404, 'No ETEL account found')).text === 'No ETEL account found');

// 4. The chat of a trip.
const m = (id, body, role) => ({ id, body, sender_role: role || 'passenger', sent_at: '2026-12-31 10:0' + (id % 10) + ':00' });
t.ok('new messages are added once, in order', C.addMessages([m(1, 'a'), m(3, 'c')], [m(3, 'c'), m('2', 'b')]).map((x) => Number(x.id)).join() === '1,2,3');
t.ok('nothing new: the same list, so the page does not move', (() => { const l = [m(1, 'a')]; return C.addMessages(l, []) === l && C.addMessages(l, [m(1, 'a')]) === l; })());
t.ok('last number', C.lastId([m(1, 'a'), m(5, 'b')]) === 5 && C.lastId([]) === 0);
t.ok('my message is there: only a newer one, from the driver, with the same words', C.arrived([m(6, 'On my way', 'driver')], 'On my way', 5) === true && C.arrived([m(5, 'On my way', 'driver')], 'On my way', 5) === false && C.arrived([m(6, 'On my way')], 'On my way', 5) === false && C.arrived([m(6, 'x', 'driver')], 'On my way', 5) === false);

// 5. News.
const ann = (id, category, is_read) => ({ id, category, title: 't', body: 'b', created_at: '2026-12-31 08:00:00', is_read });
const news = [ann(3, 'news', 0), ann(2, 'news', '1'), ann(1, 'partner', false)];
t.ok('one list for each kind, and how many are new', C.newsOf(news, 'news').length === 2 && C.unread(news, 'news') === 1 && C.unread(news, 'partner') === 1 && C.unread(news, 'notification') === 0 && C.newsOf(null, 'news').length === 0);
t.ok('read here: not new any more', C.unread(C.markRead(news, [3]), 'news') === 0 && C.unread(news, 'news') === 1);

// 6. The QR: read back with the same reader that the rider page uses.
const jsQR = (() => { const x = { exports: {} }; new Function('module', 'exports', 'self', read('../delivery/js/jsQR.js'))(x, x.exports, {}); return x.exports.default || x.exports; })();
const back = (text) => {
  const q = Q.qrRows(text); if (!q) return null; const s = 6; const n = q.length + 8; const w = n * s; const px = new Uint8ClampedArray(w * w * 4).fill(255);
  q.forEach((row, y) => row.forEach((on, x) => { if (on) for (let a = 0; a < s; a++) for (let b = 0; b < s; b++) { const i = (((y + 4) * s + a) * w + (x + 4) * s + b) * 4; px[i] = 6; px[i + 1] = 18; px[i + 2] = 48; } }));
  const r = jsQR(px, w, w); return r && r.data;
};
const codes = ['3B45', 'ZZZZ', '2222', 'K7QM', 'AB3D', '98XY'].map((c) => 'https://ride.etel.et/?hail=' + c);
t.ok('the QR reads back', codes.every((c) => back(c) === c), codes.map(back).join());
t.ok('too long: no QR (the code is still shown), never a wrong one', Q.qrRows('x'.repeat(43)) === null && back('x'.repeat(42)) === 'x'.repeat(42) && Q.qrRows('') === null);
t.ok('only the link of ETEL Ride goes into the QR', O.hailLink('3B45') === 'https://ride.etel.et/?hail=3B45' && O.hailLink('') === '' && O.hailLink('a/../b') === '');

(async () => {
  // 7. Each write goes ONCE. No answer = ask what is true now, never send again.
  const run = async (fn, args, answers) => {
    const calls = []; const bodies = [];
    const A = mod(async (action, body) => { calls.push(action); bodies.push(body); let a = answers[action]; if (Array.isArray(a)) a = a.length > 1 ? a.shift() : a[0]; if (a instanceof Error) throw a; return a === undefined ? {} : a; });
    let value, error; try { value = await A[fn](...args); } catch (e) { error = e; }
    return { calls, bodies, value, error, n: (a) => calls.filter((x) => x === a).length };
  };
  let r = await run('lockOnce', [g({}), true], { driver_group_lock: { group: g({ locked: true }) } });
  t.ok('close the seats', r.value.locked === true && r.calls.join() === 'driver_group_lock' && r.bodies[0].group_id === 4 && r.bodies[0].locked === 1);
  r = await run('lockOnce', [g({}), true], { driver_group_lock: err(0), driver_group_mine: { group: g({ locked: true }) } });
  t.ok('close the seats: no answer, but closed', r.value.locked === true && r.n('driver_group_lock') === 1);
  r = await run('lockOnce', [g({}), true], { driver_group_lock: err(0), driver_group_mine: { group: g({}) } });
  t.ok('close the seats: no answer and still open', r.error && r.n('driver_group_lock') === 1);
  r = await run('removeOnce', [g({}), 1], { driver_group_remove_rider: err(0), driver_group_mine: { group: g({ people: [] }) } });
  t.ok('remove a rider: no answer, but gone', !r.error && r.value.people.length === 0 && r.n('driver_group_remove_rider') === 1);
  r = await run('removeOnce', [g({}), 1], { driver_group_remove_rider: err(0), driver_group_mine: { group: g({}) } });
  t.ok('remove a rider: no answer and still there', !!r.error);
  r = await run('cancelGroupOnce', [g({})], { driver_group_cancel: err(0), driver_group_mine: { group: null } });
  t.ok('cancel: no answer, but gone', !r.error && r.n('driver_group_cancel') === 1);
  r = await run('cancelGroupOnce', [g({})], { driver_group_cancel: err(0), driver_group_mine: err(0) });
  t.ok('cancel: nothing known: not "cancelled"', !!r.error && r.n('driver_group_cancel') === 1);
  r = await run('cancelGroupOnce', [g({})], { driver_group_cancel: err(409, 'This trip can no longer be cancelled here.') });
  t.ok('cancel: the server says no, its own words', /no longer/.test(r.error.message) && r.calls.length === 1);
  r = await run('tellGroupOnce', [g({}), 'I leave now'], { driver_group_message: err(0) });
  t.ok('message to the group: once, and an honest word', r.error && /We do not know/.test(r.error.message) && r.calls.length === 1);

  r = await run('sendOnce', [71, 'Hi', 5], { send_ride_message: { id: '6', body: 'Hi' } });
  t.ok('chat: sent', !r.error && r.calls.join() === 'send_ride_message' && r.bodies[0].ride_id === 71 && r.bodies[0].body === 'Hi');
  r = await run('sendOnce', [71, 'Hi', 5], { send_ride_message: err(0), get_ride_messages: { messages: [m(6, 'Hi', 'driver')] } });
  t.ok('chat: no answer, but it is there', !r.error && r.n('send_ride_message') === 1 && r.bodies[1].since_id === 5);
  r = await run('sendOnce', [71, 'Hi', 5], { send_ride_message: err(0), get_ride_messages: err(0) });
  t.ok('chat: not known, not sent again by itself', r.error && r.n('send_ride_message') === 1);
  r = await run('sendOnce', [71, 'Hi', 5, true], { get_ride_messages: { messages: [m(6, 'Hi', 'driver')] } });
  t.ok('chat: the driver taps "try again": first look, and it was there already', !r.error && r.n('send_ride_message') === 0);
  r = await run('sendOnce', [71, 'Hi', 5, true], { get_ride_messages: err(0) });
  t.ok('chat: "try again" without internet sends nothing', r.error && r.n('send_ride_message') === 0);

  const who = { phone: '0911223344', km: 5, open: false, lat: 7.05, lng: 38.47 };
  r = await run('hailOnce', [who], { driver_hail_customer: { id: 88, status: 'accepted' } });
  t.ok('hail: the fields of the server', r.value.id === 88 && JSON.stringify(r.bodies[0]) === JSON.stringify({ phone: '0911223344', km: 5, lat: 7.05, lng: 38.47 }));
  r = await run('hailOnce', [{ ...who, km: 0, open: true }], { driver_hail_customer: { id: 88 } });
  t.ok('hail: open trip', r.bodies[0].open === 1 && r.bodies[0].km === 0);
  r = await run('hailOnce', [who], { driver_hail_customer: err(0), driver_get_profile: { active_ride: { id: 88, status: 'accepted' } } });
  t.ok('hail: no answer, but the trip is there', r.value.id === 88 && r.n('driver_hail_customer') === 1);
  r = await run('hailOnce', [who], { driver_hail_customer: err(0), driver_get_profile: { active_ride: null } });
  t.ok('hail: no answer and no trip: not sent again', r.error && r.n('driver_hail_customer') === 1);

  // 8. The pages are native now.
  const page = (k) => JSON.stringify(H.nativePage(k));
  t.ok('only Profile is still a page of the web Driver', H.TABS.filter((x) => x.page).map((x) => x.key).join() === 'profile');
  t.ok('the links open the native pages', page('pull') === '{"tab":"offers","page":"list"}' && page('group') === '{"tab":"offers","page":"group"}' && page('chats') === '{"tab":"chats","page":"list"}' && page('hail') === '{"tab":"home","page":"code"}' && page('money') === '{"tab":"money","page":"week"}' && page('topup') === '{"tab":"money","page":"topup"}');
  t.ok('Profile and "Open the web Driver" still open the web', page('profile') === 'null' && page('requests') === 'null');
  const home = read('src/screens/DriverHomeScreen.tsx');
  t.ok('Message opens the native chat', !/openPage\('ridechat'\)/.test(home) && /RideChat/.test(home));
  t.ok('SOS stays on the screen over the chat of a trip', (home.match(/onSos=\{askSos\}/g) || []).length >= 3);
  t.ok('an offer is taken with the same accept as a new ride', /acceptOnce/.test(read('src/driver/OffersPage.tsx') + home + read('src/driver/useRideFlow.ts')) && !/driver_accept_ride/.test(read('src/driver/offerActions.ts') + read('src/driver/OffersPage.tsx')));

  // 9. The rules of the project.
  const files = ['OffersPage.tsx', 'GroupPage.tsx', 'CodePage.tsx', 'ChatsPage.tsx', 'RideChat.tsx', 'Page.tsx', 'useOffers.ts', 'offerActions.ts', 'offersLogic.ts', 'chatLogic.ts', 'qr.ts'];
  t.ok('the files are there', files.every((f) => read('src/driver/' + f).length > 100), files.filter((f) => !read('src/driver/' + f)).join());
  const all = files.map((f) => read('src/driver/' + f)).join('\n');
  t.ok('no percent on any page', !/commission|percent\(|\d ?%[^']/i.test(all));
  const writes = /'(driver_group_(lock|message|remove_rider|cancel|post)|driver_hail_customer|send_ride_message)'/;
  t.ok('writes live only in offerActions.ts', files.filter((f) => writes.test(read('src/driver/' + f))).join() === 'offerActions.ts');
  const api = read('src/api/client.ts'); const safe = api.slice(api.indexOf('RETRY_SAFE_ACTIONS'), api.indexOf('export class ApiError'));
  t.ok('no write is on the list of calls that are tried again', !writes.test(safe) && !/mark_announcement|ping_ride/.test(safe));
  t.ok('the pages are tried again when they only read', ['driver_get_pull_requests', 'driver_group_mine', 'driver_group_tags'].every((a) => safe.includes("'" + a + "'")));
  t.ok('cancel and remove ask first', (read('src/driver/GroupPage.tsx').match(/\bask\('[A-Z]/g) || []).length >= 2);
  t.end();
})();
