/* ETEL Ride R4: "No driver near you" (Phase 2, approved picture 3). Additive layer on Book step 2 (after ride-choose.js).
   When EVERY vehicle type has no driver online (the chips carry vtype-chip-disabled, set by loadVehicleTypeChips from the server's
   driver_availability) the rider is not offered a request nobody can take: a warm banner says so, the three vehicle rows stay (grey,
   "No driver now", prices stay so the rider can plan), "Book for later" becomes the one gold button (it clicks the old
   #etel-schedule-btn), and "Check again" asks the server again. The moment a driver shows up the normal step 2 returns.
   An empty or failed vehicle list is NOT "no driver": the normal screen stays. Sets html[data-r4="none"]; the look is css/ride-nodriver.css.
   The "Notify me when a driver is free" button of the picture needs server work and is not part of this step. */
(function () {
'use strict';
if (window.__etelRideNoDriver) return;
window.__etelRideNoDriver = true;
var T = {
  en: { title: 'No driver near you right now', body: 'Prices stay the same so you can plan. Book for later, or check again in a moment.', again: 'Check again', checking: 'Checking...', still: 'Still no driver near you. This screen checks again every 20 seconds.', back: 'A driver is online now. Updating the screen...', fail: 'Could not check. Check your connection and try again.' },
  am: { title: 'አሁን በአቅራቢያዎ ሾፌር የለም', body: 'ዋጋው አይቀየርም፣ ስለዚህ ማቀድ ይችላሉ። በኋላ ይዘዙ፣ ወይም ትንሽ ቆይተው እንደገና ይፈትሹ።', again: 'እንደገና ይፈትሹ', checking: 'በመፈተሽ ላይ...', still: 'አሁንም በአቅራቢያዎ ሾፌር የለም። ይህ ገጽ በየ20 ሰከንዱ እንደገና ይፈትሻል።', back: 'አሁን ሾፌር በመስመር ላይ አለ። ገጹ እየተዘመነ ነው...', fail: 'መፈተሽ አልተቻለም። ግንኙነትዎን ያረጋግጡና እንደገና ይሞክሩ።' }
};
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k) { var v = (T[lang()] || T.en)[k]; return v ? v : T.en[k]; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
function view() { return document.getElementById('view-book'); }
var checking = false, msgKey = '', tick = 0;

function on2() { var v = view(); return !!v && v.getAttribute('data-step') === '2' && getComputedStyle(v).display !== 'none'; }
function allDown() {
  var chips = document.querySelectorAll('#vtype-row .vtype-chip');
  if (!chips.length) return false;
  for (var i = 0; i < chips.length; i++) { if (!chips[i].classList.contains('vtype-chip-disabled')) return false; }
  return true;
}
function parts() {
  var row = document.getElementById('vtype-row'), sch = document.getElementById('etel-schedule-btn');
  if (!row || !row.parentNode) return null;
  var ban = document.getElementById('r4-none');
  if (!ban) {
    ban = document.createElement('div'); ban.id = 'r4-none'; ban.className = 'r4-none'; ban.setAttribute('role', 'status'); ban.setAttribute('data-no-i18n', '1');
    row.parentNode.insertBefore(ban, row);
  }
  var again = document.getElementById('r4-again');
  if (!again) {
    again = document.createElement('button'); again.type = 'button'; again.id = 'r4-again'; again.className = 'r4-again'; again.setAttribute('data-no-i18n', '1');
    var after = sch || row;
    after.parentNode.insertBefore(again, after.nextSibling);
    again.addEventListener('click', function () {
      if (checking) return;
      checking = true; msgKey = ''; paint();
      var done = function (k) { checking = false; msgKey = k; paint(); };
      try {
        if (!window.EtelVehicleInfo) { done('fail'); return; }
        window.EtelVehicleInfo.check().then(function (r) { done(!r || !r.answered ? 'fail' : (r.any ? 'back' : 'still')); }, function () { done('fail'); });
      } catch (e) { done('fail'); }
    });
    var msg = document.createElement('div'); msg.id = 'r4-msg'; msg.className = 'r4-msg'; msg.setAttribute('role', 'status'); msg.setAttribute('aria-live', 'polite'); msg.setAttribute('data-no-i18n', '1');
    again.parentNode.insertBefore(msg, again.nextSibling);
  }
  return { ban: ban, again: again };
}
function paint() {
  var h = document.documentElement, now = on2() && allDown();
  if (now) {
    var p = parts(); if (!p) return;
    if (h.getAttribute('data-r4') !== 'none') h.setAttribute('data-r4', 'none');
    var k = lang();
    if (p.ban.getAttribute('data-k') !== k) {
      p.ban.innerHTML = '<span class="r4-i">' + ic('clock') + '</span><span class="r4-x"><b class="r4-t">' + esc(tx('title')) + '</b><span class="r4-b">' + esc(tx('body')) + '</span></span>';
      p.ban.setAttribute('data-k', k);
    }
    var a = checking ? tx('checking') : tx('again');
    if (p.again.textContent !== a) p.again.textContent = a;
    if (p.again.disabled !== checking) p.again.disabled = checking;
    var m = document.getElementById('r4-msg'), mt = msgKey ? tx(msgKey) : '';
    if (m && m.textContent !== mt) m.textContent = mt;
  } else {
    if (h.getAttribute('data-r4')) h.removeAttribute('data-r4');
    checking = false; msgKey = '';
  }
}
function later() { window.clearTimeout(tick); tick = window.setTimeout(paint, 80); }
function start() {
  paint();
  var v = view(); if (!v) return;
  new MutationObserver(later).observe(v, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-step', 'class', 'style'] });
  window.setInterval(function () { if (on2() || document.documentElement.getAttribute('data-r4')) paint(); }, 800);   // the chips are redrawn by other scripts: look again while this screen is open
  window.addEventListener('etel:lang', function () { window.setTimeout(function () { var b = document.getElementById('r4-none'); if (b) b.removeAttribute('data-k'); paint(); }, 150); });
}
function boot() {
  var n = 0, iv = window.setInterval(function () {
    if ((document.getElementById('view-book') && document.getElementById('vtype-row')) || ++n > 60) { window.clearInterval(iv); start(); }
  }, 250);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
