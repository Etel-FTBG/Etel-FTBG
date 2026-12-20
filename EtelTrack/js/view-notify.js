/* ETEL TRACK - Notifications: alerts to my Telegram / email, weekly PDF report, test message */
(function () {
  var TRK = window.TRK, $ = TRK.$, esc = TRK.esc, t = TRK.t;
  var S = null;

  // Download a PDF of the fleet report for a time range (also used by the Reports page).
  TRK.pdfDownload = function (from, to) {
    TRK.api('report_pdf', { from: from, to: to }).then(function (r) {
      if (!r.success) { TRK.toast(r.message, 'bad'); return; }
      var bin = atob(r.data.pdf_b64), a8 = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) { a8[i] = bin.charCodeAt(i); }
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([a8], { type: 'application/pdf' }));
      a.download = r.data.name; document.body.appendChild(a); a.click(); a.remove();
    });
  };

  function mount(el) {
    S = { d: null, link: null };
    el.innerHTML = '<div class="page"><div class="page-h"><h1>' + t('Notifications') + '</h1></div><div id="nt-body"><div class="empty">Loading...</div></div></div>';
    load();
  }

  function load() {
    TRK.api('notify_get').then(function (r) {
      if (!S) { return; }
      if (!r.success) { $('#nt-body').innerHTML = '<div class="empty">' + esc(r.message) + '</div>'; return; }
      S.d = r.data; render();
    });
  }

  function tgCard(d) {
    var h = '<div class="card pad"><h3>Telegram</h3>';
    if (!d.telegram_server) {
      return h + '<p class="muted">Telegram is not set up on this server yet. An administrator can add the bot token in <b>api/config.php</b>.</p></div>';
    }
    if (d.tg_linked) {
      return h + '<p><span class="pill">Connected</span></p><label class="row gap pad-b"><input type="checkbox" id="nt-tg"' + (d.tg_on ? ' checked' : '') + '> Send alerts to my Telegram</label>' +
        '<button class="btn ghost sm" id="nt-unlink">Remove Telegram</button></div>';
    }
    if (S.link) {
      return h + '<ol class="muted" style="padding-left:18px;line-height:1.7"><li>Open the bot: <a href="https://t.me/' + esc(S.link.bot) + '" target="_blank" rel="noopener">@' + esc(S.link.bot) + '</a></li>' +
        '<li>Send it this code: <b style="font-size:18px;letter-spacing:2px;color:var(--ink,#0B1F3A)">' + esc(S.link.code) + '</b></li><li>Wait a few seconds, then press the button.</li></ol>' +
        '<div class="row gap"><button class="btn" id="nt-chk">I sent it</button><button class="btn ghost" id="nt-cancel">' + t('Cancel') + '</button></div><div class="err" id="nt-err"></div></div>';
    }
    return h + '<p class="muted">Get alerts as Telegram messages on your phone.</p><button class="btn" id="nt-link">Connect Telegram</button><div class="err" id="nt-err"></div></div>';
  }

  function render() {
    var d = S.d, sev = d.min_sev;
    var h = '<div class="grid2">' + tgCard(d) +
      '<div class="card pad"><h3>Email</h3>' +
      '<p class="muted"><small>Emails are sent from <b>' + esc(d.mail_from) + '</b>' + (d.mail_smtp ? '' : ' by plain server mail. This often lands in spam. An administrator can set up a mailbox (see SETUP).') + '</small></p>' +
      (d.email ? '<p class="muted">' + esc(d.email) + '</p>' : '<p class="muted">Your account has no email address. Ask an administrator to add one in Team.</p>') +
      '<label class="row gap pad-b"><input type="checkbox" id="nt-mail"' + (d.mail_on ? ' checked' : '') + (d.email ? '' : ' disabled') + '> Send alerts to my email</label>' +
      '<label class="row gap pad-b"><input type="checkbox" id="nt-rep"' + (d.report_on ? ' checked' : '') + (d.email ? '' : ' disabled') + '> Email me the weekly PDF report (Monday morning)</label></div></div>' +
      '<div class="card pad"><h3>Which alerts?</h3><label class="field"><select id="nt-sev">' +
      [['all', 'Everything (including back online)'], ['warning', 'Warnings and emergencies'], ['critical', 'Emergencies only']].map(function (o) { return '<option value="' + o[0] + '"' + (sev === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
      '</select></label><p class="muted">You get alerts only for vehicles you are allowed to see.</p>' +
      '<div class="row gap"><button class="btn" id="nt-save">' + t('Save') + '</button><button class="btn ghost" id="nt-test">Send test message</button></div><div class="err" id="nt-msg"></div></div>' +
      '<div class="card pad"><h3>PDF report</h3><p class="muted">The same numbers as the Reports page, ready to print or send.</p><div class="row gap">' +
      '<button class="btn ghost" id="nt-pdf">' + TRK.icon('download') + ' Download (last 7 days)</button><button class="btn ghost" id="nt-mailme"' + (d.email ? '' : ' disabled') + '>Email it to me</button></div></div>' +
      '<div class="card tbl-wrap"><h3 class="pad">Last messages to me</h3>' + recent(d.recent) + '</div>';
    $('#nt-body').innerHTML = h;
    bind(); show();
  }

  function recent(rows) {
    if (!rows.length) { return '<div class="empty">Nothing sent yet.</div>'; }
    return '<table class="tbl"><thead><tr><th>When</th><th>Where</th><th>Message</th><th>Status</th></tr></thead><tbody>' + rows.map(function (r) {
      var st = r.sent_ts > 0 ? '<span class="pill">sent</span>' : (r.tries >= 3 ? '<span class="pill" style="color:var(--red)">failed</span>' : '<span class="pill">waiting</span>');
      return '<tr><td>' + TRK.dt(r.ts) + '</td><td>' + esc(r.channel) + '</td><td>' + esc(r.body.split('\n')[0]) + '</td><td>' + st + (r.err ? '<br><small class="muted">' + esc(r.err) + '</small>' : '') + '</td></tr>';
    }).join('') + '</tbody></table>';
  }

  function msg(text, bad) { if (S) { S.note = { text: text, bad: bad }; } show(); }
  function show() { var m = $('#nt-msg'); if (m && S && S.note) { m.textContent = S.note.text; m.style.color = S.note.bad ? '' : 'var(--green,#1a7f4b)'; } }

  function save(done) {
    var tg = $('#nt-tg'), ml = $('#nt-mail'), rp = $('#nt-rep');
    TRK.api('notify_save', { tg_on: tg && tg.checked ? 1 : 0, mail_on: ml && ml.checked ? 1 : 0, report_on: rp && rp.checked ? 1 : 0, min_sev: $('#nt-sev').value }).then(function (r) {
      if (!r.success) { msg(r.message, true); return; }
      if (done) { done(); } else { msg('Saved'); TRK.toast('Saved', 'good'); load(); }
    });
  }

  function bind() {
    var b;
    if ((b = $('#nt-link'))) { b.onclick = function () { TRK.api('notify_tg_link').then(function (r) { if (!r.success) { $('#nt-err').textContent = r.message; return; } S.link = r.data; render(); }); }; }
    if ((b = $('#nt-cancel'))) { b.onclick = function () { S.link = null; render(); }; }
    if ((b = $('#nt-chk'))) { b.onclick = function () { TRK.api('notify_tg_check').then(function (r) { if (!r.success) { $('#nt-err').textContent = r.message; return; } S.link = null; TRK.toast('Telegram connected', 'good'); load(); }); }; }
    if ((b = $('#nt-unlink'))) { b.onclick = function () { TRK.confirm('Remove Telegram from your account?', 'Remove', function () { TRK.api('notify_tg_unlink').then(load); }); }; }
    $('#nt-save').onclick = function () { save(); };
    $('#nt-test').onclick = function () {
      save(function () {
        TRK.api('notify_test').then(function (r) {
          if (!r.success) { msg(r.message, true); return; }
          msg(r.data.failed ? r.data.sent + ' sent, ' + r.data.failed + ' failed. See the list below.' : 'Test sent. Check your phone.', r.data.failed > 0);
          load();
        });
      });
    };
    $('#nt-pdf').onclick = function () { var n = Math.floor(Date.now() / 1000); TRK.pdfDownload(n - 7 * 86400, n); };
    if ((b = $('#nt-mailme'))) { b.onclick = function () { TRK.api('report_mail_me').then(function (r) { TRK.toast(r.success ? 'Report sent to your email' : r.message, r.success ? 'good' : 'bad'); }); }; }
  }

  TRK.views.notify = { title: 'Notifications', role: 'viewer', mount: mount, unmount: function () { S = null; } };
})();
