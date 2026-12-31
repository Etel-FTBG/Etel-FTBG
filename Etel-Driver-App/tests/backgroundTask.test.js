// Run: node tests/backgroundTask.test.js (needs `npm ci`). The real background location task, with pretend phone modules:
// what is kept, what is sent, one source at a time, and the check interval by state.
const { load, checker } = require('./helpers/loadTs');
const t = checker();
const store = new Map(); const calls = []; const starts = []; let notice = ''; let task; let started = false; let appState = 'active'; let low = false;
let profile = { active_ride: null }; let offline = false; let onState; let stall = null;
const Q = load('src/location/pointQueue.ts');
const S = load('src/location/pointSender.ts', { './pointQueue': Q });
const P = load('src/location/trackingPlan.ts');
const A = load('src/location/appGps.ts');
const T = load('src/location/backgroundLocationTask.ts', {
  'expo-location': {
    Accuracy: { High: 4 },
    requestForegroundPermissionsAsync: async () => ({ status: 'granted' }),
    getBackgroundPermissionsAsync: async () => ({ granted: true }),
    requestBackgroundPermissionsAsync: async () => ({ status: 'granted' }),
    hasStartedLocationUpdatesAsync: async () => started,
    startLocationUpdatesAsync: async (n, o) => { started = true; starts.push(o.timeInterval); notice = o.foregroundService.notificationTitle + ' | ' + o.foregroundService.notificationBody; },
    stopLocationUpdatesAsync: async () => { started = false; },
  },
  'expo-task-manager': { defineTask: (n, fn) => { task = fn; } },
  'expo-constants': { __esModule: true, default: { executionEnvironment: 'standalone' }, ExecutionEnvironment: { StoreClient: 'storeClient' } },
  'expo-secure-store': { getItemAsync: async (k) => (store.has(k) ? store.get(k) : null), setItemAsync: async (k, v) => { store.set(k, v); }, deleteItemAsync: async (k) => { store.delete(k); } },
  'react-native': { AppState: { get currentState() { return appState; }, addEventListener: (n, f) => { onState = f; return { remove() {} }; } } },
  '../permissions/locationDisclosure': { showLocationDisclosure: async () => true },
  '../i18n': { translate: (s) => s },
  '../api/client': { boot: async (a, b) => { if (offline) { const e = new Error('No connection'); e.status = 0; throw e; } calls.push({ a, b }); if (stall && a === 'driver_get_profile') await stall; return a === 'driver_get_profile' ? profile : { updated: true, meter: null }; } },
  '../online/onlineState': { setOnlineState: () => {} },
  '../online/liveCounts': { refreshCounts: async () => {} },
  '../data/lowData': { isLowData: () => low, loadLowData: async () => low },
  './appGps': A, './pointQueue': Q, './pointSender': S, './trackingPlan': P, './tripCounts': load('src/location/tripCounts.ts'),
});
let clock = Date.now();
const realNow = Date.now; Date.now = () => clock;
const loc = (i, mocked = false) => ({ timestamp: clock - (10 - i) * 1000, mocked, coords: { latitude: 7.05 + i / 10000, longitude: 38.49, accuracy: 8, speed: 6 } });
const run = async (...l) => { calls.length = 0; await task({ data: { locations: l } }); await new Promise((r) => setImmediate(r)); };
const sent = () => calls.filter((c) => c.a !== 'driver_get_profile');

(async () => {
  profile = { active_ride: { id: 41, status: 'in_progress' } };
  await T.startDriverLocationTracking();
  t.ok('going online starts with the 5 second interval until the server says there is no trip', starts[0] === 5000, starts[0]);
  await run(loc(1)); clock += 31000;
  await run(loc(2), loc(3), loc(4));
  const b = sent()[0];
  t.ok('in a trip: ALL points of a batch are sent with the trip id, speed and time', b && b.a === 'driver_location_batch' && b.b.ride_id === 41 && b.b.points.length === 3 && b.b.points[0].speed === 6 && b.b.points[2].ts > b.b.points[0].ts, JSON.stringify(sent()));
  t.ok('the trip was learned from the server', calls.length >= 1);

  offline = true; clock += 5000; await run(loc(1)); clock += 5000; await run(loc(2));
  offline = false; clock += 5000; await run(loc(3));
  t.ok('after no internet, the saved points arrive together, oldest first', sent()[0].b.points.length === 3, JSON.stringify(sent()[0]));

  T.setWebDriverForeground(true);
  await new Promise((r) => setImmediate(r));
  clock += 5000; await run(loc(5));
  t.ok('web Driver on screen: the app adds no position (one source at a time)', sent().length === 0, JSON.stringify(sent()));
  T.setWebDriverForeground(false);

  profile = { active_ride: null }; clock += 31000; await run(loc(1)); clock += 31000; await run(loc(2));
  t.ok('waiting online with the app in front: a slower interval', starts[starts.length - 1] === 10000, JSON.stringify(starts));
  t.ok('waiting: the position goes the old way, without a trip id', sent()[0].a === 'driver_update_location' && !('ride_id' in sent()[0].b), JSON.stringify(sent()));
  profile = { active_ride: { id: 42, status: 'accepted' } }; appState = 'background'; const n = starts.length;
  clock += 31000; await run(loc(1));
  t.ok('in the background the location service is not restarted (Android would refuse)', starts.length === n, JSON.stringify(starts));
  appState = 'active'; clock += 31000; await run(loc(2));
  t.ok('an accepted trip brings back 5 seconds when the app is in front', starts[starts.length - 1] === 5000, JSON.stringify(starts));

  t.ok('the notice in a trip', notice === 'On a trip | GPS is working', notice);
  profile = { active_ride: null }; low = true; clock += 31000; await run(loc(1)); clock += 31000; await run(loc(2));
  t.ok('after the trip: the old words again', /Online/.test(notice), notice);
  t.ok('Save mobile data: waiting is slower still', starts[starts.length - 1] === 25000, JSON.stringify(starts));
  profile = { active_ride: { id: 43, status: 'in_progress' } }; clock += 31000; await run(loc(3)); clock += 31000; await run(loc(4));
  clock += 5000; await run(loc(9));
  t.ok('Save mobile data in a trip: points are still taken every 5 s but sent less often', starts[starts.length - 1] === 5000 && sent().length === 0, JSON.stringify(sent()));
  clock += 25000; await run(loc(9));
  t.ok('and then all of them go', sent().length === 1 && sent()[0].b.points.length >= 2, JSON.stringify(sent()));

  low = false; let free; stall = new Promise((r) => { free = r; }); clock += 31000; calls.length = 0;
  const slow = task({ data: { locations: [loc(5)] } }); await new Promise((r) => setTimeout(r, 20));
  t.ok('a slow server answer about the trip never holds up a point', sent().length === 1 && sent()[0].b.ride_id === 43, JSON.stringify(calls));
  free(); await slow; stall = null;

  profile = { active_ride: null }; clock += 31000; await run(loc(1));
  profile = { active_ride: { id: 44, status: 'accepted' } }; appState = 'background'; clock += 31000; await run(loc(1));
  const before = starts[starts.length - 1]; appState = 'active'; onState('active'); await new Promise((r) => setTimeout(r, 20));
  t.ok('opening the app again (to type the PIN) puts 5 seconds at once', before === 10000 && starts[starts.length - 1] === 5000, JSON.stringify(starts));

  await T.stopDriverLocationTracking(); profile = { active_ride: null }; clock += 31000; await T.startDriverLocationTracking(); const k = starts.length; await T.setTripFromPage(46);
  t.ok('the words change at once with the trip, also when the interval stays 5 seconds', starts.length === k + 1 && notice === 'On a trip | GPS is working', JSON.stringify([starts.slice(k), notice]));
  await T.setTripFromPage(0);
  store.set('etel_hub_session', JSON.stringify({ role: 'service_giver' })); clock += 31000; await run(loc(1));
  t.ok('a service giver is never turned into a driver by asking for a trip', !calls.some((c) => c.a === 'driver_get_profile'));
  store.delete('etel_hub_session');

  // --- App GPS for the web Driver
  profile = { active_ride: { id: 45, status: 'in_progress' } }; clock += 31000; await run(loc(1));
  T.setWebDriverForeground(true); T.appGps.setOn(true); clock += 5000; await run(loc(1));
  t.ok('switch on: the app sends while the web Driver is on screen', sent().length === 1 && sent()[0].b.ride_id === 45, JSON.stringify(sent()));
  t.ok('and says yes to the page', T.appGps.pageAsks(45).on === true);
  T.appGps.pageSent(); clock += 5000; await run(loc(1));
  t.ok('the page sent it itself: the app keeps quiet', sent().length === 0, JSON.stringify(sent()));
  t.ok('GPS is back: the page is told to stop, then the app goes on', T.appGps.pageAsks(45).on === true); clock += 5000; await run(loc(1));
  t.ok('... from its next point', sent().length === 1);
  clock += 5000; T.appGps.pageSent(); appState = 'background'; await run(loc(1)); appState = 'active';
  t.ok('screen off: the app takes over at once', sent().length === 1);
  T.appGps.setOn(false); clock += 5000; T.setWebDriverForeground(true); await run(loc(1));
  t.ok('switch off: as before, the page is the only sender', sent().length === 0 && T.appGps.pageAsks(45).on === false);
  T.setWebDriverForeground(false);
  await T.setTripFromPage(46); clock += 13000; await run(loc(1));
  t.ok('the trip the page accepted is known at once', sent()[0].b.ride_id === 46 && store.get('etel_trip') === '46', JSON.stringify(sent()));
  await T.setTripFromPage(0); clock += 5000; await run(loc(1));
  t.ok('after the end no point goes to the old trip', !('ride_id' in sent()[0].b), JSON.stringify(sent()));

  await T.setTripFromPage(47); offline = true; clock += 5000; await run(loc(1)); await T.clearSavedPoints(); offline = false;
  t.ok('sign-out removes the saved points and the trip', ![...store.keys()].some((k) => /etel_pq_c|etel_trip/.test(k)), JSON.stringify([...store.keys()]));
  Date.now = realNow;
  t.end();
})();
