// Run: node tests/signInSetup.test.js (needs `npm ci`). E2: the new sign-in and permission pages keep the same fields and rules.
const ts = require('typescript'); const fs = require('fs'); const path = require('path'); const Module = require('module');
const root = path.join(__dirname, '..'); const rd = (f) => (fs.existsSync(path.join(root, f)) ? fs.readFileSync(path.join(root, f), 'utf8') : '');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
function load(rel, stubs = {}) {
  if (!rd(rel)) return {};
  const js = ts.transpileModule(rd(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
  const m = new Module(rel); m.paths = Module._nodeModulePaths(__dirname); const req = m.require.bind(m);
  m.require = (id) => (id in stubs ? stubs[id] : req(id)); m._compile(js, path.join(root, rel)); return m.exports;
}
const AM = load('src/i18n/am.ts', { './am_app': load('src/i18n/am_app.ts') }); const T = load('src/i18n/translate.ts', { './am': AM });
const am = (s) => T.translate(s, 'am');

// 1. The words of the permission page follow what is left
const W = load('src/permissions/setupWords.ts').setupWords || (() => ({}));
t('nothing done', W(0, 7).line === '7 quick steps' && W(0, 7).button === 'Allow all 7', JSON.stringify(W(0, 7)));
t('some done', W(4, 7).line === '4 of 7 done. 3 left.' && W(4, 7).button === 'Allow the next 3', JSON.stringify(W(4, 7)));
t('one left', W(6, 7).button === 'Allow the last one', W(6, 7).button);
for (const s of [W(0, 7).line, W(0, 7).button, W(4, 7).line, W(4, 7).button, W(6, 7).button]) t('Amharic: ' + s, !!s && am(s) !== s);

// 2. The permission page: all 7, same actions, progress, one gold button
const gate = rd('src/permissions/PermissionGate.tsx');
t('still every permission of the account', /permsFor\(role\)/.test(gate) && /featureOn\('force_permissions', role\)/.test(gate));
t('the main button still allows them one by one', /onPress=\{allowAll\}/.test(gate) && /await askPerm\(p\.key\)/.test(gate));
t('the phone settings stay reachable', /Linking\.openSettings\(\)/.test(gate));
t('progress line', /styles\.steps/.test(gate));
t('done items turn green', /[pc]\.okBg/.test(gate));
t('one gold button', (gate.match(/backgroundColor: [pc]\.goldFill/g) || []).length === 1);
t('it sets the status bar itself (it shows before the app frame)', /<StatusBar style=/.test(gate));
const short = load('src/permissions/setupWords.ts').SHORT_WHY || {};
for (const k of ['camera', 'location', 'locationAlways', 'notifications', 'overlay', 'battery', 'autostart']) t('short words and Amharic for ' + k, !!short[k] && am(short[k]) !== short[k]);
for (const s of ['Set up ETEL', 'Camera', 'Location', 'Location all the time', 'Notifications', 'Display over other apps', 'No battery limits', 'Auto-start and background activity', 'Allow', 'Settings', 'Open', 'Open phone settings', 'Please wait…']) t('Amharic: ' + s, am(s) !== s);
t('battery still says what to choose', /Don't optimise/.test(short.battery || ''));

// 3. Sign in: same fields and rules, new look, Etel-ID by name, help before signing in
const card = rd('src/components/SignInCard.tsx'); const out = rd('src/components/SignedOutHome.tsx'); const join = rd('src/components/JoinCard.tsx');
t('same call, code step included', /hubSignIn\(identifier\.trim\(\), password, needCode \? code\.trim\(\) : undefined\)/.test(card) && /authenticator\|2fa\|verification code/.test(card));
t('same three boxes', /value=\{identifier\}/.test(card) && /value=\{password\}/.test(card) && /value=\{code\}/.test(card));
t('forgot password and create still open inside the app', (card.match(/navigate\('WebApp', \{ appKey: 'id'/g) || []).length === 1 && /navigate\('WebApp', \{ appKey: 'id'/.test(join) && /<JoinCard \/>\}\s*<SignInCard \/>/.test(out));
t('first screen: register for work goes to the website form, which asks for the Etel-ID first', /SITE_ORIGIN \+ '\/apply\.html\?source=app'/.test(join));
for (const s of ['One account for every ETEL app', 'Sign in with Etel-ID', 'Phone, Etel Code, Etel-ID, FIN or card number', 'Password', 'Authenticator code', 'Forgot password?', 'Sign in', 'Create an Etel-ID', 'Secured by Etel-ID', 'Help', 'Enter your Etel-ID and password.', 'Sign in to write to ETEL support.']) {
  t('on screen: ' + s, (card + join + out + rd('src/screens/HelpScreen.tsx')).includes(s));
  t('Amharic: ' + s, am(s) !== s);
}
t('no "EtelID" in the visible words', !/(>|')[^<'\n]*\bEtelID\b[^<'\n]*('|<\/Text>)/.test(card.replace(/\/\/.*$/gm, '').replace(/https:\S+/g, '')));
for (const [n, s] of [['SignInCard', card], ['JoinCard', join], ['SignedOutHome', out], ['PermissionGate', gate]]) {
  t(n + ': no gradient, old colours or fontWeight', !!s && !/LinearGradient|theme\/colors|fontWeight/.test(s));
  t(n + ': Outfit', /font\.(bold|regular)/.test(s));
  t(n + ': no text under 13', !(s.match(/fontSize: (\d+)/g) || []).some((x) => Number(x.split(' ')[1]) < 13));
}
t('the signed-out screen is used', /<SignedOutHome/.test(rd('src/screens/HubScreen.tsx')));
const app = rd('App.tsx');
t('Help opens before signing in', /<Stack\.Screen name="Help"/.test(app) && !((app.match(/\{session \? \(([\s\S]*?)\) : null\}/) || ['', ''])[1]).includes('name="Help"'));
const help = rd('src/screens/HelpScreen.tsx');
t('signed out, Help does not ask the server for support requests', /if \(!session\) return/.test(help));

if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('signInSetup: ' + pass + ' checks passed');
