/* Etel-ID "My NFC card" page (Premium v2, M2 part 2): status, Freeze / Unfreeze, daily tap-to-pay limit, recent activity.
   Replaces portal-nfc-card.js with the SAME server calls and fields (etelid_nfc_owner_state, etelid_nfc_owner_limit {limit},
   etelid_nfc_owner_freeze {freeze: '1', or freeze: '0' with current_password since the privacy step}). Everything from the server is set with textContent. Freeze keeps its two taps. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var S;
  function start() { S = window.eidSheet; if (S && $('eid-nfcm-view')) init(); }
  if (document.readyState !== 'complete') document.addEventListener('DOMContentLoaded', start); else start();

  function money(n) { var v = Number(n); if (!isFinite(v)) v = 0; return v.toLocaleString([], { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
  function when(m) {
    if (!m) return '';
    var d = new Date(String(m).replace(' ', 'T'));
    if (isNaN(d.getTime())) return String(m);
    return d.toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
  function msg(id, text, kind) { var e = $(id); e.textContent = text || ''; e.className = 'eid-nm-msg' + (kind ? ' ' + kind : ''); }

  function init() {
    var frozen = false, armed = false, timer = null;
    function show(which, text) { /* which: 'state' (a message only) or 'body' */
      $('eid-nm-state').hidden = which !== 'state'; $('eid-nm-body').hidden = which !== 'body';
      if (which === 'state') $('eid-nm-state').textContent = text;
    }
    function frzLabel() { var b = $('p-nfc-freeze'); b.classList.remove('armed'); b.classList.toggle('unfreeze', frozen); b.textContent = frozen ? 'Unfreeze my card' : 'Freeze my card'; }
    function render(st) {
      if (!st.has_card) { show('state', 'You have no active NFC card yet. Ask an Etel office to write one for you.'); return; }
      frozen = !!st.frozen; armed = false; clearTimeout(timer);
      var pill = $('eid-nm-pill'); pill.textContent = frozen ? 'Frozen' : 'Active'; pill.className = 'eid-pill ' + (frozen ? 'eid-pill-off' : 'eid-pill-on');
      $('eid-nm-taps').textContent = (st.tap_count | 0) + ' taps' + (st.last_tapped ? ' \u00b7 last ' + when(st.last_tapped) : '');
      $('eid-nm-hint').textContent = frozen ? 'Your card is switched off. Nobody can use it until you unfreeze it.' : 'Lost your card? Freeze it here. It stops working at once, and you can unfreeze it any time.';
      var td = st.today || {};
      $('eid-nm-t-taps').textContent = td.taps | 0; $('eid-nm-t-serv').textContent = td.services | 0;
      $('eid-nm-t-recv').textContent = money(td.received_etb); $('eid-nm-t-paid').textContent = money(td.paid_etb);
      var lim = Number(st.limit) || 0;
      $('eid-nm-lim-txt').textContent = 'Most money your card can pay in one day by tap-to-pay. ' + (lim > 0 ? 'Used today: ' + money(st.spent_today) + ' of ' + money(lim) + ' ETB.' : 'Now: no limit.');
      $('p-nfc-limit').value = lim > 0 ? lim : '';
      $('p-nfc-limit-save').disabled = false; $('p-nfc-freeze').disabled = false;
      $('eid-nm-pwrow').hidden = !frozen; $('eid-nm-pw').value = '';   /* unfreezing needs the password */
      frzLabel();
      var box = $('eid-nm-events'), ev = st.events || [], ico = $('eid-nm-icons');
      box.textContent = ''; $('eid-nm-none').hidden = ev.length > 0; box.hidden = !ev.length;
      ev.forEach(function (e) {
        var row = document.createElement('div'); row.className = 'eid-nm-ev';
        var ic = document.createElement('span'); ic.className = 'eid-sec-ic';
        var src = ico.querySelector('[data-k="' + (e.kind in { tap: 1, service: 1, received: 1, paid: 1, blocked: 1, freeze: 1, limit: 1, emergency: 1 } ? e.kind : 'other') + '"]');
        if (src && src.firstChild) ic.appendChild(src.firstChild.cloneNode(true));
        var tx = document.createElement('span'); tx.textContent = e.summary == null ? '' : String(e.summary); tx.setAttribute('data-no-i18n', '1');
        var tm = document.createElement('span'); tm.textContent = when(e.created_at); tm.setAttribute('data-no-i18n', '1');
        row.appendChild(ic); row.appendChild(tx); row.appendChild(tm); box.appendChild(row);
      });
      show('body');
    }
    function load() {
      S.post('etelid_nfc_owner_state', {}).then(function (res) {
        if (res && res.success) render(res.data); else show('state', 'Could not load your card. Please reload.');
      });
    }
    $('p-nfc-limit-save').addEventListener('click', function () {
      var b = this; b.disabled = true;
      S.post('etelid_nfc_owner_limit', { limit: $('p-nfc-limit').value }).then(function (res) {
        if (res && res.success) { render(res.data); msg('eid-nm-lim-msg', 'Saved.', 'ok'); }
        else { b.disabled = false; msg('eid-nm-lim-msg', S.msgOf(res, 'Could not save.'), 'err'); }
      });
    });
    /* Two taps instead of the browser confirm box, which is silent inside some app web views. */
    $('p-nfc-freeze').addEventListener('click', function () {
      var btn = this;
      if (!armed) {
        if (frozen && !$('eid-nm-pw').value) { msg('eid-nm-msg', 'To unfreeze your card, enter your password first.', 'err'); $('eid-nm-pw').focus(); return; }
        armed = true; btn.classList.add('armed'); btn.textContent = frozen ? 'Tap again to UNFREEZE' : 'Tap again to FREEZE';
        msg('eid-nm-msg', frozen ? 'Tap the button once more to unfreeze your card.' : 'Tap the button once more. Your card will stop working until you unfreeze it.');
        timer = setTimeout(function () { armed = false; frzLabel(); }, 6000);
        return;
      }
      clearTimeout(timer); btn.disabled = true; btn.textContent = 'Please wait...';
      S.post('etelid_nfc_owner_freeze', frozen ? { freeze: '0', current_password: $('eid-nm-pw').value } : { freeze: '1' }).then(function (res) {
        if (res && res.success) { render(res.data); msg('eid-nm-msg', ''); }
        else { armed = false; btn.disabled = false; frzLabel(); msg('eid-nm-msg', S.msgOf(res, 'Could not change the card. Please reload and try again.'), 'err'); }
      });
    });
    /* load when the page opens (the old panel loaded at page load) */
    var last = '';
    function watch() { var v = document.documentElement.getAttribute('data-eid-view'); if (v === 'nfc' && last !== 'nfc') { msg('eid-nm-msg', ''); msg('eid-nm-lim-msg', ''); load(); } last = v; }
    new MutationObserver(watch).observe(document.documentElement, { attributes: true, attributeFilter: ['data-eid-view'] });
    watch();
  }
})();
