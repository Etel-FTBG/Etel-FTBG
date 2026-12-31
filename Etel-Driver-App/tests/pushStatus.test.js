// Run: node tests/pushStatus.test.js (needs `npm ci`). The home card says "alerts on" only when the server really has this phone's alert address.
const { load, checker } = require('./helpers/loadTs');
const t = checker();
const S = load('src/notifications/pushStatus.ts');
const fs = require('fs'); const path = require('path'); const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
t.ok('nothing is promised before we know', S.alertWords(true, 'unknown') === '');
t.ok('no alert address: not "alerts on"', S.alertWords(true, 'failed') === 'alerts not ready');
t.ok('address saved: "alerts on"', S.alertWords(true, 'ready') === 'alerts on');
t.ok('bell off: always "alerts off"', ['unknown', 'ready', 'failed'].every((s) => S.alertWords(false, s) === 'alerts off'));
const seen = []; const stop = S.subscribePushStatus((s) => seen.push(s));
S.setPushStatus('failed'); S.setPushStatus('failed'); S.setPushStatus('ready'); stop(); S.setPushStatus('unknown');
t.ok('the card hears each change once', seen.join() === 'failed,ready', seen.join());
const card = read('src/components/CompaniesCard.tsx'); const reg = read('src/notifications/registerPush.ts');
t.ok('the home card uses these words', /alertWords\(alerts, push\)/.test(card) && !/alerts \? 'alerts on'/.test(card));
t.ok('"ready" is set only after the server saved the address', reg.indexOf("setPushStatus('ready')") > reg.indexOf('await savePushToken') && reg.split("setPushStatus('ready')").length === 2);
t.ok('Amharic draft', /'alerts not ready': '[\u1200-\u137f]/.test(read('src/i18n/am_app.ts')));
t.end();
