// Run: node tests/langBridge.test.js. The language the shell writes into a web app (prefsJs, src/hub/webBridge.ts, real file).
// Bug: the shell wrote its own language (English) into the web app at EVERY page load, so Oromo, Tigrinya or Somali chosen inside the web app
// was thrown away on the reload and the app opened in English. Now the shell writes only when ITS choice changed.
const ts = require('typescript'); const fs = require('fs'); const path = require('path'); const Module = require('module'); const vm = require('vm');
const src = fs.readFileSync(path.join(__dirname, '../src/hub/webBridge.ts'), 'utf8');
const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
const m = new Module('w.js'); m._compile(js, path.join(__dirname, '../src/hub/webBridge.js')); const W = m.exports;
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const store = {}; const ls = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } };
const load = (lang, mode) => vm.runInNewContext(W.prefsJs(lang, mode), { localStorage: ls });
load('en', 'dark');
t('first load: the shell language is written', store.etel_lang === 'en' && store.etel_driver_lang === 'en' && store.etel_ride_theme === 'dark', JSON.stringify(store));
store.etel_lang = 'om';          // the person picks Oromo inside the web app, which reloads
load('en', 'dark');
t('reload: Oromo chosen in the web app is kept (not thrown back to English)', store.etel_lang === 'om', store.etel_lang);
store.etel_lang = 'ti'; load('en', 'dark');
t('Tigrinya is kept too', store.etel_lang === 'ti');
load('am', 'dark');
t('the shell switch to Amharic wins once', store.etel_lang === 'am' && store.etel_driver_lang === 'am', JSON.stringify(store));
store.etel_lang = 'so'; load('am', 'dark');
t('after that, Somali chosen in the web app is kept again', store.etel_lang === 'so');
load('en', 'dark');
t('the shell switch back to English wins', store.etel_lang === 'en');
delete store.etel_lang; load('en', 'light');
t('a cleared language is written again; the theme follows the shell', store.etel_lang === 'en' && store.etel_ride_theme === 'light');
console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); fails.forEach((f) => console.log(' - ' + f)); process.exit(fails.length ? 1 : 0);
