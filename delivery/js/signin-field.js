/* ETEL sign-in page: the +251 and flag chip inside the phone field. VISUAL ONLY.
   The page sends exactly what the person types (spaces removed, as before): the server matches the last 9 digits. */
(function () {
  var inp = document.getElementById('inp-phone'), chip = document.getElementById('si-prefix');
  if (!inp || !chip) return;
  function show() {
    var v = (inp.value || '').replace(/\s/g, '');
    /* a local mobile number starts with 9 or 7 and has at most 9 digits; anything else is an EtelID, Etel Code, FIN, card number or a number with 0 / + */
    var local = v === '' || /^[79]\d{0,8}$/.test(v);
    chip.hidden = !local;
    inp.classList.toggle('si-has-prefix', local);
  }
  inp.addEventListener('input', show);
  inp.addEventListener('change', show);
  show();
})();
