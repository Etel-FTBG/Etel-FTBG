// Run: node tests/nativeCrash.test.js (needs `npm ci`). Two crashes read from a test phone's crash log.
// 1. react-native-maps stops the app when mapPadding changes before the Google map exists.
// 2. The release build removed the class that starts the app for a background location point (it is named only in the manifest).
const fs = require('fs'); const path = require('path');
const { checker, root } = require('./helpers/loadTs');
const t = checker();
const read = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8'); } catch { return ''; } };

const map = read('src/driver/HomeMap.tsx');
t.ok('the map gets its padding only after it is ready', /mapPadding=\{ready \? \{ top, bottom, left: 0, right: 0 \} : undefined\}/.test(map) && (map.match(/mapPadding=/g) || []).length === 1);

const plugin = (JSON.parse(read('app.base.json')).expo.plugins || []).find((p) => Array.isArray(p) && p[0] === 'expo-build-properties');
const rules = String(plugin?.[1]?.android?.extraProguardRules || '');
const manifest = read('node_modules/expo-modules-core/android/src/main/AndroidManifest.xml');
const loader = (manifest.match(/android:value="([\w.]+\.RNHeadlessAppLoader)"/) || [])[1] || '';
t.ok('the headless loader named in the manifest is still there to keep', loader !== '');
t.ok('the release build keeps the headless loader', rules.includes(`-keep class ${loader} { *; }`), rules);
t.end();
