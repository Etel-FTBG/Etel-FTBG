/* Etel-ID Lost card: block in one tap, say why, order a new card (actions etelid_card_block / _reason / _order). */
(function () {
  'use strict';
  function box() { return document.getElementById('eid-lost-view'); }
  function post(action, extra, btn, ok) {
    var b = box(); if (!b) return;
    var msg = document.getElementById('eid-lost-msg'); msg.textContent = '';
    var d = { action: action, nonce: b.getAttribute('data-nonce') };
    for (var k in extra) d[k] = extra[k];
    var body = Object.keys(d).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(d[k]); }).join('&');
    if (btn) btn.disabled = true;
    fetch(b.getAttribute('data-ajax'), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        if (btn) btn.disabled = false;
        if (r && r.success) { show(r.data); if (ok) ok(r.data); }
        else msg.textContent = (r && r.data && r.data.message) || 'Could not do that. Please try again.';
      })
      .catch(function () { if (btn) btn.disabled = false; msg.textContent = 'No connection. Please try again.'; });
  }
  function show(s) {
    var b = box();
    b.setAttribute('data-state', !s.has_card ? 'none' : (s.blocked ? 'blocked' : 'active'));
    b.setAttribute('data-ordered', s.ordered ? '1' : '0');
    var chips = b.querySelectorAll('.eid-lost-chip');
    for (var i = 0; i < chips.length; i++) { var on = chips[i].getAttribute('data-reason') === s.reason; chips[i].classList.toggle('on', on); chips[i].setAttribute('aria-checked', on ? 'true' : 'false'); }
  }
  window.eidCardBlock = function (btn) { post('etelid_card_block', { reason: 'other' }, btn, function () { window.scrollTo(0, 0); }); };
  window.eidCardReason = function (el) { post('etelid_card_reason', { reason: el.getAttribute('data-reason') }, null); };
  window.eidCardOrder = function (btn) { post('etelid_card_order', {}, btn); };
})();
