/* Master page: show the join card after a little scrolling. Not for signed-in members; closed = quiet for 7 days. */
(function () {
  'use strict';
  var card = document.getElementById('eg-join');
  if (!card) return;
  var KEY = 'eg_join_closed', WEEK = 7 * 864e5;
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  if (get('etel_sso') || Date.now() - Number(get(KEY) || 0) < WEEK) return;   // etel_sso: saved by the Etel-ID sign-in

  var done = false;
  function show(on) { card.hidden = !on; document.body.classList.toggle('eg-join-open', on); }
  function close() {
    done = true; show(false);
    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
  }
  function typing() { var a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); }
  function update() { if (!done) show(window.scrollY > 200 && !typing()); }

  window.addEventListener('scroll', update, { passive: true });
  document.addEventListener('focusin', update);
  document.addEventListener('focusout', function () { setTimeout(update, 0); });
  card.querySelector('.eg-join-x').addEventListener('click', close);
  [].slice.call(card.querySelectorAll('a')).forEach(function (a) { a.addEventListener('click', close); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !card.hidden) close(); });
  update();
})();
