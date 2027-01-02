// Run: node --test tests/courierNav.test.js. The native Courier draws the road of its own delivery on our map, as the Driver does.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const read = (f) => fs.readFileSync(require.resolve('../' + f), 'utf8');

test('the delivery screen asks for the courier road of the chosen order', () => {
  const screen = read('src/screens/CourierDeliveryScreen.tsx');
  assert.match(screen, /useRoute\([^;]*Number\(order\?\.id\)/);
  assert.match(read('src/driver/useRoute.ts'), /'courier_get_route', \{ order_id: orderId, lat: pos\.lat, lng: pos\.lng \}/);
  assert.match(screen, /guide=\{|<CourierTurnBar/);
});
test('the driver still asks for the driver road', () => {
  assert.match(read('src/driver/useRoute.ts'), /'driver_get_route', \{ lat: pos\.lat, lng: pos\.lng \}/);
});
test('the map draws the road, follows the courier and notices a drag', () => {
  const map = read('src/courier/CourierHomeMap.tsx');
  for (const re of [/<Polyline/, /onPanDrag=\{onDrag\}/, /animateCamera/, /fitToCoordinates/]) assert.match(map, re);
});
test('full screen opens and closes, and the new words have an Amharic draft', () => {
  const screen = read('src/screens/CourierDeliveryScreen.tsx') + read('src/courier/CourierTurnBar.tsx');
  assert.match(screen, /Close full screen/);
  assert.match(screen, /Follow me/);
  const all = ['am_courier', 'am_driver'].map((f) => read('src/i18n/' + f + '.ts')).join('');
  for (const k of ['Full screen', 'Close full screen', 'Follow me', 'Go straight']) assert.ok(all.includes(k), k);
});
