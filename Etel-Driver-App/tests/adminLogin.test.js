// Run: node tests/adminLogin.test.js (needs `npm ci`). Admin inside the app keeps its OWN sign-in (and the 15-minute rule): the app never
// overwrites it, so signing in can not loop. Other pages in the app do not run the idle timer, which would end the app's own sign-in.
const ts = require('typescript'); const fs = require('fs'); const path = require('path'); const Module = require('module');
const root = path.join(__dirname, '..'); const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const js = ts.transpileModule(rd('src/hub/session.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
const m = new Module('s'); m.paths = Module._nodeModulePaths(__dirname); const req = m.require.bind(m);
const stubs = { './etelIdSignIn': {}, 'expo-secure-store': {}, react: {}, '../api/client': {}, '../notifications/registerPush': {}, '../location/backgroundLocationTask': {}, '../online/onlineState': {} };
m.require = (id) => (id in stubs ? stubs[id] : req(id)); m._compile(js, path.join(root, 'src/hub/session.ts'));
const S = m.exports;
const session = { id: 1, name: 'A', phone: '0900000000', role: 'admin', token: 'APP', ssoToken: null };

// one phone: the same web storage for every page of the site; each page load is a new Storage wrapper
const data = {};
function page(pathname, s = session, host = 'ethelmarket.com') {
  class Storage { getItem(k) { return k in data ? data[k] : null; } setItem(k, v) { data[k] = String(v); } removeItem(k) { delete data[k]; } }
  const ls = new Storage(); const window = {};
  new Function('window', 'localStorage', 'Storage', 'location', S.sessionJs(s))(window, ls, Storage, { pathname, hostname: host });
  return { ls, window };
}
let p = page('/delivery/ride/');
t('other pages get the app sign-in', p.ls.getItem('etel_token') === 'APP');
t('and no idle timer there', p.window.__etelIdle === true);
p = page('/delivery/admin');
t('Admin does not get the app sign-in: it shows its own sign-in page', p.ls.getItem('etel_token') === null);
t('Admin keeps its idle timer', p.window.__etelIdle !== true);
p = page('/delivery/admin-login');
p.ls.setItem('etel_token', 'OWN'); p.ls.setItem('etel_user', '{"role":"admin"}');       // the person signs in
p = page('/delivery/admin.html');
t('the next admin page still has the new sign-in (no loop)', p.ls.getItem('etel_token') === 'OWN');
page('/delivery/customer.html');
p = page('/delivery/admin.html');
t('opening another app does not overwrite it', p.ls.getItem('etel_token') === 'OWN' && data.etel_token === 'APP');
p.ls.removeItem('etel_token');
t('Admin sign-out does not sign the app out', data.etel_token === 'APP' && p.ls.getItem('etel_token') === null);
p.ls.setItem('etel_token', 'OWN2');
page('/delivery/ride/', { ...session, id: 2, role: 'customer' });
t('another person on the phone never gets the old Admin sign-in', page('/delivery/admin').ls.getItem('etel_token') === null);
p = page('/delivery/admin'); p.ls.setItem('etel_token', 'OWN3'); page('/delivery/ride/', null);
t('signing out of the app forgets the Admin sign-in', !Object.keys(data).some((k) => k.indexOf('etel_token') === 0), Object.keys(data).join());
t('admin.etel.et counts as Admin', page('/', session, 'admin.etel.et').ls.getItem('etel_token') === null);
// the web pages send an admin to the general sign-in page too: it must not get the app sign-in, or it bounces straight back
t('an admin on login.html sees the sign-in form, not a bounce', page('/delivery/login.html').ls.getItem('etel_token') === null && page('/delivery/login').ls.getItem('etel_token') === null);
t('a customer on login.html keeps the app sign-in', page('/delivery/login.html', { ...session, id: 3, role: 'customer' }).ls.getItem('etel_token') === 'APP');
t('the status bar stays clear when the home page scrolls', /styles\.strip, \{ height: Math\.max\(insets\.top, 24\), backgroundColor: p\.bg \}/.test(rd('src/screens/HubScreen.tsx')));
if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('adminLogin: ' + pass + ' checks passed');
