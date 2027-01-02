/* ETEL AI - the screen: header, home, signed-out page, menu, and the computer layout. */
(function () {
  'use strict';
  var el = UI.el, icon = UI.icon;
  var main, statusText, sideList, rightNow;

  /* Opened by the small helper inside another app: ?embed=1&from=gebeya. */
  var PLACES = { delivery: 'ETEL Delivery', ride: 'ETEL Ride', gebeya: 'EtelGebeya', madeya: 'Etel-Madeya', 'etel-group': 'Etel Group', 'etel-id': 'EtelID' };
  var params = new URLSearchParams(location.search);
  var from = PLACES[params.get('from')] ? params.get('from') : '';
  var embed = params.get('embed') === '1' && window.parent !== window;
  if (from) window.ETEL_FROM = from;
  if (embed) {
    document.documentElement.classList.add('embed');
    document.head.appendChild(el('base', { target: '_top' }));   // a link on a card leaves the sheet
  }
  function tell(what) { if (embed) window.parent.postMessage({ etelai: what }, '*'); }

  var APPS = [
    ['ride', 'car', 'ETEL Ride', '/delivery/ride/'], ['delivery', 'package', 'ETEL Delivery', '/delivery/customer.html'],
    ['gebeya', 'store', 'EtelGebeya', '/EtelGebeya/'], ['madeya', 'flame', 'Etel-Madeya', '/Etel-Madeya/'],
    ['pay', 'wallet', 'ETEL Pay', '/Etel.Pay/wallet/'], ['help', 'help', 'Etel Help', '/delivery/help/?app=ai']
  ];
  function badge(kind, name) { return el('span', { class: 'co co-' + kind }, icon(name)); }

  function tile(kind, name, title, sub, action, picture) {
    var inside = [el('b', null, t(title)), el('small', null, t(sub)),
      picture ? el('img', { class: 'pic', src: picture, alt: '' }) : badge(kind, name)];
    var n = typeof action === 'string' ? el('a', { class: 'tile', href: action }) : el('button', { type: 'button', class: 'tile', onclick: action });
    inside.forEach(function (x) { n.appendChild(x); });
    return n;
  }

  function chip(text) { return el('button', { type: 'button', class: 'chip', onclick: function () { Chat.send(text); } }, text); }

  function home() {
    var name = UI.session.member ? UI.session.member.first_name : '';
    return el('div', { class: 'home' },
      el('div', { class: 'hero' }, el('h1', null, el('span', null, t('Selam') + (name ? ', ' + name : '') + '!'), el('em', null, t('What do you need?')))),
      el('div', { class: 'nows' }),
      el('div', { class: 'tiles' },
        tile('ride', 'car', 'Book a ride', 'See the price first', function () { Chat.askPlace(); Chat.prefill(t('How much is a ride to ')); }, '/delivery/img/vehicles/bajaj.png'),
        tile('delivery', 'package', 'Order food', 'Shops near you', function () { Chat.prefill(t('Find food near me: ')); }),
        tile('madeya', 'flame', 'Fuel queue', 'Open Etel-Madeya', '/Etel-Madeya/'),
        tile('gebeya', 'store', 'Shop', 'Open EtelGebeya', '/EtelGebeya/'),
        tile('pay', 'wallet', 'My wallet', 'Open ETEL Pay', '/Etel.Pay/wallet/'),
        tile('help', 'help', 'Get help', 'Talk to a person', '/delivery/help/?app=ai')),
      el('div', { class: 'chips' }, chip(t('How much is a ride?')), chip(t('Find a pharmacy item'))));
  }

  function welcome() {
    function row(kind, name, title, sub) { return el('li', null, badge(kind, name), el('div', null, el('b', null, t(title)), el('small', null, t(sub)))); }
    return el('div', { class: 'welcome' },
      el('img', { class: 'mark', src: '/EtelGroup/icons/brand/etel-ai.webp', alt: '' }),
      el('h1', null, t('One helper for all of Etel')), el('p', null, t('Say it in English or Amharic.')),
      el('ul', null, row('ride', 'car', 'Get a ride', 'See the price in the chat'), row('delivery', 'package', 'Order food and more', 'Find it and see the price'),
        row('madeya', 'flame', 'Know your fuel turn', 'Open Etel-Madeya'), row('gebeya', 'store', 'Find products', 'Open EtelGebeya')),
      el('p', { class: 'safe' }, icon('shield'), el('span', null, t('You can delete your chats any time.'))),
      el('a', { class: 'btn gold', href: 'login.html' }, t('Continue with EtelID')),
      el('button', { type: 'button', class: 'btn', onclick: function () { start(); document.getElementById('msg').focus(); } }, t('Ask a question first')));
  }

  /* The first screen goes away with the first message. */
  function start() {
    var first = main.querySelector('.home, .welcome');
    if (first) first.remove();
    document.body.classList.add('talking');
    document.body.classList.remove('first');
  }
  function newChat() {
    closeSheet();
    Chat.clear();
    start();
    main.insertBefore(UI.session.signedIn ? home() : welcome(), Chat.thread());
    document.body.classList.remove('talking');
    document.body.classList.add('first');
    document.body.classList.toggle('out', !UI.session.signedIn);
    drawSide();
    drawNow();
  }
  /* What is happening now: on top of the home screen, and on the right side of a computer. */
  function showCard(c) { start(); Cards.add(c); }
  async function drawNow() {
    var rows = await Cards.now(showCard);
    [main.querySelector('.home .nows'), rightNow].forEach(function (box) {
      if (!box) return;
      box.textContent = '';
      rows.forEach(function (row) { box.appendChild(row()); });
    });
  }
  function openChat(id, messages) { closeSheet(); start(); Chat.show(id, messages); drawSide(); }
  function deleted(id) { if (Chat.current() === id) { Chat.clear(); newChat(); } else drawSide(); }

  function closeSheet() { var s = document.getElementById('sheet'); if (s) s.remove(); }
  function sheet(title, content) {
    closeSheet();
    var back = el('div', { class: 'shade', id: 'sheet', onclick: function (e) { if (e.target === back) closeSheet(); } });
    var x = el('button', { type: 'button', class: 'round', 'aria-label': t('Close'), onclick: closeSheet }, icon('x'));
    back.appendChild(el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, el('div', { class: 'sheet-head' }, el('h2', null, title), x), content));
    document.body.appendChild(back);
    x.focus();
  }

  function historySheet() {
    var box = el('div', { class: 'chats' });
    sheet(t('History'), el('div', { class: 'sheet-body' }, el('button', { type: 'button', class: 'btn gold', onclick: newChat }, icon('plus'), t('New chat')), box));
    History_.fill(box, openChat, deleted);
  }

  function privacySheet() { sheet(t('Privacy and memory'), Privacy.body(function () { Chat.clear(); newChat(); })); }

  function theme() {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('etelai_theme', next); } catch (e) { /* this visit only */ }
    menuSheet();
  }
  async function signOut(everywhere) {
    var r = await UI.api('auth.php?action=' + (everywhere ? 'logout_all' : 'logout'), {});
    if (!r.ok) { closeSheet(); Chat.problem(r.error); return; }
    location.reload();
  }
  function item(name, label, action) {
    var n = typeof action === 'string' ? el('a', { class: 'item', href: action }) : el('button', { type: 'button', class: 'item', onclick: action });
    n.appendChild(icon(name)); n.appendChild(el('span', null, label));
    return n;
  }
  function menuSheet() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    var m = UI.session.member;
    var body = el('div', { class: 'sheet-body' },
      el('p', { class: 'head' }, m ? m.full_name : t('You are not signed in')),
      item('plus', t('New chat'), newChat),
      item(dark ? 'sun' : 'moon', dark ? t('Light') : t('Dark'), theme),
      item('help', t('Get help'), '/delivery/help/?app=ai'),
      m ? item('shield', t('Privacy and memory'), privacySheet) : null,
      m && m.is_admin ? item('sliders', t('Admin'), 'admin.html') : null,
      m ? item('logout', t('Sign out'), function () { signOut(false); }) : item('user', t('Sign in'), 'login.html'),
      m ? item('lock', t('Sign out everywhere'), function () { signOut(true); }) : null,
      el('p', { class: 'head' }, t('Open an app')),
      apps());
    sheet(t('Menu'), body);
  }
  function apps() {
    return el('div', { class: 'apps' }, ...APPS.map(function (a) { return el('a', { class: 'item', href: a[3] }, badge(a[0], a[1]), el('span', null, a[2])); }));
  }

  function drawSide() { if (sideList && window.matchMedia('(min-width: 1000px)').matches) History_.fill(sideList, openChat, deleted); }

  function status() {
    var on = navigator.onLine !== false;
    statusText.textContent = !on ? t('No signal') : (from ? t('Helping you in') + ' ' + PLACES[from] : t('Ready to help'));
    statusText.parentNode.classList.toggle('off', !on);
  }

  function draw() {
    var app = document.getElementById('app');
    app.textContent = '';
    var logo = function () { return el('img', { class: 'logo', src: '/EtelGroup/icons/brand/etel-ai.webp', alt: '' }); };
    var m = UI.session.member;
    sideList = el('div', { class: 'chats' });
    statusText = el('span');
    var side = el('aside', { class: 'side' },
      el('div', { class: 'brand' }, logo(), el('b', null, 'ETEL AI')),
      el('button', { type: 'button', class: 'btn gold', onclick: newChat }, icon('plus'), t('New chat')),
      sideList,
      m ? item('shield', t('Privacy and memory'), privacySheet) : null,
      item('help', t('Get help'), '/delivery/help/?app=ai'),
      item('user', m ? m.full_name : t('Sign in'), m ? menuSheet : 'login.html'));
    var bar = el('header', { class: 'bar' }, logo(),
      el('div', { class: 'title' }, el('b', null, 'ETEL AI'), el('small', null, el('i', { class: 'live' }), statusText)),
      el('span', { class: 'del-lang-switch', hidden: true }),
      el('button', { type: 'button', id: 'history', class: 'round', 'aria-label': t('History'), onclick: historySheet }, icon('history')),
      el('button', { type: 'button', id: 'menu', class: 'round', 'aria-label': t('Menu'), onclick: menuSheet }, icon('menu')),
      embed ? el('button', { type: 'button', id: 'embed-close', class: 'round', 'aria-label': t('Close'), onclick: function () { tell('close'); } }, icon('x')) : null);
    main = el('main', null, Chat.thread());
    app.appendChild(side);
    app.appendChild(el('div', { class: 'middle' }, bar, main, Chat.composer()));
    rightNow = el('div', { class: 'nows' });
    app.appendChild(el('aside', { class: 'right' }, rightNow, el('h2', null, t('Open an app')), apps()));
    Cards.changed = drawNow;
    status();
    window.addEventListener('online', status);
    window.addEventListener('offline', status);
    Chat.onStarted(start);
    newChat();
    window.addEventListener('resize', function () { if (sideList && !sideList.firstChild) drawSide(); });
  }

  /* The old pages saved AI service keys in this browser. They are not needed any more. */
  try { ['etel_cfg2', 'etelai_admin_key', 'etelai_member'].forEach(function (k) { localStorage.removeItem(k); }); } catch (e) { /* nothing kept */ }

  UI.whoAmI().then(function (r) {
    draw();
    tell('ready');
    if (r.offline) Chat.problem(r.error, [[t('Try again'), function () { location.reload(); }]]);
  });
})();
