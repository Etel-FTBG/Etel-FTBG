// Run: node tests/homeCarScroll.test.js (needs `npm ci`). From Dagi's phone test: the driver is shown as the vehicle, and the pages over the map scroll.
const fs = require('fs'); const path = require('path');
const { checker, root } = require('./helpers/loadTs');
const t = checker();
const read = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8'); } catch { return ''; } };
const map = read('src/driver/HomeMap.tsx');
const home = read('src/screens/DriverHomeScreen.tsx');

t.ok('the map draws the vehicle picture of the driver', /VEHICLE_PICS\[vehiclePic\(vehicle\)\]/.test(map) && /export const VEHICLE_PICS/.test(read('src/driver/ProfileParts.tsx')));
t.ok('the home screen gives the map the vehicle type', /<HomeMap [^\n]*vehicle=\{data\.driver\?\.vehicle_type\}/.test(home));
t.ok('the vehicle follows the phone, only for the screen', /watchPositionAsync/.test(map) && /\.remove\(\)/.test(map) && !/boot\(|api\//.test(map));
t.ok('the blue dot is shown only when there is no vehicle picture', /showsUserLocation=\{mayRead && !pic\}/.test(map));
t.ok('a page over the map hides the sheet under it', /const covered = !!over && !page\.hidden/.test(home) && /covered && styles\.gone/.test(home) && /gone: \{ display: 'none' \}/.test(home));
t.ok('a hidden sheet keeps the map padding', /if \(h > 0\) setSheetH\(h\)/.test(home));
for (const f of ['Page', 'MoneyPage']) t.ok(f + ': the list takes the height that is left', /<ScrollView key=\{[^}]+\} style=\{parts\.flex\}/.test(read(`src/driver/${f}.tsx`)));
t.end();
