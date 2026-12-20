/* ETEL sign-in page: dark mode follows the phone (no moon button). Runs first in <body>.
   A saved choice (localStorage 'theme', set by other ETEL pages) still wins; with no saved choice the phone decides.
   Also: with no saved language, a phone set to Amharic opens the page in Amharic. */
(function () {
  var mq = null;
  try { mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null; } catch (e) {}
  function saved() { try { return localStorage.getItem('theme'); } catch (e) { return null; } }
  function apply() {
    var s = saved();
    var dark = s === 'dark' || (s !== 'light' && !!(mq && mq.matches));
    document.body.classList.toggle('dark-theme', dark);
    var m = document.querySelector('meta[name="color-scheme"]');
    if (!m) { m = document.createElement('meta'); m.name = 'color-scheme'; document.head.appendChild(m); }
    m.content = dark ? 'dark' : 'light';
  }
  apply();
  if (mq) { try { mq.addEventListener('change', apply); } catch (e) { try { mq.addListener(apply); } catch (e2) {} } }
  try {
    if (!localStorage.getItem('etel_lang') && /^am\b/i.test(navigator.language || '')) localStorage.setItem('etel_lang', 'am');
  } catch (e) {}
})();
