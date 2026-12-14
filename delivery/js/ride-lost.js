/* ETEL Ride R10 (Phase 2, approved picture 15): "I lost something". Additive layer (after ride-menu.js). Opens a full screen (#r10, html[data-r10]) from
   window.etelOpenLostItem(rideId?), from the Help row of the new menu and from the receipt. The rider picks the trip (the newest finished trip of the last 7 days
   is already picked), what was left (Phone / Bag / Wallet / Keys / Other) and may add a few words. One server call: ride_lost_item. The driver gets a trip message and a
   push; the rider reads the answer in Messages (openRideMessages). No phone number is shown and no call is promised. Amharic is a draft. */
(function () {
'use strict';
if (window.etelOpenLostItem) return;
var T = {
  en: { title: 'I lost something', back: 'Back', change: 'Change trip', pick: 'Pick the trip', what: 'What did you leave?', phone: 'Phone', bag: 'Bag', wallet: 'Wallet', keys: 'Keys', other: 'Other',
        more: 'Tell us more', ph: 'Black Samsung phone, on the back seat', info: 'We message {n} now. You read the answer in Messages.', infoNo: 'We message your driver now. You read the answer in Messages.',
        send: 'Send to the driver', sending: 'Sending', loading: 'Loading your trips', empty: 'No finished trip in the last 7 days. For an older trip, please write to support.', retry: 'Try again',
        err: 'Could not load your trips.', off: 'No connection. Connect to the internet and try again.', sent: 'Sent to {n}', sentNo: 'Sent to your driver', sentSub: 'We messaged your driver. The answer will come in Messages.',
        msgs: 'Open Messages', done: 'Done', already: 'You already told your driver about this trip. Open Messages to read the answer.', old: 'This trip is more than 7 days old. Please write to support.',
        fail: 'Could not send. Try again.', today: 'Today', yday: 'Yesterday', to: 'to', trips: 'Choose a trip' },
  am: { title: 'የጠፋብኝ ነገር አለ', back: 'ተመለስ', change: 'ጉዞ ቀይር', pick: 'ጉዞውን ምረጡ', what: 'ምን ረሱ?', phone: 'ስልክ', bag: 'ቦርሳ', wallet: 'የገንዘብ ቦርሳ', keys: 'ቁልፍ', other: 'ሌላ',
        more: 'ተጨማሪ ይንገሩን', ph: 'ጥቁር ሳምሰንግ ስልክ፣ ከኋላ መቀመጫ ላይ', info: 'አሁን ለ{n} መልዕክት እንልካለን። መልሱን በመልዕክቶች ውስጥ ያነባሉ።', infoNo: 'አሁን ለሹፌርዎ መልዕክት እንልካለን። መልሱን በመልዕክቶች ውስጥ ያነባሉ።',
        send: 'ለሹፌሩ ላክ', sending: 'በመላክ ላይ', loading: 'ጉዞዎችዎን በመጫን ላይ', empty: 'ባለፉት 7 ቀናት ውስጥ የተጠናቀቀ ጉዞ የለም። ለቆየ ጉዞ ለድጋፍ ይጻፉ።', retry: 'እንደገና ሞክር',
        err: 'ጉዞዎችዎን መጫን አልተቻለም።', off: 'ግንኙነት የለም። ኢንተርኔት ያገናኙና እንደገና ይሞክሩ።', sent: 'ለ{n} ተልኳል', sentNo: 'ለሹፌርዎ ተልኳል', sentSub: 'ለሹፌርዎ መልዕክት ልከናል። መልሱ በመልዕክቶች ውስጥ ይመጣል።',
        msgs: 'መልዕክቶችን ክፈት', done: 'ጨርሷል', already: 'ስለዚህ ጉዞ ለሹፌርዎ ቀደም ብለው ነግረዋል። መልሱን ለማንበብ መልዕክቶችን ይክፈቱ።', old: 'ይህ ጉዞ ከ7 ቀን በላይ ሆኖታል። ለድጋፍ ይጻፉ።',
        fail: 'መላክ አልተቻለም። እንደገና ይሞክሩ።', today: 'ዛሬ', yday: 'ትናንት', to: 'ወደ', trips: 'ጉዞ ይምረጡ' }
};
var KINDS = ['phone', 'bag', 'wallet', 'keys', 'other'];
var S = { open: false, st: 'loading', trips: [], sel: null, kind: 'phone', note: '', pick: false, msg: '', sentName: '', busy: false, want: 0 };
var lastFocus = null;
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k) { var v = (T[lang()] || T.en)[k]; return v == null ? T.en[k] : v; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
function $(id) { return document.getElementById(id); }
function apiUrl() {
  var path = location.pathname, mk = '/delivery/', i = path.indexOf(mk);
  var base = i >= 0 ? path.substring(0, i + mk.length) : path.substring(0, path.lastIndexOf('/') + 1).replace(/\/(driver|ride|courier)\/$/, '/');
  return location.protocol + '//' + location.host + base + 'api/boot.php';
}
function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
function call(action, extra) {
  var p = { action: action }; for (var k in (extra || {})) p[k] = extra[k];
  return fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() }, body: JSON.stringify(p) })
    .then(function (r) { return r.text().then(function (t) { var j = null; try { j = JSON.parse(t); } catch (e) { j = null; } return { status: r.status, j: j }; }); });
}
function first(n) { return String(n || '').trim().split(/\s+/)[0] || ''; }
function parseD(s) { var d = new Date(String(s || '').replace(' ', 'T')); return isNaN(d) ? null : d; }
function when(s) {
  var d = parseD(s); if (!d) return '';
  var now = new Date(), day = function (x) { return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); };
  var diff = Math.round((day(now) - day(d)) / 86400000), hm = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  if (diff === 0) return tx('today') + ' ' + hm; if (diff === 1) return tx('yday') + ' ' + hm;
  return d.toLocaleDateString(lang() === 'am' ? 'am-ET' : 'en-GB', { day: 'numeric', month: 'short' }) + ' ' + hm;
}
function short(a) { a = String(a || '').trim(); return a.length > 28 ? a.slice(0, 27).replace(/[\s,]+$/, '') + '…' : a; }
function recent(r) { var d = parseD(r.completed_at || r.created_at); return !!d && (Date.now() - d.getTime()) < 7 * 86400000 + 3600000; }
function host() {
  var h = $('r10'); if (h) return h;
  h = document.createElement('div'); h.id = 'r10'; h.className = 'r10'; h.setAttribute('data-no-i18n', ''); h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-label', tx('title'));
  h.addEventListener('click', onClick); h.addEventListener('input', onInput);
  document.body.appendChild(h); return h;
}
function tripCard(t) {
  var who = [t.driver_name ? first(t.driver_name) : '', t.vehicle_plate || ''].filter(Boolean).join(' · ');
  return '<div class="r10-trip"><span class="r10-ti">' + ic('car') + '</span><span class="r10-tt"><span class="r10-t1">' + esc(when(t.completed_at || t.created_at)) + ' · ' + esc(short(t.pickup_address)) + ' → ' + esc(short(t.dropoff_address)) + '</span>' +
    '<span class="r10-t2">' + esc(who) + '</span></span></div>';
}
function render() {
  var h = host(), b = '';
  var top = '<div class="r10-top"><button type="button" class="r10-back" data-a="back" aria-label="' + esc(tx('back')) + '">' + ic('left') + '</button><h2 class="r10-h">' + esc(tx('title')) + '</h2><span class="r10-sp"></span></div>';
  if (S.st === 'loading') b = '<p class="r10-note" role="status">' + esc(tx('loading')) + '</p>';
  else if (S.st === 'error' || S.st === 'offline') b = '<p class="r10-err" role="alert">' + esc(tx(S.st === 'offline' ? 'off' : 'err')) + '</p><button type="button" class="r10-btn" data-a="retry">' + esc(tx('retry')) + '</button>';
  else if (S.st === 'empty') b = '<p class="r10-note" role="status">' + esc(tx('empty')) + '</p>';
  else if (S.st === 'sent') {
    b = '<div class="r10-ok" role="status"><span class="r10-oi">' + ic('check') + '</span><p class="r10-oh">' + esc(S.sentName ? tx('sent').replace('{n}', S.sentName) : tx('sentNo')) + '</p><p class="r10-os">' + esc(tx('sentSub')) + '</p></div>' +
      '<button type="button" class="r10-btn" data-a="msgs">' + esc(tx('msgs')) + '</button><button type="button" class="r10-btn2" data-a="back">' + esc(tx('done')) + '</button>';
  } else if (S.pick) {
    b = '<p class="r10-q">' + esc(tx('trips')) + '</p>' + S.trips.map(function (t) { return '<button type="button" class="r10-pk' + (S.sel && S.sel.id === t.id ? ' on' : '') + '" data-t="' + esc(t.id) + '">' + tripCard(t).replace('class="r10-trip"', 'class="r10-trip r10-flat"') + '</button>'; }).join('');
  } else {
    var t = S.sel, n = first(t && t.driver_name);
    b = '<div class="r10-tw">' + tripCard(t) + (S.trips.length > 1 ? '<button type="button" class="r10-chg" data-a="pick">' + esc(tx('change')) + '</button>' : '') + '</div>' +
      '<p class="r10-q" id="r10-q">' + esc(tx('what')) + '</p><div class="r10-chips" role="radiogroup" aria-labelledby="r10-q">' +
      KINDS.map(function (k) { return '<button type="button" class="r10-chip' + (S.kind === k ? ' on' : '') + '" role="radio" aria-checked="' + (S.kind === k) + '" data-k="' + k + '">' + esc(tx(k)) + '</button>'; }).join('') + '</div>' +
      '<label class="r10-field"><span class="r10-fl">' + esc(tx('more')) + '</span><textarea id="r10-note" class="r10-in" rows="3" maxlength="300" placeholder="' + esc(tx('ph')) + '">' + esc(S.note) + '</textarea></label>' +
      '<div class="r10-info"><span class="r10-ii">' + ic('message') + '</span><span>' + esc(n ? tx('info').replace('{n}', n) : tx('infoNo')) + '</span></div>' +
      (S.msg ? '<p class="r10-err" role="alert">' + esc(S.msg) + '</p>' : '') +
      '<button type="button" class="r10-btn" data-a="send"' + (S.busy ? ' disabled' : '') + '>' + esc(S.busy ? tx('sending') : tx('send')) + '</button>';
  }
  var key = lang() + '|' + S.st + '|' + S.pick + '|' + S.kind + '|' + S.msg + '|' + S.busy + '|' + (S.sel ? S.sel.id : '') + '|' + S.trips.length + '|' + S.sentName;
  if (h.getAttribute('data-k') === key) return;
  var keep = $('r10-note') ? $('r10-note').value : S.note; S.note = keep;
  h.innerHTML = top + '<div class="r10-body">' + b + '</div>'; h.setAttribute('data-k', key);
  var nt = $('r10-note'); if (nt) nt.value = S.note;
}
function onInput(e) { if (e.target && e.target.id === 'r10-note') S.note = e.target.value; }
function load() {
  S.st = 'loading'; render();
  var off = false; try { off = navigator.onLine === false; } catch (e) { /* online */ }
  if (off) { S.st = 'offline'; render(); return; }
  call('ride_history', {}).then(function (r) {
    if (!r.j || !r.j.success) { S.st = 'error'; render(); return; }
    var rows = ((r.j.data && r.j.data.rides) || []).filter(function (x) { return x.status === 'completed' && x.driver_name && recent(x); }).slice(0, 5);
    S.trips = rows; S.sel = null;
    for (var i = 0; i < rows.length; i++) { if (S.want && String(rows[i].id) === String(S.want)) S.sel = rows[i]; }
    if (!S.sel) S.sel = rows[0] || null;
    S.st = S.sel ? 'form' : 'empty'; render(); focusFirst();
  }, function () { S.st = 'offline'; render(); });
}
function focusFirst() { var h = $('r10'); var b = h && h.querySelector('.r10-back'); if (b) b.focus(); }
function send() {
  if (S.busy || !S.sel) return;
  S.busy = true; S.msg = ''; render();
  call('ride_lost_item', { ride_id: S.sel.id, kind: S.kind, note: S.note.trim() }).then(function (r) {
    S.busy = false;
    if (r.j && r.j.success) { S.st = 'sent'; S.sentName = first(S.sel.driver_name); S.pick = false; render(); focusFirst(); return; }
    var reason = r.j && r.j.reason;
    S.msg = reason === 'already_sent' ? tx('already') : reason === 'too_old' ? tx('old') : tx('fail');
    render();
  }, function () { S.busy = false; S.msg = tx('off'); render(); });
}
function onClick(e) {
  var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
  var a = b.getAttribute('data-a'), k = b.getAttribute('data-k'), t = b.getAttribute('data-t');
  if (k) { S.kind = k; render(); return; }
  if (t) { for (var i = 0; i < S.trips.length; i++) { if (String(S.trips[i].id) === t) S.sel = S.trips[i]; } S.pick = false; S.msg = ''; render(); return; }
  if (a === 'back') { if (S.pick) { S.pick = false; render(); } else close(); return; }
  if (a === 'pick') { S.pick = true; render(); return; }
  if (a === 'retry') { load(); return; }
  if (a === 'send') { send(); return; }
  if (a === 'msgs') { close(); try { if (typeof window.openRideMessages === 'function') window.openRideMessages(); } catch (x) { /* messages screen missing */ } }
}
function close() {
  S.open = false; document.documentElement.removeAttribute('data-r10');
  var h = $('r10'); if (h) { h.removeAttribute('data-k'); h.innerHTML = ''; }
  if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* gone */ } } lastFocus = null;
}
window.etelOpenLostItem = function (rideId) {
  S.want = rideId || 0; S.note = ''; S.kind = 'phone'; S.msg = ''; S.pick = false; S.busy = false; S.sentName = '';
  lastFocus = document.activeElement; S.open = true;
  var tab = document.querySelector('.ride-tabs'); var th = tab ? Math.round(tab.getBoundingClientRect().height) : 64; document.documentElement.style.setProperty('--r10-tab', th + 'px');
  host().removeAttribute('data-k'); document.documentElement.setAttribute('data-r10', '1'); load();
};
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.open) { if (S.pick) { S.pick = false; render(); } else close(); } });
window.addEventListener('etel:lang', function () { if (S.open) window.setTimeout(function () { var h = $('r10'); if (h) h.removeAttribute('data-k'); render(); }, 80); });
})();
