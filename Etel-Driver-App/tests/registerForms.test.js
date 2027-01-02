// Run: node tests/registerForms.test.js (needs `npm ci`). A new person reaches the registration forms: "Become ..." cards on the home
// screen, and Driver / Courier tapped inside Etel-ID opens signed in, so the form is shown and not a sign-in page.
const ts = require('typescript'); const fs = require('fs'); const path = require('path'); const Module = require('module'); const vm = require('vm');
const root = path.join(__dirname, '..'); const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
function load(rel, stubs) {
  if (!fs.existsSync(path.join(root, rel))) return null;
  const js = ts.transpileModule(rd(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
  const m = new Module(rel); m.paths = Module._nodeModulePaths(__dirname); const req = m.require.bind(m);
  m.require = (id) => (/\.png$/.test(id) ? 1 : id in stubs ? stubs[id] : req(id)); m._compile(js, path.join(root, rel)); return m.exports;
}
const apps = load('src/hub/apps.ts', { 'expo-constants': { default: { expoConfig: { extra: {} } } } });
const join = load('src/hub/join.ts', { './apps': apps });
t('there is a list of "Become" cards', !!join);
if (join) {
  const cards = (role, mem) => join.joinCards(role, mem || {});
  const all = cards('customer');
  t('a customer sees Driver, Courier, Service giver, Agent', all.map((c) => c.title).join() === 'Become a Driver,Become a Courier,Become a Service giver,Become an Agent', all.map((c) => c.title).join());
  const S = 'https://ethelmarket.com/delivery';
  t('each card opens its registration form', all.map((c) => c.url).join() === [S + '/apply.html?job=driver&source=app', S + '/apply.html?job=courier&source=app', S + '/apply.html?job=business&source=app', S + '/agent/?source=app'].join(), all.map((c) => c.url).join());
  t('an agent is not asked to become one', !cards('customer', { agent: true }).some((c) => c.key === 'join_agent'));
  for (const r of ['driver', 'courier', 'service_giver']) t(r + ' sees only the Agent card', cards(r).map((c) => c.key).join() === 'join_agent', cards(r).map((c) => c.key).join());
  t('admin and signed out see none', cards('admin').length === 0 && cards(undefined).length === 0);
  apps.applyHubConfig({ courier: { mode: 'off' } });
  t('an app the owner switched off has no card', !cards('customer').some((c) => c.key === 'join_courier'));
  apps.applyHubConfig(null);
}
const secure = { getItemAsync: async () => null, setItemAsync: async () => {}, deleteItemAsync: async () => {} };
const react = { useEffect: () => {}, useState: (v) => [v, () => {}] };
const session = load('src/hub/session.ts', { 'expo-secure-store': secure, react, '../api/client': {}, './etelIdSignIn': {}, '../location/backgroundLocationTask': {}, '../notifications/registerPush': {}, '../online/onlineState': {} });
const idJs = session.idViewSessionJs || (() => '');
const run = (role, url) => {
  const store = {}; const u = new URL(url);
  vm.runInNewContext(idJs({ id: 7, name: 'A', phone: '0', role, token: 'TK' }) || '', { location: { hostname: u.hostname, pathname: u.pathname }, localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } }, window: {}, Storage: function () {} });
  return store.etel_token || '';
};
for (const p of ['driver/', 'apply.html?job=courier', 'courier/', 'login.html?role=driver', 'agent/'])
  t('from Etel-ID, a customer is signed in on ' + p, run('customer', 'https://ethelmarket.com/delivery/' + p) === 'TK');
t('the Etel-ID pages themselves do not get the sign-in', run('customer', 'https://ethelmarket.com/EtelId/portal/') === '');
t('a working driver is not signed in to a second Driver page this way', run('driver', 'https://ethelmarket.com/delivery/driver/') === '');
t('signed out adds nothing', !session.idViewSessionJs || session.idViewSessionJs(null) === '');
t('the Etel-ID view uses it, inside the ETEL-site guard', /onlyOnEtel\([^\n]*appKey === 'id' \? idViewSessionJs\(getSession\(\)\)/.test(rd('src/components/WebHost.tsx')));
const hub = rd('src/screens/HubScreen.tsx');
t('the home screen shows the cards and opens them', /joinCards\(session\.role, mem\)/.test(hub) && /navigate\('WebApp', \{ appKey: 'customer', url: a\.url, title: 'Work with ETEL' \}\)/.test(hub));
t('the app switcher can leave a form for the app it sits in', /a\.key !== app\.key \|\| route\.params\.url/.test(rd('src/screens/WebAppScreen.tsx')));
const am = rd('src/i18n/am.ts');
for (const w of ['Work with ETEL', 'Become a Driver', 'Become a Courier', 'Become a Service giver', 'Become an Agent']) t('Amharic for ' + w, am.includes("'" + w + "':"));

if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('registerForms: ' + pass + ' checks passed');
