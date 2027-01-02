const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const Module = require('node:module');
const ts = require('typescript');

require.extensions['.ts'] = (mod, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    fileName: filename,
  }).outputText;
  mod._compile(output, filename);
};

const gate = require('../src/hub/courierGate.ts');
const logic = require('../src/courier/courierLogic.ts');
const amCourier = require('../src/i18n/am_courier.ts').AM_COURIER;
const actionState = {
  writes: [], readOrders: [], shouldAccept: false,
  onlineWrites: [], offlineWrites: [], followed: [],
  onlineNoAnswer: false, offlineNoAnswer: false,
  profile: { status: 'online' },
};
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (parent && parent.filename.replace(/\\/g, '/').endsWith('/src/courier/homeActions.ts')) {
    if (request === 'expo-location') return {
      requestForegroundPermissionsAsync: async () => ({ status: 'granted' }),
      getCurrentPositionAsync: async () => ({ coords: { latitude: 7.06, longitude: 38.47, heading: 90 }, timestamp: 1234 }),
      Accuracy: { Balanced: 1 },
    };
    if (request === '../api/client') return {
      boot: async (action, body) => { actionState.writes.push({ action, body }); if (actionState.shouldAccept) throw { noAnswer: true }; },
      getToken: async () => 'sample-token',
    };
    if (request === '../api/courier') return {
      getCourierOrders: async () => ({ orders: actionState.readOrders }),
      getCourierProfile: async () => actionState.profile,
    };
    if (request === '../hub/companies') return {
      followCompany: async (...args) => { actionState.followed.push(args); },
      COMPANIES: { delivery: {
        goOnline: async (...args) => { actionState.onlineWrites.push(args); if (actionState.onlineNoAnswer) throw { noAnswer: true }; },
        goOffline: async (...args) => { actionState.offlineWrites.push(args); if (actionState.offlineNoAnswer) throw { noAnswer: true }; },
      } },
    };
    if (request === '../driver/homeLogic') return { noAnswer: (error) => error && error.noAnswer === true };
  }
  return originalLoad.call(this, request, parent, isMain);
};
const actions = require('../src/courier/homeActions.ts');
Module._load = originalLoad;
const apiCalls = [];
Module._load = function (request, parent, isMain) {
  if (parent && parent.filename.replace(/\\/g, '/').endsWith('/src/api/courier.ts') && request === './client') {
    return { boot: async (...args) => { apiCalls.push(args); return {}; } };
  }
  return originalLoad.call(this, request, parent, isMain);
};
const courierApi = require('../src/api/courier.ts');
Module._load = originalLoad;

test('native Courier is limited to enabled courier accounts on supported APKs', () => {
  const sw = { on: true, min_version_code: 22 };
  assert.equal(gate.nativeCourierOpens({ code: 22, sw, role: 'courier', mapBlocked: false }), true);
  assert.equal(gate.nativeCourierOpens({ code: 21, sw, role: 'courier', mapBlocked: false }), false);
  assert.equal(gate.nativeCourierOpens({ code: 22, sw: { on: false, min_version_code: 22 }, role: 'courier', mapBlocked: false }), false);
  assert.equal(gate.nativeCourierOpens({ code: 22, sw, role: 'customer', mapBlocked: false }), false);
  assert.equal(gate.nativeCourierOpens({ code: 22, sw, role: 'courier', mapBlocked: true }), false);
});

test('offer pay uses the Courier API delivery_fee, never the food order total', () => {
  assert.equal(logic.courierPay({ delivery_fee: '82.5', fare_total: '3150' }), 82.5);
  assert.equal(logic.courierPay({ delivery_fee: null, fare_total: '3150' }), null);
  assert.equal(logic.courierPay({ delivery_fee: '-1', fare_total: '3150' }), null);
  assert.equal(logic.formatCourierPay(82.5), 'ETB 82.5');
  assert.equal(logic.formatCourierPay(3150), 'ETB 3,150');
});

test('best-pay filter sorts by the Courier pay field and leaves unknown pay last', () => {
  const jobs = [
    { id: 1, order_kind: 'package', delivery_fee: 40 },
    { id: 2, order_kind: 'shop', delivery_fee: 70 },
    { id: 3, order_kind: 'shop', delivery_fee: null, fare_total: 9999 },
  ];
  assert.deepEqual(logic.filterCourierJobs(jobs, 'best').map((job) => job.id), [2, 1, 3]);
  assert.deepEqual(logic.filterCourierJobs(jobs, 'package').map((job) => job.id), [1]);
  assert.deepEqual(logic.filterCourierJobs(jobs, 'shop').map((job) => job.id), [2, 3]);
});

test('any non-terminal assigned order stays on the full web Courier flow', () => {
  assert.equal(logic.hasActiveCourierOrder([{ id: 9, status: 'in_transit' }]), true);
  assert.equal(logic.hasActiveCourierOrder([{ id: 9, status: 'delivered' }, { id: 10, status: 'cancelled' }]), false);
});

test('static Courier screen labels have Amharic draft text', () => {
  const screen = fs.readFileSync(require.resolve('../src/screens/CourierHomeScreen.tsx'), 'utf8');
  const keys = [...screen.matchAll(/\bt\('([^']+)'\)/g)].map((match) => match[1]);
  assert.deepEqual([...new Set(keys)].filter((key) => !amCourier[key]), []);
});

test('Courier vehicle marker keeps tracking until its image is drawn', () => {
  const map = fs.readFileSync(require.resolve('../src/courier/CourierHomeMap.tsx'), 'utf8');
  const marker = map.match(/<Marker coordinate=\{point\(current\)\}[\s\S]*?<\/Marker>/)?.[0];
  assert.ok(marker, 'vehicle marker should be present');
  assert.match(marker, /tracksViewChanges=\{!vehicleDrawn\}/);
  assert.match(marker, /onLoad=\{\(\) => setTimeout\(\(\) => setVehicleDrawn\(true\), 500\)\}/);
});

test('Courier vehicle is drawn the same way as the Driver one: the picture itself, no white circle around it', () => {
  const map = fs.readFileSync(require.resolve('../src/courier/CourierHomeMap.tsx'), 'utf8');
  const marker = map.match(/<Marker coordinate=\{point\(current\)\}[\s\S]*?<\/Marker>/)?.[0] || '';
  assert.doesNotMatch(marker, /<View/);
  assert.match(marker, /style=\{styles\.car\}/);
});

test('native Courier polls register package support on both order reads', async () => {
  apiCalls.length = 0;
  await courierApi.getCourierJobs();
  await courierApi.getCourierOrders();
  assert.deepEqual(apiCalls, [
    ['courier_get_available_orders', { pkg: 1 }],
    ['courier_get_my_orders', { pkg: 1 }],
  ]);
});

test('a timed-out accept is checked once and never sent a second time', async () => {
  actionState.writes = [];
  actionState.readOrders = [{ id: 42, status: 'assigned' }];
  actionState.shouldAccept = true;
  await actions.acceptCourierJobOnce(42);
  assert.equal(actionState.writes.length, 1);
  assert.deepEqual(actionState.writes[0], { action: 'courier_accept_order', body: { order_id: 42 } });
  actionState.shouldAccept = false;
});

test('an unconfirmed accept fails without retrying the write', async () => {
  actionState.writes = [];
  actionState.readOrders = [];
  actionState.shouldAccept = true;
  await assert.rejects(actions.acceptCourierJobOnce(43), /server has not confirmed/);
  assert.equal(actionState.writes.length, 1);
  actionState.shouldAccept = false;
});

test('a timed-out online action reads server status and does not send online again', async () => {
  actionState.onlineWrites = [];
  actionState.followed = [];
  actionState.profile = { status: 'online' };
  actionState.onlineNoAnswer = true;
  const point = await actions.goCourierOnlineOnce();
  assert.equal(actionState.onlineWrites.length, 1);
  assert.equal(actionState.followed.length, 1);
  assert.deepEqual(actionState.followed[0], ['delivery', true, true]);
  assert.equal(point.lat, 7.06);
  actionState.onlineNoAnswer = false;
});

test('an unconfirmed online action is not retried when the server still says offline', async () => {
  actionState.onlineWrites = [];
  actionState.profile = { status: 'offline' };
  actionState.onlineNoAnswer = true;
  await assert.rejects(actions.goCourierOnlineOnce(), /Could not confirm your online status/);
  assert.equal(actionState.onlineWrites.length, 1);
  actionState.onlineNoAnswer = false;
});

test('a timed-out offline action reads server status and does not send offline again', async () => {
  actionState.offlineWrites = [];
  actionState.followed = [];
  actionState.profile = { status: 'offline' };
  actionState.offlineNoAnswer = true;
  await actions.goCourierOfflineOnce();
  assert.equal(actionState.offlineWrites.length, 1);
  assert.deepEqual(actionState.followed[0], ['delivery', false]);
  actionState.offlineNoAnswer = false;
});
