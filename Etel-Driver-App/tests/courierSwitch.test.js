// Run: node tests/courierSwitch.test.js (needs `npm ci`). The native Courier must stay open when the network or the saved settings
// are read again, and "Show my place" must work while offline.
const fs = require('fs'); const path = require('path');
const { load, checker, root } = require('./helpers/loadTs');
const t = checker();
const read = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8'); } catch { return ''; } };

(async () => {
  let courier, online = true;
  const saved = { apps: {}, native_courier: { on: true, min_version_code: 22 } };
  const A = load('src/hub/appConfig.ts', {
    react: { useEffect() {}, useState: () => [0, () => {}] },
    'expo-secure-store': { getItemAsync: async () => JSON.stringify(saved), setItemAsync: async () => {} },
    '../api/client': { boot: async () => { if (!online) throw new Error('no network'); return saved; } },
    '../location/backgroundLocationTask': { appGps: { setOn() {} } },
    '../../modules/etel-installer': { installedVersionCode: () => 25 },
    './apps': { applyHubConfig() {} },
    './driverGate': { switchAllows: () => false },
    '../driver/nativeDriver': { nativeDriver: { setRole() {}, setSwitch() {}, load: async () => {}, isOn: () => false } },
    '../courier/nativeCourier': { nativeCourier: { setRole() {}, setSwitch: (s) => { courier = s; }, load: async () => {} } },
    './session': { getSession: () => ({ role: 'courier' }) },
    './hubContent': { applyHubContent() {} },
  });

  await A.loadHubConfigCache();
  t.ok('a saved answer alone does not open the native Courier', courier === undefined);
  await A.refreshHubConfig();
  t.ok('a fresh answer switches it on', courier && courier.on === true);
  await A.loadHubConfigCache(); // a push or the badge reads the saved copy while the screen is open
  t.ok('reading the saved copy keeps the fresh answer', courier && courier.on === true, JSON.stringify(courier));
  online = false;
  t.ok('the check fails without network', (await A.refreshHubConfig()) === false);
  t.ok('a failed check keeps the last answer', courier && courier.on === true, JSON.stringify(courier));

  t.ok('"Show my place" asks the phone for its place', /getLastKnownPositionAsync/.test(read('src/screens/CourierHomeScreen.tsx')));
  t.end();
})();
