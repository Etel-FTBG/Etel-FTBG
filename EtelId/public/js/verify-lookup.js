/* Etel-ID verify page: type an Etel-ID and open its verify page. */
(function () {
  var i = document.getElementById('v-lookup-input'), b = document.getElementById('v-lookup-btn');
  if (!i || !b) return;
  function go() { var v = i.value.trim(); if (v) location.href = location.pathname.replace(/\/verify\/.*$/, '/verify/') + encodeURIComponent(v.toUpperCase()); }
  b.addEventListener('click', go);
  i.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
})();
