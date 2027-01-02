// Screen test of the cards (prices, confirm, trip, order, cancel, "happening now"). Run by hand:
//   node EtelAi/tests/ui_cards.js [folder for screenshots]
// The server answers are pretend. Nothing real is called. Names and prices are samples.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const measure = require('./ui_measure.js');
const root = path.resolve(__dirname, '../..');
const shots = process.argv[2] || '';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
let fails = 0;
const check = (name, ok, detail) => { if (!ok) { fails++; console.log('  FAIL  ' + name + (detail !== undefined ? '  -> ' + JSON.stringify(detail).slice(0, 300) : '')); } };
async function screen(page, where) {
  await page.waitForTimeout(150);
  const m = await page.evaluate(measure);
  check(where + ': nothing wider than the screen', m.wide <= 0, m.wide);
  check(where + ': no text under 13px', !m.small.length, m.small);
  check(where + ': contrast 4.5 or more', !m.low.length, m.low);
  check(where + ': controls 44px or more', !m.touch.length, m.touch);
  check(where + ': no emoji', !m.emoji.length, m.emoji);
  check(where + ': nothing on top of something else or cut', !m.over.length, m.over);
}

const member = { first_name: 'Sample', full_name: 'Sample Person', companies: [], is_admin: false };
const dest = 'A sample hotel with a very long name beside the lake in Hawassa';
const cards = {
  ride_options: { id: 'a', type: 'ride_options', destination: dest, distance_km: 3.2, options: [
    { vehicle_type: 'bajaj', fare: 85, available: true, eta_min: 2, seats: 3 }, { vehicle_type: 'qute', fare: 110, available: true, eta_min: 4, seats: 4 },
    { vehicle_type: 'car', fare: 1160.5, available: false, seats: 4 }] },
  ride: { id: 'b', type: 'ride', can_confirm: true, vehicle_type: 'bajaj', fare: 85, destination: dest, distance_km: 3.2, hold_seconds: 240, payment_method: 'cash' },
  order: { id: 'c', type: 'order', can_confirm: true, shop: 'Sample Kitchen', items: [{ item_id: 1, name: 'Shiro with a long name that wraps onto another line', quantity: 2, total: 240 }], delivery_fee: 45, service_charge: 10, total: 295, payment_method: 'cash' },
  cancel: { id: 'd', type: 'cancel', can_confirm: true, destination: dest, status: 'in_progress', fare: 85 },
  trip: { type: 'trip', trip: { id: 41, status: 'accepted', destination: dest, vehicle_type: 'bajaj', fare: 85, pin: '4821', driver: { name: 'Sample Driver', phone: '+251900000000', rating: 4.8, plate: '3-B 45218', color: 'Blue', make: '' } } },
  order_status: { type: 'order_status', order: { code: 'ETD-SAMPLE', status: 'pending', total: 295, live: true } },
  help: { id: 'h', type: 'help', can_confirm: true, about: 'delivery', category: 'order', subject: 'Wrong food came', body: 'I ordered 2 shiro and a coffee. I got something else, and the courier had already left when I opened it.' },
  products: { type: 'products', products: [{ name: 'Black leather shoe with a very long name that wraps', name_am: '', slug: 'x', price: 1850, stock: 3, shop: 'Sample Shop', city: 'Hawassa' }] },
  market_orders: { type: 'market_orders', orders: [{ code: 'EG-SAMPLE', status: 'out_for_delivery', total: 900, date: '2027-01-01', items: [{ name: 'School bag', quantity: 1 }] }, { code: 'EG-SAMPLE2', status: 'delivered', total: 250, date: '2026-12-20', items: [{ name: 'Lamp', quantity: 2 }] }] },
  fuel_place: { type: 'fuel_place', choices: [], places: [{ plate: '3-B-45218', station: 'Sample Station', queue_type: 'normal', position: 14, ahead: 13, wait_minutes: 40, fuel: 'may_run_out', station_open: true }] },
  balance: { type: 'balance', balance_etb: 1250, balance_usd: 12.5, status: 'active' },
  idcard: { type: 'idcard', name: 'Sample Person With A Long Name', etel_id: 'EG-2026-00001', roles: ['Sample Company One', 'Sample Company Two'] },
  fuel_cars: { type: 'fuel_cars', cars: [{ plate: '3-B-45218', nickname: 'My bajaj', can_fuel_now: false, next_date: '2027-01-05', queue: null }, { plate: '2-A-11111', nickname: '', can_fuel_now: true, queue: { position: null, queue_type: 'vip', station: 'Sample Station', station_open: false, fuel: 'none' } }] }
};

(async () => {
  const server = http.createServer((req, res) => {
    const file = path.join(root, decodeURIComponent(req.url.split('?')[0]));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();

  for (const width of [360, 390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = `${width} ${theme} ${lang}`, key = `${width}-${theme}-${lang}`;
    const page = await browser.newPage({ viewport: { width, height: width > 1000 ? 900 : 780 }, serviceWorkers: 'block', geolocation: { latitude: 7.06, longitude: 38.47 }, permissions: ['geolocation'] });
    const errors = [], pressed = [], mine = [], uses = { ride: true, delivery: true, gebeya: true, madeya: true, id: true, pay: false };
    let next = 'ride_options', confirmAnswer = null;
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(([l, c]) => { localStorage.setItem('etel_lang', l); localStorage.setItem('etelai_theme', c); }, [lang, theme]);
    await page.route(u => !u.href.startsWith(base), r => r.abort());
    await page.route('**/EtelGroup/js/**', r => r.abort());
    await page.route('**/EtelAi/api/**', async r => {
      const url = r.request().url(), body = r.request().postData() ? JSON.parse(r.request().postData()) : null;
      const ok = data => r.fulfill({ json: { ok: true, data } });
      if (url.includes('auth.php')) return ok({ signed_in: true, csrf: 'CHECK', member });
      if (url.includes('me.php')) {
        mine.push(body);
        if (body.action === 'get') return ok({ uses: { ...uses }, keep_days: 90, facts: [{ key: 'k1', text: 'Home is near a very long place name in Tabor, Hawassa, behind the big school', day: '2026-12-12' }, { key: 'k2', text: 'No meat on Wednesday', day: '2026-12-16' }] });
        if (body.action === 'use') { uses[body.name] = body.on; return ok({ uses: { ...uses } }); }
        return ok({ deleted: true });
      }
      if (url.includes('card.php')) {
        pressed.push(body);
        if (body.action === 'now') return ok({ trip: cards.trip.trip, order: cards.order_status.order });
        if (body.action === 'choose') return ok({ card: cards.ride });
        if (body.action === 'cancel') return ok({ card: cards.cancel });
        if (body.action === 'dismiss') return ok({ state: 'gone' });
        if (body.action === 'trip') return ok({ trip: cards.trip.trip });
        if (body.action === 'confirm') {
          await new Promise(x => setTimeout(x, 300));
          return confirmAnswer === 'no' ? r.fulfill({ status: 409, json: { ok: false, error: 'Sample Kitchen is closed now.' } }) : ok(confirmAnswer);
        }
      }
      if (url.includes('chat.php') && body) return ok({ reply: 'Please look at the card.', cards: [cards[next]], conversation_id: 1 });
      return ok({ conversations: [] });
    });
    await page.goto(base + '/EtelAi/index.html');
    await page.waitForSelector('.home .now', { state: width < 1000 ? 'visible' : 'attached' });
    await page.waitForSelector('.bar #etel-lang-btn:not(.fl)');
    await screen(page, tag + ' home with now');
    if (shots) await page.screenshot({ path: `${shots}/${key}-now.png` });

    const show = async (name) => {
      next = name;
      await page.fill('#msg', 'price of a ride');
      await page.click('#send');
      await page.waitForSelector('#thread .card');
      await page.evaluate(() => { const t = document.getElementById('thread'); const c = [...t.querySelectorAll('.card')].pop(); c.scrollIntoView({ block: 'start' }); });
      await screen(page, tag + ' ' + name);
      if (shots) await page.screenshot({ path: `${shots}/${key}-${name}.png` });
    };
    const fresh = async () => { if (width < 1000) { await page.click('#menu'); await page.locator('.sheet .item').first().click(); } else await page.locator('.side .btn.gold').click(); };

    await show('ride_options');
    check(tag + ': a vehicle with no driver cannot be picked', await page.isDisabled('[data-vehicle=car]'));
    await page.click('[data-vehicle=bajaj]');
    await page.waitForSelector('.card.must');
    check(tag + ': picking a vehicle only asks for a card', pressed.some(b => b.action === 'choose') && !pressed.some(b => b.action === 'confirm'));
    await screen(page, tag + ' ride after choosing');
    check(tag + ': the price hold counts down', /\d:\d\d/.test(await page.innerText('.card.must .tag')));
    confirmAnswer = { state: 'done', trip: cards.trip.trip };
    await page.locator('.card.must .confirm').dblclick();
    await page.waitForSelector('.card.trip');
    check(tag + ': two fast clicks send one confirm', pressed.filter(b => b.action === 'confirm').length === 1, pressed.filter(b => b.action === 'confirm').length);
    await screen(page, tag + ' trip after confirm');
    check(tag + ': trip has PIN, Open the trip and SOS', (await page.innerText('.card.trip')).includes('4821')
      && await page.locator('.card.trip a[href="/delivery/ride/"]').count() === 1 && await page.locator('.card.trip a.danger[href="/delivery/ride/?sos=1"]').count() === 1);

    await fresh();
    await show('order');
    check(tag + ': the order card shows the total on the gold button', (await page.innerText('.card .confirm')).includes('295'));
    confirmAnswer = 'no';
    await page.click('.card .confirm');
    await page.waitForSelector('.card-error');
    await screen(page, tag + ' refusal on the card');
    check(tag + ': a refused card cannot be pressed again', await page.isDisabled('.card .confirm'));

    await fresh();
    await show('ride');
    confirmAnswer = { changed: true, card: { ...cards.ride, id: 'e', fare: 99 } };
    await page.click('.card .confirm');
    await page.waitForFunction(() => document.querySelector('.card .confirm').textContent.includes('99'));
    check(tag + ': a changed price is shown again and not booked', await page.locator('.card.trip').count() === 0);
    await screen(page, tag + ' changed price');
    await page.locator('.card .confirm + .btn').click();
    await page.waitForSelector('.card.closed');
    check(tag + ': "Not now" closes it', pressed.some(b => b.action === 'dismiss'));

    await fresh();
    await show('cancel');
    confirmAnswer = { state: 'done', cancelled: true, message: '' };
    await page.click('.card .confirm');
    await page.waitForFunction(() => !document.querySelector('#thread .card.must'));
    await screen(page, tag + ' cancelled');

    await fresh();
    await show('order_status');
    await fresh();
    await show('trip');
    await page.locator('.card.trip .two .btn:not(.danger)').last().click();
    await page.waitForSelector('.card.must');
    check(tag + ': "Cancel ride" only asks', pressed.filter(b => b.action === 'cancel').length === 1);
    for (const name of ['products', 'market_orders', 'fuel_place', 'fuel_cars', 'balance', 'idcard']) { await fresh(); await show(name); }

    await fresh();
    if (width < 1000) { await page.click('#menu'); await page.click('.sheet .item:has(use[href$="#i-shield"])'); }
    else await page.click('.side .item:has(use[href$="#i-shield"])');
    await page.waitForSelector('.privacy .switch');
    await screen(page, tag + ' privacy');
    if (shots) await page.screenshot({ path: `${shots}/${key}-privacy.png` });
    check(tag + ': ETEL Pay starts off', await page.getAttribute('[data-use=pay]', 'aria-checked') === 'false' && await page.getAttribute('[data-use=ride]', 'aria-checked') === 'true');
    await page.click('[data-use=pay]');
    await page.waitForSelector('[data-use=pay][aria-checked=true]');
    check(tag + ': the switch is saved', mine.some(b => b.action === 'use' && b.name === 'pay' && b.on === true));
    await page.locator('.forget').first().click();
    await page.waitForFunction(() => document.querySelectorAll('.forget').length === 1);
    check(tag + ': one fact deleted', mine.some(b => b.action === 'forget' && b.key === 'k1'));
    await page.click('.del-all');
    await screen(page, tag + ' delete question');
    check(tag + ': delete all asks first', !mine.some(b => b.action === 'delete_all'));
    await page.click('.ask .btn.danger');
    await page.waitForSelector('.privacy', { state: 'detached' });
    check(tag + ': then deletes', mine.some(b => b.action === 'delete_all'));
    await fresh();
    await show('help');
    check(tag + ': the help text is there to read and change', await page.inputValue('.help-text') === cards.help.body);
    await page.fill('.help-text', 'My own words.');
    check(tag + ': changing the text sends nothing', !pressed.some(b => b.action === 'confirm' && b.id === 'h'));
    confirmAnswer = { state: 'done', ref: 'ET-000007' };
    await page.locator('.card.must .confirm').dblclick();
    await page.waitForFunction(() => document.getElementById('thread').textContent.includes('ET-000007'));
    const sent = pressed.filter(b => b.action === 'confirm' && b.id === 'h');
    check(tag + ': one send, with the changed words', sent.length === 1 && sent[0].body === 'My own words.' && sent[0].subject === 'Wrong food came', sent);
    await screen(page, tag + ' help sent');
    check(tag + ': no script errors', !errors.length, errors);
    await page.close();
  }
  await browser.close();
  server.close();
  console.log(fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
