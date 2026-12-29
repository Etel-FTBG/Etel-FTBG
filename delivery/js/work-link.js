/* "Work with ETEL" on the customer page (additive script): a button above Sign Out in the profile menu, for customer accounts only. Also brings a person
   who came to apply.html signed out back there after the sign-in. */
(function () {
'use strict';
function role() { try { return (JSON.parse(localStorage.getItem('etel_user') || 'null') || {}).role; } catch (e) { return ''; } }
if (role() !== 'customer') return;
try { if (sessionStorage.getItem('etel_want_apply')) { sessionStorage.removeItem('etel_want_apply'); location.replace('apply.html'); return; } } catch (e) { }
function add() {
  var out = document.querySelector('.prof-logout');
  if (!out || document.getElementById('work-link')) return;
  var a = document.createElement('a');
  a.id = 'work-link'; a.href = 'apply.html';
  a.textContent = (function () { try { return localStorage.getItem('etel_lang') === 'am'; } catch (e) { return false; } })() ? 'ከETEL ጋር ይስሩ (ተላላኪ / ሹፌር / ንግድ)' : 'Work with ETEL: courier, driver or business';
  a.style.cssText = 'display:block;text-align:center;padding:12px;margin-bottom:10px;border-radius:12px;border:1px solid rgba(255,215,0,.3);color:#FFD700;font-size:13px;font-weight:600;text-decoration:none';
  out.parentNode.insertBefore(a, out);
}
new MutationObserver(add).observe(document.documentElement, { childList: true, subtree: true });
add();
})();
