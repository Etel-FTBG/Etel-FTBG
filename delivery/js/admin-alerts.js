/* ETEL Admin - live alerts on top of the notification centre: a sound, a pop-up card and a desktop notification for each NEW item.
   admin-notifications.js hands over the list every few seconds (ETELAlerts.take). What was already seen is remembered in this browser,
   so opening the page does not ring for old items. The server decides who sees what. SOS keeps its own siren (admin-sos.js). */
(function () {
'use strict';
if (window.ETELAlerts) return;
var SEEN = 'etel_alert_seen', PREF = 'etel_alert_prefs', MAX_CARDS = 4;
/* key prefix -> icon, colour, tune: 'ring' repeats until answered, 'soft' plays once, '' is silent */
var KINDS = {
  sos: ['\uD83D\uDEA8', '#e5484d', ''], order: ['\uD83D\uDCE6', '#D4AF37', 'ring'], ride: ['\uD83D\uDE95', '#D4AF37', 'ring'],
  driverapp: ['\uD83E\uDEAA', '#4ea1ff', 'ring'], courier: ['\uD83D\uDEF5', '#4ea1ff', 'ring'], sg: ['\uD83C\uDFEA', '#4ea1ff', 'ring'], agentapp: ['\uD83E\uDD1D', '#4ea1ff', 'ring'],
  payout: ['\uD83D\uDCB8', '#35c07d', 'ring'], vehicle: ['\uD83D\uDE97', '#4ea1ff', 'soft'], driverid: ['\uD83E\uDEAA', '#f5a524', 'soft'],
  rideissue: ['\u26A0\uFE0F', '#f5a524', 'soft'], orderissue: ['\u26A0\uFE0F', '#f5a524', 'soft'], ticket: ['\uD83D\uDCAC', '#f5a524', 'soft'], health: ['\uD83E\uDE7A', '#e5484d', 'soft']
};
var TUNES = { ring: [[784, 0], [988, 0.16], [1319, 0.32], [988, 0.56], [1319, 0.72]], soft: [[660, 0], [880, 0.18]] };
var A = { cards: [], ctx: null, timer: null, title: document.title };
function get(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } }
function put(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
function prefs() { var p = get(PREF, {}); return { sound: p.sound !== false, repeat: p.repeat !== false, volume: typeof p.volume === 'number' ? p.volume : 80 }; }
function setPref(k, v) { var p = get(PREF, {}); p[k] = v; put(PREF, p); }
function kindOf(key) { return KINDS[String(key).split(':')[0]] || null; }

/* ---------- sound ---------- */
function ctx() {
  var C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
  if (!A.ctx) { try { A.ctx = new C(); } catch (e) { return null; } }
  return A.ctx;
}
function play(tune) {
  var p = prefs(), c = ctx(); if (!p.sound || !c || !TUNES[tune]) return;
  if (c.state === 'suspended') { c.resume().catch(function () {}); unlockAsk(true); return; }
  var peak = Math.max(0.0002, p.volume / 100);
  TUNES[tune].forEach(function (n) {
    var o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + n[1];
    o.type = 'triangle'; o.frequency.value = n[0];
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
    o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + 0.37);
  });
  try { if (tune === 'ring' && navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) {}
}
/* Browsers allow sound only after the page has been touched once. */
function unlockAsk(show) {
  var b = document.getElementById('al-unlock');
  if (!show) { if (b) b.remove(); return; }
  if (b) return;
  b = document.createElement('button'); b.type = 'button'; b.id = 'al-unlock'; b.textContent = '\uD83D\uDD07 Tap to turn on alert sounds';
  document.body.appendChild(b);
}
function ringing() { return A.cards.some(function (c) { var k = kindOf(c.key); return k && k[2] === 'ring'; }); }
function schedule() {
  var want = ringing() && prefs().repeat && prefs().sound;
  if (want && !A.timer) A.timer = setInterval(function () { play('ring'); }, window.ETEL_ALERT_REPEAT_MS || 12000);
  if (!want && A.timer) { clearInterval(A.timer); A.timer = null; }
}

/* ---------- cards ---------- */
function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
function stack() {
  var s = document.getElementById('al-stack');
  if (!s) { css(); s = el('div'); s.id = 'al-stack'; s.setAttribute('role', 'region'); s.setAttribute('aria-label', 'New alerts'); s.setAttribute('aria-live', 'assertive'); document.body.appendChild(s); }
  return s;
}
function paint() {
  var s = stack(); s.textContent = '';
  A.cards.slice(0, MAX_CARDS).forEach(function (it) {
    var k = kindOf(it.key), name = String(it.key).split(':')[0];
    var c = el('div', 'al-pop k-' + name); c.style.setProperty('--al', k[1]); c.setAttribute('data-key', it.key);
    var body = el('div', 'al-body'); body.appendChild(el('b', '', it.title)); body.appendChild(el('span', '', it.detail));
    var row = el('div', 'al-row');
    var view = el('button', 'al-view', 'View'); view.type = 'button'; view.setAttribute('data-al', 'view');
    var no = el('button', 'al-no', 'Dismiss'); no.type = 'button'; no.setAttribute('data-al', 'dismiss');
    row.appendChild(view); row.appendChild(no); body.appendChild(row);
    var ic = el('div', 'al-ic', k[0]); ic.setAttribute('aria-hidden', 'true');
    c.appendChild(ic); c.appendChild(body); s.appendChild(c);
  });
  if (A.cards.length > 1) {
    var all = el('button', 'al-all', (A.cards.length > MAX_CARDS ? '+' + (A.cards.length - MAX_CARDS) + ' more - ' : '') + 'Dismiss all'); all.type = 'button'; all.setAttribute('data-al', 'all'); s.appendChild(all);
  }
  document.title = A.cards.length ? '(' + A.cards.length + ') ' + A.title : A.title;
  schedule();
}
function drop(key) { A.cards = A.cards.filter(function (c) { return c.key !== key; }); paint(); }
function view(it) {
  drop(it.key);
  if (window.ETELNotif && window.ETELNotif.mark) window.ETELNotif.mark([it.key]);
  if (it.page && typeof window.switchPage === 'function') window.switchPage(it.page, document.querySelector('.nav-item[data-page="' + it.page + '"]'));
}
function desktop(it) {
  if (!document.hidden || !window.Notification || window.Notification.permission !== 'granted') return;
  var o = { body: it.detail, icon: 'icons/admin-icon-192.png', tag: it.key };
  try { var n = new window.Notification(it.title, o); n.onclick = function () { window.focus(); view(it); n.close(); }; }
  catch (e) { try { navigator.serviceWorker.ready.then(function (r) { r.showNotification(it.title, o); }); } catch (e2) {} }   /* Android Chrome */
}

/* ---------- new items ---------- */
function take(items) {
  var seen = get(SEEN, null), first = !seen, have = {};
  (seen || []).forEach(function (k) { have[k] = 1; });
  var fresh = [], alive = {};
  (items || []).forEach(function (it) {
    alive[it.key] = it;
    if (have[it.key]) return;
    have[it.key] = 1; (seen = seen || []).push(it.key);
    var k = kindOf(it.key);
    if (!first && !it.read && k && !(it.key.indexOf('health:') === 0 && it.severity !== 'critical')) fresh.push(it);
  });
  put(SEEN, (seen || []).slice(-800));
  var before = A.cards.length;
  A.cards = A.cards.filter(function (c) { return alive[c.key] && !alive[c.key].read; });   /* solved or read elsewhere: the card goes */
  if (!fresh.length) { if (A.cards.length !== before) paint(); return; }
  A.cards = fresh.concat(A.cards);
  paint();
  if (fresh.some(function (f) { return kindOf(f.key)[2] === 'ring'; })) play('ring');
  else if (fresh.some(function (f) { return kindOf(f.key)[2] === 'soft'; })) play('soft');
  fresh.slice(0, 3).forEach(desktop);
}

/* ---------- settings button ---------- */
function panel() {
  var old = document.getElementById('al-panel'); if (old) { old.remove(); return; }
  css();
  var p = prefs(), d = el('div'); d.id = 'al-panel';
  d.innerHTML = '<b>Alerts</b>' +
    '<label><input type="checkbox" id="al-sound"> Sound</label>' +
    '<label><input type="checkbox" id="al-repeat"> Keep ringing until I answer</label>' +
    '<label>Volume <input type="range" id="al-vol" min="10" max="100" step="10"></label>' +
    '<button type="button" id="al-test">Test sound</button><button type="button" id="al-desk"></button>' +
    '<button type="button" id="al-phone" disabled>Phone alerts...</button>' +
    '<p id="al-note">Phone alerts reach this device even when Admin is closed.</p>';
  document.body.appendChild(d);
  d.querySelector('#al-sound').checked = p.sound; d.querySelector('#al-repeat').checked = p.repeat; d.querySelector('#al-vol').value = p.volume;
  var desk = d.querySelector('#al-desk'), state = window.Notification ? window.Notification.permission : 'no';
  desk.textContent = state === 'granted' ? 'Desktop notifications are on' : state === 'denied' ? 'Notifications are blocked in the browser' : state === 'no' ? 'This browser has no notifications' : 'Turn on desktop notifications';
  desk.disabled = state !== 'default';
  d.addEventListener('change', function (e) {
    if (e.target.id === 'al-sound') setPref('sound', e.target.checked);
    else if (e.target.id === 'al-repeat') setPref('repeat', e.target.checked);
    else if (e.target.id === 'al-vol') setPref('volume', parseInt(e.target.value, 10));
    mark(); schedule();
  });
  d.querySelector('#al-test').addEventListener('click', function () { var c = ctx(); if (c && c.state === 'suspended') c.resume().then(function () { play('ring'); }); else play('ring'); });
  phoneButton(d.querySelector('#al-phone'), d.querySelector('#al-note'));
  desk.addEventListener('click', function () { window.Notification.requestPermission().then(function () { d.remove(); panel(); }); });
}
/* Phone alerts: the server pushes each new request to this admin's devices. The choice is kept on the server. */
function phoneButton(b, note) {
  var on = 0;
  function show(x) { on = x.on ? 1 : 0; b.disabled = false; b.textContent = on ? 'Turn off phone alerts' : 'Turn on phone alerts'; }
  function call(body) {
    return window.AdminKit.api('admin_push_alerts', body).then(function (r) { if (!window.AdminKit.okRes(r)) throw new Error(); return window.AdminKit.data(r); });
  }
  call({}).then(show, function () { b.textContent = 'Phone alerts: upload is not complete'; });
  b.addEventListener('click', function () {
    var want = on ? 0 : 1; b.disabled = true;
    var ask = want && window.Notification && window.Notification.permission === 'default' ? window.Notification.requestPermission() : Promise.resolve();
    ask.then(function () {
      /* register this browser; inside the ETEL app the app has already registered the phone */
      if (!want || typeof window.ensureAdminPushSubscribed !== 'function') return null;
      return Promise.race([window.ensureAdminPushSubscribed(), new Promise(function (r) { setTimeout(r, 6000); })]).catch(function () {});
    }).then(function () { return call({ on: want }); }).then(function (x) {
      show(x);
      if (x.on && !x.devices) note.textContent = 'No device is registered yet. Allow notifications in this browser, then turn it on again.';
      else note.textContent = x.on ? 'On. A test notification was sent.' : 'Off.';
    }, function () { b.disabled = false; note.textContent = 'Could not change it. Check the connection.'; });
  });
}
function mark() { var b = document.getElementById('al-btn'); if (b) b.textContent = prefs().sound ? '\uD83D\uDD0A' : '\uD83D\uDD07'; }
function place() {
  var b = document.getElementById('al-btn'), bell = document.getElementById('nt-bell');
  if (b && bell && bell.parentNode && b.nextSibling !== bell) bell.parentNode.insertBefore(b, bell);
}
function addButton() {
  if (document.getElementById('al-btn')) return;
  var host = document.querySelector('.header-right') || document.querySelector('.header'); if (!host) return;
  css();
  var b = el('button'); b.type = 'button'; b.id = 'al-btn'; b.setAttribute('aria-label', 'Alert sound settings'); b.title = 'Alert sound settings';
  host.appendChild(b); mark(); place(); window.addEventListener('resize', function () { setTimeout(place, 50); });
}
function css() {
  if (document.getElementById('al-css')) return;
  var s = document.createElement('style'); s.id = 'al-css';
  s.textContent = [
    '#al-btn{width:38px;height:38px;border-radius:12px;border:1px solid var(--line,#2a3558);background:transparent;color:inherit;cursor:pointer;font-size:17px;margin-right:6px;align-self:center;flex:0 0 auto}',
    '#al-stack{position:fixed;z-index:100000;right:16px;top:72px;width:360px;max-width:calc(100vw - 24px);max-height:calc(100vh - 90px);overflow:auto;display:flex;flex-direction:column;gap:10px}',
    '.al-pop{display:flex;gap:12px;padding:14px;border-radius:18px;background:linear-gradient(135deg,#0b1b4d,#14285f)!important;border:1px solid rgba(212,175,55,.55)!important;border-left:5px solid var(--al)!important;box-shadow:0 14px 40px rgba(0,0,0,.38);animation:al-in .32s cubic-bezier(.2,.9,.3,1.2)}',
    '.al-ic{flex:0 0 46px;height:46px;border-radius:14px;display:flex;align-items:center;justify-content:center;font-size:23px;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px var(--al);animation:al-pulse 1.6s ease-in-out infinite}',
    '.al-body{flex:1;min-width:0}.al-body b{display:block;font-size:15px;color:#f6e7b0!important;-webkit-text-fill-color:#f6e7b0!important;background:none!important}.al-body span{display:block;font-size:13px;color:#d5def2!important;-webkit-text-fill-color:#d5def2!important;background:none!important;word-break:break-word;margin-top:2px}',
    '.al-row{display:flex;gap:8px;margin-top:10px}.al-row button,.al-all{border-radius:10px;padding:8px 16px;font-size:13px;font-weight:700;cursor:pointer;border:1px solid rgba(255,255,255,.22);background:transparent!important;color:#fff!important}',
    '.al-row .al-view{background:linear-gradient(135deg,#f1d47a,#D4AF37)!important;color:#0b1b4d!important;border-color:#D4AF37}',
    '.al-all{background:#0b1b4d!important;align-self:flex-end}',
    '.k-sos{animation:al-in .32s,al-red 1s ease-in-out infinite alternate}',
    '#al-panel{position:fixed;z-index:100001;right:16px;top:66px;width:270px;padding:16px;border-radius:16px;background:#0b1b4d;color:#fff;border:1px solid #D4AF37;box-shadow:0 14px 40px rgba(0,0,0,.4);font-size:13px;display:flex;flex-direction:column;gap:10px}',
    '#al-panel b{color:#f6e7b0;font-size:15px}#al-panel label{display:flex;gap:8px;align-items:center;color:#fff}#al-panel input[type=range]{flex:1}',
    '#al-panel button{padding:9px;border-radius:10px;border:1px solid #D4AF37;background:transparent;color:#fff;cursor:pointer}#al-panel button:disabled{opacity:.7;cursor:default}#al-panel p{margin:0;font-size:12px;color:#c9d3e8}',
    '#al-unlock{position:fixed;z-index:100002;left:50%;transform:translateX(-50%);bottom:18px;padding:12px 18px;border-radius:99px;border:0;background:#D4AF37;color:#0b1b4d;font-weight:800;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.35)}',
    '@media (max-width:768px){#al-stack{left:12px;right:12px;width:auto;top:64px}#al-panel{right:12px}}',
    '@keyframes al-in{from{opacity:0;transform:translateX(40px)}to{opacity:1;transform:none}}@keyframes al-pulse{50%{transform:scale(1.09)}}@keyframes al-red{to{box-shadow:0 0 0 4px rgba(229,72,77,.55)}}',
    '@media (prefers-reduced-motion:reduce){.al-pop,.al-ic,.k-sos{animation:none}}'
  ].join('');
  document.head.appendChild(s);
}
function onClick(e) {
  if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume().catch(function () {});
  var t = e.target.closest ? e.target.closest('[data-al],#al-btn,#al-unlock') : null; if (!t) return;
  if (t.id === 'al-btn') { panel(); return; }
  if (t.id === 'al-unlock') { var c = ctx(); if (c) c.resume().then(function () { play(ringing() ? 'ring' : 'soft'); }); unlockAsk(false); return; }
  var act = t.getAttribute('data-al');
  if (act === 'all') { A.cards = []; paint(); return; }
  var card = t.closest('.al-pop'); if (!card) return;
  var key = card.getAttribute('data-key');
  A.cards.forEach(function (it) { if (it.key === key) { if (act === 'view') view(it); else drop(key); } });
}
function install() { addButton(); setTimeout(place, 300); document.addEventListener('click', onClick); }
window.ETELAlerts = { take: take };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
