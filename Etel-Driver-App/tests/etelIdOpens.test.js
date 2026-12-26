// Run: node tests/etelIdOpens.test.js (needs `npm ci`). The Etel-ID tile opens the member portal (the portal sends a signed-out person to the
// Etel-ID sign-in), not the site's front page: on ethelmarket.com that front page is the registration form.
const ts = require('typescript'); const fs = require('fs'); const path = require('path'); const Module = require('module');
const root = path.join(__dirname, '..'); const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
function load(rel, stubs) {
  const js = ts.transpileModule(rd(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
  const m = new Module(rel); m.paths = Module._nodeModulePaths(__dirname); const req = m.require.bind(m);
  m.require = (id) => (/\.png$/.test(id) ? 1 : id in stubs ? stubs[id] : req(id)); m._compile(js, path.join(root, rel)); return m.exports;
}
const A = load('src/hub/apps.ts', { 'expo-constants': { default: { expoConfig: { extra: {} } } } });
const id = A.HUB_APPS.find((a) => a.key === 'id');
t('Etel-ID opens the portal', id.url === 'https://ethelmarket.com/EtelId/portal/', id.url);
A.applyHubConfig({ id: { mode: 'on' } });
t('still the portal after the owner settings are applied', id.url === 'https://ethelmarket.com/EtelId/portal/', id.url);
const rewrite = rd('../EtelId/includes/class-etelid-rewrite.php');
t('the site has that page, and sends a signed-out person to sign-in', /\^portal\/\?\$/.test(rewrite) && /case 'portal':[\s\S]{0,200}home_url\( '\/login\/' \)/.test(rewrite));
t('"Create an Etel-ID" on the sign-in page still opens the registration page', /const JOIN_URL = 'https:\/\/ethelmarket\.com\/EtelId\/';/.test(rd('src/components/SignInCard.tsx')));
t('the sign-in of the app is still not given to the Etel-ID site', id.syncPrefs === false);

if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('etelIdOpens: ' + pass + ' checks passed');
