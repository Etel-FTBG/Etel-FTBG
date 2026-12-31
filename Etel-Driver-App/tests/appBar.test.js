// Run: node tests/appBar.test.js (needs `npm ci`). E5: the navy bar of an open app, switching to another app without a reload, Normal page size.
const ts = require('typescript'); const fs = require('fs'); const path = require('path'); const Module = require('module');
const root = path.join(__dirname, '..'); const rd = (f) => (fs.existsSync(path.join(root, f)) ? fs.readFileSync(path.join(root, f), 'utf8') : '');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
function load(rel, stubs = {}) {
  if (!rd(rel)) return {};
  const js = ts.transpileModule(rd(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
  const m = new Module(rel); m.paths = Module._nodeModulePaths(__dirname); const req = m.require.bind(m);
  m.require = (id) => (id in stubs ? stubs[id] : req(id)); m._compile(js, path.join(root, rel)); return m.exports;
}
const AM = load('src/i18n/am.ts', { './am_app': load('src/i18n/am_app.ts') }); const T = load('src/i18n/translate.ts', { './am': AM }); const am = (s) => T.translate(s, 'am');

// 1. Page size: Normal unless the person chose
const P = load('src/hub/pageSize.ts', { react: {}, 'expo-secure-store': {} });
t('a new phone is Normal', P.DEFAULT_PAGE_SIZE === 'normal' && P.parsePageSize(null) === 'normal');
t('a saved choice is kept', P.parsePageSize('twa') === 'twa' && P.parsePageSize('smaller') === 'smaller');

// 2. Three pages stay alive. The one dropped is the one used longest ago, never the one just left.
const H = load('src/hub/webHost.ts', { react: {}, './apps': { HUB_APPS: [] }, './session': {}, './webGuard': { isEtelFamilyUrl: () => true } });
const open = (k) => { const a = H.hostSnapshot().active; if (a) H.deactivateApp(a); H.activateApp(k, 100); };
const kept = () => H.hostSnapshot().opened.slice().sort().join();
['ride', 'customer', 'id'].forEach(open);
open('ride');               // back to Ride: it was opened first but is the newest used
open('driver');             // a fourth app
t('the least recently used page is dropped', kept() === 'driver,id,ride', kept());
open('ride');
t('coming back does not make the page again', H.hostSnapshot().pages.ride && kept() === 'driver,id,ride' && H.hostSnapshot().active === 'ride');
t('the pages keep their place on screen (moving a view could reload it)', H.hostSnapshot().opened[0] === 'ride', H.hostSnapshot().opened.join());

// 3. The bar and the sheet
const bar = rd('src/screens/WebAppScreen.tsx'); const sheet = rd('src/components/AppSwitcher.tsx');
t('navy bar with a gold line', /backgroundColor: p\.navy/.test(bar) && /borderBottomColor: p\.goldFill/.test(bar));
t('the app\'s own logo and name (the owner\'s still win)', /<AppTileIcon app=\{app\} size=\{36\}/.test(bar) && /appTitle\(app, lang\)/.test(bar));
t('back, reload and switch', /navigation\.goBack\(\)/.test(bar) && /hostReload\(app\.key\)/.test(bar) && /accessibilityLabel="Switch app"/.test(bar));
t('switching keeps the screen and only changes the app', /navigation\.setParams\(\{ appKey: a\.key, url: undefined, title: undefined, page: undefined \}\)/.test(bar));
t('the sheet shows only the apps this account may open', /homeApps\(role, mem\)/.test(sheet) && /useMemberships\(/.test(sheet));
t('no switch button before signing in', /session \? \(/.test(bar));
t('Android back closes the sheet', /onRequestClose=\{onClose\}/.test(sheet));
t('light status icons over the navy', /<LightStatusIcons \/>/.test(bar));
for (const [f, s] of [['WebAppScreen', bar], ['AppSwitcher', sheet]]) t(f + ': new look', !!s && !/LinearGradient|theme\/colors|fontWeight/.test(s) && /font\.(bold|regular)/.test(s) && !(s.match(/fontSize: (\d+)/g) || []).some((x) => Number(x.split(' ')[1]) < 13));
t('Amharic: Switch app', am('Switch app') !== 'Switch app');

if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('appBar: ' + pass + ' checks passed');
