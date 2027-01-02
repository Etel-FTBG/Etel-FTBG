// Run: node --test tests/courierDelivery.test.js (needs `npm ci`). The native Courier's active delivery: stages, money, and writes that are never sent twice.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const Module = require('node:module');
const ts = require('typescript');

require.extensions['.ts'] = (mod, filename) => {
  const out = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }, fileName: filename }).outputText;
  mod._compile(out, filename);
};

const server = { calls: [], fail: {}, answers: {}, orders: [] };
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (parent && parent.filename.replace(/\\/g, '/').endsWith('/src/courier/deliveryActions.ts')) {
    if (request === '../api/client') return { boot: async (action, body) => {
      server.calls.push({ action, body });
      if (server.fail[action]) throw server.fail[action];
      return server.answers[action] || {};
    } };
    if (request === '../api/courier') return { getCourierOrders: async () => ({ orders: server.orders }) };
    if (request === '../driver/homeLogic') return { noAnswer: (e) => e && (e.status === 0 || e.status >= 500) };
  }
  return originalLoad.call(this, request, parent, isMain);
};
const logic = require('../src/courier/deliveryLogic.ts');
const actions = require('../src/courier/deliveryActions.ts');
Module._load = originalLoad;
const qr = require('../src/driver/qr.ts');

const lost = { status: 0, message: 'No connection' };
const sent = (action) => server.calls.filter((c) => c.action === action).length;
const reset = () => { server.calls = []; server.fail = {}; server.answers = {}; server.orders = []; };

const shop = { id: '41', order_code: 'ETL-41', status: 'assigned', order_kind: null, sg_business_name: 'Abay Cafe', sg_address: 'Piazza', sg_lat: '7.05', sg_lng: '38.48', sg_phone: '0911000000',
  recipient_name: 'Sara', recipient_phone: '0922000000', to_zone: 'Tabor', delivery_lat: '7.06', delivery_lng: '38.49', fare_total: '350.50', delivery_fee: '60', payment_method: 'cash' };
const parcel = { id: 42, status: 'in_transit', order_kind: 'package', pickup_address: 'Menaharia', pickup_lat: 7.01, pickup_lng: 38.5, sender_name: 'Abel', sender_phone: '0933000000',
  recipient_name: 'Hana', recipient_phone: '0944000000', recipient_address: 'Referral hospital', to_zone: 'Tabor', fare_total: 120, delivery_fee: 108, payment_method: 'wallet' };

test('only running orders are active', () => {
  const list = logic.activeOrders([shop, parcel, { id: 1, status: 'delivered' }, { id: 2, status: 'cancelled' }, { id: 3, status: 'pending' }]);
  assert.deepEqual(list.map((o) => Number(o.id)), [41, 42, 3]);
});
test('a shop order goes shop first, then customer', () => {
  assert.equal(logic.stageOf(shop), 'pickup');
  assert.equal(logic.stageOf({ ...shop, status: 'picked_up' }), 'deliver');
  assert.equal(logic.stageOf(parcel), 'deliver');
  const s = logic.stops(shop);
  assert.deepEqual(s.from, { name: 'Abay Cafe', address: 'Piazza', phone: '0911000000', at: { lat: 7.05, lng: 38.48 } });
  assert.deepEqual(s.to, { name: 'Sara', address: 'Tabor', phone: '0922000000', at: { lat: 7.06, lng: 38.49 } });
  const p = logic.stops(parcel);
  assert.equal(p.from.name, 'Abel');
  assert.equal(p.from.phone, '0933000000');
  assert.equal(p.to.address, 'Referral hospital');
  assert.equal(p.to.at, null);
});
test('cash to collect is the order total, only for cash', () => {
  assert.equal(logic.cashToCollect(shop), 350.5);
  assert.equal(logic.cashToCollect(parcel), null);
  assert.equal(logic.cashToCollect({ ...shop, fare_total: '' }), null);
});
test('the QR says the order and the step, and fits our QR drawer', () => {
  const text = logic.qrText(2147483647, 'delivery');
  assert.deepEqual(JSON.parse(text), { order_id: 2147483647, type: 'delivery' });
  assert.ok(qr.qrRows(text));
});
test('asking the shop or the customer uses the same actions as the web Courier', async () => {
  reset();
  assert.equal(await actions.askConfirm(41, 'pickup'), 'pending');
  assert.equal(await actions.askConfirm(41, 'delivery'), 'pending');
  assert.deepEqual(server.calls.map((c) => c.action), ['request_pickup_confirmation', 'request_delivery_confirmation']);
});
test('a lost answer to a request is not sent again: the server is asked', async () => {
  reset();
  server.fail.request_pickup_confirmation = lost;
  server.answers.check_pickup_confirmation = { status: 'pending' };
  assert.equal(await actions.askConfirm(41, 'pickup'), 'pending');
  assert.equal(sent('request_pickup_confirmation'), 1);
  server.answers.check_pickup_confirmation = { status: 'none' };
  await assert.rejects(actions.askConfirm(41, 'pickup'), /not confirmed/i);
  assert.equal(sent('request_pickup_confirmation'), 2);
});
test('a refusal is shown as the server wrote it', async () => {
  reset();
  server.fail.request_delivery_confirmation = { status: 400, message: 'Order must be picked up first' };
  await assert.rejects(actions.askConfirm(41, 'delivery'), (e) => e.message === 'Order must be picked up first');
  assert.equal(sent('check_delivery_confirmation'), 0);
});
test('a package moves only with a 4-digit PIN, sent once', async () => {
  reset();
  await assert.rejects(actions.packageStep(42, 'delivery', '12'), /4-digit/);
  assert.equal(server.calls.length, 0);
  await actions.packageStep(42, 'pickup', '1234');
  await actions.packageStep(42, 'delivery', '5678');
  assert.deepEqual(server.calls, [
    { action: 'courier_package_pickup', body: { order_id: 42, pin: '1234' } },
    { action: 'courier_package_deliver', body: { order_id: 42, pin: '5678' } },
  ]);
});
test('a lost answer to a PIN: the order status decides', async () => {
  reset();
  server.fail.courier_package_deliver = lost;
  server.orders = [{ id: 42, status: 'delivered' }];
  await actions.packageStep(42, 'delivery', '5678');
  server.orders = [{ id: 42, status: 'in_transit' }];
  await assert.rejects(actions.packageStep(42, 'delivery', '5678'), /not confirmed/i);
  assert.equal(sent('courier_package_deliver'), 2);
});
test('a problem report goes once to the team', async () => {
  reset();
  await actions.reportProblem(41, 'no_answer');
  assert.deepEqual(server.calls, [{ action: 'courier_report_problem', body: { order_id: 41, kind: 'no_answer' } }]);
  reset();
  server.fail.courier_report_problem = lost;
  await assert.rejects(actions.reportProblem(41, 'accident'), /may not have reached/i);
  assert.equal(sent('courier_report_problem'), 1);
});
test('the screen is in the app, opens for an active order, and every text has an Amharic draft', () => {
  const read = (f) => fs.readFileSync(require.resolve('../' + f), 'utf8');
  assert.match(read('App.tsx'), /name="CourierDelivery"/);
  assert.match(read('src/screens/CourierHomeScreen.tsx'), /replace\('CourierDelivery'\)/);
  const am = require('../src/i18n/am_courier.ts').AM_COURIER;
  const other = read('src/i18n/index.tsx') + ['am_driver', 'am_money', 'am_offers', 'am_profile'].map((f) => read('src/i18n/' + f + '.ts')).join('');
  const screen = read('src/screens/CourierDeliveryScreen.tsx');
  const texts = [...screen.matchAll(/\bt\('((?:[^'\\]|\\.)+)'\)/g)].map((m) => m[1]);
  assert.ok(texts.length > 10);
  assert.deepEqual(texts.filter((k) => !am[k] && !other.includes("'" + k + "'") && !new RegExp('^\\s+' + k + ':', 'm').test(other)), []);
});
