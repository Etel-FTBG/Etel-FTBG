// Run: node tests/accountHelp.test.js (needs `npm ci`). E6: Account, Devices, Help and Support in the same look.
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

// 1. The common questions start a support request
const L = load('src/support/supportLogic.ts'); const topics = L.HELP_TOPICS || [];
t('four common questions', topics.map((x) => x.key).join() === 'password,trip,order,alerts', topics.map((x) => x.key).join());
t('each has a real category and a title the server accepts', topics.length > 0 && topics.every((x) => L.SUPPORT_CATEGORIES.some((c) => c.key === x.category) && x.title.length >= 3 && am(x.title) !== x.title));
const help = rd('src/screens/HelpScreen.tsx'); const sup = rd('src/screens/SupportScreen.tsx');
t('tapping a question opens a new request', /navigate\('Support', \{ topic: q\.key \}\)/.test(help) && /HELP_TOPICS/.test(sup));
t('only the contacts typed in Admin', /supportContacts\(\)/.test(help) && !/\+251|09\d{8}|t\.me\/[A-Za-z]/.test(help.replace("'https://t.me/'", '')));
t('check for updates, without claiming "newest" before a check', /checkForUpdate\(\)/.test(help) && /phase === 'current'/.test(help));
t('the emergency words stay', /Emergency/.test(help));

// 2. Account
const acc = rd('src/components/ProfileCard.tsx');
for (const s of ['Language', 'Dark mode', 'Page size', 'Calendar', 'Save mobile data', 'Fingerprint or face lock', 'Signed-in devices', 'Privacy policy', 'Terms of service', 'Sign out']) t('Account row: ' + s, acc.includes(s) && am(s) !== s);
t('legal pages open inside the app', /navigate\('WebApp', \{ appKey: 'id', url/.test(acc) && /PRIVACY_URL/.test(acc) && /TERMS_URL/.test(acc) && !/Linking/.test(acc));
t('signing out goes offline first, as before', acc.indexOf('goOfflineEverywhere()') > 0 && acc.indexOf('goOfflineEverywhere()') < acc.indexOf('hubSignOut()'));

// 3. The look
for (const f of ['components/Rows.tsx', 'components/ProfileCard.tsx', 'components/AccountTab.tsx', 'components/UpdateStatus.tsx', 'screens/HelpScreen.tsx', 'screens/SupportScreen.tsx', 'screens/supportStyles.ts', 'screens/DevicesScreen.tsx']) {
  const s = rd('src/' + f);
  t(f + ': new colours, no gradient, no old box', !!s && !/LinearGradient|theme\/colors|GoldBoxCard|fontWeight/.test(s));
  t(f + ': no text under 13, no emoji', !(s.match(/fontSize: (\d+)/g) || []).some((x) => Number(x.split(' ')[1]) < 13) && !/[\u{1F300}-\u{1FAFF}★]/u.test(s));
  t(f + ': under 30 KB', Buffer.byteLength(s) < 30720);
}
t('Devices and Support have a back button', /<ScreenHeader/.test(rd('src/screens/DevicesScreen.tsx')) && /<ScreenHeader/.test(sup));
for (const s of ['Help', 'Write to us or call', 'Support requests', 'Write to us and follow the answer', 'Call ETEL', 'Telegram', 'Email', 'Chat with support', 'Common questions', 'This app', 'Check for updates', 'App', 'Safety', 'Signed-in devices', 'Sign out all other devices']) t('Amharic: ' + s, am(s) !== s);
t('am.ts and am_app.ts stay under 30 KB', ['am.ts', 'am_app.ts'].every((f) => Buffer.byteLength(rd('src/i18n/' + f)) < 30720));

if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('accountHelp: ' + pass + ' checks passed');
