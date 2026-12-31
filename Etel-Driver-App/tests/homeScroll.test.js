// Run: node tests/homeScroll.test.js (needs `npm ci`). From Dagi's phone test: the pages over the map scroll.
const fs = require('fs'); const path = require('path');
const { checker, root } = require('./helpers/loadTs');
const t = checker();
const read = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8'); } catch { return ''; } };
const home = read('src/screens/DriverHomeScreen.tsx');

t.ok('a page over the map hides the sheet under it', /const covered = !!over && !page\.hidden/.test(home) && /covered && styles\.gone/.test(home) && /gone: \{ display: 'none' \}/.test(home));
t.ok('a hidden sheet keeps the map padding', /if \(h > 0\) setSheetH\(h\)/.test(home));
for (const f of ['Page', 'MoneyPage']) t.ok(f + ': the list takes the height that is left', /<ScrollView key=\{[^}]+\} style=\{parts\.flex\}/.test(read(`src/driver/${f}.tsx`)));
t.end();
