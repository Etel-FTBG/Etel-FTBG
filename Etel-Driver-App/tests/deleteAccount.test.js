// Run: node tests/deleteAccount.test.js (needs `npm ci`). The "Delete my account" row on the Account page (Google Play asks for one in the app).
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

(async () => {
  const shown = []; const sent = []; const opened = []; let fail = false;
  const D = load('src/account/deleteAccount.ts', {
    '../api/account': { requestAccountDeletion: async (who) => { if (fail) throw new Error('no net'); sent.push(who); } },
    '../legal/links': { DELETE_ACCOUNT_URL: 'https://ethelmarket.com/delivery/delete-account.html' },
  });
  const ask = D.askDeleteAccount || (() => {});
  const run = () => ask({ name: 'Test Person', phone: '0900000000', role: 'customer' }, { alert: (title, msg, buttons) => shown.push({ title, msg, buttons }), translate: (s) => s, openPage: (url, title) => opened.push([url, title]) });

  run();
  const q = shown[0] || { buttons: [] };
  t('it asks first', q.title === 'Delete my account?' && sent.length === 0);
  t('Cancel and Send request', q.buttons.length === 2 && q.buttons[0].style === 'cancel' && q.buttons[1].text === 'Send request' && q.buttons[1].style === 'destructive');
  await (q.buttons[1] && q.buttons[1].onPress());
  t('sends the request with name, phone and role', sent.length === 1 && sent[0].name === 'Test Person' && sent[0].phone === '0900000000' && sent[0].role === 'customer');
  t('says it was sent', shown[1] && shown[1].title === 'Request sent');

  fail = true; run();
  await (shown[2] && shown[2].buttons[1].onPress());
  const bad = shown[3] || { buttons: [] };
  t('a failed send says so and offers the deletion page', bad.title === 'Could not send' && bad.buttons.length === 2);
  if (bad.buttons[1]) bad.buttons[1].onPress();
  t('the deletion page opens inside the app', opened.length === 1 && /delete-account\.html$/.test(opened[0][0]));

  for (const x of shown) { for (const s of [x.title, x.msg, ...(x.buttons || []).map((b) => b.text)]) if (s) t('Amharic: ' + s.slice(0, 30), am(s) !== s); }
  t('Amharic: the row', am('Delete my account') !== 'Delete my account');
  const acc = rd('src/components/ProfileCard.tsx');
  t('the row is on the Account page', /title="Delete my account"/.test(acc) && /askDeleteAccount\(session/.test(acc));
  t('no link to the browser', !/Linking/.test(acc + rd('src/account/deleteAccount.ts')));

  if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('deleteAccount: ' + pass + ' checks passed');
})();
