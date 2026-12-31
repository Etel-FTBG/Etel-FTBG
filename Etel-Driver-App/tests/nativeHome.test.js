// Run: node tests/nativeHome.test.js (needs `npm ci`). The rules of the native Driver Home (N2): who may open it, the state after a restart, words, tabs, map.
const fs = require('fs'); const path = require('path');
const { load, checker, root } = require('./helpers/loadTs');
const t = checker();
const read = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8'); } catch { return ''; } };
const need = (f) => { try { return load(f); } catch (e) { t.ok('loads ' + f, false, e.message); return new Proxy({}, { get: () => () => undefined }); } };
const G = need('src/hub/driverGate.ts');
const H = need('src/driver/homeLogic.ts');

// 1. Who may open it. APK 21 has no map key, so it stays with the web Driver whatever number the owner typed.
const on = { on: true, min_version_code: 21 };
const opens = (o) => G.nativeDriverOpens && G.nativeDriverOpens({ code: 22, sw: on, role: 'driver', mapBlocked: false, ...o });
t.ok('new APK and switch on: native', opens({}) === true);
t.ok('new APK and switch off: web', opens({ sw: { on: false, min_version_code: 21 } }) === false);
t.ok('old APK and switch on: web', opens({ code: 15 }) === false);
t.ok('old APK and switch off: web', opens({ code: 15, sw: { on: false, min_version_code: 21 } }) === false);
t.ok('APK 21 (no map key) and the number 21 typed: web', opens({ code: 21 }) === false);
t.ok('the owner types a higher number: that number counts', opens({ sw: { on: true, min_version_code: 30 } }) === false && opens({ code: 30, sw: { on: true, min_version_code: 30 } }) === true);
t.ok('no number typed, no answer from an older server: web', opens({ sw: { on: true, min_version_code: 0 } }) === false && opens({ sw: undefined }) === false);
t.ok('an account that does not drive: web', opens({ role: 'customer' }) === false && opens({ role: 'admin' }) === false && opens({ role: undefined }) === false && opens({ role: 'courier' }) === true);
t.ok('the map stopped the app twice on this APK: web', opens({ mapBlocked: true }) === false);
t.ok('App GPS keeps its own number (21): the test week goes on', G.switchAllows(21, on) === true);

// 2. The map guard: a try is saved before the map opens and cleared when it is ready.
t.ok('first try', H.mapTries(null, 22) === 0 && H.mapTryText(22, 1) === '22:1' && H.mapTries('22:1', 22) === 1);
t.ok('two tries in a row without a map: blocked', H.mapBlocked('22:2', 22) === true && H.mapBlocked('22:1', 22) === false);
t.ok('a new APK starts again', H.mapBlocked('22:2', 23) === false);
t.ok('a broken note does not block', H.mapBlocked('x', 22) === false && H.mapBlocked('', 22) === false);

// 3. The state: always from the server's answer.
t.ok('offline, online, trip', H.homeState({ online: '0' }, null) === 'offline' && H.homeState({ online: 1 }, null) === 'online' && H.homeState({ online: 1 }, { id: 5, status: 'in_progress' }) === 'trip');
t.ok('going to the pickup and waiting for the cash is a trip too', H.homeState({ online: 1 }, { id: 5, status: 'accepted' }) === 'trip' && H.homeState({ online: 1 }, { id: 5, status: 'arrived' }) === 'trip');
t.ok('nothing known yet', H.homeState(null, null) === 'loading');
t.ok('after a restart: trip opens the trip, online opens Home, offline stays', H.resumeTo('trip') === 'trip' && H.resumeTo('online') === 'home' && H.resumeTo('offline') === null && H.resumeTo('loading') === null);

// 4. A write whose answer did not come: ask the state, never send again.
t.ok('no answer: ask', H.noAnswer({ status: 0 }) === true && H.noAnswer({ status: 502 }) === true);
t.ok('the server said no: show its words', H.noAnswer({ status: 403 }) === false && H.noAnswer(new Error('x')) === false);

// 5. Words and numbers.
t.ok('money', H.birr(1240.4) === '1,240' && H.birr('305.00') === '305' && H.birr(null) === '0');
t.ok('hours', H.hoursText(5.17, 'h') === '5 h 10' && H.hoursText(0.05, 'h') === '0 h 03' && H.hoursText(0, 'h') === '-' && H.hoursText(undefined, 'h') === '-');
t.ok('hours never show 60 minutes', H.hoursText(1.999, 'h') === '2 h 00');
t.ok('rating', H.ratingText('4.80') === '4.8' && H.ratingText(0) === '-' && H.ratingText(null) === '-');
const d = (owed, limit, blocked) => H.debtView({ owed, limit, blocked });
t.ok('debt: under the limit', d(180, 500, false).part === 0.36 && d(180, 500, false).level === 'ok' && d(180, 500, false).pay === true);
t.ok('debt: from 80%', d(400, 500, false).level === 'warn');
t.ok('debt: paused comes from the server only', d(520, 500, true).level === 'blocked' && d(520, 500, false).level === 'warn' && d(520, 500, true).part === 1);
t.ok('debt: nothing owed has no Pay now, no limit shows nothing', d(0, 500, false).pay === false && d(100, 0, false) === null && H.debtView(null) === null);

// 6. Busy areas.
const areas = [{ area: 'Piassa', level: 'high', requests: 4 }, { area: 'Piassa', level: 'high', requests: 3 }, { area: 'Tabor', level: 'med', requests: 2 }, { area: 'Misrak', level: 'low', requests: 1 }];
t.ok('two names at most, none twice, quiet ones left out', H.busyNames(areas) === 'Piassa, Tabor');
t.ok('an older server sends no names: no chip', H.busyNames([{ level: 'high', requests: 4 }]) === '' && H.busyNames(null) === '');

// 7. The hexagons are the cells of the server (same numbers as delivery/js/driver-demand.js).
const web = read('../delivery/js/driver-demand.js');
const src = web.slice(web.indexOf('var HEX_LAT0'), web.indexOf('/* heat 0..1 -> gold')) + web.slice(web.indexOf('var GOLD_LO'), web.indexOf('function surgePill'));
const W = new Function(src + ';return{hexCorners:hexCorners,goldFor:goldFor};')();
const near = (a, b) => a && a.length === 6 && a.every((c, i) => Math.abs(c.latitude - b[i].lat) < 1e-9 && Math.abs(c.longitude - b[i].lng) < 1e-9);
t.ok('same corners as the web map', near(H.hexCorners(2, -1, 700), W.hexCorners(2, -1, 700)));
t.ok('same gold as the web map', [0, 0.4, 1].every((h) => H.heatGold(h, 1) === 'rgba(' + [1, 3, 5].map((i) => parseInt(W.goldFor(h).slice(i, i + 2), 16)).join(',') + ',1)'));

// 8. Tabs that are not native yet open the same page of the web Driver.
t.ok('five tabs', H.TABS && H.TABS.map((x) => x.key).join() === 'home,offers,money,chats,profile');
t.ok('each tab has its web page', ['profile:profile'].every((x) => { const [k, w] = x.split(':'); return H.TABS && H.TABS.find((y) => y.key === k).page === w; }));
const ran = (page, win) => { const calls = []; const w = win(calls); const js = H.pageScript(page); if (js) new Function('window', 'document', 'setTimeout', js)(w, { querySelector: () => ({ click: () => calls.push('click') }), getElementById: () => ({}) }, (f) => { if (calls.n = (calls.n || 0) + 1, calls.n < 5) { w.switchPage = (p) => calls.push(p); f(); } }); return calls; };
t.ok('waits for the page, then opens the tab once', ran('money', () => ({})).join() === 'money');
t.ok('Pay now opens the top up', ran('topup', (c) => ({ switchPage: (p) => c.push(p), openEtelMoneyTopup: () => c.push('topup') })).join() === 'money,topup');
t.ok('an unknown page runs nothing', H.pageScript('x\');alert(1)//') === '' && H.pageScript(undefined) === '');

// 9. New requests: ring once for each.
t.ok('ring only for a request not seen yet', H.newRides([{ id: 7 }, { id: '8' }], new Set([7])).join() === '8' && H.newRides([], new Set()).length === 0);

// 10. Rules of the project.
const files = fs.existsSync(path.join(root, 'src/driver')) ? fs.readdirSync(path.join(root, 'src/driver')) : [];
const all = files.map((f) => read('src/driver/' + f)).join('\n') + read('src/screens/DriverHomeScreen.tsx');
t.ok('no fee percent on any screen', files.length > 0 && !/commission|platform_fee/i.test(all));
t.ok('nothing under 13', !(all.match(/fontSize: (\d+)/g) || []).some((x) => Number(x.slice(10)) < 13));
t.ok('no module that is not in the APK', !/react-native-svg|reanimated|gesture-handler|expo-av|expo-audio/.test(all));
t.ok('files under 30 KB', files.every((f) => read('src/driver/' + f).length < 30000));
const am = read('src/i18n/am_driver.ts');
const said = new Set(); for (const m of all.matchAll(/(?:t\(|>|label: |title=|title: |label=|accessibilityLabel=|Alert\.alert\(|, |Error\(|text: )'([A-Z][^'\n]{2,})'/g)) said.add(m[1]);
for (const m of all.matchAll(/<Text[^>]*>([A-Z][^<{]+)<\/Text>/g)) said.add(m[1]);
const dict = am + read('src/i18n/am_money.ts') + read('src/i18n/am_offers.ts') + read('src/i18n/am_app.ts') + read('src/i18n/am.ts');
const miss = [...said].filter((s) => s !== 'DriverHome' && s !== 'SOS' && !dict.includes("'" + s + "'") && !dict.includes('"' + s + '"'));
t.ok('every word has an Amharic draft', said.size > 20 && miss.length === 0, miss.join(' | '));
t.end();
