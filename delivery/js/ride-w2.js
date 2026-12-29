/* ETEL Ride W2: Saved places (addresses and favourite routes on one page) and Settings. Additive: it replaces the screens opened by openRideAddresses,
   openRideFavorites and openRideSettings with the same server actions. Uses the window of js/ride-w1.js. Amharic is a draft until a native speaker checks it. */
(function () {
  'use strict';
  if (window.__etelRideW2) return; window.__etelRideW2 = true;
  var T = { en: { back: 'Back', places: 'Saved places', routes: 'Your routes', add: 'Add a place', edit: 'Change this place', home: 'Home', other: 'Other', name: 'Name', nameEx: "Example: Mother's house", where: 'Where is it?', whereEx: 'Building, street, landmark', zone: 'Area (you can skip this)', def: 'Use as my default place', save: 'Save place', saved: 'Saved.', need: 'Write where the place is.', del: 'Delete', stop: 'Stop changing', delQ: 'Delete this place?', none: 'No saved places yet.', noneR: 'No saved routes yet.', load: 'Loading...', lerr: 'Could not load. Check your signal.', retry: 'Try again', fail: 'Could not save. Try again.', dfail: 'Could not delete. Try again.',
      book: 'Book', rsave: 'Save the current route', rname: 'Route name', from: 'Pickup', to: 'Drop-off', rgo: 'Save route', rneed: 'Write both the pickup and the drop-off.', rdelQ: 'Delete this route?', rused: 'Route loaded. Check it and book below.',
      set: 'Settings', lang: 'Language', dark: 'Dark screen', notif: 'Notifications', upd: 'Ride updates', upd2: 'Driver, arrival, receipt', sms: 'Ride updates by SMS', sms2: 'A text when a driver accepts or cancels', off: 'Offers', off2: 'Promo codes', nfail: 'Could not save this choice.', sec: 'Privacy and security', pw: 'Change password', cur: 'Current password', nw: 'New password (8 characters or more)', pwgo: 'Update password', pwboth: 'Fill in both boxes.', pwshort: 'The new password must have 8 characters or more.', pwdo: 'Updating...', pwok: 'Password updated.', pwfail: 'Could not update the password.',
      data: 'Get my data', dataS: 'We send it after a check', dataok: 'Request sent. We will follow up soon.', datafail: 'Could not send the request.', legal: 'Privacy and terms', policy: 'Privacy Policy', terms: 'Terms', ver: 'Version and diagnostics', delacc: 'Delete my account' },
    am: { back: 'ተመለስ', places: 'የተቀመጡ ቦታዎች', routes: 'የእርስዎ መንገዶች', add: 'ቦታ ይጨምሩ', edit: 'ቦታውን ይቀይሩ', home: 'ቤት', other: 'ሌላ', name: 'ስም', nameEx: 'ምሳሌ፦ የእናቴ ቤት', where: 'የት ነው?', whereEx: 'ሕንፃ፣ መንገድ፣ ምልክት', zone: 'አካባቢ (መዝለል ይችላሉ)', def: 'እንደ ዋና ቦታ ተጠቀም', save: 'ቦታውን አስቀምጥ', saved: 'ተቀምጧል።', need: 'ቦታው የት እንደሆነ ይጻፉ።', del: 'ሰርዝ', stop: 'መቀየር አቁም', delQ: 'ይህን ቦታ ይሰርዙ?', none: 'የተቀመጠ ቦታ ገና የለም።', noneR: 'የተቀመጠ መንገድ ገና የለም።', load: 'በመጫን ላይ...', lerr: 'መጫን አልተቻለም። መስመርዎን ይፈትሹ።', retry: 'እንደገና ሞክር', fail: 'ማስቀመጥ አልተቻለም። እንደገና ይሞክሩ።', dfail: 'መሰረዝ አልተቻለም። እንደገና ይሞክሩ።',
      book: 'ያዝ', rsave: 'የአሁኑን መንገድ አስቀምጥ', rname: 'የመንገዱ ስም', from: 'መነሻ', to: 'መድረሻ', rgo: 'መንገዱን አስቀምጥ', rneed: 'መነሻውንም መድረሻውንም ይጻፉ።', rdelQ: 'ይህን መንገድ ይሰርዙ?', rused: 'መንገዱ ገብቷል። አይተው ከታች ይያዙ።',
      set: 'ቅንብሮች', lang: 'ቋንቋ', dark: 'ጨለማ ገጽታ', notif: 'ማሳወቂያዎች', upd: 'የጉዞ ዝመናዎች', upd2: 'ሾፌር፣ መድረስ፣ ደረሰኝ', sms: 'የጉዞ ዝመናዎች በኤስኤምኤስ', sms2: 'ሾፌር ሲቀበል ወይም ሲሰርዝ የጽሑፍ መልዕክት', off: 'ቅናሾች', off2: 'የቅናሽ ኮዶች', nfail: 'ምርጫውን ማስቀመጥ አልተቻለም።', sec: 'ግላዊነትና ደህንነት', pw: 'የይለፍ ቃል ቀይር', cur: 'የአሁኑ የይለፍ ቃል', nw: 'አዲስ የይለፍ ቃል (8 ፊደል ወይም በላይ)', pwgo: 'የይለፍ ቃል አድስ', pwboth: 'ሁለቱንም ሳጥኖች ይሙሉ።', pwshort: 'አዲሱ የይለፍ ቃል ቢያንስ 8 ፊደል ይሁን።', pwdo: 'በማደስ ላይ...', pwok: 'የይለፍ ቃሉ ታድሷል።', pwfail: 'የይለፍ ቃሉን ማደስ አልተቻለም።',
      data: 'መረጃዬን ስጠኝ', dataS: 'ከማረጋገጫ በኋላ እንልካለን', dataok: 'ጥያቄው ተልኳል። በቅርቡ እንመልሳለን።', datafail: 'ጥያቄውን መላክ አልተቻለም።', legal: 'ግላዊነትና ደንቦች', policy: 'የግላዊነት ፖሊሲ', terms: 'ደንቦች', ver: 'ስሪትና ምርመራ', delacc: 'መለያዬን ሰርዝ' } };
  function W() { return window.EtelRideWin; }
  function tx(k) { var v = (T[W().lang()] || T.en)[k]; return v == null ? T.en[k] : v; }
  function esc(s) { return W().esc(s); }
  function ic(n) { return W().ic(n); }
  function $(i) { return document.getElementById(i); }
  function val(id) { var e = $(id); return e ? e.value.trim() : ''; }
  function msg(id, s, bad) { var m = $(id); if (!m) return; m.textContent = s || ''; m.className = 'w1-msg' + (s ? (bad ? ' bad' : ' good') : ''); if (s) m.scrollIntoView({ block: 'nearest' }); }

  /* A full page in the same window: back arrow instead of X. */
  function page(kind, title, html, onClickFn) {
    var box = W().open(kind, title, '', html);
    var x = box.querySelector('.w1-x'); x.innerHTML = ic('left'); x.setAttribute('aria-label', tx('back'));
    box.querySelector('.w1-body').addEventListener('click', onClickFn);
    return box;
  }
  function row(tag, attrs, icon, title, sub, end) {
    return '<' + tag + ' class="w2-row" ' + attrs + '><span class="w2-ico">' + ic(icon) + '</span><span class="w2-m"><b>' + esc(title) + '</b>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>' + (end == null ? ic('right') : end) + '</' + tag + '>';
  }
  function label(s) { return '<p class="w1-label">' + esc(s) + '</p>'; }
  function input(id, ph, extra) { return '<input id="' + id + '" class="w1-in" placeholder="' + esc(ph) + '" ' + (extra || '') + '>'; }
  function loadInto(id, action, draw) {
    var el = $(id); if (!el) return;
    el.innerHTML = '<p class="w1-hint w2-pad">' + esc(tx('load')) + '</p>';
    function bad() { el.innerHTML = '<p class="w1-hint w2-pad">' + esc(tx('lerr')) + '</p><button type="button" class="w1-btn" data-a="reload">' + esc(tx('retry')) + '</button>'; }
    W().api(action).then(function (r) { if (!el.isConnected) return; if (!r || !r.success) return bad(); draw(el, r.data || {}); }, function () { if (el.isConnected) bad(); });
  }

  /* ---------- saved places and routes ---------- */
  var places = [], routes = [], editing = null, kind = 'home';
  function drawPlaces(el, d) {
    places = d.addresses || [];
    el.innerHTML = places.length ? places.map(function (a) {
      var home = a.is_default || /^(home|ቤት)$/i.test(String(a.label));
      return row('button', 'type="button" data-edit="' + esc(a.id) + '"', home ? 'home' : 'pin', a.label || tx('other'), [a.address_line, a.zone].filter(Boolean).join(', '));
    }).join('') : '<p class="w1-hint w2-pad">' + esc(tx('none')) + '</p>';
  }
  function drawRoutes(el, d) {
    routes = d.routes || []; window._rideFavoritesCache = routes;
    el.innerHTML = routes.length ? routes.map(function (r) {
      return '<div class="w2-row"><span class="w2-ico">' + ic('route') + '</span><span class="w2-m"><b>' + esc(r.label) + '</b><small>' + esc(r.pickup_address + ' → ' + r.dropoff_address) + '</small></span>' +
        '<button type="button" class="w1-copy" data-book="' + esc(r.id) + '">' + esc(tx('book')) + '</button><button type="button" class="w2-del" data-rdel="' + esc(r.id) + '" aria-label="' + esc(tx('del') + ': ' + r.label) + '">' + ic('x') + '</button></div>';
    }).join('') : '<p class="w1-hint w2-pad">' + esc(tx('noneR')) + '</p>';
  }
  function placeForm(a) {
    editing = a || null; kind = !a || /^(home|ቤት)$/i.test(String(a.label)) ? 'home' : 'other';
    var el = $('w2-form'); if (!el) return;
    el.innerHTML = '<div class="w2-two"><button type="button" class="w1-chip" data-kind="home" aria-pressed="' + (kind === 'home') + '">' + esc(tx('home')) + '</button><button type="button" class="w1-chip" data-kind="other" aria-pressed="' + (kind === 'other') + '">' + esc(tx('other')) + '</button></div>' +
      '<div id="w2-namebox"' + (kind === 'home' ? ' hidden' : '') + '><label class="w1-label" for="w2-name">' + esc(tx('name')) + '</label>' + input('w2-name', tx('nameEx'), 'maxlength="60"') + '</div>' +
      '<label class="w1-label" for="w2-line">' + esc(tx('where')) + '</label>' + input('w2-line', tx('whereEx'), 'maxlength="255"') +
      '<label class="w1-label" for="w2-zone">' + esc(tx('zone')) + '</label>' + input('w2-zone', 'Tabor', 'maxlength="60"') +
      '<button type="button" class="w2-row w2-sw" role="switch" aria-checked="' + !!(a && a.is_default) + '" data-a="def"><span class="w2-m"><b>' + esc(tx('def')) + '</b></span><i></i></button>' +
      (a ? '<div class="w2-two"><button type="button" class="w1-btn" data-a="stop">' + esc(tx('stop')) + '</button><button type="button" class="w1-btn red" data-a="pdel">' + esc(tx('del')) + '</button></div>' : '');
    if (a) { $('w2-name').value = a.label || ''; $('w2-line').value = a.address_line || ''; $('w2-zone').value = a.zone || ''; }
    $('w2-ftitle').textContent = tx(a ? 'edit' : 'add');
  }
  function reloadPlaces() { loadInto('w2-places', 'customer_get_addresses', drawPlaces); }
  function reloadRoutes() { loadInto('w2-routes', 'ride_get_favorite_routes', drawRoutes); }
  function savePlace(btn) {
    var line = val('w2-line'); if (!line) { msg('w2-msg', tx('need'), true); return; }
    var name = kind === 'home' ? tx('home') : (val('w2-name') || tx('other'));
    var data = { label: name, address_line: line, zone: val('w2-zone'), is_default: document.querySelector('[data-a="def"]').getAttribute('aria-checked') === 'true' };
    if (editing) data.id = parseInt(editing.id, 10);
    btn.disabled = true;
    W().api(editing ? 'customer_update_address' : 'customer_add_address', data).then(function (r) {
      btn.disabled = false;
      if (r && r.success) { placeForm(null); msg('w2-msg', tx('saved')); reloadPlaces(); } else msg('w2-msg', (r && r.message) || tx('fail'), true);
    }, function () { btn.disabled = false; msg('w2-msg', tx('fail'), true); });
  }
  function routeForm() {
    var a = val('pickup-input'), b = val('dropoff-input');
    $('w2-rform').innerHTML = '<label class="w1-label" for="w2-rname">' + esc(tx('rname')) + '</label>' + input('w2-rname', '', 'maxlength="60"') +
      '<label class="w1-label" for="w2-from">' + esc(tx('from')) + '</label>' + input('w2-from', '') + '<label class="w1-label" for="w2-to">' + esc(tx('to')) + '</label>' + input('w2-to', '') +
      '<p class="w1-msg" id="w2-rmsg" role="status"></p><button type="button" class="w1-btn" data-a="rsave">' + esc(tx('rgo')) + '</button>';
    $('w2-from').value = a; $('w2-to').value = b; $('w2-rname').focus();
  }
  function saveRoute(btn) {
    var from = val('w2-from'), to = val('w2-to'); if (!from || !to) { msg('w2-rmsg', tx('rneed'), true); return; }
    var data = { label: val('w2-rname') || (from.split(',')[0] + ' - ' + to.split(',')[0]), pickup_address: from, dropoff_address: to }, R = window.RIDE || {};
    if (R.pickupLatLng && from === val('pickup-input')) { data.pickup_lat = R.pickupLatLng.lat; data.pickup_lng = R.pickupLatLng.lng; }
    if (R.dropoffLatLng && to === val('dropoff-input')) { data.dropoff_lat = R.dropoffLatLng.lat; data.dropoff_lng = R.dropoffLatLng.lng; }
    btn.disabled = true;
    W().api('ride_add_favorite_route', data).then(function (r) {
      btn.disabled = false;
      if (r && r.success) { $('w2-rform').innerHTML = ''; reloadRoutes(); } else msg('w2-rmsg', (r && r.message) || tx('fail'), true);
    }, function () { btn.disabled = false; msg('w2-rmsg', tx('fail'), true); });
  }
  function remove(action, id, question, after) {
    if (!window.confirm(question)) return;
    W().api(action, { id: parseInt(id, 10) }).then(function (r) { if (r && r.success) after(); else msg('w2-msg', (r && r.message) || tx('dfail'), true); }, function () { msg('w2-msg', tx('dfail'), true); });
  }
  function placesClick(e) {
    var b = e.target.closest('button'); if (!b) return; var a = b.getAttribute('data-a');
    if (b.hasAttribute('data-edit')) { var p = places.filter(function (x) { return String(x.id) === b.getAttribute('data-edit'); })[0]; if (p) { placeForm(p); $('w2-ftitle').scrollIntoView({ block: 'start' }); } }
    else if (b.hasAttribute('data-kind')) { kind = b.getAttribute('data-kind'); [].forEach.call(b.parentNode.children, function (c) { c.setAttribute('aria-pressed', String(c === b)); }); $('w2-namebox').hidden = kind === 'home'; }
    else if (a === 'def') b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true'));
    else if (a === 'psave') savePlace(b);
    else if (a === 'stop') placeForm(null);
    else if (a === 'pdel') remove('customer_delete_address', editing.id, tx('delQ'), function () { placeForm(null); reloadPlaces(); });
    else if (a === 'routeform') routeForm();
    else if (a === 'rsave') saveRoute(b);
    else if (a === 'reload') { reloadPlaces(); reloadRoutes(); }
    else if (b.hasAttribute('data-rdel')) remove('ride_delete_favorite_route', b.getAttribute('data-rdel'), tx('rdelQ'), reloadRoutes);
    else if (b.hasAttribute('data-book')) { var id = parseInt(b.getAttribute('data-book'), 10); W().close(); setTimeout(function () { if (typeof window.useRideFavoriteRoute === 'function') window.useRideFavoriteRoute(id); }, 80); }
  }
  function openPlaces(toRoutes) {
    if (!W()) return;
    page('places', tx('places'), '<div class="w2-group" id="w2-places"></div>' + label(tx('routes')) + '<div class="w2-group" id="w2-routes"></div><button type="button" class="w1-btn" data-a="routeform">' + esc(tx('rsave')) + '</button><div id="w2-rform"></div>' +
      '<p class="w1-label" id="w2-ftitle"></p><div class="w2-group w2-form" id="w2-form"></div><p class="w1-msg" id="w2-msg" role="status"></p><button type="button" class="w1-btn gold" data-a="psave">' + esc(tx('save')) + '</button>', placesClick);
    placeForm(null); reloadPlaces(); reloadRoutes();
    if (toRoutes === true) setTimeout(function () { var r = $('w2-routes'); if (r) r.scrollIntoView({ block: 'center' }); }, 250);
  }

  /* ---------- settings ---------- */
  function sw(attrs, icon, title, sub, on) { return row('button', 'type="button" role="switch" aria-checked="' + on + '" ' + attrs, icon, title, sub, '<i></i>'); }
  function langName() { try { if (window.EtelLangs) { var c = EtelLangs.get(), l = EtelLangs.list; for (var i = 0; i < l.length; i++) if (l[i].c === c) return l[i].n; } } catch (e) { /* plain name */ } return W().lang() === 'am' ? 'አማርኛ' : 'English'; }
  function isDark() { return document.documentElement.getAttribute('data-etel-theme') === 'dark'; }
  function drawNotif(el, s) {
    el.innerHTML = sw('data-n="notif_order_updates"', 'bell', tx('upd'), tx('upd2'), !!s.notif_order_updates) + sw('data-n="notif_ride_sms"', 'message', tx('sms'), tx('sms2'), s.notif_ride_sms !== false && s.notif_ride_sms !== 0) + sw('data-n="notif_promotions"', 'tag', tx('off'), tx('off2'), !!s.notif_promotions);
  }
  function settingsClick(e) {
    var b = e.target.closest('button'); if (!b) return; var a = b.getAttribute('data-a');
    if (a === 'lang') { W().close(); setTimeout(function () { if (window.EtelLangs && EtelLangs.open) EtelLangs.open(); else { var l = $('ride-lang-btn'); if (l) l.click(); } }, 80); }
    else if (a === 'dark') { var t = $('ride-theme-btn'); if (t) t.click(); setTimeout(function () { b.setAttribute('aria-checked', String(isDark())); }, 60); }
    else if (b.hasAttribute('data-n')) {
      var on = b.getAttribute('aria-checked') !== 'true', data = {}; data[b.getAttribute('data-n')] = on; b.setAttribute('aria-checked', String(on));
      var undo = function () { b.setAttribute('aria-checked', String(!on)); msg('w2-nmsg', tx('nfail'), true); };
      W().api('customer_update_settings', data).then(function (r) { if (!r || !r.success) undo(); else msg('w2-nmsg', ''); }, undo);
    } else if (a === 'reload') loadInto('w2-notif', 'customer_get_settings', drawNotif);
    else if (a === 'pw') { var f = $('w2-pw'); f.hidden = !f.hidden; b.setAttribute('aria-expanded', String(!f.hidden)); if (!f.hidden) $('w2-cur').focus(); }
    else if (a === 'pwgo') password(b);
    else if (a === 'data') {
      b.disabled = true;
      W().api('customer_send_message', { subject: 'Data export request', body: 'I would like a copy of my personal data held by Etel Ride.' }).then(function (r) { b.disabled = false; msg('w2-dmsg', r && r.success ? tx('dataok') : (r && r.message) || tx('datafail'), !(r && r.success)); }, function () { b.disabled = false; msg('w2-dmsg', tx('datafail'), true); });
    } else if (a === 'legal') { var l = $('w2-legal'); l.hidden = !l.hidden; b.setAttribute('aria-expanded', String(!l.hidden)); }
    else if (a === 'ver') { W().close(); if (window.EtelUI && EtelUI.showVersion) EtelUI.showVersion(); }
    else if (a === 'delacc') { W().close(); if (window.EtelDeleteAccount) EtelDeleteAccount.open(); }
  }
  function password(btn) {
    var cur = $('w2-cur').value, nw = $('w2-nw').value;
    if (!cur || !nw) { msg('w2-pmsg', tx('pwboth'), true); return; }
    if (nw.length < 8) { msg('w2-pmsg', tx('pwshort'), true); return; }
    btn.disabled = true; msg('w2-pmsg', tx('pwdo'));
    W().api('change_password', { current_password: cur, new_password: nw }).then(function (r) {
      btn.disabled = false;
      if (r && r.success) { if (r.data && r.data.token) { try { localStorage.setItem('etel_token', r.data.token); } catch (e) { /* private window */ } } $('w2-cur').value = ''; $('w2-nw').value = ''; msg('w2-pmsg', tx('pwok')); }
      else msg('w2-pmsg', (r && r.message) || tx('pwfail'), true);
    }, function () { btn.disabled = false; msg('w2-pmsg', tx('pwfail'), true); });
  }
  function openSettings() {
    if (!W()) return;
    page('settings', tx('set'), '<div class="w2-group">' + row('button', 'type="button" data-a="lang"', 'globe', tx('lang'), langName()) + sw('data-a="dark"', 'moon', tx('dark'), '', isDark()) + '</div>' +
      label(tx('notif')) + '<div class="w2-group" id="w2-notif"></div><p class="w1-msg" id="w2-nmsg" role="status"></p>' +
      label(tx('sec')) + '<div class="w2-group">' + row('button', 'type="button" data-a="pw" aria-expanded="false"', 'lock', tx('pw'), '') +
      '<div id="w2-pw" class="w2-inner" hidden><input id="w2-cur" type="password" class="w1-in" autocomplete="current-password" placeholder="' + esc(tx('cur')) + '" aria-label="' + esc(tx('cur')) + '"><input id="w2-nw" type="password" class="w1-in" autocomplete="new-password" placeholder="' + esc(tx('nw')) + '" aria-label="' + esc(tx('nw')) + '"><p class="w1-msg" id="w2-pmsg" role="status"></p><button type="button" class="w1-btn gold" data-a="pwgo">' + esc(tx('pwgo')) + '</button></div>' +
      row('button', 'type="button" data-a="data"', 'download', tx('data'), tx('dataS')) + row('button', 'type="button" data-a="legal" aria-expanded="false"', 'file', tx('legal'), '') +
      '<div id="w2-legal" class="w2-inner" hidden><a class="w1-btn" href="../privacy.html" target="_blank" rel="noopener">' + esc(tx('policy')) + '</a><a class="w1-btn" href="../terms.html" target="_blank" rel="noopener">' + esc(tx('terms')) + '</a></div></div>' +
      '<p class="w1-msg" id="w2-dmsg" role="status"></p><button type="button" class="w2-quiet" data-a="ver">' + esc(tx('ver')) + '</button><button type="button" class="w2-quiet red" data-a="delacc">' + esc(tx('delacc')) + '</button>', settingsClick);
    loadInto('w2-notif', 'customer_get_settings', drawNotif);
  }

  window.openRideAddresses = openPlaces;
  window.openRideFavorites = function () { openPlaces(true); };
  window.openRideSettings = openSettings;
})();
