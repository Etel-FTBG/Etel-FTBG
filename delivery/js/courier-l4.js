/* ETEL Courier L4 - the Problem button (Phase 2 follow-up). Phones only.
   On every accepted order card (Active tab) a red-outline "Problem" button opens a sheet with four reasons: shop closed or not ready, customer not
   answering, wrong address, accident or vehicle broke. "Send report" sends it to the team ONLY (api courier_report_problem -> the Order issues list and the
   admin notification centre). The courier KEEPS the order; staff decide. No signal: a plain message, nothing is queued. Amharic is a DRAFT. */
(function () {
  'use strict';
  var SPRITE = (function () {
    var s = document.querySelector('script[src*="courier-l4.js"]');
    return ((s && s.getAttribute('src')) || '../js/courier-l4.js').replace(/js\/courier-l4\.js.*$/, 'img/etel-icons.svg');
  })();
  var AM = { 'Problem': '\u127d\u130d\u122d', 'What is the problem?': '\u127d\u130d\u1229 \u121d\u1295\u12f5\u1295 \u1290\u12cd?', 'Shop is closed or not ready': '\u1231\u1241 \u12dd\u130d \u1290\u12cd \u12c8\u12ed\u121d \u12dd\u130d\u1301 \u12a0\u12ed\u12f0\u1208\u121d', 'Customer is not answering': '\u12f0\u1295\u1260\u129b\u12cd \u12a0\u12ed\u1218\u120d\u1235\u121d', 'Wrong address': '\u12e8\u1270\u1233\u1233\u1270 \u12a0\u12f5\u122b\u123b', 'I had an accident or my vehicle broke down': '\u12a0\u12f0\u130b \u12a0\u130b\u1325\u121e\u129b\u120d \u12c8\u12ed\u121d \u1270\u123d\u12a8\u122d\u12ab\u122a\u12ec \u1270\u1260\u120b\u123d\u1277\u120d', 'Add a note (optional)': '\u121b\u1235\u1273\u12c8\u123b \u1328\u121d\u122d (\u12a0\u121b\u122b\u132d)', 'Only the team sees this. You keep your order.': '\u12ed\u1205\u1295 \u1261\u12f5\u1291 \u1265\u127b \u1290\u12cd \u12e8\u121a\u12eb\u12e8\u12cd\u1362 \u1275\u12d5\u12db\u12d9 \u1260\u12a5\u1305\u12ce \u12ed\u1246\u12eb\u120d\u1362', 'Send report': '\u122a\u1356\u122d\u1275 \u120b\u12ad', 'Cancel': '\u1230\u122d\u12dd', 'Close': '\u12dd\u130b', 'Report sent. The team will follow up. You keep your order.': '\u122a\u1356\u122d\u1271 \u1270\u120d\u12b3\u120d\u1362 \u1261\u12f5\u1291 \u12ed\u12a8\u1273\u1270\u120b\u120d\u1362 \u1275\u12d5\u12db\u12d9 \u1260\u12a5\u1305\u12ce \u12ed\u1246\u12eb\u120d\u1362', 'Could not send. Check your signal and try again.': '\u1218\u120b\u12ad \u12a0\u120d\u1270\u127b\u1208\u121d\u1362 \u1294\u1275\u12c8\u122d\u12ad\u12ce\u1295 \u12eb\u1228\u130b\u130d\u1321\u1293 \u12f0\u130d\u1218\u12cd \u12ed\u121e\u12ad\u1229\u1362', 'Reported': '\u122a\u1356\u122d\u1275 \u1270\u12f0\u122d\u1313\u120d' };
  var KINDS = [['shop_closed', 'Shop is closed or not ready'], ['no_answer', 'Customer is not answering'], ['wrong_address', 'Wrong address'], ['accident', 'I had an accident or my vehicle broke down']];
  var DONE = {}, CUR = null, KIND = '', SENDING = false;
  function lang() { try { return (localStorage.getItem('etel_lang') || 'en').indexOf('am') === 0 ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function T(s) { return lang() === 'am' && AM[s] ? AM[s] : s; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="' + SPRITE + '#i-' + n + '"/></svg>'; }
  function $(id) { return document.getElementById(id); }
  function orderOf(code) { var l = window._activeOrders || []; for (var i = 0; i < l.length; i++) if (String(l[i].order_code) === code) return l[i]; return null; }

  function build() {
    var s = $('l4-sheet'); if (s) return s;
    var sc = document.createElement('div'); sc.id = 'l4-scrim'; sc.hidden = true; sc.addEventListener('click', close);
    s = document.createElement('div'); s.id = 'l4-sheet'; s.hidden = true; s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-labelledby', 'l4-h');
    document.body.appendChild(sc); document.body.appendChild(s);
    s.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return;
      var f = s.querySelectorAll('button:not([hidden]):not([disabled]), input'); if (!f.length) return;
      var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    });
    return s;
  }
  function close() { var s = $('l4-sheet'), sc = $('l4-scrim'); if (s) s.hidden = true; if (sc) sc.hidden = true; document.documentElement.classList.remove('l4-open'); if (CUR && CUR.btn) { try { CUR.btn.focus(); } catch (e) { /* the card may be gone */ } } CUR = null; }
  function head() { return '<div class="l4-grab" aria-hidden="true"></div><div class="l4-top"><h2 id="l4-h">' + esc(T('What is the problem?')) + '</h2><button type="button" id="l4-x" aria-label="' + esc(T('Close')) + '">' + ic('x') + '</button></div>'; }
  function open(o, btn) {
    var s = build(); CUR = { o: o, btn: btn }; KIND = ''; SENDING = false;
    s.innerHTML = head() +
      '<div class="l4-opts" role="group" aria-label="' + esc(T('What is the problem?')) + '">' + KINDS.map(function (k) { return '<button type="button" class="l4-opt" data-k="' + k[0] + '" aria-pressed="false"><span>' + esc(T(k[1])) + '</span>' + ic('check') + '</button>'; }).join('') + '</div>' +
      '<input type="text" id="l4-note" maxlength="300" autocomplete="off" aria-label="' + esc(T('Add a note (optional)')) + '" placeholder="' + esc(T('Add a note (optional)')) + '">' +
      '<p class="l4-hint">' + esc(T('Only the team sees this. You keep your order.')) + '</p>' +
      '<p class="l4-msg" id="l4-msg" role="alert" hidden></p>' +
      '<button type="button" class="l4-gold" id="l4-send" disabled>' + ic('check') + '<span>' + esc(T('Send report')) + '</span></button>' +
      '<button type="button" class="l4-cancel" id="l4-cancel">' + esc(T('Cancel')) + '</button>';
    $('l4-x').addEventListener('click', close); $('l4-cancel').addEventListener('click', close);
    var opts = s.querySelectorAll('.l4-opt');
    for (var i = 0; i < opts.length; i++) opts[i].addEventListener('click', function () {
      KIND = this.getAttribute('data-k');
      for (var j = 0; j < opts.length; j++) opts[j].setAttribute('aria-pressed', opts[j] === this ? 'true' : 'false');
      $('l4-send').disabled = false;
    });
    $('l4-send').addEventListener('click', send);
    $('l4-scrim').hidden = false; s.hidden = false; document.documentElement.classList.add('l4-open');
    try { opts[0].focus(); } catch (e) { /* not focusable yet */ }
  }
  function msg(t) { var m = $('l4-msg'); if (!m) return; m.textContent = t || ''; m.hidden = !t; }
  function send() {
    if (SENDING || !KIND || !CUR) return;
    var o = CUR.o, btn = CUR.btn, b = $('l4-send'), note = ($('l4-note') && $('l4-note').value || '').slice(0, 300);
    SENDING = true; b.disabled = true; msg('');
    var tok = ''; try { tok = Auth.getToken(); } catch (e) { tok = ''; }
    fetch(ETEL.api + '?action=courier_report_problem', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok }, body: JSON.stringify({ order_id: o.id, kind: KIND, note: note }) })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        if (!(r && r.success)) throw new Error('fail');
        DONE[String(o.order_code)] = 1; mark(btn);
        var s = $('l4-sheet'); if (!s) return;
        s.innerHTML = head() + '<p class="l4-ok" role="status">' + ic('check') + '<span>' + esc(T('Report sent. The team will follow up. You keep your order.')) + '</span></p><button type="button" class="l4-gold" id="l4-done"><span>' + esc(T('Close')) + '</span></button>';
        $('l4-x').addEventListener('click', close); $('l4-done').addEventListener('click', close);
        try { $('l4-done').focus(); } catch (e) { /* ignore */ }
      })
      .catch(function () { SENDING = false; if ($('l4-send')) $('l4-send').disabled = false; msg(T('Could not send. Check your signal and try again.')); });
  }
  function mark(btn) { if (btn && btn.isConnected) { var sp = btn.querySelector('span'); if (sp) sp.textContent = T('Problem') + ' \u00b7 ' + T('Reported'); } }

  function patch() {
    var box = $('active-content'); if (!box) return;
    var cards = box.querySelectorAll('.job-card.accepted');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i], idEl = card.querySelector('.job-id'), code = idEl ? (idEl.textContent || '').trim() : '', o = code ? orderOf(code) : null;
      if (!o || !o.id) continue;
      var row = card.querySelector('.l4-row');
      if (!row) {
        row = document.createElement('div'); row.className = 'l4-row';
        row.innerHTML = '<button type="button" class="l4-btn">' + ic('alert') + '<span>' + esc(T('Problem')) + (DONE[code] ? ' \u00b7 ' + esc(T('Reported')) : '') + '</span></button>';
        (function (ord, r) { r.firstChild.addEventListener('click', function () { open(ord, this); }); })(o, row);
        card.appendChild(row);
      } else if (card.lastElementChild !== row) { card.appendChild(row); }
    }
  }
  var mo = null, pending = 0;
  function watch() {
    var box = $('active-content'); if (!box) { if (pending++ < 80) setTimeout(watch, 250); return; }
    if (mo) return;
    mo = new MutationObserver(function () { patch(); });
    mo.observe(box, { childList: true, subtree: true });
    patch();
    setInterval(patch, 3000);   /* the order list can arrive a moment after the cards */
  }
  document.documentElement.setAttribute('data-l4', '1');
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch); else watch();
})();
