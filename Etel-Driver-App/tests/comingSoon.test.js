// Run: node tests/comingSoon.test.js (needs `npm ci`). The app asks the website's Coming Soon switch and shows its own screen; the
// registration buttons open pages that exist (the site address already ends in /delivery).
const ts = require('typescript'); const fs = require('fs'); const path = require('path'); const Module = require('module');
const root = path.join(__dirname, '..'); const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
function load(rel, stubs) {
  const js = ts.transpileModule(rd(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
  const m = new Module(rel); m.paths = Module._nodeModulePaths(__dirname); const req = m.require.bind(m);
  m.require = (id) => (/\.png$/.test(id) ? 1 : id in stubs ? stubs[id] : req(id)); m._compile(js, path.join(root, rel)); return m.exports;
}
const A = load('src/hub/apps.ts', { 'expo-constants': { default: { expoConfig: { extra: {} } } } });
const S = load('src/hub/soon.ts', { './apps': A, react: {}, 'react-native': {}, 'expo-secure-store': {} });
t('the switch is asked where the website keeps it', S.SOON_URL === 'https://ethelmarket.com/EtelGroup/api/soon_status.php' && fs.existsSync(path.join(root, '../EtelGroup/api/soon_status.php')), S.SOON_URL);
t('on and not allowed: closed', S.readSoon({ on: true, allowed: false, message_en: 'Soon' }).closed === true);
t('on but allowed, or off: open', S.readSoon({ on: true, allowed: true }).closed === false && S.readSoon({ on: false, allowed: true }).closed === false);
t('a broken answer is ignored', S.readSoon(null) === null && S.readSoon('x') === null && S.readSoon({}) === null);
for (const f of ['src/components/JoinCard.tsx', 'src/components/ComingSoon.tsx']) {
  const m = rd(f).match(/SITE_ORIGIN \+ '([^'?]+)\?source=app'/);
  const url = m ? A.SITE_ORIGIN + m[1] : '';
  t(f + ': the register button opens a page that exists', url === 'https://ethelmarket.com/delivery/apply.html' && fs.existsSync(path.join(root, '../delivery/apply.html')), url);
}
t('signed out while closed: the Coming Soon screen, with a way to sign in', /soon\?\.closed && !member\) return <ComingSoon/.test(rd('src/components/SignedOutHome.tsx')));
if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('comingSoon: ' + pass + ' checks passed');
