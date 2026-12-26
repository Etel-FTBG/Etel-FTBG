// Run: node tests/customerHome.test.js (needs `npm ci`). E3: the bottom bar and the customer home.
const ts = require('typescript'); const fs = require('fs'); const path = require('path'); const Module = require('module');
const root = path.join(__dirname, '..'); const rd = (f) => (fs.existsSync(path.join(root, f)) ? fs.readFileSync(path.join(root, f), 'utf8') : '');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
function load(rel, stubs = {}) {
  if (!rd(rel)) return {};
  const js = ts.transpileModule(rd(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
  const m = new Module(rel); m.paths = Module._nodeModulePaths(__dirname); const req = m.require.bind(m);
  m.require = (id) => (/\.png$/.test(id) ? 1 : id in stubs ? stubs[id] : req(id)); m._compile(js, path.join(root, rel)); return m.exports;
}
const AM = load('src/i18n/am.ts', { './am_app': load('src/i18n/am_app.ts') }); const T = load('src/i18n/translate.ts', { './am': AM });
const am = (s) => T.translate(s, 'am');
const A = load('src/hub/apps.ts', { 'expo-constants': { default: { expoConfig: { extra: {} } } } });
const C = load('src/hub/hubContent.ts', { './apps': A });
const S = load('src/hub/session.ts', { './etelIdSignIn': {}, react: {}, 'expo-secure-store': {}, '../api/client': {}, '../notifications/registerPush': {}, '../location/backgroundLocationTask': {}, '../online/onlineState': {} });
const H = load('src/hub/home.ts', { './apps': A, './hubContent': C, './session': S });

// 1. Which apps, in which order
const keys = (role, mem = {}) => (H.homeApps || (() => []))(role, mem).map((a) => a.key).join(',');
t('customer: Ride first, Etel-ID last', keys('customer') === 'ride,customer,id', keys('customer'));
t('driver sees Driver too', keys('driver') === 'ride,customer,driver,id', keys('driver'));
t('programme apps only for members', keys('customer', { equb: true }) === 'ride,customer,equb,id', keys('customer', { equb: true }));
A.applyHubConfig && A.applyHubConfig({ ride: { mode: 'off' } });
t('an app the owner hides is not shown', keys('customer') === 'customer,id', keys('customer'));
A.applyHubConfig && A.applyHubConfig({});
C.applyHubContent({ id: { sort_order: 1 } });
t('the order from Admin still wins', keys('customer') === 'id,ride,customer', keys('customer'));
C.applyHubContent({});
const title = (k) => (A.HUB_APPS.find((a) => a.key === k) || {}).title;
t('names', title('id') === 'Etel-ID' && title('pay') === 'ETEL Pay' && title('madeya') === 'Etel-Madeya' && title('gebeya') === 'Etel-Gebeya', [title('id'), title('pay')].join());

// 2. The green line: only when something is running
const live = H.liveLines || (() => []);
t('nothing running: no line', H.liveLines && live({ trips: 0, deliveries: 0, requests: 3, orders: 2 }).length === 0);
const l = live({ trips: 1, deliveries: 2 });
t('a trip opens Ride, an order opens Delivery', l.length === 2 && l[0].text === '1 trip in progress' && l[0].app === 'ride' && l[1].text === '2 orders in progress' && l[1].app === 'customer', JSON.stringify(l));
for (const s of ['1 trip in progress', '2 trips in progress', '1 order in progress', '2 orders in progress', 'Tap to follow it live']) t('Amharic: ' + s, am(s) !== s);

// 3. Who sees the online card: not an offline customer. One who is still online keeps the way to go offline.
const card = H.showOnlineCard || (() => undefined);
t('customer offline: no card', card('customer', false) === false);
t('customer still online: card, to go offline', card('customer', true) === true);
t('people who work and admin: card', ['driver', 'courier', 'service_giver', 'admin'].every((r) => card(r, false) === true));

// 4. The frame
const bar = rd('src/components/TabBar.tsx'); const hub = rd('src/screens/HubScreen.tsx'); const hero = rd('src/components/HomeHero.tsx');
for (const s of ['Home', 'Help', 'Account']) t('bottom bar: ' + s, bar.includes("'" + s + "'") && am(s) !== s);
t('Android back goes from Help or Account to Home', /hardwareBackPress/.test(hub) && /tab !== 'home'/.test(hub) && /setTab\('home'\)/.test(hub));
t('the hub uses the bar, the hero and the rules', /<TabBar/.test(hub) && /<HomeHero/.test(hub) && /showOnlineCard\(/.test(hub) && /homeApps\(/.test(hub));
t('counts are asked from the server, never made up', /refreshCounts\(true\)/.test(hub));
t('one gold button in the hero, it opens Ride', (hero.match(/backgroundColor: p\.goldFill/g) || []).length === 1 && /onOpen\('ride'\)/.test(hero));
t('the owner tagline and welcome title still win', /textFor\('tagline'/.test(hero) && /textFor\('welcome_title'/.test(rd('src/components/HomeHeader.tsx')));
t('the banner stays', /<HubBanner/.test(hub));
for (const s of ['Where are you going?', 'Ride, food and more in Hawassa', 'Book a ride', 'Your apps', 'Etel-ID linked', 'Account', 'Dark mode']) t('Amharic: ' + s, am(s) !== s);
for (const f of ['TabBar', 'HomeHeader', 'HomeHero', 'AppsGrid', 'AccountTab']) {
  const s = rd('src/components/' + f + '.tsx');
  t(f + ': new look', !!s && !/LinearGradient|theme\/colors|fontWeight/.test(s) && /font\.(bold|regular)/.test(s) && !(s.match(/fontSize: (\d+)/g) || []).some((x) => Number(x.split(' ')[1]) < 13));
}
t('Help follows light and dark', /useTheme\(\)/.test(rd('src/screens/HelpScreen.tsx')));
// E6: Devices and Support follow light and dark, so the app's own status bar is right for them.
for (const f of ['DevicesScreen', 'SupportScreen']) t(f + ': no dark page any more', !/theme\/colors/.test(rd('src/screens/' + f + '.tsx')));

if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('customerHome: ' + pass + ' checks passed');
