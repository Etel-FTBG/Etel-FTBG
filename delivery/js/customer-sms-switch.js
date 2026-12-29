/* Customer app: the "Order updates by SMS" switch in Settings & Privacy (api/lib/order_sms.php). A separate file on purpose: customer.js and
   the C12 look stay exactly as they were. After the settings page is drawn, one switch is copied from the "Order updates" switch and put under
   it. On by default; switching it off saves notif_order_sms = false (customer_update_settings). The admin decides whether SMS is sent at all.
   A file, not inline script (CSP). */
(function () {
  'use strict';
  try { ETEL_I18N.register('customer-sms-switch', { en: { sms_order_updates: 'Order updates by SMS' }, am: { sms_order_updates: '\u12e8\u1275\u12d5\u12db\u12dd \u1218\u1228\u1303 \u1260\u12a4\u1235\u12a4\u121d\u12a4\u1235' } }); } catch (e) { /* the English words still show */ }
  function T(k, d) { try { var v = ETEL_I18N.t(k); return v && v !== k ? v : d; } catch (e) { return d; } }
  var busy = false;
  function addSwitch() {
    var box = document.getElementById('settings-content'), base = document.getElementById('set-notif-orders');
    if (!box || !base || document.getElementById('set-notif-sms') || busy) return;
    var label = base.closest ? base.closest('label') : null; if (!label) return;
    busy = true;
    Promise.resolve(typeof apiGet === 'function' ? apiGet('customer_get_settings', {}) : null).then(function (res) {
      busy = false;
      if (document.getElementById('set-notif-sms') || !document.getElementById('set-notif-orders')) return;
      var s = (res && res.success && res.data) ? res.data : {};
      var on = !(s.notif_order_sms === false || s.notif_order_sms === 0 || s.notif_order_sms === '0');
      var copy = label.cloneNode(true), inp = copy.querySelector('input');
      if (!inp) return;
      inp.id = 'set-notif-sms'; inp.checked = on;
      ['data-act-change', 'data-args-change', 'data-act', 'data-args', 'onchange', 'onclick'].forEach(function (a) { inp.removeAttribute(a); });
      var txt = null; for (var i = 0; i < copy.childNodes.length; i++) { if (copy.childNodes[i].nodeType === 3 && copy.childNodes[i].nodeValue.trim()) { txt = copy.childNodes[i]; break; } }
      if (txt) txt.nodeValue = T('sms_order_updates', 'Order updates by SMS') + ' '; else copy.insertBefore(document.createTextNode(T('sms_order_updates', 'Order updates by SMS') + ' '), inp);
      inp.addEventListener('change', function () {
        var v = inp.checked;
        Promise.resolve(api('customer_update_settings', { notif_order_sms: v })).then(function (r) {
          if (!r || !r.success) { inp.checked = !v; if (typeof showToast === 'function') showToast('Could not save preference', 'err'); }
        }).catch(function () { inp.checked = !v; if (typeof showToast === 'function') showToast('Could not save preference', 'err'); });
      });
      label.parentNode.insertBefore(copy, label.nextSibling);
    }).catch(function () { busy = false; });
  }
  var f = window.loadSettingsView;
  if (typeof f === 'function') {
    window.loadSettingsView = async function () {
      var r = await f.apply(this, arguments);
      try { addSwitch(); } catch (e) { if (window.console) console.warn('[sms-switch]', e); }
      return r;
    };
  }
})();
