/* ETEL AI - light unless the person chose dark. Loaded first, so the page never flashes. */
(function () {
  var t = 'light';
  try { if (localStorage.getItem('etelai_theme') === 'dark') t = 'dark'; } catch (e) { /* light */ }
  document.documentElement.setAttribute('data-theme', t);
})();
