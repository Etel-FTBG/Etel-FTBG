// Run: node tests/nativeRide.test.js (needs `npm ci`). The native Driver, step N3a: the new ride, the price offer, going to pickup and the PIN.
// 1-6 the rules (rideLogic.ts), 7 every write is sent once (rideActions.ts), 8 which screen opens, 9 the same words and rules as the web Driver.
const fs = require('fs'); const path = require('path');
const { load, checker, root } = require('./helpers/loadTs');
const t = checker();
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const err = (status, code, m) => Object.assign(new Error(m || 'x'), { status, code });
const H = load('src/driver/homeLogic.ts');
let R = {};
try { R = load('src/driver/rideLogic.ts', { './homeLogic': H }); } catch (e) { t.ok('src/driver/rideLogic.ts loads', false, e.message.split('\n')[0]); t.end(); }

// 1. The countdown: the server's time left. The phone only counts the seconds since the answer came.
t.ok('the time left of the server', R.timeLeft({ left_s: 40 }) === 40 && R.timeLeft({ left_s: '40' }) === 40 && R.timeLeft({ left_s: -3 }) === 0);
t.ok('an older server: from its own three times, never from the phone clock', R.timeLeft({ created_at: '2026-12-31 10:00:00', expires_at: '2026-12-31 10:10:00', age_s: 30 }) === 570);
t.ok('nothing known: no number', R.timeLeft({}) === null && R.timeLeft({ expires_at: '2026-12-31 10:10:00' }) === null);
t.ok('counts down from the moment of the answer', R.secondsNow(40, 1000, 13900) === 28 && R.secondsNow(5, 0, 60000) === 0 && R.secondsNow(null, 0, 5) === null);
t.ok('a jump back of the clock adds no time', R.secondsNow(40, 50000, 1000) === 40);
t.ok('words of the ring', R.leftText(12) === '12' && R.leftText(99) === '99' && R.leftText(100) === '2m' && R.leftText(570) === '10m' && R.leftText(null) === '-');
t.ok('the ring: at least 15 seconds is a full round', R.ringPart(15, 9) === 1 && R.ringPart(5, 9) === 5 / 15 && R.ringPart(300, 600) === 0.5 && R.ringPart(null, 600) === 0 && R.ringPart(700, 600) === 1);
const half = (part) => R.ringTurn(part);
t.ok('the two halves of the ring', half(0).right === null && half(0.25).right === 90 && half(0.25).left === null && half(0.5).right === 180 && half(0.75).right === 180 && half(0.75).left === 270 && half(1).left === 360);

// 2. The price and what the driver keeps.
t.ok('the rider offer is the price, then the fare, then the estimate', R.askPrice({ rider_offer: '305', fare_final: 280 }) === 305 && R.askPrice({ rider_offer: null, fare_final: '280' }) === 280 && R.askPrice({ fare_final: 0, fare_estimate: 210 }) === 210 && R.askPrice({}) === 0);
t.ok('you keep', R.keepOf(305, 0.05) === 290 && R.keepOf(305, 0) === 305);
t.ok('no share known, or a strange one: nothing is shown', R.keepOf(305, null) === null && R.keepOf(305, 0.9) === null && R.keepOf(0, 0.05) === null && R.keepOf(305, NaN) === null);
t.ok('cash or wallet, nothing guessed', R.payWord('cash') === 'Cash' && R.payWord('wallet') === 'Wallet' && R.payWord('') === '' && R.payWord(undefined) === '');
t.ok('minutes of the trip as on the web', R.tripMin(4.1) === 12 && R.tripMin(0) === 1);
t.ok('names', R.firstName('Selam Bekele', 'the rider') === 'Selam' && R.firstName('', 'the rider') === 'the rider' && R.initials('Selam Bekele') === 'SB' && R.initials('Abebe') === 'A' && R.initials('') === '?');
t.ok('short name as in the picture, also when someone else booked', R.shortName('Selam Bekele', 'Rider') === 'Selam B.' && R.shortName('Abebe (booked by Sara)', 'Rider') === 'Abebe' && R.initials('Abebe (booked by Sara)') === 'A' && R.shortName('', 'Rider') === 'Rider');

// 3. The counter-offer (the rules of js/driver-counter.js). The server checks the price again.
const o = { rider_offer: 300, offer_max: 330 };
t.ok('only when the rider offered a price and there is room', R.canCounter(o) && !R.canCounter({ offer_max: 330 }) && !R.canCounter({ rider_offer: 300, offer_max: 300 }) && !R.canCounter({ rider_offer: 300 }));
t.ok('starts 10 over the offer, never over the highest', R.counterStart(o) === 310 && R.counterStart({ rider_offer: 300, offer_max: 304 }) === 304 && R.counterStart({ ...o, my_counter: '320' }) === 320);
t.ok('steps of 5', R.counterStep(310, 1, o) === 315 && R.counterStep(310, -1, o) === 305);
t.ok('never the offer or less, never over the highest', R.counterStep(305, -1, o) === 301 && R.counterStep(301, -1, o) === 301 && R.counterStep(328, 1, o) === 330 && R.counterStep(330, 1, o) === 330);
t.ok('what changed: the rider raised, or did not take the price', R.offerNews({ rider_offer: 300, my_counter: 320 }, { rider_offer: 310, my_counter: null }) === 'raised' && R.offerNews({ rider_offer: 300, my_counter: 320 }, { rider_offer: 300, my_counter: null }) === 'refused' && R.offerNews({ rider_offer: 300 }, { rider_offer: 300, my_counter: 320 }) === null && R.offerNews(null, o) === null);

// 4. Going to pickup.
const far = R.awayFrom({ lat: 7.05, lng: 38.49 }, 7.057, 38.49);
t.ok('a straight line x1.3, 3 minutes for a km', far && Math.abs(far.km - 1.01) < 0.02 && far.min === 3, JSON.stringify(far));
t.ok('no position: no number', R.awayFrom(null, 7, 38) === null && R.awayFrom({ lat: 7, lng: 38 }, null, null) === null);
t.ok('map apps', R.mapUrl('google', 7.05, 38.49, 'Pickup') === 'https://www.google.com/maps/dir/?api=1&destination=7.05,38.49&travelmode=driving' && R.mapUrl('waze', 7.05, 38.49, 'x') === 'https://waze.com/ul?ll=7.05,38.49&navigate=yes' && R.mapUrl('geo', 7.05, 38.49, 'Pick up') === 'geo:7.05,38.49?q=7.05,38.49(Pick%20up)');
t.ok('waiting clock', R.waitText(160000) === '2:40' && R.waitText(-5) === '0:00' && R.waitText(3725000) === '62:05');
t.ok('"I have arrived" belongs to one trip', R.arrivedAt(R.arrivedText(41, 1700), 41) === 1700 && R.arrivedAt(R.arrivedText(41, 1700), 42) === 0 && R.arrivedAt('junk', 41) === 0 && R.arrivedAt(null, 41) === 0);
t.ok('a street hail starts without a PIN page', R.needsPin({ pickup_address: 'Street hail' }) === false && R.needsPin({ pickup_address: 'Atote' }) === true);

// 5. The PIN.
t.ok('4 digits at most, delete works', ['4', '7', '1', '9', '5'].reduce(R.pinKey, '') === '4719' && R.pinKey('47', 'del') === '4' && R.pinKey('', 'del') === '' && R.pinKey('47', 'x') === '47');
const pin = (c, s) => R.startProblem(err(s || 403, c, 'Server words'));
t.ok('wrong PIN: the boxes are empty again', pin('pin_wrong').text === 'Wrong PIN. Check it with the rider.' && pin('pin_wrong').clear);
t.ok('locked: says what to do, no more tries', /cancel and book again/.test(pin('pin_locked', 429).text) && pin('pin_locked', 429).locked === true && !pin('pin_wrong').locked);
t.ok('started without a PIN but it needs one', pin('pin_required').text === 'This trip needs the PIN. Ask the rider for it.');
t.ok('no answer: not sent again, says so', /No answer/.test(R.startProblem(err(0, 'network')).text) && !R.startProblem(err(0, 'network')).clear);
t.ok('other words of the server are shown', R.startProblem(err(400, undefined, 'Ride not in accepted state')).text === 'Ride not in accepted state');

// 6. Accept did not work: clear words.
t.ok('taken: the ride is gone', R.acceptProblem(err(409)).gone === true);
t.ok('over the debt limit: Pay now', R.acceptProblem(err(402)).pay === true && /Cash trips are paused/.test(R.acceptProblem(err(402)).text));
t.ok('no answer: we do not know, look again', /No answer/.test(R.acceptProblem(err(0, 'timeout')).text) && !R.acceptProblem(err(0)).gone && !R.acceptProblem(err(502)).gone);
t.ok('other words of the server', R.acceptProblem(err(400, undefined, 'Finish your current ride first')).text === 'Finish your current ride first');

(async () => {
  // 7. Each write is sent ONCE. No answer = the server is asked what is true now.
  const log = []; let fail = null; let mine = null; let list = []; let asks = true; let answer = null;
  const A = load('src/driver/rideActions.ts', {
    './homeLogic': H,
    '../api/driver': { getDriverProfile: async () => { log.push('ask'); if (!asks) throw err(0); return { driver: { online: 1 }, active_ride: mine }; } },
    '../api/ride': { getNearbyRequests: async () => { log.push('list'); if (!asks) throw err(0); return { requests: list }; }, asRide: (r) => r || null },
    '../api/client': { boot: async (a, b) => { log.push(a + ':' + JSON.stringify(b)); if (fail) throw fail; return answer; } },
  });
  const go = async (f) => { log.length = 0; try { return { ok: true, v: await f() }; } catch (e) { return { ok: false, e }; } };
  const once = (a) => log.filter((x) => x.startsWith(a + ':')).length === 1;
  answer = { id: 9, status: 'accepted' };
  let r = await go(() => A.acceptOnce(9)); t.ok('accept: one call, the trip comes back', r.ok && r.v.id === 9 && log.join() === 'driver_accept_ride:{"request_id":9}', log.join());
  fail = err(0); mine = { id: '9', status: 'accepted' }; r = await go(() => A.acceptOnce(9)); t.ok('accept: the answer was lost but the ride is mine', r.ok && Number(r.v.id) === 9 && once('driver_accept_ride') && log.includes('ask'));
  mine = null; r = await go(() => A.acceptOnce(9)); t.ok('accept: it never arrived: an error, not sent again', !r.ok && r.e.status === 0 && once('driver_accept_ride'));
  mine = { id: 4, status: 'accepted' }; r = await go(() => A.acceptOnce(9)); t.ok('accept: another trip is not this trip', !r.ok);
  asks = false; r = await go(() => A.acceptOnce(9)); t.ok('accept: nothing known: error', !r.ok && once('driver_accept_ride')); asks = true;
  fail = err(400, undefined, 'Finish your current ride first'); mine = { id: 9, status: 'accepted' }; r = await go(() => A.acceptOnce(9)); t.ok('accept: a tap after a lost answer finds the own trip', r.ok);
  fail = err(409); mine = null; r = await go(() => A.acceptOnce(9)); t.ok('accept: taken = the server words, no second call', !r.ok && r.e.status === 409 && once('driver_accept_ride'));
  fail = null; answer = null; mine = { id: 9, status: 'accepted' }; r = await go(() => A.acceptOnce(9)); t.ok('accept: an empty answer: ask', r.ok && Number(r.v.id) === 9);

  answer = {}; r = await go(() => A.startOnce(9, '0471')); t.ok('start: with the PIN, zero kept', r.ok && log.join() === 'driver_start_ride:{"ride_id":9,"pin":"0471"}', log.join());
  r = await go(() => A.startOnce(9)); t.ok('start without a PIN: the server decides', r.ok && log.join() === 'driver_start_ride:{"ride_id":9}', log.join());
  fail = err(504); mine = { id: 9, status: 'in_progress' }; r = await go(() => A.startOnce(9, '0471')); t.ok('start: the answer was lost but the trip runs', r.ok && once('driver_start_ride'));
  mine = { id: 9, status: 'accepted' }; r = await go(() => A.startOnce(9, '0471')); t.ok('start: it did not start: error, the PIN is not sent again', !r.ok && once('driver_start_ride'));
  fail = err(403, 'pin_wrong'); r = await go(() => A.startOnce(9, '1111')); t.ok('start: wrong PIN: no question, no second try', !r.ok && r.e.code === 'pin_wrong' && log.length === 1);

  fail = null; r = await go(() => A.cancelOnce(9)); t.ok('cancel: one call', r.ok && log.join() === 'driver_cancel_ride:{"ride_id":9}');
  fail = err(0); mine = null; r = await go(() => A.cancelOnce(9)); t.ok('cancel: the answer was lost, the trip is gone', r.ok && once('driver_cancel_ride'));
  mine = { id: 9, status: 'accepted' }; r = await go(() => A.cancelOnce(9)); t.ok('cancel: the trip is still mine: error', !r.ok && once('driver_cancel_ride'));
  asks = false; r = await go(() => A.cancelOnce(9)); t.ok('cancel: nothing known: error', !r.ok); asks = true;

  fail = null; r = await go(() => A.counterOnce(9, 315)); t.ok('counter-offer: one call', r.ok && log.join() === 'driver_counter_offer:{"request_id":9,"price":315}');
  fail = err(0); list = [{ id: 9, my_counter: '315.00' }]; r = await go(() => A.counterOnce(9, 315)); t.ok('counter-offer: the server has it', r.ok && once('driver_counter_offer'));
  list = [{ id: 9, my_counter: '310' }]; r = await go(() => A.counterOnce(9, 315)); t.ok('counter-offer: it has the old one: error', !r.ok && once('driver_counter_offer'));
  r = await go(() => A.declineOnce(9)); t.ok('decline: sent once; without internet the ride only leaves this phone', r.ok && once('driver_decline_ride'));

  // 8. Which screen.
  const V = (state, ride, at) => R.rideView(state, ride, at);
  t.ok('accepted: going to pickup, then the PIN', V('trip', { id: 9, status: 'accepted' }, 0) === 'pickup' && V('trip', { id: 9, status: 'accepted' }, 5) === 'pin');
  t.ok('started or waiting for the money: the trip page', V('trip', { id: 9, status: 'in_progress' }, 0) === 'trip' && V('trip', { id: 9, status: 'arrived' }, 5) === 'pay');
  t.ok('no trip: Home', V('online', null, 0) === 'home' && V('offline', null, 0) === 'home' && V('trip', null, 0) === 'home' && V('loading', null, 0) === 'home');
  const L = [{ id: 7 }, { id: '8' }];
  t.ok('an alert opens its ride', R.pickRide(L, 8).id === '8' && R.pickRide(L, 0).id === 7 && R.pickRide([], 0) === null);
  t.ok('the ride of the alert is gone: not another ride by surprise', R.pickRide(L, 5) === null);
  t.ok('the next ride of the list', R.nextRide(L, 7).id === '8' && R.nextRide(L, 8).id === 7 && R.nextRide([L[0]], 7) === null && R.nextRide(L, 99).id === 7);
  let nav = []; let on = true;
  const O = load('src/driver/openDriver.ts', { react: { useEffect() {} }, '../api/driver': {}, '../hub/appConfig': { loadHubConfigCache: async () => true, refreshHubConfig: async () => true }, '../location/backgroundLocationTask': { runningTrip: async () => 0 }, '../navigation/navRef': { navRef: { navigate: (...a) => nav.push(a) } }, './homeLogic': H, './nativeDriver': { nativeDriver: { load: async () => {}, isOn: () => on } } });
  await O.openDriverRide(31); t.ok('a tap on an alert says which ride', nav[0][0] === 'DriverHome' && nav[0][1].open === 'ride' && nav[0][1].ride === 31, JSON.stringify(nav));
  on = false; nav = []; await O.openDriverRide(31); t.ok('not switched on: the web Driver as before', nav[0][0] === 'WebApp' && nav[0][1].appKey === 'driver');
  t.ok('the alert gives its ride', /RIDE_TYPE \? alertRide\(data\) : 0;[^]*openDriver\(ride\)/.test(read('src/notifications/alertTap.ts')));

  // 9. The same rules as the web Driver, and the rules of the project.
  const uni = (s) => s.replace(/\\u([0-9a-f]{4})/gi, (_, x) => String.fromCharCode(parseInt(x, 16)));
  const web = uni(read('../delivery/js/driver-trip.js')) + uni(read('../delivery/js/driver-request.js')); const am = read('src/i18n/am_driver.ts');
  for (const w of ['ደርሻለሁ', 'ጉዞ ጀምር', 'የተሳሳተ ፒን። ከተሳፋሪው ጋር ያረጋግጡ።', 'አይቀበሉ', 'ተቀበል']) t.ok('the same Amharic as the web: ' + w, web.includes(w) && am.includes("'" + w + "'"));
  const api = read('src/api/client.ts'); const safe = api.slice(api.indexOf('RETRY_SAFE_ACTIONS'), api.indexOf('export class ApiError'));
  t.ok('no write is on the list of calls that are tried again', !/accept_ride|start_ride|cancel_ride|counter_offer|decline_ride|sos_trigger/.test(safe));
  const code = ['src/driver/rideLogic.ts', 'src/driver/rideActions.ts', 'src/driver/useRideFlow.ts', 'src/driver/RequestSheet.tsx', 'src/driver/PickupSheet.tsx'].map(read).join('\n');
  t.ok('no percent on the screen', !/['"`>][^'"`<\n]*\d+ ?%[^'"`\n]*(fee|keep|Etel)/i.test(code));
  t.ok('the PIN is never saved or logged', !/console\./.test(code) && !/setItemAsync\([^)]*(pin|digits)/i.test(code));
  t.end();
})();
