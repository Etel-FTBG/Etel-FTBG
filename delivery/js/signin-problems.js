/* ETEL sign-in page (login.html): problems said clearly (G2, screen L5). Look and words only; the sign-in call is unchanged.
   - wrong password: a red line under the password field with the tries left and the wait (numbers come from the server: tries_left, wait_minutes)
   - too many tries: the wait time in minutes
   - no internet: a calm note at the top, the typed phone and password stay, the button says "Try again"
   - any other server message: shown in the top box as before */
function siT(key, fallback, vars) {
  var v = (typeof ETEL_I18N !== 'undefined' && ETEL_I18N.t) ? ETEL_I18N.t(key) : key;
  var s = (v && v !== key) ? v : fallback;
  for (var k in (vars || {})) s = s.split('{' + k + '}').join(String(vars[k]));
  return s;
}
function siNote(el, iconId, text, cls) {
  if (!el) return;
  el.textContent = '';
  var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), use = document.createElementNS(ns, 'use');
  svg.setAttribute('class', 'si-ic'); svg.setAttribute('aria-hidden', 'true');
  use.setAttributeNS('http://www.w3.org/1999/xlink', 'href', 'img/etel-icons.svg#' + iconId); use.setAttribute('href', 'img/etel-icons.svg#' + iconId);
  svg.appendChild(use); el.appendChild(svg);
  var sp = document.createElement('span'); sp.textContent = text; el.appendChild(sp);
  el.className = 'del-falert on ' + cls;
}
function siClearProblems() {
  var e = document.getElementById('si-pw-err'), pw = document.getElementById('inp-pw'), a = document.getElementById('falert'), b = document.getElementById('del-etelid-btn');
  if (e) { e.hidden = true; var s = e.querySelector('span'); if (s) s.textContent = ''; }
  if (pw) { pw.classList.remove('si-err'); pw.removeAttribute('aria-invalid'); pw.removeAttribute('aria-describedby'); }
  if (a && a.classList.contains('warn')) { a.className = 'del-falert'; a.textContent = ''; }
  if (b && b.getAttribute('data-retry') === '1') { b.removeAttribute('data-retry'); b.textContent = siT('signin_btn', 'Sign in'); }
}
function siPwLine(text) {
  var e = document.getElementById('si-pw-err'), pw = document.getElementById('inp-pw');
  if (!e) return false;
  e.querySelector('span').textContent = text; e.hidden = false;
  if (pw) { pw.classList.add('si-err'); pw.setAttribute('aria-invalid', 'true'); pw.setAttribute('aria-describedby', 'si-pw-err'); pw.focus(); }
  return true;
}
function siShowProblem(res) {
  var msg = String((res && res.message) || '');
  var alertBox = document.getElementById('falert'), btn = document.getElementById('del-etelid-btn');
  siClearProblems();
  if (alertBox) { alertBox.className = 'del-falert'; alertBox.textContent = ''; }
  var mins = (msg.match(/(\d+)\s*minute/i) || [])[1];
  var left = (res && res.tries_left !== undefined && res.tries_left !== null) ? parseInt(res.tries_left, 10) : null;
  var wait = (res && res.wait_minutes) ? parseInt(res.wait_minutes, 10) : 15;
  // no internet: the browser could not reach ETEL at all
  if (/^Cannot reach server/i.test(msg) || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
    siNote(alertBox, 'i-signal', siT('no_internet_title', 'No internet.') + ' ' + siT('no_internet_body', 'Check your data or Wi-Fi, then tap Try again.'), 'warn');
    if (btn) { btn.setAttribute('data-retry', '1'); btn.textContent = siT('try_again', 'Try again'); }
    return;
  }
  // too many tries
  if (/too many failed attempts/i.test(msg) || left === 0) {
    if (siPwLine(siT('locked_wait', 'Too many tries. Wait {m} minutes, then try again.', { m: mins || wait }))) return;
  }
  // wrong password (the server sent the tries left)
  if (left !== null && !isNaN(left)) {
    var line = siT('err_bad_login', 'That phone, EtelID or password is not right.') + ' ' +
      (left === 1 ? siT('tries_left_one', '1 try left, then wait {m} minutes.', { m: wait }) : siT('tries_left_n', '{n} tries left, then wait {m} minutes.', { n: left, m: wait }));
    if (siPwLine(line)) return;
  }
  // a web page instead of an answer
  if (/^Server error:/i.test(msg)) msg = siT('server_busy', 'ETEL is busy right now. Please try again in a minute.');
  siNote(alertBox, 'i-alert', msg || 'EtelID authentication failed.', 'err');
}
document.addEventListener('DOMContentLoaded', function () {
  ['inp-phone', 'inp-pw'].forEach(function (id) { var i = document.getElementById(id); if (i) i.addEventListener('input', siClearProblems); });
  window.addEventListener('online', function () { var a = document.getElementById('falert'); if (a && a.classList.contains('warn')) siClearProblems(); });
});
