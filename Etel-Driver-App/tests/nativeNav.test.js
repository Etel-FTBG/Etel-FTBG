// Run: node tests/nativeNav.test.js (needs `npm ci`). Navigation on ETEL's own map: the road to the pickup and the drop-off, the turn words,
// full screen in one tap and out in one tap. The server chooses the destination and holds the Google key.
const fs = require('fs'); const path = require('path');
const { load, checker, root } = require('./helpers/loadTs');
const t = checker();
const read = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8'); } catch { return ''; } };
let N = {};
try { N = load('src/driver/navLogic.ts'); } catch (e) { t.ok('src/driver/navLogic.ts loads', false, e.message.split('\n')[0]); t.end(); }

// 1. The road line of Google (the example of their encoding page).
const p = N.decode('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
t.ok('the line is decoded', p.length === 3 && Math.abs(p[0].lat - 38.5) < 1e-6 && Math.abs(p[0].lng + 120.2) < 1e-6 && Math.abs(p[2].lat - 43.252) < 1e-6 && Math.abs(p[2].lng + 126.453) < 1e-6);
t.ok('a broken line gives no points', N.decode('').length === 0 && N.decode(undefined).length === 0);

// 2. Where the driver is on it: 1.1 km north, then 1.1 km east.
const line = [{ lat: 7.05, lng: 38.49 }, { lat: 7.06, lng: 38.49 }, { lat: 7.06, lng: 38.50 }];
const way = N.prepare(line, [{ lat: 7.05, lng: 38.49, m: 1112, turn: 'DEPART' }, { lat: 7.06, lng: 38.49, m: 1104, turn: 'TURN_RIGHT' }], 4);
const a = N.guide(way, { lat: 7.055, lng: 38.49 });
t.ok('on the road: not off, heading north', a.off < 5 && Math.abs(a.bearing) < 2, JSON.stringify(a));
t.ok('the next turn and how far', a.turn === 'Turn right' && a.icon === 'arrow-forward' && Math.abs(a.inM - 556) < 5, JSON.stringify(a));
t.ok('what is left', Math.abs(a.leftKm - 1.66) < 0.03 && a.min === 3, a.leftKm + ' ' + a.min);
const b = N.guide(way, { lat: 7.06, lng: 38.495 });
t.ok('after the turn: heading east to the end', b.turn === '' && Math.abs(b.bearing - 90) < 2 && Math.abs(b.inM - 552) < 6, JSON.stringify(b));
t.ok('away from the road', Math.abs(N.guide(way, { lat: 7.055, lng: 38.492 }).off - 221) < 5);
t.ok('no line: nothing', N.prepare([], [], 3) === null);
t.ok('turn words', N.turnOf('TURN_LEFT').word === 'Turn left' && N.turnOf('TURN_SHARP_RIGHT').word === 'Turn right' && N.turnOf('TURN_SLIGHT_LEFT').word === 'Keep left' && N.turnOf('FORK_RIGHT').word === 'Keep right' && N.turnOf('UTURN_LEFT').word === 'Make a U-turn' && N.turnOf('ROUNDABOUT_RIGHT').word === 'Enter the roundabout' && N.turnOf('DEPART') === null && N.turnOf('STRAIGHT') === null && N.turnOf('') === null);
t.ok('distance words', N.distText(4) === '10 m' && N.distText(556) === '560 m' && N.distText(1660) === '1.7 km');

// 3. When the server is asked again: Google charges for each ask.
t.ok('one stray position asks nothing', N.askAgain(1, 60000) === false);
t.ok('off the road twice, 20 s after the last ask', N.askAgain(2, 20000) === true && N.askAgain(2, 5000) === false);
t.ok('no key or limit: do not ask again soon; a failure: after 30 s', N.retryIn('off') >= 300000 && N.retryIn('limit') >= 300000 && N.retryIn('group') >= 300000 && N.retryIn('no_place') >= 300000 && N.retryIn('failed') === 30000 && N.retryIn('wait') === 30000);

// 4. The app.
const hook = read('src/driver/useRoute.ts'), map = read('src/driver/HomeMap.tsx'), home = read('src/screens/DriverHomeScreen.tsx'), top = read('src/driver/RideTop.tsx');
t.ok('only the phone position is sent; the server picks the destination', /boot<[^>]*>\('driver_get_route', \{ lat: [^,}]+, lng: [^,}]+ \}\)/.test(hook));
t.ok('the position is watched for the screen and stopped', /watchPositionAsync/.test(hook) && /\.remove\(\)/.test(hook) && !/driver_update_location|driver_location_batch/.test(hook));
t.ok('no Google key and no Google address in the app', !/AIza|routes\.googleapis/.test(hook + read('src/driver/navLogic.ts')));
t.ok('the map draws the road and follows the driver', /road/.test(map) && /animateCamera/.test(map) && /heading/.test(map) && /onPanDrag/.test(map));
t.ok('the map padding still waits for the map', /mapPadding=\{ready \?/.test(map));
t.ok('one tap into full screen and one tap out', /Full screen/.test(top) && /Close full screen/.test(home) && /setFull\(false\)/.test(home) && /setFull\(true\)/.test(home));
t.ok('the back button leaves full screen', /if \(full\) \{\s*setFull\(false\);\s*return true;/.test(home));
t.ok('the other map app is offered only when there is no road', /guide \? null : go \?|go && !guide/.test(top));
const am = read('src/i18n/am_driver.ts');
for (const w of ['Turn left', 'Turn right', 'Keep left', 'Keep right', 'Make a U-turn', 'Enter the roundabout', 'Go straight', 'Full screen', 'Close full screen', 'Follow me']) t.ok('Amharic: ' + w, am.includes("'" + w + "':"));
t.end();
