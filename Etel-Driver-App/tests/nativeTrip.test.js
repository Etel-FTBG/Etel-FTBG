// Run: node tests/nativeTrip.test.js (needs `npm ci`). The native Driver, step N3b: the trip, waiting, no internet, "Is the trip finished?", End trip,
// the cash and the stars. 1-6 the rules (tripLogic.ts), 7 every write is sent once (rideActions.ts), 8 the notice of the location service, 9 the web's rules.
const fs = require('fs'); const path = require('path');
const { load, checker, root } = require('./helpers/loadTs');
const t = checker();
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const err = (status, code, m) => Object.assign(new Error(m || 'x'), { status, code });
const H = load('src/driver/homeLogic.ts');
const R = load('src/driver/rideLogic.ts', { './homeLogic': H });
let T = {};
try { T = load('src/driver/tripLogic.ts', { './homeLogic': H, './rideLogic': R }); } catch (e) { t.ok('src/driver/tripLogic.ts loads', false, e.message.split('\n')[0]); t.end(); }

// 1. Time, km and price: the numbers of the server.
t.ok('time: the count of the server plus the seconds since its answer', T.tripMs({ trip_s: 492 }, 1000, 4000, 0, 0) === 495000);
t.ok('time: a clock that jumps back takes nothing away', T.tripMs({ trip_s: 492 }, 9000, 4000, 0, 0) === 492000);
t.ok('time: an older server: since this phone first saw the trip', T.tripMs({}, 0, 0, 100000, 160000) === 60000 && T.tripMs({}, 0, 0, 0, 5) === 0);
t.ok('price now is the price of the server', T.priceNow({ fare_total: '304.6', meter_fare: 280 }).value === 304.6 && T.priceNow({ meter_fare: '280' }).value === 280 && T.priceNow({ fare_total: 304 }).label === 'Price now');
t.ok('an agreed price is the price', T.priceNow({ agreed_fare: '305.00', fare_total: 210 }).value === 305 && T.priceNow({ agreed_fare: '305.00' }).label === 'Agreed price');
t.ok('no price from the server: no number, never a guess', T.priceNow({ fare_estimate: 290, traveled_km: 3 }).value === null);
t.ok('km', T.kmText({ traveled_km: '0.94' }) === '0.9' && T.kmText({}) === '0.0');
t.ok('fare details: only lines of the server', JSON.stringify(T.fareRows({ fare_base: 60, fare_distance: '120.4', fare_wait: 0, fare_subtotal: 180.4, fare_surge_mult: 1.2, fare_surge_etb: 36.08, fare_floor_topup: 0, fare_total: 216.48, traveled_km: 2.4 }).map((r) => [r.label, r.note, r.etb])) === JSON.stringify([['Base price', '', 60], ['Distance', '2.40 km', 120.4], ['Busy time', 'x1.2', 36.08], ['Total', '', 216.48]]));
t.ok('fare details: waiting and the lowest price', T.fareRows({ fare_base: 60, fare_wait: 12, wait_minutes: 4.2, fare_floor_topup: 8, fare_total: 80 }).map((r) => r.label).join() === 'Base price,Distance,Waiting,Lowest price,Total');
t.ok('no details from the server: no list', T.fareRows({ fare_total: 80 }).length === 0);

// 2. What to collect: the amount that "Cash received" settles (fare_final), never the price of the meter.
t.ok('collect: the amount of the server', T.toCollect({ cash_due: 140, fare_final: '200.00', fare_total: 255 }) === 140 && T.toCollect({ fare_final: '305.00', fare_total: 255.84 }) === 305);
t.ok('nothing known: no amount', T.toCollect({ fare_total: 255 }) === null);
t.ok('cash, in the app, or a group', T.payWay({ payment_method: 'cash' }) === 'cash' && T.payWay({ payment_method: '' }) === 'cash' && T.payWay({}) === 'cash' && T.payWay({ payment_method: 'wallet' }) === 'app' && T.payWay({ payment_method: 'chapa' }) === 'app' && T.payWay({ payment_method: 'cash', is_group: true }) === 'group');

// 3. The GPS line. "GPS is working" is said only when the phone gives points.
const G = (o) => T.gpsLine({ net: true, may: true, point: true, quiet: 0, saved: 0, ...o });
t.ok('works', G().text === 'GPS works with the screen off' && G().tone === 'ok');
t.ok('no internet: how many points are saved', G({ net: false, saved: 34 }).text === 'GPS is working. {n} points saved' && G({ net: false, saved: 34 }).n === 34 && G({ net: false, saved: 34 }).tone === 'ok');
t.ok('one point', G({ net: false, saved: 1 }).text === 'GPS is working. 1 point saved');
t.ok('internet, a few points on their way: not shown', G({ saved: 2 }).text === 'GPS works with the screen off');
t.ok('internet is back, many points still go', G({ saved: 34 }).text === 'GPS is working. {n} points saved');
t.ok('no permission', G({ may: false }).tone === 'bad' && G({ may: false }).text === 'Location is off. Your kilometres are not counted now.' && G({ may: null }).tone !== 'bad');
t.ok('no point yet: looking', G({ point: false, quiet: 10000 }).tone === 'wait' && G({ point: false, quiet: 10000 }).text === 'Looking for GPS');
t.ok('no point for 30 seconds: said in red', G({ point: false, quiet: 31000 }).tone === 'bad' && G({ point: false, quiet: 31000 }).text === 'GPS stopped. Your kilometres are not counted now.');

// 4. "Is the trip finished?": the server says when; the same rules as js/driver-w0.js.
const Q = (o) => T.askFinished({ still_ask: true, ...o.ride }, { now: 1000, quietUntil: 0, gpsOk: true, net: true, ...o });
t.ok('the server asks: the question', Q({}) === true);
t.ok('the server does not ask: no question', Q({ ride: { still_ask: false } }) === false && T.askFinished({}, { now: 1, quietUntil: 0, gpsOk: true, net: true }) === false);
t.ok('without GPS or internet the phone does not know that the car stands', Q({ gpsOk: false }) === false && Q({ net: false }) === false);
t.ok('answered or closed: quiet for a time', Q({ quietUntil: 2000 }) === false && T.QUIET_CLOSED_MS === 5 * 60000 && T.QUIET_WAIT_MS === 15 * 60000);

// 5. Where to.
t.ok('the place', T.placeName('Haile Resort, Hawassa') === 'Haile Resort' && T.placeName('') === '' && T.placeName(null) === '');
t.ok('cancel words: with the rider in the car no price is counted', T.cancelText({ status: 'in_progress' }) === 'The trip ends and no price is counted. If the rider must pay, press End trip.' && T.cancelText({ status: 'accepted' }) === 'Other drivers can take it. You will not see this ride again.' && T.cancelText({ status: 'accepted', pickup_address: 'Street hail' }) === 'The trip ends here.');

// 6. Words when it did not work.
t.ok('End trip: no answer', T.endProblem(err(0)) === 'No answer from the server. The trip is not ended yet. Check your internet, then tap End trip again.');
t.ok('End trip: the words of the server', T.endProblem(err(400, '', 'Papers missing')) === 'Papers missing');
t.ok('cash: the office looks first', T.cashProblem(err(409, '', 'This fare is above the review limit, so the office will check it first.')) === 'This price is high, so the office checks it first. You do not need to do anything.');
t.ok('cash: paid in the app', T.cashProblem(err(409, '', "This trip is paid in the app (wallet or Chapa). The rider's payment finishes it.")) === 'This trip is paid in the app. The payment of the rider finishes it.');
t.ok('cash: no answer', T.cashProblem(err(0)) === 'No answer from the server. We do not know if the trip is closed. Check your internet, then tap again.');

(async () => {
  // 7. Each write goes ONCE. No answer = ask what is true now.
  const log = []; let mine = null; let fail = null; let answer = {}; let asks = true;
  const A = load('src/driver/rideActions.ts', {
    './homeLogic': H,
    '../api/client': { boot: async (a, b) => { log.push(a + (b ? ':' + JSON.stringify(b) : '')); if (fail) throw fail; return answer; } },
    '../api/driver': { getDriverProfile: async () => { log.push('ask'); if (!asks) throw err(0); return { active_ride: mine }; } },
    '../api/ride': { asRide: (x) => (x && x.id ? x : null), getNearbyRequests: async () => ({ requests: [] }) },
  });
  const go = async (f) => { log.length = 0; try { return { ok: true, v: await f() }; } catch (e) { return { ok: false, e }; } };
  const once = (a) => log.filter((x) => x.startsWith(a)).length === 1;
  const ride = { id: 9, status: 'in_progress', dropoff_address: 'Haile Resort', wait_active: false };
  let r;

  answer = { arrived: true, distance_km: 4.1, fare: 305, fare_total: 255 }; r = await go(() => A.endOnce(ride));
  t.ok('end: one call', r.ok && log.join() === 'driver_arrived:{"ride_id":9}');
  t.ok('end: the page gets the amount of the server at once', r.v && r.v.status === 'arrived' && r.v.fare_final === 305 && r.v.dropoff_address === 'Haile Resort', JSON.stringify(r.v));
  fail = err(0); mine = { ...ride, status: 'arrived', fare_final: '305.00' }; r = await go(() => A.endOnce(ride));
  t.ok('end: the answer was lost, the server has it: not sent again', r.ok && r.v.status === 'arrived' && once('driver_arrived') && log.includes('ask'));
  mine = ride; r = await go(() => A.endOnce(ride)); t.ok('end: it never arrived: error, not sent again', !r.ok && once('driver_arrived'));
  asks = false; r = await go(() => A.endOnce(ride)); t.ok('end: nothing known: error', !r.ok); asks = true;
  fail = err(400, '', 'Active ride not found'); mine = null; r = await go(() => A.endOnce(ride)); t.ok('end: the trip is closed already: no error, no trip', r.ok && r.v === null);
  fail = err(403, '', 'Papers'); mine = ride; r = await go(() => A.endOnce(ride)); t.ok('end: the server says no: its words', !r.ok && r.e.message === 'Papers');

  fail = null; r = await go(() => A.cashOnce(9)); t.ok('cash: one call', r.ok && log.join() === 'driver_cash_received:{"ride_id":9}');
  fail = err(0); mine = null; r = await go(() => A.cashOnce(9)); t.ok('cash: the answer was lost, the trip is closed: not sent again', r.ok && once('driver_cash_received'));
  mine = { id: 9, status: 'arrived' }; r = await go(() => A.cashOnce(9)); t.ok('cash: still waiting: error, not sent again', !r.ok && once('driver_cash_received'));
  asks = false; r = await go(() => A.cashOnce(9)); t.ok('cash: nothing known: never "done"', !r.ok); asks = true;
  fail = err(409, '', 'review limit'); mine = null; r = await go(() => A.cashOnce(9)); t.ok('cash: the server says no: not done, no matter what', !r.ok && log.length === 1);

  fail = null; mine = ride; answer = { wait_active: true }; r = await go(() => A.waitOnce(9, true));
  t.ok('waiting: asks how it is, then switches once', r.ok && r.v === true && log.join() === 'ask,driver_toggle_wait:{"ride_id":9}', log.join());
  mine = { ...ride, wait_active: true }; r = await go(() => A.waitOnce(9, true)); t.ok('waiting: runs already: not switched off by mistake', r.ok && r.v === true && log.join() === 'ask', log.join());
  asks = false; r = await go(() => A.waitOnce(9, true)); t.ok('waiting: nothing known: not sent', !r.ok && !log.some((x) => x.startsWith('driver_toggle_wait'))); asks = true;
  let n = 0; mine = null; Object.defineProperty(ride, 'wait_active', { get: () => n++ > 0, configurable: true, enumerable: true }); mine = ride; fail = err(0); r = await go(() => A.waitOnce(9, true));
  t.ok('waiting: the answer was lost, the server has it', r.ok && r.v === true && once('driver_toggle_wait'), log.join());
  fail = null; r = await go(() => A.stillOnce(9)); t.ok('"No, I am waiting": one call', r.ok && log.join() === 'driver_trip_still_waiting:{"ride_id":9}');
  fail = err(0); r = await go(() => A.stillOnce(9)); t.ok('it did not arrive: error', !r.ok);
  fail = null; r = await go(() => A.rateOnce(9, 5)); t.ok('stars: one call', r.v === true && log.join() === 'rate_rider:{"ride_id":9,"rating":5}');
  fail = err(0); r = await go(() => A.rateOnce(9, 5)); t.ok('stars that do not arrive stop nothing', r.ok && r.v === false && once('rate_rider'));

  // 8. Which page, and the notice of the location service: a text without a price, because Android lets the app change it only while it is open.
  const V = (s, at) => R.rideView('trip', { id: 9, status: s }, at || 0);
  t.ok('the trip and the cash are native now', V('in_progress') === 'trip' && V('in_progress', 5) === 'trip' && V('arrived') === 'pay' && V('accepted') === 'pickup' && V('accepted', 5) === 'pin');
  const bg = read('src/location/backgroundLocationTask.ts');
  t.ok('the notice in a trip', /'On a trip'/.test(bg) && /'GPS is working'/.test(bg));
  const rules = load('src/notifications/alertRules.ts');
  t.ok('a tap on "Is the trip finished?" opens the Driver', rules.tapOpensDriver({ action: 'ride_still', ride_id: 9 }, 'driver') === true && rules.tapOpensDriver({ action: 'ride_still' }, 'customer') === false && rules.tapOpensDriver({ action: 'x' }, 'driver') === false);

  // 9. The same words as the web Driver, and the rules of the project.
  const uni = (s) => s.replace(/\\u([0-9a-f]{4})/gi, (_, x) => String.fromCharCode(parseInt(x, 16)));
  const web = uni(read('../delivery/js/driver-ontrip.js')) + uni(read('../delivery/js/driver-w0.js')); const am = read('src/i18n/am_driver.ts');
  for (const w of ['ጉዞ ጨርስ', 'ገንዘብ ተቀብያለሁ', 'አሁን ዋጋ', 'መጠበቅ ጀምር', 'መጠበቅ አቁም', 'አዎ፣ ጉዞውን ጨርስ', 'አይ፣ እየጠበቅኩ ነው']) t.ok('the same Amharic as the web: ' + w, web.includes(w) && am.includes("'" + w + "'"));
  const api = read('src/api/client.ts'); const safe = api.slice(api.indexOf('RETRY_SAFE_ACTIONS'), api.indexOf('export class ApiError'));
  t.ok('no write is on the list of calls that are tried again', !/driver_arrived|cash_received|toggle_wait|still_waiting|rate_rider/.test(safe));
  const code = ['src/driver/tripLogic.ts', 'src/driver/useTripFlow.ts', 'src/driver/TripSheet.tsx'].map(read).join('\n');
  t.ok('no price is counted on the phone', !/(fare|price|km)[^\n;]*\*\s*\d/i.test(read('src/driver/tripLogic.ts')) && !/fare_estimate/.test(code));
  t.ok('saved points go before End trip', /flushSavedPoints/.test(read('src/driver/useTripFlow.ts')));
  t.end();
})();
