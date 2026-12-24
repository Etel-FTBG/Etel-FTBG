/* E0: the header menu (Display size, Help, ETEL apps, ETEL AI). */
(function () {
  'use strict';
  var box = document.getElementById('eg-more');
  if (!box) return;
  var opener = null;
  function close() { if (box.hidden) return; box.hidden = true; if (opener) opener.focus(); }
  function press(id) {
    var el = document.getElementById(id);
    if (el) el.click();
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target : e.target.parentNode;
    var more = t.closest('[data-eg-more]');
    if (more) {
      e.preventDefault();
      opener = more;
      box.hidden = false;
      box.querySelector('.eg-more-item').focus();
      return;
    }
    if (!box.contains(t)) return;
    if (t === box || t.closest('[data-eg-close]')) { close(); return; }
    if (t.closest('[data-eg-apps]')) { close(); press('etel-apps-btn'); }
    else if (t.closest('[data-eg-ai]')) { close(); setTimeout(function () { press('etelai-bubble'); }, 0); }
    else if (t.closest('[data-eg-lang]')) { close(); if (window.EtelLangs) window.EtelLangs.open(); }
    else if (t.closest('[data-etel-display-open]')) { box.hidden = true; }
    else if (t.closest('[data-etel-theme-toggle]')) { close(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
})();
