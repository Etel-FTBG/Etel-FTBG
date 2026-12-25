/* ETEL Pay Admin > Settings: "Where top-ups are paid". Members only see a way that has a number here.
   It saves through the same admin settings call; it moves no money. */
(function () {
  'use strict';
  var FIELDS = [
    ['pay_telebirr', 'telebirr number members send to'],
    ['pay_cbebirr', 'CBE Birr number members send to'],
    ['pay_bank_name', 'Bank name'],
    ['pay_bank_account', 'Bank account number'],
    ['pay_bank_holder', 'Account holder name']
  ];
  var busy = false;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  async function draw(host) {
    if (busy || document.getElementById('acc-card')) return;
    busy = true;
    try {
      var j = await EP_API.adminSettings();
      if (j && j.success && !document.getElementById('acc-card')) {
        var s = j.data || {}, card = el('div', 'ep-card');
        card.id = 'acc-card'; card.style.marginTop = '16px';
        card.appendChild(el('div', 'ep-label', 'Where top-ups are paid'));
        card.appendChild(el('p', '', 'Type only real numbers. A way with an empty box is not shown to members.'));
        FIELDS.forEach(function (f) {
          var box = el('div', 'ep-field'), lab = el('label', 'ep-label', f[1]), inp = el('input', 'ep-input');
          inp.id = 'acc-' + f[0]; inp.type = 'text'; inp.maxLength = 60; inp.autocomplete = 'off'; inp.value = s[f[0]] || '';
          lab.setAttribute('for', inp.id); box.appendChild(lab); box.appendChild(inp); card.appendChild(box);
        });
        var b = el('button', 'ep-btn ep-btn-primary', 'Save accounts');
        b.id = 'acc-save'; b.type = 'button'; b.addEventListener('click', save);
        card.appendChild(b); host.appendChild(card);
      }
    } catch (e) { /* the other settings still work */ }
    busy = false;
  }
  async function save() {
    var d = {};
    FIELDS.forEach(function (f) { d[f[0]] = document.getElementById('acc-' + f[0]).value.trim(); });
    try {
      var j = await EP_API.adminSaveSettings(d);
      EP_CORE.toast(j && j.success ? 'Accounts saved' : (j && j.data && j.data.message) || 'Not saved', j && j.success ? 'ok' : 'err');
    } catch (e) { EP_CORE.toast('Not saved', 'err'); }
  }
  var host = document.getElementById('settings-body');
  if (!host || !window.MutationObserver) return;
  new MutationObserver(function () { if (document.getElementById('save-settings-btn') && !document.getElementById('acc-card')) draw(host); }).observe(host, { childList: true });
})();
