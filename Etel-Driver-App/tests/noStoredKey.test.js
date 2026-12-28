// Run: node tests/noStoredKey.test.js (needs `npm ci`). The full Etel-ID session key stays in the app's secure store: it is never written
// into web page storage, and an old copy is removed. The ETEL AI app's own sign-in (it has a "member" in it) is left alone.
const ts = require('typescript'); const fs = require('fs'); const path = require('path'); const Module = require('module');
const root = path.join(__dirname, '..'); const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
function load(rel, stubs) {
  const js = ts.transpileModule(rd(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
  const m = new Module(rel); m.paths = Module._nodeModulePaths(__dirname); const req = m.require.bind(m);
  m.require = (id) => (id in stubs ? stubs[id] : req(id)); m._compile(js, path.join(root, rel)); return m.exports;
}
const sent = []; const kept = {};
const S = load('src/hub/session.ts', {
  './etelIdSignIn': { endEtelId: async () => {} },
  'expo-secure-store': { getItemAsync: async () => null, setItemAsync: async (k, v) => { kept[k] = v; }, deleteItemAsync: async () => {} },
  react: {}, '../location/backgroundLocationTask': {}, '../online/onlineState': { setOnlineState() {} },
  '../notifications/registerPush': { registerForPushNotifications: async () => {} },
  '../api/client': { setToken: async () => {}, clearToken: async () => {}, boot: async (a, b) => { sent.push({ a, b }); return { token: 'app-token', user: { id: 1, name: 'A', phone: '0900000000', role: 'customer' }, etel_id: 'EG-1', sso_token: 'FULLKEY' }; } },
});
const run = (js, store) => new Function('localStorage', js)({ getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } });
(async () => {
  const session = await S.hubSignIn('0900000000', 'pw');
  t('the app asks for the key by name', sent[0].a === 'etelid_login' && sent[0].b.want_sso === 1, JSON.stringify(sent[0].b));
  t('and keeps it in the secure store', /FULLKEY/.test(kept.etel_hub_session || ''));

  let store = {}; run(S.sessionJs(session), store);
  t('the web page gets its app sign-in', store.etel_token === 'app-token' && /"role":"customer"/.test(store.etel_user));
  t('but never the Etel-ID key', !Object.values(store).some((v) => v.includes('FULLKEY')), Object.keys(store).join());
  store = { etel_sso: JSON.stringify({ token: 'OLDKEY', etel_id: 'EG-1' }) }; run(S.sessionJs(session), store);
  t('an old copy is removed', !('etel_sso' in store));
  const own = JSON.stringify({ token: 'AI', member: { id: 1 } });
  store = { etel_sso: own }; run(S.sessionJs(session), store);
  t('the ETEL AI app keeps its own sign-in', store.etel_sso === own);
  store = { etel_sso: own, etel_token: 'x' }; run(S.sessionJs(null), store);
  t('after sign-out everything goes, as before', Object.keys(store).length === 0);

  if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('noStoredKey: ' + pass + ' checks passed');
})();
