// Run: node tests/nativeMoney.test.js (needs `npm ci`). The native Driver, step N4a: the Money tab.
// 1-6 the rules (moneyLogic.ts), 7 every money write is sent once (moneyActions.ts), 8 a new ride and the web page, 9 the rules of the project.
const fs = require('fs'); const path = require('path');
const { load, checker, root } = require('./helpers/loadTs');
const t = checker();
const read = (p) => { try { return fs.readFileSync(path.join(root, p), 'utf8'); } catch { return ''; } };
const err = (status, m) => Object.assign(new Error(m || 'x'), { status });
const H = load('src/driver/homeLogic.ts');
const F = load('src/calendar/dateFormat.ts', { './ethiopic': load('src/calendar/ethiopic.ts') });
const S = load('src/statement/statementLogic.ts', { '../calendar/dateFormat': F });
let M = {}; let mod = null;
try {
  M = load('src/driver/moneyLogic.ts', { './homeLogic': H, '../statement/statementLogic': S, '../hub/webGuard': load('src/hub/webGuard.ts') });
  mod = (boot) => load('src/driver/moneyActions.ts', { '../api/client': { boot }, './homeLogic': H, './moneyLogic': M });
  mod(async () => ({}));
} catch (e) { t.ok('src/driver/moneyLogic.ts and moneyActions.ts load', false, e.message.split('\n')[0]); t.end(); }

// 1. The week: all numbers of the server.
const day = (d, k, n) => ({ date: d, trips: n || 0, gross: 0, you_keep: k });
const week = { week_start: '2026-12-28', week_end: '2027-01-03', commission_rate: 0.05, prev_week: '2026-12-21', next_week: null, tips: 210, total_with_tips: 6480, online_hours: 38, per_hour: 170.5,
  totals: { trips: 52, rider_paid: 6400, promo: 200, gross: 6600, commission: 330, you_keep: 6270, cash_collected: 5000, etel_collected: 1400, km: 210 },
  days: [day('2026-12-28', 900, 8), day('2026-12-29', 1800, 12), day('2026-12-30', 0), day('2026-12-31', 1240, 9), day('2027-01-01', 0), day('2027-01-02', 0), day('2027-01-03', 0)], trips: [] };
const at = (s) => new Date(s).getTime();
t.ok('today is the day in Ethiopia, also when the phone has another time zone', M.todayYmd(at('2026-12-31T20:59:00Z')) === '2026-12-31' && M.todayYmd(at('2026-12-31T21:01:00Z')) === '2027-01-01');
const b = M.weekBars(week, '2026-12-31');
t.ok('seven bars, today marked, the best day is full', b.length === 7 && b.map((x) => (x.today ? 1 : 0)).join('') === '0001000' && b[1].part === 1 && b[0].part === 0.5 && b[2].part === 0);
t.ok('another week: no day is today', M.weekBars(week, '2027-01-09').every((x) => !x.today));
t.ok('a week with nothing: no bars, no error', M.weekBars({ ...week, days: week.days.map((d) => ({ ...d, you_keep: 0 })) }, '').every((x) => x.part === 0) && M.weekBars(null, '').length === 0);
t.ok('the numbers of today', M.dayOf(week, '2026-12-31').you_keep === 1240 && M.dayOf(week, '2026-12-31').trips === 9 && M.dayOf(week, '2027-01-09') === null);
t.ok('Etel share in birr = paid by riders + promo - what the driver keeps', M.etelShare(week.totals) === 330 && M.etelShare({ rider_paid: '100.10', promo: 0, you_keep: '95.10' }) === 5 && M.etelShare({}) === 0);
const words = M.weekText(week, 'gregorian', false, (x) => x);
t.ok('share the week: the numbers, and no percent', /6,480\.00/.test(words) && /52/.test(words) && /ETB 330\.00/.test(words) && !/%|commission/i.test(words), words);

// 2. An amount that the driver types.
t.ok('amounts', M.amountOf('250') === 250 && M.amountOf(' 1,250.50 ') === 1250.5 && M.amountOf('0.5') === 0.5);
t.ok('not an amount', ['', '0', '-5', 'abc', '1.2.3', '5.555', '1e5', '12a', null, undefined].every((x) => M.amountOf(x) === 0));

// 3. Cash out: the same checks as the web and the server.
t.ok('Telebirr number', ['0911223344', '911223344', '251911223344', '+251 911 22 33 44', '0711223344'].map((x) => M.accountOf('telebirr', x)).join() === '0911223344,0911223344,0911223344,0911223344,0711223344');
t.ok('not a Telebirr number', ['', '09112233', '0811223344', '09112233445'].every((x) => M.accountOf('telebirr', x) === ''));
t.ok('bank account: 6 to 20 digits', M.accountOf('cbe', '1000 1234 5678') === '100012345678' && M.accountOf('cbe', '12345') === '' && M.accountOf('abyssinia', '1'.repeat(21)) === '');
const out = (o) => M.cashOutProblem({ method: 'telebirr', amount: '200', account: '0911223344', name: 'Abel T', min: 100, available: 540, ...o });
t.ok('all good', out({}) === '' && out({ amount: '540' }) === '' && out({ method: 'cbe', account: '1000123456' }) === '');
t.ok('no amount', out({ amount: '' }) === 'Enter an amount.');
t.ok('under the smallest', out({ amount: '99' }) === 'The smallest cash-out is ETB {n}.');
t.ok('more than there is', out({ amount: '540.01' }) === 'That is more than you can cash out.');
t.ok('number and name', out({ account: '09' }) === 'Enter the Telebirr phone number, for example 0911223344.' && out({ method: 'cbe', account: '1' }) === 'Enter the bank account number (digits only).' && out({ name: ' A ' }) === 'Enter the name on the account.');
t.ok('Etel Pay needs only the amount', out({ method: 'etelpay', amount: '20', account: '', name: '' }) === '' && out({ method: 'etelpay', amount: '541', account: '', name: '' }) === 'That is more than you can cash out.');

t.ok('Etel Pay first, then the ways of the server (its list does not name Etel Pay)', M.payWays([{ key: 'telebirr', label: 'x' }, { key: 'cbe', label: 'y' }]).map((w) => w.key).join() === 'etelpay,telebirr,cbe' && M.payWays(undefined).length === 4);

// 4. Top up.
const up = (o) => M.topUpProblem({ way: 'etelpay', amount: '180', reference: 'TX1', photo: '', ...o });
t.ok('Etel Pay: amount and reference', up({}) === '' && up({ amount: '' }) === 'Type the amount first.' && up({ reference: ' ' }) === 'Type the Etel Pay reference.');
t.ok('bank: the photo is needed', up({ way: 'bank', reference: '' }) === 'Add the receipt photo.' && up({ way: 'bank', reference: '', photo: 'file:///a.jpg' }) === '');
t.ok('cash: only the amount', up({ way: 'cash', reference: '' }) === '');
t.ok('Chapa: ETB 10 to 50,000', up({ way: 'chapa', amount: '9', reference: '' }) === 'Type an amount from ETB 10 to ETB 50,000.' && up({ way: 'chapa', amount: '50001' }) !== '' && up({ way: 'chapa', amount: '10', reference: '' }) === '');
t.ok('only ways that the owner opened and that this app knows', M.openWays([{ key: 'cash' }, { key: 'x' }, { key: 'etelpay' }]).map((w) => w.key).join() === 'cash,etelpay' && M.openWays(null).length === 0);
t.ok('Pay ETB X now: rounded up, so the debt is gone', M.payAmount({ owed: 520.2 }) === 521 && M.payAmount({ owed: 520 }) === 520 && M.payAmount(null) === 0);

// 5. Coming back from Chapa: read from the address, only of ETEL's own pages. The web Driver page never opens there.
const D = 'https://ethelmarket.com/delivery/driver/index.html?chapa=';
t.ok('paid', M.chapaBack(D + 'completed&tx_ref=EDU-7-A') === 'paid' && M.chapaBack(D + 'already&tx_ref=EDU-7-A') === 'paid');
t.ok('not sure', M.chapaBack(D + 'pending&tx_ref=EDU-7-A') === 'unsure' && M.chapaBack('https://driver.etel.et/') === 'unsure');
t.ok('still paying: the checkout and the server page that asks Chapa', M.chapaBack('https://checkout.chapa.co/checkout/payment/abc') === '' && M.chapaBack('https://ethelmarket.com/delivery/api/chapa-return.php?tx_ref=EDU-7-A&kind=topup') === '' && M.chapaBack('about:blank') === '');
t.ok('another site can not say "paid"', M.chapaBack('https://evil.example/driver/index.html?chapa=completed') === '' && M.chapaBack('https://ethelmarket.com.evil.example/delivery/driver/index.html?chapa=completed') === '');
t.ok('only a page of Chapa opens', M.chapaPage('https://checkout.chapa.co/checkout/payment/abc') === true && M.chapaPage('https://evil.example/') === false && M.chapaPage('http://checkout.chapa.co/') === false && M.chapaPage(undefined) === false);

// 6. Fuel.
const fuel = (o) => M.fuelProblem({ liters: '9', cost: '1710', km: '', ...o });
t.ok('fuel', fuel({}) === '' && fuel({ km: '18240' }) === '' && fuel({ liters: '' }) === 'Write how many liters you bought.' && fuel({ cost: '0' }) === 'Write how much you paid.' && fuel({ km: 'abc' }) === 'Write the km with digits only.');

(async () => {
  // 7. Each write goes ONCE. No answer = ask what is true now, never send again.
  const run = async (fn, args, answers) => {
    const calls = []; const bodies = [];
    const A = mod(async (action, body) => { calls.push(action); bodies.push(body); let a = answers[action]; if (Array.isArray(a)) a = a.length > 1 ? a.shift() : a[0]; if (a instanceof Error) throw a; return a === undefined ? {} : a; });
    let value, error; try { value = await A[fn](...args); } catch (e) { error = e; }
    return { calls, bodies, value, error, n: (a) => calls.filter((x) => x === a).length };
  };
  const opt = (available, open, history) => ({ available, min: 100, ways: [], last: null, open: open || null, history: history || [] });
  let r = await run('cashOutOnce', [200, 540], { driver_cashout: { tx_ref: 'x', available_balance: 340 } });
  t.ok('to Etel Pay: sent', r.value === 'sent' && r.calls.join() === 'driver_cashout' && r.bodies[0].amount === 200);
  r = await run('cashOutOnce', [200, 540], { driver_cashout: err(0), driver_payout_options: opt(340) });
  t.ok('no answer, the money left the balance: say that it is on its way', r.value === 'held' && r.n('driver_cashout') === 1);
  r = await run('cashOutOnce', [200, 540], { driver_cashout: err(0), driver_payout_options: opt(540) });
  t.ok('no answer, the balance is the same: not sent', r.error && r.error.status === 0 && r.n('driver_cashout') === 1);
  r = await run('cashOutOnce', [200, 540], { driver_cashout: err(0), driver_payout_options: err(0) });
  t.ok('no answer at all: not known, sent once', r.value === 'unknown' && r.n('driver_cashout') === 1);
  r = await run('cashOutOnce', [200, 540], { driver_cashout: err(0), driver_payout_options: opt(600) });
  t.ok('no answer and new money came in between: not known', r.value === 'unknown');
  r = await run('cashOutOnce', [200, 540], { driver_cashout: err(202, 'do not try again yet') });
  t.ok('the server is not sure: its own words', r.error.message === 'do not try again yet' && r.calls.length === 1);
  r = await run('cashOutOnce', [200, 540], { driver_cashout: err(502, 'Cashout to Etel Pay failed: x'), driver_payout_options: opt(540) });
  t.ok('Etel Pay said no and the money is back: the words of the server', /failed/.test(r.error.message));

  const ask = { method: 'telebirr', amount: 200, account: '0911223344', name: 'Abel T' };
  r = await run('requestOnce', [ask], { driver_payout_request: { id: 5 } });
  t.ok('request: the fields of the server', r.calls.length === 1 && JSON.stringify(r.bodies[0]) === JSON.stringify({ amount: 200, method: 'telebirr', account_number: '0911223344', account_name: 'Abel T' }));
  r = await run('requestOnce', [ask], { driver_payout_request: err(0), driver_payout_options: opt(340, { id: 5, amount: '200.00', method: 'telebirr' }) });
  t.ok('request: no answer, but it is there', !r.error && r.n('driver_payout_request') === 1);
  r = await run('requestOnce', [ask], { driver_payout_request: err(0), driver_payout_options: opt(540) });
  t.ok('request: no answer and not there: not sent again', r.error && r.n('driver_payout_request') === 1);
  r = await run('requestOnce', [ask], { driver_payout_request: err(409, 'You already have a cash-out waiting.') });
  t.ok('request: one is open already: the words of the server', r.error.status === 409 && r.calls.length === 1);
  r = await run('cancelRequestOnce', [5], { driver_payout_cancel: err(0), driver_payout_options: opt(540, null, [{ id: 5, status: 'cancelled' }]) });
  t.ok('cancel: no answer, but it is cancelled', !r.error && r.n('driver_payout_cancel') === 1);
  r = await run('cancelRequestOnce', [5], { driver_payout_cancel: err(0), driver_payout_options: opt(340, null, [{ id: 5, status: 'paid' }]) });
  t.ok('cancel: no answer and the office paid it: not "cancelled"', !!r.error);
  r = await run('cancelRequestOnce', [5], { driver_payout_cancel: err(0), driver_payout_options: opt(340, { id: 5, amount: 200 }) });
  t.ok('cancel: no answer and still open', r.error && r.n('driver_payout_cancel') === 1);

  const old = [{ id: 1, amount: '180.00', source: 'cash_agent', status: 'approved' }];
  const now = (o) => ({ topups: [{ id: 2, amount: '180.00', source: 'cash_agent', status: 'pending', ...o }, ...old] });
  r = await run('topUpOnce', [{ way: 'cash', amount: 180, note: 'n' }, 1], {});
  t.ok('cash top-up', r.calls.join() === 'driver_topup_cash_request' && r.bodies[0].amount === 180 && r.bodies[0].note === 'n');
  r = await run('topUpOnce', [{ way: 'etelpay', amount: 180, reference: 'TX1', photo: 'u' }, 1], {});
  t.ok('Etel Pay top-up', r.calls.join() === 'driver_topup_etel_money' && r.bodies[0].tx_ref === 'TX1' && r.bodies[0].receipt_image_url === 'u');
  r = await run('topUpOnce', [{ way: 'bank', amount: 180, photo: 'u' }, 1], {});
  t.ok('bank top-up', r.calls.join() === 'driver_submit_manual_topup' && r.bodies[0].receipt_image_url === 'u');
  r = await run('topUpOnce', [{ way: 'cash', amount: 180 }, 1], { driver_topup_cash_request: err(0), driver_get_topup_history: now() });
  t.ok('no answer, but the request is there', !r.error && r.n('driver_topup_cash_request') === 1);
  r = await run('topUpOnce', [{ way: 'cash', amount: 180 }, 1], { driver_topup_cash_request: err(0), driver_get_topup_history: { topups: old } });
  t.ok('no answer: an OLD request of the same amount does not count', r.error && r.n('driver_topup_cash_request') === 1);
  r = await run('topUpOnce', [{ way: 'cash', amount: 180 }, 1], { driver_topup_cash_request: err(0), driver_get_topup_history: now({ source: 'manual_receipt' }) });
  t.ok('no answer: a request of another way does not count', !!r.error);
  r = await run('topUpOnce', [{ way: 'cash', amount: 180 }, null], { driver_topup_cash_request: err(0), driver_get_topup_history: now() });
  t.ok('no answer and the list before is not known: no guess', !!r.error);
  r = await run('chapaPaid', ['EDU-7-A'], { driver_get_topup_history: { topups: [{ id: 3, tx_ref: 'EDU-7-A', status: 'approved' }] } });
  t.ok('Chapa: the server has the money', r.value === true);
  r = await run('chapaPaid', ['EDU-7-A'], { driver_get_topup_history: { topups: old } });
  t.ok('Chapa: not yet', r.value === false);

  r = await run('addFuelOnce', [{ liters: 9, cost: 1710, km: 18240 }, 4], {});
  t.ok('fuel: the fields of the server', r.calls.join() === 'driver_add_fuel_log' && r.bodies[0].liters === 9 && r.bodies[0].cost_etb === 1710 && r.bodies[0].odometer_km === 18240);
  r = await run('addFuelOnce', [{ liters: 9, cost: 1710, km: null }, 4], { driver_add_fuel_log: err(0), driver_list_fuel_logs: { logs: [{ id: 5, liters: '9.00', cost_etb: '1710.00' }] } });
  t.ok('fuel: no answer, but it is saved', !r.error && r.n('driver_add_fuel_log') === 1);
  r = await run('addFuelOnce', [{ liters: 9, cost: 1710, km: null }, 5], { driver_add_fuel_log: err(0), driver_list_fuel_logs: { logs: [{ id: 5, liters: '9.00', cost_etb: '1710.00' }] } });
  t.ok('fuel: no answer and not saved', r.error && r.n('driver_add_fuel_log') === 1);
  r = await run('removeFuelOnce', [5], { driver_delete_fuel_log: err(0), driver_list_fuel_logs: { logs: [] } });
  t.ok('fuel removed: no answer, but it is gone', !r.error && r.n('driver_delete_fuel_log') === 1);
  r = await run('removeFuelOnce', [5], { driver_delete_fuel_log: err(0), driver_list_fuel_logs: { logs: [{ id: 5 }] } });
  t.ok('fuel: no answer and still there', !!r.error);

  // 8. Money is native now, and the web Driver page does not open for it.
  t.ok('the Money tab is native', H.TABS.find((x) => x.key === 'money').page === null && H.TABS.find((x) => x.key === 'home').page === null && H.TABS.find((x) => x.key === 'offers').page === 'pull');
  t.ok('"Details" and "Pay now" open the native pages', H.moneyPage('money') === 'week' && H.moneyPage('topup') === 'topup' && H.moneyPage('pull') === null);
  const home = read('src/screens/DriverHomeScreen.tsx');
  t.ok('a new ride waits only while money is being sent or a payment is open', /useRideFlow\(home, shown, [^)]*paying/.test(home));
  t.ok('Money stays below a new ride, so what was typed is still there', /display: 'none'/.test(read('src/driver/MoneyPage.tsx') + home));

  // 9. The rules of the project.
  const files = fs.readdirSync(path.join(root, 'src/driver')).filter((f) => /^(Money|CashOut|TopUp|Statement|Fuel|Tips|Chapa|useMoney|money)/.test(f));
  const all = files.map((f) => read('src/driver/' + f)).join('\n');
  t.ok('no percent and no rate on any money page', files.length >= 6 && !/commission|_rate\b(?!al)|percent\(/i.test(all.replace(/using_real_rate/g, '')));
  t.ok('small text of the server is not cut: nothing under 13', !(all.match(/fontSize: (\d+)/g) || []).some((x) => Number(x.slice(10)) < 13));
  const api = read('src/api/client.ts'); const safe = api.slice(api.indexOf('RETRY_SAFE_ACTIONS'), api.indexOf('export class ApiError'));
  t.ok('no money write is on the list of calls that are tried again', !/driver_cashout|payout_request|payout_cancel|topup_etel_money|manual_topup|cash_request|chapa_init|fuel_log'|delete_fuel/.test(safe));
  t.ok('the money pages are tried again when they only read', ['driver_get_statement', 'driver_payout_options', 'driver_topup_ways', 'driver_get_tips', 'driver_list_fuel_logs', 'driver_get_fuel_summary'].every((a) => safe.includes("'" + a + "'")));
  const writes = /'driver_(cashout|payout_request|payout_cancel|topup_etel_money|submit_manual_topup|topup_cash_request|topup_chapa_init|add_fuel_log|delete_fuel_log)'/;
  t.ok('money writes live only in moneyActions.ts', files.filter((f) => writes.test(read('src/driver/' + f))).join() === 'moneyActions.ts');
  t.ok('each cash-out and top-up asks first', /Alert\.alert\(/.test(read('src/driver/useMoney.ts')) && ['CashOut', 'TopUp', 'Fuel'].every((f) => /\bask\('[A-Z]/.test(read('src/driver/' + f + '.tsx'))));
  t.end();
})();
