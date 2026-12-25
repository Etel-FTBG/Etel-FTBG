/* ETEL Pay: the confirm box with the wallet PIN, used by Scan and by payment links.
   Nothing is sent until Pay is pressed with a PIN. It sends once, and never tries again by itself. */
(function () {
  'use strict';
  var cfg = null, pin = '', sending = false;
  function $(id) { return document.getElementById(id); }
  function say(msg) { $('pin-err').textContent = msg || ''; $('pin-err').hidden = !msg; }
  function dots() {
    var box = $('pin-dots');
    while (box.children.length < Math.max(4, pin.length)) box.appendChild(document.createElement('i'));
    while (box.children.length > Math.max(4, pin.length)) box.removeChild(box.lastChild);
    for (var i = 0; i < box.children.length; i++) box.children[i].className = i < pin.length ? 'f' : '';
    $('pay').disabled = sending || pin.length < 4;
  }
  function key(k) {
    if (sending) return;
    if (k === 'del') pin = pin.slice(0, -1); else if (/^\d$/.test(k) && pin.length < 6) pin += k;
    say(''); dots();
  }
  function busy(on) { sending = on; $('pay-spin').hidden = !on; $('sheet-x').disabled = on; dots(); }
  function close() { if (sending) return; pin = ''; $('sheet').hidden = true; }
  async function send() {
    if (sending || pin.length < 4 || !cfg) return;
    var entered = pin;
    say(''); busy(true);
    try {
      var j = await cfg.pay(entered);
      // a wallet with no PIN yet: the usual box makes one, then pays
      if (j && !j.success && j.data && j.data.code === 'pin_not_set') { busy(false); $('sheet').hidden = true; j = await EP_CORE.withPin(cfg.pay); if (!j) return; $('sheet').hidden = false; busy(true); }
      pin = ''; busy(false);
      if (j && j.success) { $('sheet').hidden = true; cfg.done(j.data || {}); return; }
      say((j && j.data && j.data.message) || cfg.failed);
    } catch (e) { pin = ''; busy(false); say(cfg.unsure); }   // the money may have moved
  }
  function row(k, v) {
    var d = document.createElement('div'), t = document.createElement('dt'), x = document.createElement('dd');
    t.textContent = k; x.textContent = v; x.setAttribute('data-no-i18n', '1'); d.appendChild(t); d.appendChild(x); return d;
  }
  window.PinSheet = {
    open: function (c) {          // { rows:[[label, value]], sum:'ETB 1.00', pay(pin), done(data), failed, unsure }
      cfg = c; pin = ''; say(''); dots();
      $('sum').textContent = '';
      c.rows.forEach(function (r) { $('sum').appendChild(row(r[0], r[1])); });
      $('pay-sum').textContent = c.sum ? ' ' + c.sum : '';
      $('sheet').hidden = false;
    }
  };
  $('pinpad').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) key(b.getAttribute('data-k')); });
  $('pay').addEventListener('click', send);
  $('sheet-x').addEventListener('click', close);
  document.addEventListener('keydown', function (e) {
    if ($('sheet').hidden || (e.target.closest && e.target.closest('input, button, a'))) return;
    if (e.key === 'Escape') close(); else if (e.key === 'Enter') send(); else key(e.key === 'Backspace' ? 'del' : e.key);
  });
})();
