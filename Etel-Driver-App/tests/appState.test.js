// Run: node tests/appState.test.js (needs `npm ci`). What the app tells the office about this phone (N5).
const fs = require('fs'); const path = require('path'); const { load, checker } = require('./helpers/loadTs');
const t = checker(); const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
(async () => {
  const S = load('src/driver/stateReport.ts');
  let clock = 1000000; const sent = []; let down = false; let who = 'driver';
  const r = S.createStateReport({
    now: () => clock, role: async () => who,
    post: async (a, b) => { if (down) throw new Error('no internet'); sent.push([a, b]); },
    read: async () => ({ apk: 22, code_date: '2026-12-31', alerts: true, waiting: 3, pos_age_s: 12 }),
  });
  await r.tell('native');
  t.ok('the first look at the Driver is told at once', sent.length === 1 && sent[0][0] === 'driver_app_state' && sent[0][1].screen === 'native' && sent[0][1].apk === 22 && sent[0][1].waiting === 3 && sent[0][1].pos_age_s === 12, JSON.stringify(sent));
  clock += 60000; await r.tell(); await r.tell('native');
  t.ok('not again within 5 minutes', sent.length === 1, sent.length);
  clock += 5 * 60000; await r.tell();
  t.ok('after 5 minutes again, without a screen (GPS task)', sent.length === 2 && !('screen' in sent[1][1]));
  clock += 1000; await r.tell('web');
  t.ok('the other Driver is told at once', sent.length === 3 && sent[2][1].screen === 'web');
  down = true; clock += 6 * 60000; let threw = false; await r.tell().catch(() => { threw = true; });
  down = false; clock += 61000; await r.tell();
  t.ok('no internet: quiet, and tried again after a minute', !threw && sent.length === 4, sent.length);
  who = 'customer'; clock += 6 * 60000; await r.tell('web');
  t.ok('an account that does not drive tells nothing', sent.length === 4);
  const task = read('src/location/backgroundLocationTask.ts'); const home = read('src/screens/DriverHomeScreen.tsx'); const web = read('src/screens/WebAppScreen.tsx');
  t.ok('the GPS task tells, without holding up the points', /\n\s*onPoints\(\);/.test(task) && /setOnPoints\(\(\) => \{\s*phoneState\.tell\(\)\.catch/.test(read('src/driver/phoneState.ts')));
  t.ok('the native Driver and the web Driver tell which one is used', /phoneState\.tell\('native'\)/.test(home) && /phoneState\.tell\('web'\)/.test(web));
  const rep = read('src/driver/phoneState.ts');
  t.ok('no position, name or number is sent', !/latitude|longitude|\blat\b|\blng\b|phone_number|\.name\b/.test(rep + read('src/driver/stateReport.ts')));
  t.end();
})();
