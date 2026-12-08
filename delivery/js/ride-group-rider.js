/* ETEL Ride - Group trip: rider control tools (additive; js/ride-group.js works without this file).
   In "My group" (#rgp-main) it adds one card (#rgr) with:
   - the driver's star rating and trips, and a note when the driver closed the seats
   - Share trip (live link for the lead rider, a text for the others)
   - Change my drop-off (the place set on the Book tab), before the trip starts
   - a small group chat with the other riders and the driver
   After a finished group trip a small card asks the rider to rate the driver (1-5 stars, once).
   No inline handlers; every server text goes through esc(). The sheet repaints every 7 seconds, so the card is put back and the typed text is kept. */
(function () {
'use strict';
if (window.__etelRideGroupRider) return;
window.__etelRideGroupRider = true;

var T = {
  en: { rating: 'rating', ratings: 'ratings', trips: 'trips', newDrv: 'New driver', closed: 'The driver closed the seats: no new riders can join.', share: 'Share trip', drop: 'Change my drop-off', chat: 'Group chat',
    shareText: 'I am on an ETEL Ride group trip', copied: 'Trip details copied. Paste them to your contact.', noDrop: 'First set your new drop-off place on the Book tab, then tap again.', sure: 'Change your drop-off to', price: 'Your share may change.',
    dropDone: 'Drop-off changed.', send: 'Send', hint: 'Write a message', none: 'No messages yet. Say hello to the group.', driver: 'Driver', you: 'You', fail: 'Could not do that. Please try again.', net: 'Network error',
    rateTitle: 'How was your driver?', rateSub: 'Your group trip is done. Tap the stars.', skip: 'Not now', thanks: 'Thank you for rating!' },
  am: { rating: 'ደረጃ', ratings: 'ደረጃዎች', trips: 'ጉዞዎች', newDrv: 'አዲስ ሹፌር', closed: 'ሹፌሩ መቀመጫዎችን ዘግቷል: አዲስ ተሳፋሪ መቀላቀል አይችልም።', share: 'ጉዞ አጋራ', drop: 'መውረጃዬን ቀይር', chat: 'የቡድን ውይይት',
    shareText: 'በኢቴል ራይድ የቡድን ጉዞ ላይ ነኝ', copied: 'የጉዞ መረጃ ተቀድቷል። ለሚያምኑት ሰው ይለጥፉ።', noDrop: 'መጀመሪያ አዲሱን መውረጃ በ"ቦታ ማስያዝ" ገጽ ያስቀምጡ፣ ከዚያ እንደገና ይንኩ።', sure: 'መውረጃዎን ወደዚህ ይቀይሩ', price: 'ድርሻዎ ሊቀየር ይችላል።',
    dropDone: 'መውረጃ ተቀይሯል።', send: 'ላክ', hint: 'መልእክት ይጻፉ', none: 'እስካሁን መልእክት የለም። ቡድኑን ሰላም ይበሉ።', driver: 'ሹፌር', you: 'እርስዎ', fail: 'አልተሳካም። እባክዎ እንደገና ይሞክሩ።', net: 'የኔትወርክ ችግር',
    rateTitle: 'ሹፌርዎ እንዴት ነበር?', rateSub: 'የቡድን ጉዞዎ ተጠናቋል። ኮከቦችን ይንኩ።', skip: 'አሁን አይሁን', thanks: 'ደረጃ ስለሰጡ እናመሰግናለን!' }
};
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k) { return (T[lang()] || T.en)[k] || T.en[k] || k; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
function api(action, body) {
  return fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() },
    body: JSON.stringify(Object.assign({ action: action }, body || {})) }).then(function (r) { return r.json(); });
}
function say(m, kind) { if (typeof window.toast === 'function') window.toast(m, kind === 'err' ? 'err' : 'ok'); else if (typeof window.showToast === 'function') window.showToast(m, kind === 'err' ? 'err' : 'success'); }
function msg(res) { return (res && (res.message || (res.data && res.data.message))) || tx('fail'); }

function css() {
  if (document.getElementById('rgr-css')) return;
  var s = document.createElement('style'); s.id = 'rgr-css';
  s.textContent = '#rgr .rgr-line{font-size:13px;margin:0 0 8px;color:#D8D8E6 !important;-webkit-text-fill-color:#D8D8E6 !important}' +
    '#rgr .rgr-note{font-size:12.5px;margin:0 0 10px;padding:8px 10px;border-radius:12px;background:rgba(255,138,128,.12);border:1px solid rgba(255,138,128,.35);color:#FFB4AB !important;-webkit-text-fill-color:#FFB4AB !important}' +
    '#rgr .rgr-btns{display:flex;gap:8px;flex-wrap:wrap}#rgr .rgr-btn{flex:1 1 30%;min-width:96px;padding:11px 6px;border-radius:12px;border:1px solid rgba(212,175,55,.5);background:rgba(212,175,55,.10);font:inherit;font-weight:700;font-size:12.5px;cursor:pointer;color:#F6E7B0 !important;-webkit-text-fill-color:#F6E7B0 !important}' +
    '#rgr .rgr-btn:disabled{opacity:.5}' +
    '#rgr .rgr-chat{margin-top:10px}#rgr .rgr-log{max-height:170px;overflow-y:auto;padding:6px;border-radius:12px;background:rgba(0,0,0,.25);border:1px solid rgba(255,255,255,.08)}' +
    '#rgr .rgr-m{margin:4px 0;font-size:12.5px;line-height:1.4;color:#EDEDF5 !important;-webkit-text-fill-color:#EDEDF5 !important}#rgr .rgr-m b{color:#F6E7B0 !important;-webkit-text-fill-color:#F6E7B0 !important}#rgr .rgr-m.me{text-align:right}' +
    '#rgr .rgr-in{display:flex;gap:6px;margin-top:8px}#rgr .rgr-in input{flex:1;min-width:0;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);font:inherit;font-size:13px;color:#fff !important;-webkit-text-fill-color:#fff !important}' +
    '#rgr .rgr-in button{padding:10px 14px;border-radius:10px;border:0;font:inherit;font-weight:800;cursor:pointer;background:linear-gradient(135deg,#FFE9A8,#D4AF37);color:#1a1a2e !important;-webkit-text-fill-color:#1a1a2e !important}' +
    '#rgr-rate{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;z-index:20001;width:min(420px,calc(100vw - 24px));padding:16px;border-radius:20px;text-align:center;font-family:Outfit,sans-serif;background:linear-gradient(180deg,#171726,#0a0a12);border:1px solid rgba(212,175,55,.5);box-shadow:0 12px 40px rgba(0,0,0,.5)}' +
    '#rgr-rate *{color:#EDEDF5 !important;-webkit-text-fill-color:#EDEDF5 !important}#rgr-rate b{font-size:16px;color:#F6E7B0 !important;-webkit-text-fill-color:#F6E7B0 !important}' +
    '#rgr-rate .rgr-stars{display:flex;justify-content:center;gap:6px;margin:10px 0}#rgr-rate .rgr-star{font-size:34px;line-height:1;border:0;background:transparent;cursor:pointer;color:#D4AF37 !important;-webkit-text-fill-color:#D4AF37 !important;padding:2px}' +
    '#rgr-rate .rgr-skip{border:0;background:transparent;font:inherit;font-size:12.5px;cursor:pointer;text-decoration:underline}';
  document.head.appendChild(s);
}

var cache = { at: 0, g: null }, chatOpen = false, draft = '', msgs = [], lastId = 0, chatG = 0, chatT = null, injecting = false, focusIn = false;
function mine(force) {
  if (!force && Date.now() - cache.at < 4000) return Promise.resolve(cache.g);
  return api('ride_group_mine', {}).then(function (res) { cache = { at: Date.now(), g: (res && res.success && res.data) ? res.data.group : null }; return cache.g; }).catch(function () { return cache.g; });
}

function stars(n) { var s = ''; for (var i = 1; i <= 5; i++) s += (i <= Math.round(n)) ? '★' : '☆'; return s; }
function driverLine(g) {
  var d = g.driver; if (!d) return '';
  if (!d.rating_count) return '<p class="rgr-line">' + esc(tx('driver')) + ': ' + esc(tx('newDrv')) + (d.trips ? ' &middot; ' + esc(d.trips) + ' ' + esc(tx('trips')) : '') + '</p>';
  return '<p class="rgr-line">' + esc(tx('driver')) + ': <b style="color:#D4AF37 !important;-webkit-text-fill-color:#D4AF37 !important">' + stars(d.rating) + ' ' + esc(d.rating) + '</b> (' + esc(d.rating_count) + ' ' + esc(d.rating_count === 1 ? tx('rating') : tx('ratings')) + ')' +
    (d.trips ? ' &middot; ' + esc(d.trips) + ' ' + esc(tx('trips')) : '') + '</p>';
}
function chatHtml() {
  var h = '<div class="rgr-chat"><div class="rgr-log" id="rgr-log">';
  if (!msgs.length) h += '<div class="rgr-m" style="opacity:.7">' + esc(tx('none')) + '</div>';
  msgs.forEach(function (m) {
    h += '<div class="rgr-m' + (m.me ? ' me' : '') + '"><b>' + esc(m.me ? tx('you') : m.name) + (m.driver && !m.me ? ' (' + esc(tx('driver')) + ')' : '') + ':</b> ' + esc(m.text) + '</div>';
  });
  return h + '</div><div class="rgr-in"><input type="text" id="rgr-text" maxlength="200" autocomplete="off" placeholder="' + esc(tx('hint')) + '" value="' + esc(draft) + '"><button type="button" data-rgr="send">' + esc(tx('send')) + '</button></div></div>';
}
function cardHtml(g) {
  var before = (g.state === 'open' || g.state === 'driver_coming');
  var h = '<div class="rgp-card gx-card" id="rgr" data-g="' + esc(g.id) + '">' + driverLine(g);
  if (g.locked && before) h += '<div class="rgr-note">' + esc(tx('closed')) + '</div>';
  h += '<div class="rgr-btns"><button type="button" class="rgr-btn" data-rgr="share">' + esc(tx('share')) + '</button>' +
    (before && !g.i_paid ? '<button type="button" class="rgr-btn" data-rgr="drop">' + esc(tx('drop')) + '</button>' : '') +
    '<button type="button" class="rgr-btn" data-rgr="chat">' + esc(tx('chat')) + '</button></div>';
  if (chatOpen) h += chatHtml();
  return h + '</div>';
}

function scrollLog() { var l = document.getElementById('rgr-log'); if (l) l.scrollTop = l.scrollHeight; }
function loadChat(g, then) {
  if (chatG !== g.id) { chatG = g.id; msgs = []; lastId = 0; }
  api('ride_group_chat_list', { group_id: g.id, after_id: lastId }).then(function (res) {
    var list = (res && res.success && res.data && res.data.messages) || [];
    if (list.length) { msgs = msgs.concat(list).slice(-80); lastId = list[list.length - 1].id; }
    if (then) then(list.length > 0);
  }).catch(function () { if (then) then(false); });
}
function stopChat() { if (chatT) { clearInterval(chatT); chatT = null; } }
function startChat(g) {
  stopChat();
  chatT = setInterval(function () {
    if (!document.getElementById('rgr') || !chatOpen) { stopChat(); return; }
    loadChat(g, function (changed) { if (changed) paintChatOnly(); });
  }, 6000);
}
function paintChatOnly() {
  var box = document.getElementById('rgr'); if (!box || !chatOpen) return;
  var log = document.getElementById('rgr-log'); if (!log) return;
  var html = chatHtml(), tmp = document.createElement('div'); tmp.innerHTML = html;
  var nl = tmp.querySelector('#rgr-log'); if (nl) { log.innerHTML = nl.innerHTML; scrollLog(); }
}

function inject() {
  if (injecting) return;
  var main = document.getElementById('rgp-main'); if (!main || document.getElementById('rgr')) return;
  injecting = true;
  mine(false).then(function (g) {
    injecting = false;
    var m2 = document.getElementById('rgp-main'); if (!g || !m2 || document.getElementById('rgr')) return;
    css();
    var tmp = document.createElement('div'); tmp.innerHTML = cardHtml(g);
    m2.appendChild(tmp.firstChild);
    if (chatOpen) {
      loadChat(g, function () { paintChatOnly(); startChat(g); });
      var inp = document.getElementById('rgr-text'); if (inp && focusIn) { inp.focus(); try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) { /* ok */ } }
    }
  }).catch(function () { injecting = false; });
}

function shareTrip(g, btn) {
  var base = tx('shareText') + ': ' + (g.pickup_address || '...') + ' -> ' + (g.dropoff_address || '...') + (g.driver && g.driver.plate ? '. ' + (g.driver.plate) : '');
  function out(url) {
    var text = base + (url ? '\n' + url : '');
    if (navigator.share) { navigator.share({ text: text }).catch(function () { /* cancelled */ }); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(function () { say(tx('copied')); }, function () { window.prompt('', text); }); return; }
    window.prompt('', text);
  }
  if (btn) btn.disabled = true;
  var done = function (url) { if (btn) btn.disabled = false; out(url); };
  if (!g.ride_id) { done(''); return; }
  api('ride_get_share_link', { ride_id: g.ride_id }).then(function (res) { done((res && res.success && res.data && res.data.share_url) || ''); }).catch(function () { done(''); });
}
function changeDrop(g, btn) {
  var d = window.RIDE && RIDE.dropoffLatLng, addr = (document.getElementById('dropoff-input') || {}).value || '';
  if (!d) { say(tx('noDrop'), 'err'); return; }
  if (!window.confirm(tx('sure') + ' ' + (addr || '...') + '? ' + tx('price'))) return;
  btn.disabled = true;
  api('ride_group_change_drop', { group_id: g.id, dropoff_lat: d.lat, dropoff_lng: d.lng, dropoff_addr: addr }).then(function (res) {
    btn.disabled = false;
    if (res && res.success) { cache.at = 0; say(tx('dropDone')); } else say(msg(res), 'err');
  }).catch(function () { btn.disabled = false; say(tx('net'), 'err'); });
}
function sendChat(g) {
  var inp = document.getElementById('rgr-text'); if (!inp) return;
  var text = inp.value.trim(); if (!text) return;
  inp.value = ''; draft = '';
  api('ride_group_chat_send', { group_id: g.id, text: text }).then(function (res) {
    if (!(res && res.success)) { say(msg(res), 'err'); draft = text; var i2 = document.getElementById('rgr-text'); if (i2) i2.value = text; return; }
    loadChat(g, function () { paintChatOnly(); });
  }).catch(function () { say(tx('net'), 'err'); });
}

document.addEventListener('input', function (e) { if (e.target && e.target.id === 'rgr-text') draft = e.target.value; });
document.addEventListener('focusin', function (e) { if (e.target && e.target.id === 'rgr-text') focusIn = true; });
document.addEventListener('focusout', function (e) { if (e.target && e.target.id === 'rgr-text') focusIn = false; });
document.addEventListener('keydown', function (e) {
  if (e.key === 'Enter' && e.target && e.target.id === 'rgr-text') { e.preventDefault(); mine(false).then(function (g) { if (g) sendChat(g); }); }
});
document.addEventListener('click', function (e) {
  var t = e.target && e.target.closest ? e.target.closest('[data-rgr]') : null; if (!t) return;
  var what = t.getAttribute('data-rgr');
  if (what === 'chat') {
    chatOpen = !chatOpen;
    var old = document.getElementById('rgr'); if (old) old.remove();
    if (!chatOpen) stopChat();
    inject(); return;
  }
  mine(false).then(function (g) {
    if (!g) return;
    if (what === 'share') shareTrip(g, t);
    else if (what === 'drop') changeDrop(g, t);
    else if (what === 'send') sendChat(g);
  });
});

/* After the trip: ask for stars once. */
function skipKey(id) { return 'rgr_skip_' + id; }
function askRating() {
  if (document.getElementById('rgr-rate') || document.getElementById('rgp-sheet') || !token()) return;   // never on top of the open group sheet
  api('ride_group_to_rate', {}).then(function (res) {
    var g = res && res.success && res.data && res.data.group; if (!g) return;
    try { if (sessionStorage.getItem(skipKey(g.id))) return; } catch (e) { /* private window */ }
    css();
    var box = document.createElement('div'); box.id = 'rgr-rate';
    var h = '<b>' + esc(tx('rateTitle')) + '</b>' + (g.driver && g.driver.name ? '<div style="font-size:13px;margin-top:2px">' + esc(g.driver.name) + '</div>' : '') +
      '<div style="font-size:12.5px;opacity:.8;margin-top:2px">' + esc(tx('rateSub')) + '</div><div class="rgr-stars">';
    for (var i = 1; i <= 5; i++) h += '<button type="button" class="rgr-star" data-star="' + i + '" aria-label="' + i + '">☆</button>';
    box.innerHTML = h + '</div><button type="button" class="rgr-skip" data-skip="1">' + esc(tx('skip')) + '</button>';
    box.addEventListener('click', function (ev) {
      var s = ev.target.closest ? ev.target.closest('[data-star]') : null, k = ev.target.closest ? ev.target.closest('[data-skip]') : null;
      if (k) { try { sessionStorage.setItem(skipKey(g.id), '1'); } catch (e) { /* ok */ } box.remove(); return; }
      if (!s) return;
      var n = parseInt(s.getAttribute('data-star'), 10);
      Array.prototype.forEach.call(box.querySelectorAll('[data-star]'), function (b) { b.textContent = parseInt(b.getAttribute('data-star'), 10) <= n ? '★' : '☆'; b.disabled = true; });
      api('ride_group_rate', { group_id: g.id, stars: n }).then(function (r2) {
        if (r2 && r2.success) { say(tx('thanks')); box.remove(); } else { say(msg(r2), 'err'); box.remove(); }
      }).catch(function () { say(tx('net'), 'err'); box.remove(); });
    });
    document.body.appendChild(box);
  }).catch(function () { /* no prompt */ });
}

var sheetWas = false;
var obs = new MutationObserver(function () {
  var open = !!document.getElementById('rgp-sheet');
  if (sheetWas && !open) setTimeout(askRating, 1500);   // the sheet was just closed: a good moment to ask
  sheetWas = open;
  if (document.getElementById('rgp-main') && !document.getElementById('rgr')) inject();
});
function start() { obs.observe(document.body, { childList: true, subtree: true }); inject(); setTimeout(askRating, 5000); setInterval(function () { if (!document.hidden) askRating(); }, 120000); }
if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
