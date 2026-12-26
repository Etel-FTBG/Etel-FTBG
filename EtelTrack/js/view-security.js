/* ETEL TRACK - My security: two-step login, my sessions; for national admins also backups and the data rules (Phase 7) */
(function () {
  var TRK = window.TRK, $ = TRK.$, esc = TRK.esc, t = TRK.t;
  var S = null;

  function copy(text, done) {
    function fb() { var i = document.createElement('textarea'); i.value = text; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); } catch (e) { } i.remove(); done(); }
    if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(text).then(done, fb); } else { fb(); }
  }
  function size(n) { return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function agent(ua) {
    var b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : (ua ? ua.slice(0, 20) : 'Unknown browser');
    var o = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
    return b + (o ? ' on ' + o : '');
  }

  function mount(el) {
    S = { el: el };
    el.innerHTML = '<div class="page"><div class="page-h"><h1>My security</h1></div><div id="se-banner"></div>' +
      '<div class="card pad" id="se-2fa"></div><div class="card pad" id="se-sess"></div><div id="se-admin"></div></div>';
    load();
  }

  function load() {
    TRK.api('sec_status').then(function (r) {
      if (!S || !r.success) { return; }
      S.d = r.data;
      $('#se-banner').innerHTML = r.data.must_2fa ? '<div class="card pad attn" style="margin-bottom:16px"><b>Your organisation requires two-step login.</b> Turn it on below to open the other pages.</div>' : '';
      draw2fa(); drawSessions();
      if (TRK.can('admin') && TRK.user.agency_id === 0) { adminBox(); } else { $('#se-admin').innerHTML = ''; }
    });
  }

  /* ---------- two-step login ---------- */
  function draw2fa() {
    var d = S.d, box = $('#se-2fa');
    box.innerHTML = '<h3>Two-step login ' + (d.totp_on ? '<span class="st ok">On</span>' : '<span class="st none">Off</span>') + '</h3>' +
      '<p class="muted">After the password, you also type a 6-digit code from an app on your phone (Google Authenticator, Microsoft Authenticator, Aegis, 2FAS...). A stolen password alone is then not enough.' +
      (d.via === 'etelid' ? ' You signed in with EtelID, which has its own two-step login.' : '') + '</p>' +
      (d.totp_on ? '<p>Recovery codes left: <b>' + d.recovery_left + '</b> <small class="muted">(each works once, for a lost phone)</small></p>' +
        '<div class="row gap" style="flex-wrap:wrap"><button class="btn ghost" id="se-rec">New recovery codes</button>' + (d.required ? '<span class="muted">Required by your organisation: it cannot be turned off.</span>' : '<button class="btn ghost" id="se-off">Turn off</button>') + '</div>'
        : '<button class="btn gold" id="se-on">' + TRK.icon('shield') + ' Turn on</button>');
    var on = $('#se-on'); if (on) { on.onclick = setup; }
    var off = $('#se-off'); if (off) { off.onclick = function () { reauth('Turn off two-step login', true, function (pw, code) { return TRK.api('totp_disable', { password: pw, code: code }); }, function () { TRK.toast('Two-step login is off', 'good'); load(); }); }; }
    var rec = $('#se-rec'); if (rec) { rec.onclick = function () { reauth('New recovery codes (the old ones stop working)', false, function (pw, code) { return TRK.api('recovery_new', { password: pw, code: code }); }, function (r) { showCodes(r.data.recovery); load(); }); }; }
  }

  function reauth(title, allowRecovery, call, done) {
    var m = TRK.modal(title, '<label class="field"><span>Your password</span><input type="password" id="ra-pw" autocomplete="current-password"></label>' +
      '<label class="field"><span>' + (allowRecovery ? 'Code from the app (or a recovery code)' : 'Code from the app') + '</span><input id="ra-code" inputmode="numeric" maxlength="12" autocomplete="one-time-code"></label>' +
      '<div class="err" id="ra-err"></div><div class="row end gap"><button class="btn ghost" data-c2>' + t('Cancel') + '</button><button class="btn" id="ra-go">Continue</button></div>');
    $('[data-c2]', m).onclick = TRK.closeModal;
    $('#ra-go', m).onclick = function () {
      call($('#ra-pw').value, $('#ra-code').value).then(function (r) {
        if (!r.success) { $('#ra-err').textContent = r.message; return; }
        TRK.closeModal(); done(r);
      });
    };
  }

  function setup() {
    TRK.api('totp_setup').then(function (r) {
      if (!r.success) { TRK.toast(r.message, 'bad'); return; }
      var d = r.data, img = '';
      try { var qr = qrcode(0, 'M'); qr.addData(d.uri); qr.make(); img = qr.createDataURL(5, 2); } catch (e) { img = ''; }
      var spaced = d.secret.replace(/(.{4})/g, '$1 ').trim();
      var m = TRK.modal('Turn on two-step login',
        '<ol class="steps"><li>Install an authenticator app on your phone (Google Authenticator, Microsoft Authenticator, Aegis or 2FAS).</li>' +
        '<li>In the app press <b>+</b> and scan this picture' + (img ? '' : ' (the picture could not be made: type the key)') + ':</li></ol>' +
        (img ? '<div style="text-align:center"><img id="se-qr" src="' + img + '" alt="QR code" width="200" height="200" style="image-rendering:pixelated;background:#fff;padding:6px;border-radius:8px"></div>' : '') +
        '<p class="muted" style="font-size:12px">Cannot scan? Type this key in the app (time based): <code id="se-key">' + esc(spaced) + '</code> <button class="btn sm ghost" id="se-cpk">Copy</button><br>On this phone: <a href="' + esc(d.uri) + '">open it in the app</a>.</p>' +
        '<label class="field"><span>3. Type the 6-digit code the app shows now</span><input id="se-code" inputmode="numeric" maxlength="7" autocomplete="one-time-code"></label>' +
        '<div class="err" id="se-err"></div><div class="row end gap"><button class="btn ghost" data-c2>' + t('Cancel') + '</button><button class="btn gold" id="se-go">Turn on</button></div>', { cls: 'wide' });
      $('[data-c2]', m).onclick = TRK.closeModal;
      $('#se-cpk', m).onclick = function () { copy(d.secret, function () { TRK.toast('Key copied', 'good'); }); };
      $('#se-go', m).onclick = function () {
        TRK.api('totp_confirm', { code: $('#se-code').value }).then(function (r2) {
          if (!r2.success) { $('#se-err').textContent = r2.message; return; }
          TRK.closeModal(); showCodes(r2.data.recovery);
          TRK.api('me').then(function (me) { if (me.success) { TRK.user = me.data; } load(); });
        });
      };
    });
  }

  function showCodes(codes) {
    var text = codes.join('\n');
    var m = TRK.modal('Your recovery codes',
      '<p><b>Save these now.</b> Each code works once if you lose the phone. They are shown only this one time.</p>' +
      '<div class="keybox"><span style="white-space:pre-line;font-size:16px;letter-spacing:.06em">' + esc(text) + '</span></div>' +
      '<div class="row gap" style="flex-wrap:wrap;margin:10px 0"><button class="btn ghost" id="rc-cp">' + TRK.icon('copy') + ' Copy</button><button class="btn ghost" id="rc-dl">' + TRK.icon('download') + ' Save as file</button></div>' +
      '<label class="field"><span><input type="checkbox" id="rc-ok"> I saved the codes in a safe place</span></label>' +
      '<div class="row end gap"><button class="btn gold" id="rc-done" disabled>Done</button></div>', { noFocus: true });
    $('#rc-cp', m).onclick = function () { copy(text, function () { TRK.toast('Codes copied', 'good'); }); };
    $('#rc-dl', m).onclick = function () {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['Etel Track recovery codes\n' + text + '\n'], { type: 'text/plain' })); a.download = 'etel-track-recovery-codes.txt'; a.click();
    };
    $('#rc-ok', m).onchange = function () { $('#rc-done', m).disabled = !this.checked; };
    $('#rc-done', m).onclick = TRK.closeModal;
  }

  /* ---------- my sessions ---------- */
  function drawSessions() {
    var ss = S.d.sessions;
    $('#se-sess').innerHTML = '<h3>Where I am signed in' + (ss.length > 1 ? '<button class="btn sm ghost" id="ss-all">Sign out all other devices</button>' : '') + '</h3>' +
      ss.map(function (s) {
        return '<div class="doc-row"><div class="nm"><b>' + esc(agent(s.ua)) + '</b>' + (s.current ? ' <span class="st ok">This device</span>' : '') + '<small>' + esc(s.ip) + ' &middot; since ' + TRK.dt(s.created) + '</small></div>' +
          (s.current ? '' : '<button class="btn sm ghost" data-sr="' + s.id + '">Sign out</button>') + '</div>';
      }).join('');
    TRK.$$('#se-sess [data-sr]').forEach(function (b) { b.onclick = function () { TRK.api('session_revoke', { id: b.getAttribute('data-sr') }).then(load); }; });
    var all = $('#ss-all'); if (all) { all.onclick = function () { TRK.api('session_revoke_others').then(function () { TRK.toast('Other devices signed out', 'good'); load(); }); }; }
  }

  /* ---------- national admin: backups and the data rules ---------- */
  function adminBox() {
    TRK.api('backup_list').then(function (r) {
      if (!S || !r.success) { return; }
      var d = r.data, pol = S.d.policy;
      var rules = d.retention;
      $('#se-admin').innerHTML = systemCard(d.system) +
        '<div class="card pad" id="se-bk"><h3>Backups <button class="btn sm gold" id="bk-run">' + TRK.icon('download') + ' Back up now</button></h3>' +
        (d.stale ? '<p class="err" style="margin:0 0 8px">' + (d.backups.length ? 'The last backup is more than 36 hours old. Check that the cron job runs every minute.' : 'No backup yet. The cron job makes one each night, or press Back up now.') + '</p>' : '') +
        '<p class="muted">A backup is made every night and the last ' + d.keep + ' are kept (with ' + d.positions_days + ' days of GPS history). ' +
        (d.encrypted_on ? '<span class="st ok">Encrypted</span>' : '<span class="st expired">Not encrypted</span> Set <code>TRK_BACKUP_KEY</code> (16+ random characters) in <code>api/config.php</code> to encrypt them.') +
        '<br><b>Download a copy now and then and keep it somewhere else</b>: a backup on the same server is lost together with the server. To restore, see SETUP.md.</p>' +
        (d.backups.length ? d.backups.slice(0, 8).map(function (b) {
          return '<div class="doc-row"><div class="nm"><b>' + TRK.dt(b.ts) + '</b><small>' + esc(b.name) + ' &middot; ' + size(b.size) + (b.encrypted ? ' &middot; encrypted' : '') + '</small></div>' +
            '<div class="row gap"><button class="btn sm ghost" data-bd="' + esc(b.name) + '">Download</button><button class="icon-btn" data-bx="' + esc(b.name) + '" aria-label="Delete">' + TRK.icon('trash') + '</button></div></div>';
        }).join('') : '') + '</div>' +
        '<div class="card pad"><h3>How long data is kept</h3><dl class="kv"><dt>GPS history</dt><dd>' + rules.positions + ' days</dd><dt>Alerts</dt><dd>' + rules.alerts + ' days</dd><dt>Audit log (who did and who looked)</dt><dd>' + rules.audit + ' days</dd>' +
        '<dt>Driving score numbers</dt><dd>' + rules.daily + ' days</dd><dt>Last clean-up</dt><dd>' + (rules.last_run ? TRK.dt(rules.last_run) : 'nothing deleted yet') + '</dd>' +
        '<dt>Two-step login required for</dt><dd>' + ({ '': 'nobody (each person chooses)', admin: 'administrators', officer: 'administrators and officers', all: 'everybody' }[pol] || esc(pol)) + '</dd></dl>' +
        '<p class="muted" style="font-size:12px">These rules are set in <code>api/config.php</code> (TRK_KEEP_DAYS, TRK_KEEP_ALERTS_DAYS, TRK_KEEP_AUDIT_DAYS, TRK_KEEP_DAILY_DAYS, TRK_REQUIRE_2FA). Old data is deleted automatically at night.</p></div>';
      $('#bk-run').onclick = function () {
        var b = this; b.disabled = true; b.textContent = 'Working...';
        TRK.api('backup_run').then(function (r2) { TRK.toast(r2.success ? 'Backup made (' + size(r2.data.size) + ')' : r2.message, r2.success ? 'good' : 'bad'); adminBox(); });
      };
      TRK.$$('#se-bk [data-bx]').forEach(function (b) { b.onclick = function () { TRK.confirm('Delete this backup file?', 'Delete', function () { TRK.api('backup_delete', { name: b.getAttribute('data-bx') }).then(adminBox); }); }; });
      TRK.$$('#se-bk [data-bd]').forEach(function (b) { b.onclick = function () { download(b.getAttribute('data-bd')); }; });
    });
  }
  /* ---------- System check: the every-minute job and the last good backup ---------- */
  function systemCard(s) {
    if (!s) { return ''; }
    function row(label, ts, late, bad, none) {
      return '<div class="doc-row"><div class="nm"><b>' + esc(t(label)) + '</b><small>' +
        (ts ? TRK.dt(ts) + ' (' + TRK.ago(ts) + ')' : esc(t(none))) + '</small>' +
        (late ? '<p class="err" role="alert">' + esc(t(bad)) + '</p>' : '') + '</div>' +
        '<span class="st ' + (late ? 'expired' : 'ok') + '">' + esc(t(late ? 'Problem' : 'OK')) + '</span></div>';
    }
    return '<div class="card pad" id="se-sys"><h3>' + esc(t('System check')) + '</h3>' +
      row('Every-minute job: last run', s.cron_last, s.cron_late, 'The every-minute job is not running. Alerts by Telegram and email are not being sent.', 'No run recorded yet') +
      row('Last good backup', s.backup_last, s.backup_late, 'No good backup in the last 36 hours.', 'No backup yet') + '</div>';
  }

  function download(name) {
    fetch('api/boot.php?action=backup_download', { method: 'POST', headers: { 'X-Track-Token': TRK.token, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name }) })
      .then(function (r) { if (!r.ok) { throw new Error('failed'); } return r.blob(); })
      .then(function (blob) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); })
      .catch(function () { TRK.toast('The download failed', 'bad'); });
  }

  TRK.views.security = { title: 'My security', role: 'viewer', mount: mount, unmount: function () { S = null; } };
})();
