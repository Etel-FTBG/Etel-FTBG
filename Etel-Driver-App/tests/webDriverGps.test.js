// Run: node tests/webDriverGps.test.js (needs `npm ci`). The bridge in the web Driver page (real BRIDGE_JS) and the app's rule for who sends (real appGps.ts).
const vm = require('vm');
const { load, checker } = require('./helpers/loadTs');
const t = checker();
const W = load('src/hub/webBridge.ts'); const { createAppGps } = load('src/location/appGps.ts');
const { switchAllows } = load('src/hub/driverGate.ts'); const R = load('src/notifications/alertRules.ts'); const Y = load('src/permissions/phoneReady.ts');
let clock = 1800000000000; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
class FakeDate extends Date { static now() { return clock; } }

// One page with the bridge in it, talking to one app. `mute` = the app does not answer.
function page(on) {
  const net = []; const beacons = []; const msgs = []; const gps = createAppGps(() => clock); gps.setOn(on);
  const o = { net, beacons, msgs, gps, mute: false, flush: null, reply: {}, order: [] };
  const win = { ETEL_APP_GPS: on || undefined, addEventListener() {}, fetch: async (u, i) => { const b = JSON.parse(i.body); net.push(b); o.order.push(b.action); return new Response(JSON.stringify(o.reply[b.action] || { success: true, data: { updated: true, meter: { ride_id: 7, traveled_km: 9 } } })); } };
  const nav = { sendBeacon: (u) => { beacons.push(u); return true; } };
  win.ReactNativeWebView = { postMessage: (s) => { const m = JSON.parse(s); msgs.push(m); if (o.mute) return;
    if (m.type === 'gps') { const r = gps.pageAsks(m.ride_id); setTimeout(() => win.__etelApp(m.id, r), 1); }
    if (m.type === 'page-sent') gps.pageSent();
    if (m.type === 'wait') gps.forgetAnswer();
    if (m.type === 'flush' && o.flush) o.flush().then((r) => { o.order.push('flushed'); win.__etelApp(m.id, r); }); } };
  vm.runInNewContext(W.BRIDGE_JS, { window: win, navigator: nav, localStorage: { getItem: () => null }, Response, Promise, Date: FakeDate, setTimeout, clearTimeout, JSON, Number, String });
  o.call = async (action, body = {}) => (await win.fetch('/api/boot.php', { method: 'POST', body: JSON.stringify({ action, ...body }) })).json();
  o.pos = () => o.call('driver_update_location', { lat: 7, lng: 38, accuracy: 8, ride_id: 7 });
  o.nav = nav; o.win = win; o.trips = () => msgs.filter((m) => m.type === 'trip').map((m) => m.ride_id);
  return o;
}
(async () => {
  let p = page(false); let r = await p.pos();
  t.ok('switch off: the page sends its position as before and gets the real answer', p.net.length === 1 && r.data.meter.traveled_km === 9 && !p.msgs.some((m) => m.type === 'gps'));
  p.nav.sendBeacon('/x?action=driver_beacon_ping'); t.ok('switch off: the "still here" note goes too', p.beacons.length === 1);

  p = page(true); p.gps.gotPoint(5000); p.gps.gotAnswer({ updated: true, received: 1, used: 1, meter: { ride_id: 7, traveled_km: 2.5 } });
  r = await p.pos();
  t.ok('switch on: the page sends nothing and gets the app\'s answer in the same shape', p.net.length === 0 && r.success === true && JSON.stringify(r.data) === '{"updated":true,"meter":{"ride_id":7,"traveled_km":2.5}}', JSON.stringify(r));
  r = await p.pos(); t.ok('one answer is given once (an old waiting time would turn the clock back)', p.net.length === 0 && r.data.updated === true && r.data.meter === null);
  p.gps.gotAnswer({ updated: true, meter: { ride_id: 6, traveled_km: 99 } }); r = await p.pos(); t.ok('never the numbers of another trip', r.data.meter === null);
  p.gps.gotAnswer({ updated: true, meter: { ride_id: 7, wait_active: false } }); await p.call('driver_toggle_wait', { ride_id: 7 }); await wait(5); r = await p.pos(); t.ok('an answer from before Start waiting is dropped', r.data.meter === null);
  p.net.length = 0; p.nav.sendBeacon('/x?action=driver_beacon_ping'); p.nav.sendBeacon('/other'); t.ok('screen off: no position note from the page, other notes still go', p.beacons.length === 1 && p.beacons[0] === '/other');

  clock += 21000; r = await p.pos();
  t.ok('no GPS point for 20 seconds: the page sends itself, and the app is told', p.net.length === 1 && r.data.meter.traveled_km === 9 && p.gps.appMaySend(true, true) === false);
  p.gps.gotPoint(5000); await p.pos(); t.ok('GPS is back: the page stops, the app may send', p.net.length === 1 && p.gps.appMaySend(true, true) === true);
  p.mute = true; await p.pos(); t.ok('the app is slow once: the page does not jump in', p.net.length === 1);
  clock += 21000; await p.pos(); t.ok('the app is silent for long: the page sends', p.net.length === 2);
  p = page(true); await p.pos(); t.ok('the location service does not run (or is not allowed): the page sends from the first call', p.net.length === 1);
  p.gps.gotPoint(5000); p.gps.setOn(false); await p.pos(); t.ok('the owner switches it off in the middle: the page sends at once', p.net.length === 2);
  p = page(true); p.gps.gotPoint(25000); clock += 26000; await p.pos(); t.ok('Save mobile data while waiting (a point every 25 s) is not "no GPS"', p.net.length === 0);

  p = page(true); p.reply.driver_arrived = { success: true, data: { arrived: true, fare: 168 } };
  p.flush = async () => { await wait(30); return { done: true, left: 0 }; };
  r = await p.call('driver_arrived', { ride_id: 7 }); await wait(5);
  t.ok('End trip: the saved points go first, the answer is the server\'s own', p.order.join() === 'flushed,driver_arrived' && r.data.fare === 168 && p.msgs.some((m) => m.type === 'ended'), p.order.join());
  p = page(true); const t0 = process.hrtime.bigint(); await p.call('driver_arrived', { ride_id: 7 }); const s = Number(process.hrtime.bigint() - t0) / 1e9;
  t.ok('End trip waits at most 5 seconds', s > 4.5 && s < 5.6 && p.net.length === 1, s);
  p = page(false); await p.call('driver_arrived', { ride_id: 7 }); t.ok('switch off: End trip goes at once', p.net.length === 1 && !p.msgs.some((m) => m.type === 'flush'));

  p = page(true);
  await p.call('driver_accept_ride', { request_id: 11 }); await p.call('driver_start_ride', { ride_id: 11 }); await wait(5); t.ok('accept and start tell the app the trip', p.trips().join() === '11,11', p.trips().join());
  p.reply.driver_start_ride = { success: false, code: 'pin_wrong' }; await p.call('driver_start_ride', { ride_id: 12 }); await wait(5); t.ok('a refused start does not', p.trips().length === 2);
  p.reply.driver_get_profile = { success: true, data: { active_ride: { id: 13, status: 'arrived' } } }; await p.call('driver_get_profile'); p.reply.driver_get_profile = { success: true, data: { active_ride: { id: 14, status: 'in_progress' } } }; await p.call('driver_get_profile'); await wait(5);
  t.ok('the profile answer sets the trip; an ended one counts as none', p.trips().slice(2).join() === '0,14', p.trips().join());
  const n = p.trips().length; await p.call('driver_accept_ride', { request_id: 20 }); await p.call('driver_cancel_ride', { ride_id: 20 }); await wait(5); t.ok('a next ride accepted or cancelled during a trip does not take over the kilometres', p.trips().length === n, p.trips().join());
  await p.call('driver_cancel_ride', { ride_id: 14 }); await wait(5); t.ok('cancel clears it', p.trips().slice(-1)[0] === 0);
  t.ok('money and PIN never go to the app', !p.msgs.some((m) => 'pin' in m || 'fare' in m));

  t.ok('new APK and switch on', switchAllows(30, { on: true, min_version_code: 30 })); t.ok('old APK and switch on: no', !switchAllows(29, { on: true, min_version_code: 30 }));
  t.ok('new APK and switch off: no', !switchAllows(30, { on: false, min_version_code: 30 })); t.ok('old APK and switch off: no', !switchAllows(20, { on: false, min_version_code: 30 }));
  t.ok('no answer from the server, or no number typed: no', !switchAllows(30, undefined) && !switchAllows(30, { on: true, min_version_code: 0 }));
  R.setDriverPageOnScreen(true); t.ok('no second alert while the page is on screen, other alerts still show', !R.showAlert({ type: 'new_ride_request' }) && R.showAlert({ type: 'chat' }));
  R.setDriverPageOnScreen(false); t.ok('page not on screen: the alert shows', R.showAlert({ type: 'new_ride_request' }) && R.showAlert(null));
  t.ok('the tap is counted with the trip number of the alert, whatever its type; no number = not counted', R.alertRide({ type: 'new_ride_request', ride_id: '15' }) === 15 && R.alertRide({ ride_id: 15 }) === 15 && R.alertRide({ ride_id: 'x' }) === 0 && R.alertRide(null) === 0);
  t.ok('a tap opens the Driver only for a ride alert and a driving account', R.tapOpensDriver({ type: 'new_ride_request' }, 'driver') && !R.tapOpensDriver({ type: 'new_ride_request' }, 'customer') && !R.tapOpensDriver({ type: 'chat' }, 'driver'));
  const base = { appGps: true, missing: 2, laterAt: 0, inTrip: false, fromAlert: false, now: clock };
  t.ok('"Get this phone ready" shows for a chosen driver with something missing', Y.showReady(base));
  t.ok('... not with the switch off, in a trip, after an alert, when all is ready, or soon after "Do it later"', !Y.showReady({ ...base, appGps: false }) && !Y.showReady({ ...base, inTrip: true }) && !Y.showReady({ ...base, fromAlert: true }) && !Y.showReady({ ...base, missing: 0 }) && !Y.showReady({ ...base, laterAt: clock - 1000 }) && Y.showReady({ ...base, laterAt: clock - Y.READY_LATER_MS - 1 }));
  t.end();
})();
