/* ETEL AI - the cards. Every card says which company answers. Only a press on a button does anything;
   the numbers all come from the company's server. */
(function () {
  'use strict';
  var el = UI.el, icon = UI.icon;
  var CO = { ride: ['car', 'ETEL Ride'], delivery: ['package', 'ETEL Delivery'], help: ['help', 'Etel Help'], gebeya: ['store', 'EtelGebeya'], madeya: ['flame', 'Etel-Madeya'], pay: ['wallet', 'ETEL Pay'], id: ['idcard', 'EtelID'] };
  var ABOUT = { ride: 'ETEL Ride', delivery: 'ETEL Delivery', gebeya: 'EtelGebeya', madeya: 'Etel-Madeya', pay: 'ETEL Pay', id: 'EtelID', other: 'Other' };
  var MARKET_STATE = { new: 'Sent to the shop', confirmed: 'Being prepared', processing: 'Being prepared', packed: 'Packed', shipped: 'On the way', out_for_delivery: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled', returned: 'Returned', disputed: 'Problem reported' };
  var CATS = { payment: 'Payment', account: 'My account', trip: 'A trip', order: 'An order', safety: 'Safety', app: 'The app', other: 'Other' };
  var NAMES = { bajaj: 'Bajaj', moto: 'Motorbike', car: 'Car', minibus: 'Minibus', qute: 'Qute', ev_car: 'Electric car' };
  var RIDE_STATE = { searching: 'Looking for a driver', accepted: 'Your driver is coming', in_progress: 'You are on the trip', arrived: 'Trip finished. Confirm the payment in ETEL Ride.' };
  var ORDER_STATE = { pending: 'Sent to the shop', accepted: 'Being prepared', preparing: 'Being prepared', ready: 'Ready for pickup', assigned: 'A courier is coming', picked_up: 'On the way', in_transit: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled' };

  function money(n) { return 'ETB ' + Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 }); }
  function vname(v) { return t(NAMES[v] || v); }
  function picture(type, cls) {
    var img = el('img', { class: cls, src: '/delivery/img/vehicles/' + encodeURIComponent(type) + '.png', alt: '' });
    img.onerror = function () { var s = el('span', { class: cls + ' co co-ride' }, icon('car')); img.replaceWith(s); };
    return img;
  }
  function head(co, tag, tone) {
    return el('div', { class: 'from' }, el('span', { class: 'co co-' + co }, icon(CO[co][0])), el('b', null, CO[co][1]),
      tag ? el('span', { class: 'tag ' + (tone || 'info') }, tag) : null);
  }
  function route(to) {
    return el('div', { class: 'route' }, el('p', null, el('i', { class: 'from-dot' }), t('Where you are now')), el('p', null, el('i', { class: 'to-dot' }), el('span', { dir: 'auto' }, to)));
  }
  function kv(k, v, cls) { return el('div', { class: 'kv ' + (cls || '') }, el('span', null, k), el('b', null, v)); }
  function btn(label, action, cls) { return el('button', { type: 'button', class: 'btn ' + (cls || ''), onclick: action }, label); }
  function link(label, href, cls) { return el('a', { class: 'btn ' + (cls || ''), href: href }, label); }
  function card(cls) { return el('section', { class: 'card ' + (cls || '') }); }
  function add(n) { var th = Chat.thread(); th.appendChild(n); th.scrollTop = th.scrollHeight; return n; }

  /* One press at a time; the card shows what went wrong. */
  async function press(node, body, done) {
    var buttons = node.querySelectorAll('button'), was = [];
    buttons.forEach(function (b, i) { was[i] = b.disabled; b.disabled = true; });
    var old = node.querySelector('.card-error');
    if (old) old.remove();
    var r = await UI.api('card.php', body);
    buttons.forEach(function (b, i) { b.disabled = was[i]; });
    if (!r.ok) {
      node.appendChild(el('p', { class: 'card-error', role: 'alert' }, r.error));
      if (r.status === 409 || r.status === 404) node.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
      return;
    }
    done(r.data);
  }

  /* What happens after Confirm. */
  function confirmed(node, c, d) {
    if (d.changed) {
      var n = draw(d.card);
      n.insertBefore(el('p', { class: 'card-error', role: 'alert' }, t('Something changed. Please check and press again.')), n.firstChild);
      node.replaceWith(n);
      return;
    }
    if (d.state === 'running') { press(node, { action: 'confirm', id: c.id }, function (x) { confirmed(node, c, x); }); return; }
    var out = card(), ride = c.type !== 'order';
    if (d.state === 'unknown') {
      out.appendChild(head(ride ? 'ride' : 'delivery', t('Not sure'), 'warn'));
      out.appendChild(el('p', null, t('I could not confirm it. Please check in the app before you try again.')));
      out.appendChild(link(t('Open the app'), ride ? '/delivery/ride/' : '/delivery/customer.html', 'gold'));
    } else if (c.type === 'order') {
      out.appendChild(head('delivery', t('Ordered'), 'ok'));
      out.appendChild(el('p', { class: 'big' }, d.order.code));
      out.appendChild(kv(t('Total'), money(d.order.total)));
      out.appendChild(link(t('Follow it in ETEL Delivery'), '/delivery/customer.html', 'gold'));
    } else if (c.type === 'cancel') {
      out.appendChild(head('ride', t('Cancelled'), 'info'));
      out.appendChild(el('p', null, d.message || t('Your ride is cancelled.')));
    } else if (d.trip) {
      out = trip(d.trip);
    } else {
      out.appendChild(head('ride', t('Booked'), 'ok'));
      out.appendChild(link(t('Open the trip'), '/delivery/ride/', 'gold'));
    }
    node.replaceWith(out);
    Cards.changed();
  }

  /* The gold button and "Not now". */
  function decide(node, c, yes, no, noAction) {
    var ok = btn(yes, function () { press(node, { action: 'confirm', id: c.id }, function (d) { confirmed(node, c, d); }); }, 'gold confirm');
    var back = btn(no, function () {
      press(node, { action: 'dismiss', id: c.id }, function () {
        node.classList.add('closed');
        node.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
        if (noAction) noAction();
      });
    });
    node.appendChild(ok);
    node.appendChild(back);
  }

  function countdown(tag, seconds) {
    var end = Date.now() + seconds * 1000;
    (function tick() {
      var left = Math.round((end - Date.now()) / 1000);
      if (left <= 0) { tag.textContent = t('Price may change'); return; }
      tag.textContent = t('Price held') + ' ' + Math.floor(left / 60) + ':' + ('0' + (left % 60)).slice(-2);
      setTimeout(tick, 1000);
    })();
  }

  function options(c) {
    var n = card();
    n.appendChild(head('ride', c.distance_km + ' km'));
    n.appendChild(route(c.destination));
    c.options.forEach(function (o) {
      var info = [o.seats ? o.seats + ' ' + t('seats') : null, o.available ? (o.eta_min ? o.eta_min + ' ' + t('min away') : null) : t('No driver near now')].filter(Boolean).join(', ');
      var b = el('button', { type: 'button', class: 'opt', disabled: !o.available, 'data-vehicle': o.vehicle_type, onclick: function () {
        press(n, { action: 'choose', id: c.id, vehicle: o.vehicle_type }, function (d) { add(draw(d.card)); });
      } }, picture(o.vehicle_type, 'veh'), el('span', { class: 'm' }, el('b', null, vname(o.vehicle_type)), el('small', null, info)), el('b', null, money(o.fare)));
      n.appendChild(b);
    });
    return n;
  }

  function rideConfirm(c) {
    var n = card('must');
    var tag = el('span', { class: 'tag warn' });
    var h = head('ride');
    h.appendChild(tag);
    n.appendChild(h);
    countdown(tag, c.hold_seconds || 0);
    n.appendChild(el('div', { class: 'price' }, el('div', null, el('span', { class: 't2' }, vname(c.vehicle_type)), el('p', { class: 'big' }, money(c.fare))), picture(c.vehicle_type, 'veh-big')));
    n.appendChild(route(c.destination));
    n.appendChild(kv(t('Pay with'), t('Cash')));
    decide(n, c, t('Confirm ride') + ', ' + money(c.fare), t('Not now'));
    return n;
  }

  function orderConfirm(c) {
    var n = card('must');
    n.appendChild(head('delivery'));
    n.appendChild(el('p', { class: 'shop', dir: 'auto' }, c.shop));
    c.items.forEach(function (i) { n.appendChild(kv(i.quantity + ' x ' + i.name, money(i.total))); });
    n.appendChild(kv(t('Delivery to where you are now'), money(c.delivery_fee), 'line'));
    if (Number(c.service_charge)) n.appendChild(kv(t('Service charge'), money(c.service_charge)));
    n.appendChild(kv(t('Pay with'), t('Cash')));
    n.appendChild(kv(t('Total'), money(c.total), 'total'));
    decide(n, c, t('Confirm order') + ', ' + money(c.total), t('Change items'), function () { document.getElementById('msg').focus(); });
    return n;
  }

  function cancelConfirm(c) {
    var n = card('must');
    n.appendChild(head('ride'));
    n.appendChild(el('p', { class: 'big' }, t('Cancel your ride?')));
    n.appendChild(route(c.destination));
    if (c.status === 'in_progress') n.appendChild(el('p', { class: 'warn-text' }, t('The trip has started. You pay for the distance travelled.')));
    decide(n, c, t('Yes, cancel the ride'), t('Keep my ride'));
    return n;
  }

  function trip(r) {
    var n = card('trip');
    n.appendChild(head('ride', t('Live now'), 'ok'));
    n.appendChild(el('p', { class: 'big state' }, t(RIDE_STATE[r.status] || r.status)));
    var d = r.driver;
    if (d) {
      n.appendChild(el('div', { class: 'price' }, el('div', null, el('b', { dir: 'auto' }, d.name), el('span', { class: 't2 block' }, [d.color, d.make, vname(r.vehicle_type)].filter(Boolean).join(' ')),
        d.rating ? el('span', { class: 't2 block' }, t('Rating') + ' ' + d.rating) : null), d.plate ? el('b', { class: 'plate' }, d.plate) : null));
    }
    n.appendChild(route(r.destination));
    n.appendChild(kv(t('Price'), money(r.fare)));
    if (r.pin) n.appendChild(el('p', { class: 'pin' }, t('Tell your driver this PIN'), el('b', null, r.pin)));
    var two = el('div', { class: 'two' });
    if (d && d.phone) two.appendChild(el('a', { class: 'btn', href: 'tel:' + String(d.phone).replace(/[^+0-9]/g, '') }, icon('phone'), t('Call')));
    two.appendChild(el('button', { type: 'button', class: 'btn', onclick: function () {
      press(n, { action: 'share' }, function (x) {
        var url = location.origin + x.path;
        if (navigator.share) navigator.share({ url: url }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { n.appendChild(el('p', { role: 'status' }, t('Link copied'))); });
        else n.appendChild(el('a', { class: 'share-url', href: url }, url));
      });
    } }, icon('share'), t('Share')));
    n.appendChild(two);
    n.appendChild(link(t('Open the trip'), '/delivery/ride/', 'gold'));
    n.appendChild(el('div', { class: 'two' },
      r.status === 'arrived' ? el('span') : btn(t('Cancel ride'), function () { press(n, { action: 'cancel' }, function (x) { add(draw(x.card)); }); }),
      el('a', { class: 'btn danger', href: '/delivery/ride/?sos=1' }, icon('shield'), 'SOS')));
    watch(n, r);
    return n;
  }

  /* A trip card on the screen keeps itself up to date. */
  function watch(node, before) {
    setTimeout(async function () {
      if (!node.isConnected) return;
      if (document.visibilityState === 'visible') {
        var r = await UI.api('card.php', { action: 'trip' });
        if (r.ok && node.isConnected && JSON.stringify(r.data.trip) !== JSON.stringify(before)) {
          if (r.data.trip) node.replaceWith(trip(r.data.trip));
          else {
            var over = card();
            over.appendChild(head('ride'));
            over.appendChild(el('p', null, t('This trip has ended.')));
            node.replaceWith(over);
          }
          Cards.changed();
          return;
        }
      }
      watch(node, before);
    }, Cards.every);
  }

  function orderStatus(o) {
    var n = card();
    n.appendChild(head('delivery', o.live ? t('Live now') : null, 'ok'));
    n.appendChild(el('p', { class: 'big' }, t(ORDER_STATE[o.status] || o.status)));
    n.appendChild(kv(o.code, money(o.total)));
    n.appendChild(link(t('Open ETEL Delivery'), '/delivery/customer.html'));
    return n;
  }

  /* A message for a person. The person reads it, changes it if they like, and presses Send. */
  function help(c) {
    var n = card('must');
    n.appendChild(head('help', t('Not sent yet'), 'warn'));
    n.appendChild(kv(t('About'), t(ABOUT[c.about] || 'Other') + ', ' + t(CATS[c.category] || 'Other')));
    var title = el('input', { type: 'text', class: 'field help-title', maxlength: 160 });
    var text = el('textarea', { class: 'field help-text', rows: 5, maxlength: 4000 });
    title.value = c.subject || '';
    text.value = c.body || '';
    n.appendChild(el('label', { class: 'field-label' }, t('Title'), title));
    n.appendChild(el('label', { class: 'field-label' }, t('What happened'), text));
    var send = btn(t('Send to a person'), function () {
      press(n, { action: 'confirm', id: c.id, subject: title.value, body: text.value, lang: window.isAm ? 'am' : 'en' }, function (d) { sent(n, c, d); });
    }, 'gold confirm');
    var no = btn(t('Not now'), function () {
      press(n, { action: 'dismiss', id: c.id }, function () {
        n.classList.add('closed');
        n.querySelectorAll('button, input, textarea').forEach(function (b) { b.disabled = true; });
      });
    });
    n.appendChild(send);
    n.appendChild(no);
    n.appendChild(el('p', { class: 'sos-note' }, icon('shield'), el('span', null, el('b', null, t('In danger or hurt?')), ' ', t('Do not wait for the chat. Use SOS.'),
      ' ', el('a', { href: '/delivery/ride/?sos=1' }, 'SOS'))));
    return n;
  }
  function sent(node, c, d) {
    if (d.state === 'running') { press(node, { action: 'confirm', id: c.id }, function (x) { sent(node, c, x); }); return; }
    var out = card();
    var ok = d.state === 'done';
    out.appendChild(head('help', ok ? t('Sent') : t('Not sure'), ok ? 'ok' : 'warn'));
    if (ok) {
      out.appendChild(el('p', { class: 'big' }, d.ref));
      out.appendChild(el('p', null, t('A person on the Etel team will answer.')));
    } else out.appendChild(el('p', null, t('I could not confirm it. Please check in the app before you try again.')));
    out.appendChild(link(t('See my requests'), '/delivery/help/', 'gold'));
    node.replaceWith(out);
  }

  /* Look only: market products and orders, the fuel queue. */
  function products(c) {
    var n = card();
    n.appendChild(head('gebeya', t('In stock'), 'ok'));
    c.products.forEach(function (p) {
      n.appendChild(el('a', { class: 'opt', href: '/EtelGebeya/product/' + encodeURIComponent(p.slug) },
        el('span', { class: 'm' }, el('b', { dir: 'auto' }, (window.isAm && p.name_am) ? p.name_am : p.name),
          el('small', { dir: 'auto' }, [p.shop, p.city, p.stock + ' ' + t('left')].filter(Boolean).join(', '))), el('b', null, money(p.price))));
    });
    return n;
  }
  function marketOrders(c) {
    var n = card();
    n.appendChild(head('gebeya'));
    c.orders.forEach(function (o, i) {
      n.appendChild(el('p', { class: i ? 'shop sep' : 'shop' }, t(MARKET_STATE[o.status] || o.status)));
      n.appendChild(el('p', { class: 't2', dir: 'auto' }, o.items.map(function (x) { return x.quantity + ' x ' + x.name; }).join(', ')));
      n.appendChild(kv(o.code + ', ' + o.date, money(o.total)));
    });
    n.appendChild(link(t('Open my orders'), '/EtelGebeya/account/orders'));
    return n;
  }
  function place(q) {
    var box = el('div', { class: 'queue' });
    if (q.position) {
      box.appendChild(el('p', { class: 'big' }, t('Number') + ' ' + q.position + ' ' + t('in the queue')));
      box.appendChild(el('p', { class: 't2' }, q.ahead + ' ' + t('cars ahead') + (q.wait_minutes ? ', ' + t('about') + ' ' + q.wait_minutes + ' ' + t('min') : '')));
    } else box.appendChild(el('p', { class: 'big' }, t(q.queue_type === 'vip' ? 'On the VIP list' : 'On the waiting list')));
    box.appendChild(el('p', { class: 't2', dir: 'auto' }, [q.plate, q.station || q.station_name].filter(Boolean).join(', ')));
    if (q.station_open === false) box.appendChild(el('p', { class: 'warn-text' }, t('The station is closed now.')));
    if (q.fuel === 'none') box.appendChild(el('p', { class: 'warn-text' }, t('The station has no fuel now.')));
    if (q.fuel === 'may_run_out') box.appendChild(el('p', { class: 'warn-text' }, t('The fuel may run out.')));
    return box;
  }
  function fuelPlace(c) {
    var n = card();
    n.appendChild(head('madeya'));
    c.places.forEach(function (q) { n.appendChild(place(q)); });
    (c.choices || []).forEach(function (x) { n.appendChild(kv(x.plate, x.station)); });
    if (c.choices && c.choices.length) n.appendChild(el('p', null, t('Write your full plate number.')));
    n.appendChild(link(t('Open Etel-Madeya'), '/Etel-Madeya/'));
    return n;
  }
  function fuelCars(c) {
    var n = card();
    n.appendChild(head('madeya'));
    c.cars.forEach(function (car, i) {
      n.appendChild(el('p', { class: i ? 'shop sep' : 'shop', dir: 'auto' }, car.nickname ? car.nickname + ', ' + car.plate : car.plate));
      if (car.queue) n.appendChild(place(Object.assign({}, car.queue, { plate: '' })));
      else n.appendChild(el('p', { class: 't2' }, car.can_fuel_now ? t('Can fuel today') : t('Can fuel again on') + ' ' + car.next_date));
    });
    n.appendChild(link(t('Open Etel-Madeya'), '/Etel-Madeya/'));
    return n;
  }

  /* Money and the EtelID card go from our server to this screen only; the AI is not told them. */
  function balance(c) {
    var n = card();
    n.appendChild(head('pay', t('Only you see this')));
    n.appendChild(el('p', { class: 'big money' }, 'ETB ' + Number(c.balance_etb).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })));
    n.appendChild(el('p', { class: 't2' }, t('Your balance')));
    if (Number(c.balance_usd)) n.appendChild(kv('USD', Number(c.balance_usd).toLocaleString('en-US', { minimumFractionDigits: 2 })));
    if (c.status && c.status !== 'active') n.appendChild(el('p', { class: 'warn-text' }, t('Your wallet is not active. Open ETEL Pay.')));
    n.appendChild(el('p', { class: 'note-box' }, icon('lock'), el('span', null, t('For your safety, ETEL AI cannot send money. Do it yourself in ETEL Pay.'))));
    n.appendChild(link(t('Open ETEL Pay'), '/Etel.Pay/wallet/', 'gold'));
    return n;
  }
  function idcard(c) {
    var n = card();
    n.appendChild(head('id', t('Only you see this')));
    n.appendChild(el('p', { class: 'big', dir: 'auto' }, c.name));
    n.appendChild(kv(t('EtelID number'), c.etel_id));
    n.appendChild(kv(t('Status'), t('Active')));
    if (c.roles && c.roles.length) n.appendChild(kv(t('Member of'), c.roles.join(', '), 'wrap'));
    n.appendChild(link(t('Open EtelID'), '/EtelId/'));
    return n;
  }

  function draw(c) {
    if (c.type === 'balance') return balance(c);
    if (c.type === 'idcard') return idcard(c);
    if (c.type === 'help') return help(c);
    if (c.type === 'products') return products(c);
    if (c.type === 'market_orders') return marketOrders(c);
    if (c.type === 'fuel_place') return fuelPlace(c);
    if (c.type === 'fuel_cars') return fuelCars(c);
    if (c.type === 'ride_options') return options(c);
    if (c.type === 'ride') return rideConfirm(c);
    if (c.type === 'order') return orderConfirm(c);
    if (c.type === 'cancel') return cancelConfirm(c);
    if (c.type === 'trip') return trip(c.trip);
    if (c.type === 'order_status') return orderStatus(c.order);
    return el('span');
  }

  /* "What is happening now", for the home screen and the right side on a computer. */
  function nowRow(co, title, sub, open) {
    return el('button', { type: 'button', class: 'now now-' + co, onclick: open }, el('span', { class: 'co co-' + co }, icon(CO[co][0])),
      el('span', { class: 'm' }, el('b', null, title), el('small', null, sub)), el('span', { class: 'tag ok' }, t('Live')));
  }
  async function now(open) {
    if (!UI.session.signedIn) return [];
    var r = await UI.api('card.php', { action: 'now' });
    if (!r.ok) return [];
    var rows = [], ride = r.data.trip, o = r.data.order;
    if (ride) rows.push(function () { return nowRow('ride', t(RIDE_STATE[ride.status] || ride.status), ride.destination, function () { open({ type: 'trip', trip: ride }); }); });
    if (o) rows.push(function () { return nowRow('delivery', t(ORDER_STATE[o.status] || o.status), o.code + ', ' + money(o.total), function () { open({ type: 'order_status', order: o }); }); });
    return rows;
  }

  window.Cards = { draw: draw, add: function (c) { return add(draw(c)); }, now: now, changed: function () {}, every: 20000 };
})();
