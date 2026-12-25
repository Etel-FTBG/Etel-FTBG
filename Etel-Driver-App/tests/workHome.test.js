// Run: node tests/workHome.test.js (needs `npm ci`). E4: the home of people who work: the online slider first, real counts, companies.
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
const H = load('src/hub/home.ts', { './apps': {}, './hubContent': {}, './session': {} });

// 1. The three numbers come from hub_counts
const n = (H.workCounts || (() => []))({ trips: 1, requests: 2, orders: 3, deliveries: 4 });
t('requests includes new courier and service orders', JSON.stringify(n.map((x) => [x.label, x.value])) === '[["Requests",5],["Trips",1],["Deliveries",4]]', JSON.stringify(n));
(async () => {
  // no number before the server has answered
  let fail = true; let now = 1000;
  const L = load('src/online/liveCounts.ts', { '../api/client': { getToken: async () => 't', boot: async () => { if (fail) throw new Error('offline'); return {}; } }, './onlineState': { isOnline: () => false } });
  const has = L.hasCounts || (() => undefined);
  await L.refreshCounts(true); t('a failed call gives no numbers', has() === false);
  fail = false; await L.refreshCounts(true); t('an answer, even all zero, gives numbers', has() === true);
  L.resetCounts(); t('signing out forgets them', has() === false);

  // 2. The card
  const card = rd('src/components/WorkCard.tsx'); const hub = rd('src/screens/HubScreen.tsx'); const co = rd('src/components/CompaniesCard.tsx');
  t('the hub uses the card for going online and offline', /<WorkCard/.test(hub) && /onOnline=\{goOnline\}/.test(hub) && /onOffline=\{goOffline\}/.test(hub));
  t('the card comes first for people who work, then the companies, the banner and the apps', hub.indexOf('{onlineCard}') > 0 && hub.indexOf('{onlineCard}') < hub.indexOf('<CompaniesCard') && hub.indexOf('<CompaniesCard') < hub.indexOf('<HubBanner'));
  t('slide, not a tap, both ways', (card.match(/<SlideToConfirm/g) || []).length === 2);
  t('counts only while online and after the server answered', /online && working && counts/.test(card) && /hasCounts\(\)/.test(hub));
  t('same actions per company', /setCompanyOnline\(c\.key, /.test(co) && /setAlerts\(c\.key, /.test(co));
  t('each company has an Online switch and an Alerts switch', /<Switch/.test(co) && /accessibilityRole="switch"/.test(co) && /c\.title \+ ' alerts'/.test(co));
  for (const [f, s] of [['WorkCard', card], ['CompaniesCard', co]]) t(f + ': new look', !!s && !/LinearGradient|theme\/colors|fontWeight/.test(s) && /font\.(bold|regular)/.test(s) && !(s.match(/fontSize: (\d+)/g) || []).some((x) => Number(x.split(' ')[1]) < 13));
  t('the slider keeps its old look for the old screens', /iconColor = colors\.bg/.test(rd('src/components/SlideToConfirm.tsx')));
  t('the "Online in" words are translated', /translate\('Online in'\)/.test(card) && am('Online in') !== 'Online in');
  for (const s of ['You are offline', 'You are online', 'Requests', 'Trips', 'Deliveries', 'alerts on', 'alerts off', 'Slide to go online', 'Slide to go offline']) t('Amharic: ' + s, am(s) !== s);
  t('am.ts stays under 30 KB', rd('src/i18n/am.ts').length < 30000 && Buffer.byteLength(rd('src/i18n/am.ts')) < 30720);

  if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('workHome: ' + pass + ' checks passed');
})();
