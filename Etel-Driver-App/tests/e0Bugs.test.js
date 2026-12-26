// Run: node tests/e0Bugs.test.js (needs `npm ci`). E0: every app has its own logo, the signed-in screens open right after a sign-in for every
// account, the driver profile is asked only for driver and courier accounts, and no internal words in the settings.
const ts = require('typescript'); const fs = require('fs'); const path = require('path'); const Module = require('module'); const crypto = require('crypto');
const root = path.join(__dirname, '..'); const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
function load(rel, stubs) {
  const js = ts.transpileModule(rd(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
  const m = new Module(rel); m.paths = Module._nodeModulePaths(__dirname); const req = m.require.bind(m);
  m.require = (id) => (/\.png$/.test(id) ? path.basename(id) : id in stubs ? stubs[id] : req(id)); m._compile(js, path.join(root, rel)); return m.exports;
}

// 1. Logos
const A = load('src/hub/apps.ts', { 'expo-constants': { default: { expoConfig: { extra: {} } } } });
const byFile = {}; const noLogo = [];
for (const a of A.HUB_APPS) {
  if (!a.logo) { noLogo.push(a.key); continue; }
  const h = crypto.createHash('md5').update(fs.readFileSync(path.join(root, 'assets/apps', a.logo))).digest('hex');
  (byFile[h] = byFile[h] || []).push(a.key);
}
t('no two apps share the same picture', Object.values(byFile).every((k) => k.length === 1), Object.values(byFile).filter((k) => k.length > 1).join(' | '));
t('every app has a logo', noLogo.length === 0, noLogo.join(','));
const used = new Set((rd('src/hub/apps.ts') + rd('src/hub/companies.ts')).match(/assets\/apps\/[a-z]+\.[a-z]+/g).map((x) => path.basename(x)));
const files = fs.readdirSync(path.join(root, 'assets/apps'));
t('every picture used exists and none is left over (each update is downloaded on mobile data)', [...used].every((f) => files.includes(f)) && files.every((f) => used.has(f)), files.filter((f) => !used.has(f)).join(','));
t('no logo is bigger than 100 KB', files.every((f) => fs.statSync(path.join(root, 'assets/apps', f)).size < 100 * 1024), files.join(','));

// 2. Screens: inside the block that follows the hub session, not the old driver sign-in
const app = rd('App.tsx'); const block = (app.match(/\{session \? \(([\s\S]*?)\) : null\}/) || ['', ''])[1];
// E2: Help also opens before signing in (approved picture A1), so it is registered outside the signed-in block.
t('Help is registered once', app.split('name="Help"').length === 2);
for (const s of ['Devices', 'Support']) {
  t(s + ' opens for every signed-in account', block.includes('name="' + s + '"'));
  t(s + ' is registered once', app.split('name="' + s + '"').length === 2);
}
t('App.tsx reads the hub session', /const session = useSession\(\)/.test(app));
// E6: Help is its own place in the bottom bar (approved picture A9), so the Account page has no Help row any more.
t('Help is in the bottom bar', /key: 'help'/.test(rd('src/components/TabBar.tsx')) && /<HelpScreen/.test(rd('src/screens/HubScreen.tsx')));

const help = rd('src/screens/HelpScreen.tsx');
t('the Help words fit every account, not only drivers', !/onboarding admin/.test(help) && !/Requests or Active/.test(help));
for (const w of ["For an emergency during a trip, use the SOS button in ETEL Ride or ETEL Driver. It alerts ETEL support with your location.", 'Write a request above. ETEL support answers here in the app.']) t('Amharic for: ' + w.slice(0, 30), rd('src/i18n/am.ts').includes("'" + w + "':") && help.replace(/\s+/g, ' ').includes(w));

// 3. Driver profile only for drivers and couriers (the server makes a driver row for whoever asks)
const S = load('src/hub/session.ts', { './etelIdSignIn': {}, react: {}, 'expo-secure-store': {}, '../api/client': {}, '../notifications/registerPush': {}, '../location/backgroundLocationTask': {}, '../online/onlineState': {} });
const need = S.needsDriverProfile || (() => undefined);
t('driver and courier accounts ask for the driver profile', need('driver') === true && need('courier') === true);
t('customer, service giver, admin and signed-out do not', ['customer', 'service_giver', 'admin', undefined].every((r) => need(r) === false));
const auth = rd('src/context/AuthContext.tsx');
t('the start-up check uses that rule before it asks', auth.indexOf('needsDriverProfile(') > 0 && auth.indexOf('needsDriverProfile(') < auth.indexOf("'driver_get_profile',"));
t('other accounts still refresh their phone alerts at start', /else if \(session\) \{\s*registerForPushNotifications\(\)/.test(auth));

// 4. Words
const P = load('src/hub/pageSize.ts', { react: {}, 'expo-secure-store': {} });
const am = rd('src/i18n/am.ts');
t('no internal word in the page sizes', Object.values(P.PAGE_SIZE_LABEL).every((l) => !/TWA/i.test(l)), Object.values(P.PAGE_SIZE_LABEL).join(','));
t('every page size has an Amharic word', Object.values(P.PAGE_SIZE_LABEL).every((l) => am.includes("'" + l + "':")) && !/TWA/.test(am));
t('the sizes themselves did not change (the default became Normal in E5)', P.PAGE_SCALE.twa === 0.62 && P.PAGE_SCALE.smaller === 0.8);
console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
