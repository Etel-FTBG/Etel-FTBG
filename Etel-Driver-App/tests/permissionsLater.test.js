// Run: node tests/permissionsLater.test.js (needs `npm ci`). Nobody is locked out by a phone permission: the page can be passed, and the home
// screen reminds (owner's decision, 30 Dec 2026; some phones can not allow one of them at all).
const ts = require('typescript'); const fs = require('fs'); const path = require('path'); const Module = require('module');
const root = path.join(__dirname, '..'); const rd = (f) => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return ''; } };
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
function load(rel) {
  const src = rd(rel); if (!src) return {};
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
  const m = new Module(rel); m.paths = Module._nodeModulePaths(__dirname); const req = m.require.bind(m);
  m.require = (id) => (id === 'expo-secure-store' || id === 'react' ? {} : req(id)); m._compile(js, path.join(root, rel)); return m.exports;
}
const L = load('src/permissions/later.ts'); const setup = L.showSetup || (() => undefined); const rem = L.showReminder || (() => undefined);
t('first open with something missing shows the page', setup(true, 1, false, false) === true);
t('after "later" the app opens', setup(true, 1, true, false) === false);
t('the reminder can open the page again', setup(true, 1, true, true) === true);
t('nothing missing: no page', setup(true, 0, false, true) === false);
t('the owner switch off: no page, no reminder', setup(false, 7, false, false) === false && rem(false, 7, 0, 1000) === false);
t('the reminder shows while something is missing', rem(true, 2, 0, 1000) === true && rem(true, 0, 0, 1000) === false);
t('closing the reminder hides it for some days only', L.HIDE_MS >= 24 * 3600 * 1000 && rem(true, 2, 1000 + L.HIDE_MS, 1000) === false && rem(true, 2, 1000, 1000 + L.HIDE_MS) === true);
const gate = rd('src/permissions/PermissionGate.tsx');
t('the page has the way past it, usable while asking', /Use ETEL now, allow later/.test(gate) && /onPress=\{later\}/.test(gate) && !/onPress=\{later\}[^>]*disabled/.test(gate));
t('the gate uses the rule', /showSetup\(/.test(gate));
t('the home screen reminds', /<PermissionReminder/.test(rd('src/screens/HubScreen.tsx')));
const card = rd('src/components/PermissionReminder.tsx'); const am = rd('src/i18n/am_app.ts') + rd('src/i18n/am.ts');
for (const s of ['Use ETEL now, allow later', 'Some phone permissions are off', 'Allow them so trips and alerts arrive on time. You can still use ETEL.', 'Remind me later']) t('on screen and in Amharic: ' + s, (card + gate).includes(s) && am.includes("'" + s + "':"));
if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('permissionsLater: ' + pass + ' checks passed');
