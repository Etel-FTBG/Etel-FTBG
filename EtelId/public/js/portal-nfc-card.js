/* Portal "My NFC card": status, Freeze / Unfreeze, recent activity.
   Uses the portal's own _P (ajax url + nonce) and _eidPanel() helper. */
(function () {
  'use strict';
  var body = document.getElementById('p-nfc-body');
  if (!body || typeof _eidPanel !== 'function') return;

  var ICON = { tap: '\uD83D\uDCF2', service: '\u2705', received: '\uD83D\uDCB0', paid: '\uD83D\uDCB8', blocked: '\u26D4', freeze: '\u2744\uFE0F', limit: '\uD83D\uDCB3', emergency: '\uD83C\uDFE5' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    var v = Number(n);
    if (!isFinite(v)) v = 0;
    return v.toLocaleString([], { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
  function when(mysql) {
    if (!mysql) return '';
    var d = new Date(String(mysql).replace(' ', 'T'));
    if (isNaN(d.getTime())) return esc(mysql);
    return d.toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function render(st) {
    if (!st.has_card) {
      body.innerHTML = '<p style="font-size:12.5px;color:var(--g5);margin:0;">You have no active NFC card yet. Ask an Etel office to write one for you.</p>';
      return;
    }
    var frozen = !!st.frozen;
    var h = '';
    h += '<div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px;">';
    h += '<span style="padding:5px 14px;border-radius:20px;font-weight:800;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;'
      + (frozen ? 'background:rgba(31,123,255,.18);color:#8fb8ff;border:1px solid rgba(31,123,255,.5);">Frozen'
                : 'background:rgba(34,197,94,.14);color:#6ee7a0;border:1px solid rgba(34,197,94,.4);">Active') + '</span>';
    h += '<span style="font-size:12px;color:var(--g5);">' + (st.tap_count | 0) + ' taps' + (st.last_tapped ? ' &middot; last ' + when(st.last_tapped) : '') + '</span>';
    h += '</div>';
    h += '<p style="font-size:12px;color:var(--g5);margin:0 0 12px;">'
      + (frozen ? 'Your card is switched off. Nobody can use it until you unfreeze it.'
                : 'Lost your card? Freeze it here. It stops working at once, and you can unfreeze it any time.') + '</p>';
    var td = st.today || {};
    function tile(n, l) {
      return '<div style="flex:1 1 44%;padding:10px 12px;border-radius:12px;border:1px solid rgba(212,175,55,.25);text-align:center;">'
        + '<div style="font-family:\'Syne\',sans-serif;font-size:18px;font-weight:800;color:var(--g2);">' + n + '</div>'
        + '<div style="font-size:10px;letter-spacing:1.2px;text-transform:uppercase;color:var(--g5);">' + l + '</div></div>';
    }
    h += '<div style="font-family:\'Syne\',sans-serif;font-size:12px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;color:var(--g2);margin:0 0 8px;">Today</div>';
    h += '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px;">'
      + tile(td.taps | 0, 'Taps') + tile(td.services | 0, 'Services')
      + tile(money(td.received_etb) + ' ETB', 'Received') + tile(money(td.paid_etb) + ' ETB', 'Paid') + '</div>';
    var lim = Number(st.limit) || 0;
    h += '<div style="font-family:\'Syne\',sans-serif;font-size:12px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;color:var(--g2);margin:0 0 6px;">Daily tap-to-pay limit</div>';
    h += '<p style="font-size:12px;color:var(--g5);margin:0 0 8px;">Most money your card can pay in one day by tap-to-pay. '
      + (lim > 0 ? 'Used today: ' + money(st.spent_today) + ' of ' + money(lim) + ' ETB.' : 'Now: no limit.') + '</p>';
    h += '<div style="display:flex;gap:8px;margin-bottom:6px;">'
      + '<input type="number" id="p-nfc-limit" class="p-pw-input" min="0" step="1" inputmode="decimal" placeholder="ETB per day (0 = no limit)" value="' + (lim > 0 ? lim : '') + '" style="flex:1;">'
      + '<button type="button" class="p-pw-btn" id="p-nfc-limit-save" style="width:auto;padding-left:18px;padding-right:18px;">Save</button></div>';
    h += '<div id="p-nfc-limit-msg" class="p-pw-msg" style="display:none;margin-bottom:14px;"></div>';
    h += '<button type="button" class="p-pw-btn" id="p-nfc-freeze" style="width:100%;">'
      + (frozen ? 'Unfreeze my card' : 'Freeze my card') + '</button>';
    h += '<div id="p-nfc-msg" class="p-pw-msg" style="display:none;"></div>';
    h += '<div style="margin-top:18px;font-family:\'Syne\',sans-serif;font-size:12px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;color:var(--g2);">Recent activity</div>';
    var ev = st.events || [];
    if (!ev.length) {
      h += '<p style="font-size:12px;color:var(--g5);margin:8px 0 0;">Nothing yet. Taps and payments on your card will show here.</p>';
    } else {
      h += '<div style="margin-top:8px;display:flex;flex-direction:column;gap:6px;">';
      for (var i = 0; i < ev.length; i++) {
        h += '<div style="display:flex;gap:10px;align-items:center;padding:8px 10px;border-radius:10px;border:1px solid rgba(212,175,55,.18);">'
          + '<span style="font-size:16px;">' + (ICON[ev[i].kind] || '\uD83D\uDCCC') + '</span>'
          + '<span style="flex:1;font-size:12.5px;">' + esc(ev[i].summary) + '</span>'
          + '<span style="font-size:10.5px;color:var(--g5);white-space:nowrap;">' + when(ev[i].created_at) + '</span></div>';
      }
      h += '</div>';
    }
    body.innerHTML = h;
    var lsave = document.getElementById('p-nfc-limit-save');
    lsave.addEventListener('click', function () {
      var v = document.getElementById('p-nfc-limit').value;
      lsave.disabled = true;
      _eidPanel('etelid_nfc_owner_limit', { limit: v }).then(function (res) {
        if (res && res.success) { render(res.data); _eidPanelMsg('p-nfc-limit-msg', 'Saved.', true); }
        else {
          lsave.disabled = false;
          _eidPanelMsg('p-nfc-limit-msg', (res && res.data && res.data.message) || 'Could not save.', false);
        }
      });
    });
    var btn = document.getElementById('p-nfc-freeze');
    var armed = false, timer = null;
    /* Two taps instead of the browser confirm box, which is silent inside some app web views. */
    btn.addEventListener('click', function () {
      if (!armed) {
        armed = true;
        btn.textContent = frozen ? 'Tap again to UNFREEZE' : 'Tap again to FREEZE';
        _eidPanelMsg('p-nfc-msg', frozen ? 'Tap the button once more to unfreeze your card.' : 'Tap the button once more. Your card will stop working until you unfreeze it.', true);
        timer = setTimeout(function () {
          armed = false;
          btn.textContent = frozen ? 'Unfreeze my card' : 'Freeze my card';
        }, 6000);
        return;
      }
      clearTimeout(timer);
      btn.disabled = true;
      btn.textContent = 'Please wait...';
      _eidPanel('etelid_nfc_owner_freeze', { freeze: frozen ? '0' : '1' }).then(function (res) {
        if (res && res.success) { render(res.data); }
        else {
          armed = false;
          btn.disabled = false;
          btn.textContent = frozen ? 'Unfreeze my card' : 'Freeze my card';
          _eidPanelMsg('p-nfc-msg', (res && res.data && res.data.message) || 'Could not change the card. Please reload and try again.', false);
        }
      });
    });
  }

  _eidPanel('etelid_nfc_owner_state', {}).then(function (res) {
    if (res && res.success) { render(res.data); }
    else { body.innerHTML = '<p style="font-size:12.5px;color:var(--g5);margin:0;">Could not load your card. Please reload.</p>'; }
  });
})();
