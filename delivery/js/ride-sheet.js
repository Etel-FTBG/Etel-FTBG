/* ETEL Ride R3: one small bottom sheet for "Offer your price" and "Who is riding?" (approved pictures 12 and 11).
   window.EtelSheet.open({ title, html, onClose }) -> { el, close(reason) }.
   - A scrim and a sheet at the bottom (above the tab bar, below SOS, so SOS stays tappable).
   - role=dialog, aria-modal, the title names it. Escape, a tap on the scrim, the close button and close() all close it.
   - Focus goes inside (the first [data-es-focus], else the first input or button) and Tab stays inside. On close focus goes back.
   - The html is built by the caller (it must escape its own values). No inline handlers. Only one sheet at a time. */
(function () {
'use strict';
if (window.EtelSheet) return;
var cur = null;
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function focusables(root) {
  return [].filter.call(root.querySelectorAll('button,input,select,textarea,a[href],[tabindex]'), function (e) {
    return !e.disabled && e.getAttribute('tabindex') !== '-1' && e.offsetParent !== null;
  });
}
function close(reason) {
  if (!cur) return;
  var c = cur; cur = null;
  document.removeEventListener('keydown', c.key, true);
  if (c.scrim.parentNode) c.scrim.parentNode.removeChild(c.scrim);
  if (c.box.parentNode) c.box.parentNode.removeChild(c.box);
  try { if (c.prev && c.prev.focus && document.contains(c.prev)) c.prev.focus(); } catch (e) { /* focus only */ }
  if (c.onClose) { try { c.onClose(reason || 'api'); } catch (e) { /* the caller's own code */ } }
}
function open(o) {
  o = o || {};
  close('replace');
  var prev = document.activeElement;
  var scrim = document.createElement('div'); scrim.className = 'es-scrim'; scrim.setAttribute('data-es', 'scrim');
  var box = document.createElement('div'); box.className = 'es-sheet'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'es-title');
  box.innerHTML = '<div class="es-grab" aria-hidden="true"></div>' +
    '<div class="es-head"><h2 class="es-title" id="es-title">' + esc(o.title) + '</h2>' +
    '<button type="button" class="es-x" data-es-close aria-label="' + (lang() === 'am' ? 'ዝጋ' : 'Close') + '"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="../img/etel-icons.svg#i-x"/></svg></button></div>' +
    '<div class="es-body">' + (o.html || '') + '</div>';
  document.body.appendChild(scrim); document.body.appendChild(box);
  scrim.addEventListener('click', function () { close('scrim'); });
  box.addEventListener('click', function (e) { var b = e.target.closest ? e.target.closest('[data-es-close]') : null; if (b) close('button'); });
  function key(e) {
    if (!cur || cur.box !== box) return;
    if (e.key === 'Escape') { e.stopPropagation(); close('esc'); return; }
    if (e.key !== 'Tab') return;
    var f = focusables(box); if (!f.length) return;
    var a = document.activeElement, i = f.indexOf(a);
    if (e.shiftKey && (i <= 0)) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && (i === -1 || i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
  }
  document.addEventListener('keydown', key, true);
  cur = { box: box, scrim: scrim, prev: prev, key: key, onClose: o.onClose };
  window.setTimeout(function () {
    var f = box.querySelector('[data-es-focus]') || box.querySelector('.es-body input,.es-body button') || box.querySelector('.es-x');
    if (f && f.focus) f.focus();
  }, 30);
  return { el: box, close: close };
}
window.EtelSheet = { open: open, close: close, isOpen: function () { return !!cur; } };
})();
