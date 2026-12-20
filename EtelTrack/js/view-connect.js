/* ETEL TRACK - Integrations: share-location links, API keys, webhooks (Phase 6) */
(function () {
  var TRK = window.TRK, $ = TRK.$, esc = TRK.esc, t = TRK.t;
  var C = TRK.connect = {};
  var S = null;

  function base() { return location.origin + location.pathname.replace(/[^\/]*$/, ''); }
  function copy(text, done) {
    function fb() { var i = document.createElement('textarea'); i.value = text; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); } catch (e) { } i.remove(); done(); }
    if (navigator.clipboard && window.isSecureContext) { navigator.clipboard.writeText(text).then(done, fb); } else { fb(); }
  }
  function left(ts) { var s = ts - Math.floor(Date.now() / 1000); return s <= 0 ? 'ended' : (s < 3600 ? Math.ceil(s / 60) + ' min' : (s < 86400 ? Math.floor(s / 3600) + ' h' : Math.floor(s / 86400) + ' days')); }

  /* ---------------- share a vehicle (used on the vehicle profile) ---------------- */
  C.share = function (v) {
    var m = TRK.modal('Share location of ' + v.plate,
      '<p class="muted">Anyone with the link sees this vehicle on a map and nothing else (no driver, no phone, no papers). The link stops by itself, and you can stop it any time.</p>' +
      '<div id="sh-new"><div class="grid2"><label class="field"><span>Link lasts</span><select id="sh-h"><option value="1">1 hour</option><option value="6">6 hours</option><option value="24" selected>24 hours</option><option value="168">7 days</option></select></label>' +
      '<label class="field"><span>Note for yourself (optional)</span><input id="sh-l" maxlength="80" placeholder="For the manager"></label></div>' +
      '<div class="err" id="sh-err"></div><div class="row end gap"><button class="btn ghost" data-c2>' + t('Close') + '</button><button class="btn gold" id="sh-go">' + TRK.icon('globe') + ' Make link</button></div></div>' +
      '<div id="sh-made" class="hidden"></div><h4 style="margin:16px 0 6px">Active links</h4><div id="sh-list"><span class="muted">Working...</span></div>', { cls: 'wide' });
    $('[data-c2]', m).onclick = TRK.closeModal;
    function list() {
      TRK.api('share_list', { vehicle_id: v.id }).then(function (r) {
        var box = $('#sh-list'); if (!box) { return; }
        if (!r.success || !r.data.shares.length) { box.innerHTML = '<span class="muted">No active links.</span>'; return; }
        box.innerHTML = r.data.shares.map(function (s) {
          return '<div class="doc-row"><div class="nm"><b>' + esc(s.label || 'Link') + '</b><small>ends in ' + left(s.expires) + ' &middot; opened ' + s.views + ' times</small></div>' +
            '<button class="btn sm ghost" data-rv="' + s.id + '">Stop link</button></div>';
        }).join('');
        TRK.$$('[data-rv]', box).forEach(function (b) { b.onclick = function () { TRK.api('share_revoke', { id: b.getAttribute('data-rv') }).then(list); }; });
      });
    }
    $('#sh-go', m).onclick = function () {
      TRK.api('share_create', { vehicle_id: v.id, hours: $('#sh-h').value, label: $('#sh-l').value }).then(function (r) {
        if (!r.success) { $('#sh-err').textContent = r.message; return; }
        var url = base() + 'share.html?t=' + r.data.token;
        $('#sh-new').classList.add('hidden');
        var box = $('#sh-made'); box.classList.remove('hidden');
        box.innerHTML = '<div class="keybox"><span style="word-break:break-all">' + esc(url) + '</span></div>' +
          '<p class="muted" style="font-size:12px">Copy it now: for safety the link is not shown again (you can stop it, and make a new one).</p>' +
          '<div class="row gap" style="flex-wrap:wrap"><button class="btn gold" id="sh-cp">' + TRK.icon('copy') + ' Copy link</button>' +
          '<a class="btn ghost" target="_blank" rel="noopener" href="https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent('Location of ' + v.plate) + '">Telegram</a>' +
          '<a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent('Location of ' + v.plate + ': ' + url) + '">WhatsApp</a>' +
          '<button class="btn ghost" id="sh-again">Make another</button></div>';
        $('#sh-cp').onclick = function () { copy(url, function () { TRK.toast('Link copied', 'good'); }); };
        $('#sh-again').onclick = function () { box.classList.add('hidden'); $('#sh-new').classList.remove('hidden'); };
        list();
      });
    };
    list();
  };

  /* ---------------- Integrations page ---------------- */
  function mount(el) {
    S = { el: el };
    el.innerHTML = '<div class="page"><div class="page-h"><h1>Integrations</h1></div>' +
      '<p class="muted" style="margin-top:-8px">Let other systems read Etel Track, or get alerts from it. Everything here is for admins.</p>' +
      '<div class="card pad" id="ig-keys"></div><div class="card pad" id="ig-hooks"></div><div class="card pad" id="ig-shares"></div><div class="card pad" id="ig-doc"></div></div>';
    keys(); hooks(); shares(); doc();
  }

  function keys() {
    TRK.api('apikey_list').then(function (r) {
      var box = $('#ig-keys'); if (!box || !r.success) { return; }
      box.innerHTML = '<h3>API keys <button class="btn sm" id="ak-add">' + TRK.icon('plus') + ' New key</button></h3>' +
        '<p class="muted">A key lets another program read vehicles, positions, trips and alerts (read only). Treat it like a password.</p>' +
        (r.data.keys.length ? r.data.keys.map(function (k) {
          return '<div class="doc-row"><div class="nm"><b>' + esc(k.name) + '</b><small>etk_...' + esc(k.hint) + ' &middot; ' + (k.agency_id ? 'one agency' : 'all agencies') + ' &middot; ' + (k.last_ts ? 'used ' + TRK.ago(k.last_ts) : 'never used') + '</small></div>' +
            '<button class="icon-btn" data-kd="' + k.id + '" aria-label="Delete">' + TRK.icon('trash') + '</button></div>';
        }).join('') : '<div class="muted">No keys yet.</div>');
      $('#ak-add').onclick = function () {
        var m = TRK.modal('New API key', '<label class="field"><span>Name (who will use it)</span><input id="ak-n" maxlength="80" placeholder="City traffic system"></label><div class="err" id="ak-err"></div>' +
          '<div class="row end gap"><button class="btn ghost" data-c2>' + t('Cancel') + '</button><button class="btn" id="ak-go">Make key</button></div>');
        $('[data-c2]', m).onclick = TRK.closeModal;
        $('#ak-go', m).onclick = function () {
          TRK.api('apikey_create', { name: $('#ak-n').value, agency_id: TRK.user.agency_id }).then(function (r2) {
            if (!r2.success) { $('#ak-err').textContent = r2.message; return; }
            TRK.modal('Your new API key', '<p>Copy it now. It is shown only once.</p><div class="keybox"><span style="word-break:break-all">' + esc(r2.data.key) + '</span></div>' +
              '<div class="row end gap"><button class="btn ghost" id="ak-cp">' + TRK.icon('copy') + ' Copy</button><button class="btn" data-c2>Done</button></div>');
            $('#ak-cp').onclick = function () { copy(r2.data.key, function () { TRK.toast('Copied', 'good'); }); };
            $('[data-c2]').onclick = function () { TRK.closeModal(); keys(); };
          });
        };
      };
      TRK.$$('[data-kd]', box).forEach(function (b) { b.onclick = function () { TRK.confirm('Delete this key? Programs using it stop working.', 'Delete', function () { TRK.api('apikey_delete', { id: b.getAttribute('data-kd') }).then(keys); }); }; });
    });
  }

  var TYPES = ['speed', 'sos', 'offline', 'online', 'battery', 'geo_enter', 'geo_exit', 'maint', 'paper', 'fuel', 'power', 'temp', 'door'];
  function hooks() {
    TRK.api('hook_list').then(function (r) {
      var box = $('#ig-hooks'); if (!box || !r.success) { return; }
      box.innerHTML = '<h3>Webhooks <button class="btn sm" id="hk-add">' + TRK.icon('plus') + ' New webhook</button></h3>' +
        '<p class="muted">Etel Track sends every new alert to your web address at once, signed so you know it is real.</p>' +
        (r.data.hooks.length ? r.data.hooks.map(function (h) {
          var st = !h.active ? '<span class="st none">Off</span>' : (h.fails > 0 ? '<span class="st expired">Failing (' + h.fails + ')</span>' : (h.last_ts ? '<span class="st ok">Working</span>' : '<span class="st none">Not used yet</span>'));
          return '<div class="doc-row"><div class="nm"><b>' + esc(h.name) + '</b><small>' + esc(h.url) + (h.last_ts ? ' &middot; last answer HTTP ' + h.last_code + ', ' + TRK.ago(h.last_ts) : '') + '</small></div>' + st +
            '<div class="row gap"><button class="btn sm ghost" data-ht="' + h.id + '">Test</button><button class="icon-btn" data-he="' + h.id + '" aria-label="Edit">' + TRK.icon('edit') + '</button><button class="icon-btn" data-hd="' + h.id + '" aria-label="Delete">' + TRK.icon('trash') + '</button></div></div>';
        }).join('') : '<div class="muted">No webhooks yet.</div>');
      $('#hk-add').onclick = function () { hookForm(null); };
      TRK.$$('[data-he]', box).forEach(function (b) { b.onclick = function () { hookForm(r.data.hooks.filter(function (x) { return x.id == b.getAttribute('data-he'); })[0]); }; });
      TRK.$$('[data-hd]', box).forEach(function (b) { b.onclick = function () { TRK.confirm('Delete this webhook?', 'Delete', function () { TRK.api('hook_delete', { id: b.getAttribute('data-hd') }).then(hooks); }); }; });
      TRK.$$('[data-ht]', box).forEach(function (b) { b.onclick = function () {
        b.disabled = true; b.textContent = 'Sending...';
        TRK.api('hook_test', { id: b.getAttribute('data-ht') }).then(function (r2) {
          TRK.toast(r2.success ? (r2.data.sent ? 'Test sent: ' + r2.data.message : 'Not delivered: ' + r2.data.message) : r2.message, r2.success && r2.data.sent ? 'good' : 'bad'); hooks();
        });
      }; });
    });
  }
  function hookForm(h) {
    var on = h ? (h.types ? h.types.split(',') : []) : [];
    var m = TRK.modal(h ? 'Edit webhook' : 'New webhook',
      '<label class="field"><span>Name</span><input id="hf-n" maxlength="80" value="' + esc(h ? h.name : '') + '" placeholder="City traffic system"></label>' +
      '<label class="field"><span>Web address (must start with https://)</span><input id="hf-u" maxlength="250" value="' + esc(h ? h.url : '') + '" placeholder="https://example.et/etel-track-events"></label>' +
      '<label class="field"><span>Which alerts</span><select id="hf-s"><option value="all">All</option><option value="warning">Warnings and critical</option><option value="critical">Critical only</option></select></label>' +
      '<div class="field"><span>Only these kinds (none ticked = all kinds)</span><div class="chips" id="hf-t">' + TYPES.map(function (k) { return '<label class="chip"><input type="checkbox" value="' + k + '"' + (on.indexOf(k) >= 0 ? ' checked' : '') + '> ' + esc((TRK.ALERT[k] || { label: k }).label) + '</label>'; }).join(' ') + '</div></div>' +
      (h ? '<label class="field"><span><input type="checkbox" id="hf-a"' + (h.active ? ' checked' : '') + '> Switched on</span></label>' : '') +
      '<div class="err" id="hf-err"></div><div class="row end gap">' + (h ? '<button class="btn ghost" id="hf-rot">New secret</button>' : '') + '<button class="btn ghost" data-c2>' + t('Cancel') + '</button><button class="btn" id="hf-go">' + t('Save') + '</button></div>', { cls: 'wide' });
    if (h) { $('#hf-s').value = h.min_sev; }
    $('[data-c2]', m).onclick = TRK.closeModal;
    function secretBox(s) {
      TRK.modal('Webhook secret', '<p>Your program uses this secret to check the signature (<code>X-Etel-Signature</code>). Copy it now. It is shown only once.</p><div class="keybox"><span style="word-break:break-all">' + esc(s) + '</span></div>' +
        '<div class="row end gap"><button class="btn ghost" id="hs-cp">' + TRK.icon('copy') + ' Copy</button><button class="btn" data-c2>Done</button></div>');
      $('#hs-cp').onclick = function () { copy(s, function () { TRK.toast('Copied', 'good'); }); };
      $('[data-c2]').onclick = function () { TRK.closeModal(); hooks(); };
    }
    if (h) { $('#hf-rot', m).onclick = function () { TRK.api('hook_rotate', { id: h.id }).then(function (r) { if (r.success) { secretBox(r.data.secret); } }); }; }
    $('#hf-go', m).onclick = function () {
      var types = TRK.$$('#hf-t input:checked').map(function (x) { return x.value; }).join(',');
      var body = { id: h ? h.id : 0, name: $('#hf-n').value, url: $('#hf-u').value, min_sev: $('#hf-s').value, types: types, agency_id: TRK.user.agency_id, active: h ? ($('#hf-a').checked ? 1 : 0) : 1 };
      TRK.api('hook_save', body).then(function (r) {
        if (!r.success) { $('#hf-err').textContent = r.message; return; }
        if (!h) { secretBox(r.data.secret); } else { TRK.closeModal(); TRK.toast('Saved', 'good'); hooks(); }
      });
    };
  }

  function shares() {
    TRK.api('share_list').then(function (r) {
      var box = $('#ig-shares'); if (!box || !r.success) { return; }
      box.innerHTML = '<h3>Share links in use</h3><p class="muted">Made from a vehicle profile (button Share). You can stop any link here.</p>' +
        (r.data.shares.length ? r.data.shares.map(function (s) {
          return '<div class="doc-row"><div class="nm"><a href="#/vehicle?id=' + s.vehicle_id + '">' + esc(s.plate) + '</a><small>' + esc(s.label || 'Link') + ' &middot; ends in ' + left(s.expires) + ' &middot; opened ' + s.views + ' times</small></div>' +
            '<button class="btn sm ghost" data-rv="' + s.id + '">Stop link</button></div>';
        }).join('') : '<div class="muted">No active links.</div>');
      TRK.$$('[data-rv]', box).forEach(function (b) { b.onclick = function () { TRK.api('share_revoke', { id: b.getAttribute('data-rv') }).then(shares); }; });
    });
  }

  function doc() {
    var u = base() + 'api/v1.php';
    $('#ig-doc').innerHTML = '<h3>How to use the API</h3>' +
      '<p class="muted">Send the key in the header <code>X-Api-Key</code>. Answers are JSON. 120 calls a minute per key.</p>' +
      '<pre class="code">curl -H "X-Api-Key: etk_YOUR_KEY" "' + esc(u) + '?r=vehicles"</pre>' +
      '<dl class="kv"><dt><code>r=vehicles</code></dt><dd>all vehicles with live position and status</dd>' +
      '<dt><code>r=vehicle&amp;id=5</code></dt><dd>one vehicle</dd>' +
      '<dt><code>r=positions&amp;id=5&amp;from=UNIX&amp;to=UNIX</code></dt><dd>route points (up to 7 days, 5000 points)</dd>' +
      '<dt><code>r=trips&amp;id=5&amp;days=7</code></dt><dd>trips with distance and times</dd>' +
      '<dt><code>r=alerts&amp;since=UNIX</code></dt><dd>recent alerts</dd></dl>' +
      '<p class="muted">Webhook events are JSON <code>{"event":"alert","time":...,"data":{...}}</code> with the header <code>X-Etel-Signature: sha256=...</code>, the HMAC-SHA256 of the raw body made with your webhook secret.</p>';
  }

  TRK.views.integrations = { title: 'Integrations', role: 'admin', mount: mount, unmount: function () { S = null; } };
})();
