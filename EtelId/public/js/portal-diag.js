/* Etel-ID admin Diagnostics dialog (Premium v2, A2). Moved out of portal.php with the SAME checks and server calls:
   etelid_auth_change_password (with dummy values, to see that WordPress and the database answer), /etelid/v1/service/resolve, /etelid/v1, /wp/v2.
   The values come from data attributes. Log lines are built as text (parts), never as HTML. */
(function () {
  'use strict';
  var box = document.getElementById('eid-diag-modal');
  if (!box) return;
  var D = { nonce: box.getAttribute('data-nonce'), ajax: box.getAttribute('data-ajax'), rest: box.getAttribute('data-rest'), wp: box.getAttribute('data-wp-rest'),
    tg: box.getAttribute('data-tg') === '1', tgUser: box.getAttribute('data-tg-user') || '', phone: box.getAttribute('data-phone') || '',
    barcode: box.getAttribute('data-barcode') === '1', ver: box.getAttribute('data-ver') || '', who: box.getAttribute('data-who') || '', open: false };
  function $(id) { return document.getElementById(id); }
  $('eid-diag-ver').textContent = 'v' + D.ver;

  window.openEidDiag = function (e) {
    if (e) e.preventDefault();
    box.style.display = 'flex'; document.body.style.overflow = 'hidden';
    if (!D.open) { D.open = true; window.eidDiagPing(); }
  };
  window.closeEidDiag = function () { box.style.display = 'none'; document.body.style.overflow = ''; };
  box.addEventListener('click', function (e) { if (e.target === box) window.closeEidDiag(); });

  function ts() { return new Date().toLocaleTimeString('en-GB', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }); }
  /* msg is a string or a list of parts: a string, ['in'|'ok'|'wn', text] (coloured text) or ['a', href, text] (a link) */
  function log(tag, msg, raw) {
    var con = $('eid-diag-con'), row = document.createElement('div'); row.className = 'eap-logrow';
    var t = document.createElement('span'); t.className = 'eap-logts'; t.textContent = ts();
    var g = document.createElement('span'); g.className = 'eap-logtag ' + tag; g.textContent = tag.toUpperCase();
    var m = document.createElement('span'); m.className = 'eap-logmsg';
    (Array.isArray(msg) ? msg : [msg]).forEach(function (p) {
      if (typeof p === 'string') { m.appendChild(document.createTextNode(p)); return; }
      if (p[0] === 'a') { var a = document.createElement('a'); a.href = p[1]; a.target = '_blank'; a.rel = 'noopener'; a.className = 'eap-linki'; a.textContent = p[2]; m.appendChild(a); return; }
      var s = document.createElement('span'); s.className = 'eap-c-' + p[0]; s.textContent = p[1]; m.appendChild(s);
    });
    if (raw !== undefined) { var pre = document.createElement('pre'); pre.className = 'eap-logpre'; pre.textContent = typeof raw === 'string' ? raw : JSON.stringify(raw, null, 1).slice(0, 600); m.appendChild(pre); }
    row.appendChild(t); row.appendChild(g); row.appendChild(m); con.appendChild(row); con.scrollTop = con.scrollHeight;
  }
  function stat(id, val, cls) { var e = $(id); if (!e) return; e.className = 'eid-dstat ' + (cls || ''); e.querySelector('.eid-dstat-n').textContent = val; }
  window.eidDiagClear = function () { $('eid-diag-con').textContent = ''; };

  async function ajax(action, body) {
    body = body || {};
    var t0 = performance.now();
    try {
      var params = 'action=' + encodeURIComponent(action) + '&nonce=' + encodeURIComponent(D.nonce);
      Object.keys(body).forEach(function (k) { params += '&' + encodeURIComponent(k) + '=' + encodeURIComponent(body[k]); });
      var r = await fetch(D.ajax, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: params });
      var ms = Math.round(performance.now() - t0);
      var text = await r.text();
      var data; try { data = JSON.parse(text); } catch (e) { return { ok: false, ms: ms, parseErr: true, raw: text.slice(0, 300) }; }
      return { ok: r.ok, status: r.status, ms: ms, data: data };
    } catch (e) { return { ok: false, ms: Math.round(performance.now() - t0), netErr: e.message }; }
  }
  async function rest(path) {
    var t0 = performance.now();
    try {
      var r = await fetch(D.rest + path, { headers: { 'X-WP-Nonce': D.nonce } });
      var ms = Math.round(performance.now() - t0);
      var data; try { data = await r.json(); } catch (e) { return { ok: false, ms: ms, parseErr: true }; }
      return { ok: r.ok, status: r.status, ms: ms, data: data };
    } catch (e) { return { ok: false, ms: Math.round(performance.now() - t0), netErr: e.message }; }
  }

  window.eidDiagPing = async function () {
    log('rn', 'Testing Etel-ID WordPress + API...');
    var t0 = performance.now();
    try {
      var r = await fetch(window.location.href, { method: 'HEAD' });
      var ms = Math.round(performance.now() - t0);
      log('ok', ['Portal responding - ', ['in', ms + 'ms'], ' - HTTP ' + r.status]);
      stat('eds-api', 'OK', 'ok');
      stat('eds-ms', ms + 'ms', ms < 500 ? 'ok' : ms < 1500 ? 'warn' : 'err');
      $('eid-diag-sub').textContent = 'Etel-ID v' + D.ver + ' - ' + new Date().toLocaleString();
    } catch (e) { log('er', 'Portal unreachable: ' + e.message); stat('eds-api', 'ERR', 'err'); }
  };
  window.eidDiagDB = async function () {
    log('rn', 'Testing database via AJAX...');
    /* Use a real action with dummy values - a real DB error returns non-JSON */
    var r = await ajax('etelid_auth_change_password', { old_password: '__diag__', new_password: '__diag__', confirm_password: '__diag__' });
    if (r.netErr) { log('er', 'Network error: ' + r.netErr); stat('eds-db', 'ERR', 'err'); return; }
    if (r.parseErr) { log('er', 'Non-JSON response - likely DB connection error', r.raw); stat('eds-db', 'ERR', 'err'); return; }
    /* Any structured JSON response means WP + DB are working */
    log('ok', ['DB connected - WordPress AJAX responding - ', ['in', r.ms + 'ms']]);
    stat('eds-db', 'OK', 'ok');
  };
  window.eidDiagSSO = async function () {
    log('rn', 'Testing Etel-ID SSO service endpoint...');
    var r = await rest('/service/resolve');
    if (r.netErr) { log('er', 'REST API unreachable: ' + r.netErr); stat('eds-sso', 'ERR', 'err'); return; }
    if (r.parseErr) { log('er', 'Non-JSON from REST API'); stat('eds-sso', 'ERR', 'err'); return; }
    /* 400/403 = endpoint exists, service key required - that is correct for unauthenticated */
    if (r.status === 400 || r.status === 403 || r.status === 401) {
      log('ok', ['SSO endpoint ', ['ok', 'active'], ' - returns correct auth error - ', ['in', r.ms + 'ms']]);
      stat('eds-sso', 'OK', 'ok');
    } else if (r.status === 404) {
      log('er', 'SSO REST route not found - plugin may need reactivation');
      stat('eds-sso', 'ERR', 'err');
    } else {
      log('wn', 'SSO unexpected response (HTTP ' + r.status + ')', r.data);
      stat('eds-sso', '?', 'warn');
    }
  };
  window.eidDiagTG = async function () {
    log('rn', 'Testing Telegram bot link...');
    if (D.tg) {
      log('ok', ['Telegram ', ['ok', 'linked'], (D.tgUser ? ' - @' + D.tgUser : '')]);
      log('ok', 'OTPs will be delivered free via @EtelDeliveryRideBot');
      stat('eds-tg', 'OK', 'ok');
    } else {
      log('wn', ['Telegram ', ['wn', 'NOT linked'], ' for phone ' + D.phone]);
      log('in', ['To link: open ', ['a', 'https://t.me/EtelDeliveryRideBot?start=' + encodeURIComponent(D.phone), '@EtelDeliveryRideBot'], ' and send /start ' + D.phone]);
      stat('eds-tg', 'NO', 'warn');
    }
  };
  window.eidDiagBarcode = async function () {
    log('rn', 'Testing local barcode generator...');
    if (D.barcode) {
      log('ok', ['EtelID_Barcode class ', ['ok', 'loaded'], ' - TEC-IT replaced']);
      var imgs = document.querySelectorAll('.efc-barcode img');
      if (imgs.length > 0) log('ok', 'Barcode SVG rendering on card - ' + imgs.length + ' element(s) found');
      else log('wn', 'EtelID_Barcode loaded but no barcode img found on page - check card template');
    } else {
      log('er', 'EtelID_Barcode class NOT loaded - class-etelid-barcode.php missing or has PHP error');
      log('in', 'Upload fixed class-etelid-barcode.php via cPanel or Updater');
    }
  };
  window.eidDiagREST = async function () {
    log('rn', 'Testing WordPress REST API...');
    try {
      var t0 = performance.now();
      var r = await fetch(D.wp, { method: 'GET' });
      var ms = Math.round(performance.now() - t0);
      if (r.ok || r.status === 401) log('ok', ['WP REST API responding - ', ['in', ms + 'ms']]);
      else log('wn', 'WP REST API returned HTTP ' + r.status + ' - may be blocked by security plugin');
    } catch (e) { log('er', 'WP REST API error: ' + e.message); }
    /* Test Etel-ID namespace */
    var r2 = await rest('');
    if (!r2.netErr && !r2.parseErr) log('ok', ['Etel-ID REST namespace ', ['ok', 'registered'], ' - etelid/v1']);
    else log('er', 'Etel-ID REST namespace not found');
  };
  window.eidDiagAll = async function () {
    window.eidDiagClear();
    log('in', '=== Etel-ID Full Diagnostic - ' + D.ver + ' ===');
    log('in', 'Member: ' + D.who);
    await window.eidDiagPing(); await window.eidDiagDB(); await window.eidDiagSSO(); await window.eidDiagTG(); await window.eidDiagBarcode(); await window.eidDiagREST();
    log('in', '=== Complete ===');
  };
  window.addEventListener('error', function (e) { log('er', 'JS: ' + e.message + ' (' + ((e.filename || '').split('/').pop() || '?') + ':' + e.lineno + ')'); });
})();
