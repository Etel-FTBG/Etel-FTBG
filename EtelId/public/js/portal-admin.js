/* Etel-ID Admin tools page (Premium v2, A1): each row opens the SAME dialog the old tile opened.
   Only these openers can be called (a fixed list, nothing is read from the page and run). */
(function () {
  'use strict';
  var OPEN = { openFaydaModal: 1, openMembersModal: 1, openNfcModal: 1, openResetPwModal: 1, openCompanyRolesModal: 1, openBiometricCenterModal: 1,
    openUpdaterModal: 1, openBrandingModal: 1, openPagesModal: 1, openMenusModal: 1, openMediaModal: 1, openAppsSoonModal: 1, openAmharicModal: 1, openEidDiag: 1 };
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('.eid-ad-row[data-fn]') : null;
    if (!b) return;
    var fn = b.getAttribute('data-fn'), arg = b.getAttribute('data-arg');
    if (!OPEN[fn] || typeof window[fn] !== 'function') return;
    e.preventDefault();
    if (arg) window[fn](e, arg); else window[fn](e);
  });

  /* The admin dialogs (.eap-modal) are announced as dialogs, close with Escape, take focus when they open and give it back when they close. */
  var lastFocus = null;
  Array.prototype.forEach.call(document.querySelectorAll('.eap-modal'), function (m) {
    m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    var t = m.querySelector('.eap-title');
    if (t) { if (!t.id) t.id = m.id + '-t'; m.setAttribute('aria-labelledby', t.id); }
    var x = m.querySelector('.eap-close'); if (x) x.setAttribute('aria-label', 'Close');
    var was = false;
    new MutationObserver(function () {
      var open = m.style.display === 'flex';
      if (open && !was) {
        lastFocus = document.activeElement;
        var c = m.querySelectorAll('.eap-body input:not([type=hidden]):not([type=file]), .eap-body select, .eap-body textarea, .eap-body button'), f = null;
        for (var i = 0; i < c.length && !f; i++) if (c[i].getBoundingClientRect().width > 0) f = c[i];
        if (!f) f = x;
        if (f && f.focus) f.focus();
      } else if (!open && was && lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* ignore */ } }
      was = open;
    }).observe(m, { attributes: true, attributeFilter: ['style'] });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var open = null, all = document.querySelectorAll('.eap-modal');
    for (var i = 0; i < all.length; i++) if (all[i].style.display === 'flex') open = all[i];
    var c = open && open.querySelector('.eap-close');
    if (c) { e.preventDefault(); c.click(); }
  });
})();
