/* Design gallery: theme and language switches. ?theme=dark and ?lang=am also work (used for screenshots). */
(function () {
  var root = document.documentElement;
  var q = new URLSearchParams(location.search);
  function setTheme(t) { root.setAttribute('data-theme', t); document.querySelectorAll('[data-set-theme]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-set-theme') === t)); }); }
  function setLang(l) {
    root.lang = l;
    document.querySelectorAll('[data-en]').forEach(function (el) { el.textContent = l === 'am' ? el.getAttribute('data-am') : el.getAttribute('data-en'); });
    document.querySelectorAll('[data-set-lang]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-set-lang') === l)); });
  }
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('[data-en]').forEach(function (el) { if (!el.getAttribute('data-en')) el.setAttribute('data-en', el.textContent); });
    setTheme(q.get('theme') === 'dark' ? 'dark' : 'light');
    setLang(q.get('lang') === 'am' ? 'am' : 'en');
    document.querySelectorAll('[data-set-theme]').forEach(function (b) { b.addEventListener('click', function () { setTheme(b.getAttribute('data-set-theme')); }); });
    document.querySelectorAll('[data-set-lang]').forEach(function (b) { b.addEventListener('click', function () { setLang(b.getAttribute('data-set-lang')); }); });
  });
})();
