// Run: node tests/nativeFlow.test.js (needs `npm ci`). The native Driver with pretend phone modules: go online / offline once, the map guard,
// one ring for one ride, the location service without "all the time", the web page closed beside it.
const fs = require('fs'); const path = require('path');
const { load, checker, root } = require('./helpers/loadTs');
const t = checker();
const H = load('src/driver/homeLogic.ts');
const err = (status, m) => Object.assign(new Error(m || 'x'), { status });

(async () => {
  // 1. Go online and go offline are sent once. No answer = ask the server.
  const log = []; let online = 0; let failWith = null; let reaches = true; let asks = true;
  const send = (v) => { log.push(v ? 'online' : 'offline'); if (reaches) online = v; if (failWith) throw failWith; };
  const A = load('src/driver/homeActions.ts', {
    './homeLogic': H,
    '../api/client': { boot: async () => send(0) },
    '../api/driver': { getDriverProfile: async () => { log.push('ask'); if (!asks) throw err(0); return { driver: { online }, active_ride: null }; } },
    '../hub/companies': { setCompanyOnline: async () => send(1), followCompany: async (k, on) => { log.push('phone ' + (on ? 'on' : 'off')); } },
  });
  const go = async (f) => { log.length = 0; try { await f(); return 'ok'; } catch (e) { return 'error'; } };
  let r = await go(A.goOnlineOnce); t.ok('online: one call', r === 'ok' && log.join() === 'online', log.join());
  online = 0; failWith = err(0); r = await go(A.goOnlineOnce); t.ok('the answer was lost but the server has it: online, not sent again', r === 'ok' && log.join() === 'online,ask,phone on', log.join());
  online = 0; reaches = false; r = await go(A.goOnlineOnce); t.ok('it never arrived: the driver sees the error, not sent again', r === 'error' && log.join() === 'online,ask', log.join());
  asks = false; r = await go(A.goOnlineOnce); t.ok('nothing known: error, not "online"', r === 'error' && log.join() === 'online,ask', log.join());
  asks = true; failWith = err(403, 'Documents'); r = await go(A.goOnlineOnce); t.ok('the server said no: its words, no question', r === 'error' && log.join() === 'online', log.join());
  online = 1; failWith = null; reaches = true; r = await go(A.goOfflineOnce); t.ok('offline: one call, then the phone stops', r === 'ok' && log.join() === 'offline,phone off', log.join());
  online = 1; failWith = err(0); reaches = false; r = await go(A.goOfflineOnce); t.ok('go offline did not arrive: the phone never shows offline while the server says online', r === 'error' && log.join() === 'offline,ask', log.join());
  reaches = true; r = await go(A.goOfflineOnce); t.ok('go offline arrived but the answer was lost: offline', r === 'ok' && log.join() === 'offline,ask,phone off', log.join());

  // 2. The switch and the map guard over several starts of the app.
  const store = new Map(); let code = 22; let role = 'driver';
  const start = async () => {
    const N = load('src/driver/nativeDriver.ts', { './homeLogic': H, '../hub/driverGate': load('src/hub/driverGate.ts'), '../../modules/etel-installer': { installedVersionCode: () => code },
      'expo-secure-store': { getItemAsync: async (k) => (store.has(k) ? store.get(k) : null), setItemAsync: async (k, v) => { store.set(k, v); }, deleteItemAsync: async (k) => { store.delete(k); } } }).nativeDriver;
    N.setRole(() => role); await N.load(); N.setSwitch({ on: true, min_version_code: 21 }); return N;
  };
  let n = await start(); t.ok('chosen driver, new APK: native', n.isOn()); await n.mapOpens(); // the app stops here
  n = await start(); t.ok('stopped once: tried again', n.isOn()); await n.mapOpens();
  n = await start(); t.ok('stopped twice: the web Driver', !n.isOn());
  code = 23; n = await start(); t.ok('a newer APK tries again', n.isOn()); await n.mapOpens(); n.mapIsFine();
  n = await start(); await n.mapOpens(); n.mapIsFine(); n = await start(); t.ok('a map that works never blocks', n.isOn() && store.size === 0);
  code = 21; t.ok('APK 21 keeps the web Driver', !(await start()).isOn()); code = 23;
  role = 'customer'; t.ok('not an account that drives', !(await start()).isOn());
  n.setSwitch(undefined); t.ok('an older server does not know the switch', !n.isOn());

  // 3. One ring for one ride: the server's alert and the native Home.
  const R = load('src/notifications/alertRules.ts'); const push = (x) => ({ type: 'new_ride_request', ...x });
  t.ok('the first alert of a ride rings, the second does not', R.showAlert(push({ ride_id: '9' })) === true && R.showAlert(push({ ride_id: 9 })) === false && R.wasRung(9));
  R.markRung(10); t.ok('Home already rang: the late alert of the server is quiet', R.showAlert(push({ ride_id: '10' })) === false);
  t.ok('the message that only wakes the app does not count as a ring', R.showAlert(push({ ride_id: 11, wake: 1 })) === false && R.showAlert(push({ ride_id: 11 })) === true);
  t.ok('the ring of Home itself is shown', R.showAlert(push({ ride_id: 10, local: 1 })) === true);
  t.ok('other alerts as before', R.showAlert({ type: 'chat' }) === true && R.showAlert(null) === true);
  R.setDriverPageOnScreen(true); t.ok('the web page on screen rings by itself', R.showAlert(push({ ride_id: 12 })) === false);
  const php = fs.readFileSync(path.join(root, '../delivery/api/webpush.php'), 'utf8');
  t.ok('the server uses the same button name', php.includes("'categoryId'] = '" + R.RIDE_CATEGORY + "'"));

  // 4. "Do it later": the location service runs with "only while using the app". The web Driver keeps its old way.
  let bg = false; const asked = []; const starts = [];
  const bgTask = () => load('src/location/backgroundLocationTask.ts', { '../i18n': { translate: (x) => x },
    'expo-location': { Accuracy: { High: 4 }, requestForegroundPermissionsAsync: async () => ({ status: 'granted' }), getForegroundPermissionsAsync: async () => ({ granted: true }), getBackgroundPermissionsAsync: async () => ({ granted: bg }),
      requestBackgroundPermissionsAsync: async () => { asked.push('bg'); return { status: bg ? 'granted' : 'denied' }; }, hasStartedLocationUpdatesAsync: async () => false, startLocationUpdatesAsync: async () => { starts.push(1); } },
    'expo-task-manager': { defineTask() {} }, 'expo-constants': { __esModule: true, default: { executionEnvironment: 'standalone' }, ExecutionEnvironment: { StoreClient: 'storeClient' } },
    'expo-secure-store': { getItemAsync: async () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {} }, 'react-native': { AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) } },
    '../permissions/locationDisclosure': { showLocationDisclosure: async () => { asked.push('words'); return true; } }, '../api/client': { boot: async () => ({}) }, '../online/onlineState': { setOnlineState() {} }, '../online/liveCounts': { refreshCounts: async () => {} },
    '../data/lowData': { isLowData: () => false, loadLowData: async () => false }, './appGps': load('src/location/appGps.ts'), './pointQueue': load('src/location/pointQueue.ts'), './pointSender': load('src/location/pointSender.ts', { './pointQueue': load('src/location/pointQueue.ts') }), './trackingPlan': load('src/location/trackingPlan.ts'), './tripCounts': load('src/location/tripCounts.ts'),
  });
  let T = bgTask(); await T.startDriverLocationTracking(true); t.ok('native: starts without "all the time" and asks nothing again', starts.length === 1 && asked.length === 0);
  await T.ensureTracking(true); t.ok('native: starts again after a restart of the phone', starts.length === 2);
  T = bgTask(); const no = await T.startDriverLocationTracking().then(() => 'ok', () => 'refused'); await T.ensureTracking();
  t.ok('web Driver as before: explains, asks, and the page sends when refused', no === 'refused' && asked.join() === 'words,bg' && starts.length === 2, asked.join());

  // 5. The web Driver page does not run beside the native Driver.
  const W = load('src/hub/webHost.ts', { react: { useEffect() {}, useState: (x) => [x, () => {}] }, './apps': { HUB_APPS: [] }, './session': {}, './webGuard': { isEtelFamilyUrl: () => true, onlyOnEtel: (s) => s } });
  W.activateApp('driver', 50); W.closeApp('driver'); t.ok('never closed while it is on the screen', W.hostSnapshot().opened.join() === 'driver');
  W.deactivateApp('driver'); W.warmApp('ride'); W.closeApp('driver'); t.ok('closed when Home is back, other pages stay', W.hostSnapshot().opened.join() === 'ride');
  W.activateApp('driver', 50); t.ok('opened again it starts fresh', W.hostSnapshot().pages.driver.loading === true && W.hostSnapshot().active === 'driver');
  const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
  t.ok('and it is not loaded in the background', /key !== 'driver' \|\| !nativeDriver\.isOn\(\)\) warmApp/.test(read('src/components/WebHost.tsx')));
  t.ok('the app is the only sender with the native Driver', /appGps\.setOn\([^;]*\|\| nativeDriver\.isOn\(\)\)/.test(read('src/hub/appConfig.ts')));
  t.ok('the APK build stops without the Google Maps key', /GOOGLE_MAPS_API_KEY" \] \|\| \{ echo "::error/.test(read('../.github/workflows/build-android-apk.yml')));
  t.end();
})();
