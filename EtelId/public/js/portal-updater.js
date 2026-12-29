/* Etel-ID admin Updater dialog (Premium v2, A2). Moved out of portal.php with the SAME server calls and fields:
   etelid_portal_patch (patch_zip, nonce, eid_token) and etelid_portal_patch_multi (patch_files[], paths[], nonce).
   Colours are classes (kit: etelid-adminkit.css); every message from the server is shown as text. */
(function () {
  'use strict';
  var box = document.getElementById('eid-updater-modal');
  if (!box) return;
  var _updNonce = box.getAttribute('data-nonce'), _updAjax = box.getAttribute('data-ajax');
  function $(id) { return document.getElementById(id); }
  var _updFile = null, _updmFiles = [];
  /* a result line: kind is ok, warn or err; the text is set with textContent */
  function show(el, kind, text, extra) {
    el.hidden = false; el.className = 'eap-msg ' + kind; el.textContent = '';
    var b = document.createElement('strong'); b.textContent = text; el.appendChild(b);
    if (extra) { var d = document.createElement('div'); d.className = 'eap-small'; d.textContent = extra; el.appendChild(d); }
  }
  function busy(btn, on, label) { btn.disabled = on; if (label) btn.textContent = label; }

  /* ---- tabs ---- */
  window.updSwitchTab = function (mode) {
    var zipOn = mode === 'zip';
    $('upd-mode-zip').hidden = !zipOn; $('upd-mode-multi').hidden = zipOn;
    $('upd-tab-zip').classList.toggle('active', zipOn); $('upd-tab-multi').classList.toggle('active', !zipOn);
    $('upd-tab-zip').setAttribute('aria-selected', zipOn ? 'true' : 'false'); $('upd-tab-multi').setAttribute('aria-selected', zipOn ? 'false' : 'true');
  };

  /* ---- multiple files: known filename -> plugin-relative path guesses. Anything not listed falls back to a guess by extension, and the path is always editable before deploying. ---- */
  var _updmKnownPaths = {
    'etel-id.php': 'etel-id.php',
    'portal.php': 'templates/portal.php',
    'profile-update.php': 'templates/profile-update.php',
    'verify-pass2.php': 'templates/verify-pass2.php',
    'apply-form.php': 'templates/apply-form.php',
    'auth-page.php': 'templates/auth-page.php',
    'card-front.php': 'templates/card-front.php',
    'card-back.php': 'templates/card-back.php',
    'card-view.php': 'templates/card-view.php',
    'print-page.php': 'templates/print-page.php',
    'verify.php': 'templates/verify.php',
    'verify-form.php': 'templates/verify-form.php',
    'fayda-register.php': 'admin/views/fayda-register.php',
    'password-reset.php': 'admin/views/password-reset.php',
    'etelid-card.css': 'public/css/etelid-card.css'
  };
  function updmGuessPath(filename) {
    if (_updmKnownPaths[filename]) return _updmKnownPaths[filename];
    if (/^class-etelid-/.test(filename)) return 'includes/' + filename;
    var ext = (filename.split('.').pop() || '').toLowerCase();
    if (ext === 'css') return 'public/css/' + filename;
    if (ext === 'js')  return 'public/js/' + filename;
    return '';
  }
  window.updmHandleDrop = function (e) {
    e.preventDefault(); e.currentTarget.classList.remove('drag');
    if (e.dataTransfer && e.dataTransfer.files.length) window.updmFilesSelected(e.dataTransfer.files);
  };
  window.updmFilesSelected = function (fileList) {
    for (var i = 0; i < fileList.length; i++) _updmFiles.push(fileList[i]);
    updmRenderList();
  };
  function updmRenderList() {
    var wrap = $('updm-list'); wrap.textContent = '';
    _updmFiles.forEach(function (f, idx) {
      var row = document.createElement('div'); row.className = 'eap-item eap-updrow';
      var nm = document.createElement('span'); nm.className = 'eap-mono eap-m eap-updname'; nm.textContent = f.name; nm.title = f.name;
      var inp = document.createElement('input'); inp.type = 'text'; inp.className = 'eap-input updm-path-input'; inp.setAttribute('data-idx', idx);
      inp.value = updmGuessPath(f.name); inp.placeholder = 'e.g. includes/class-etelid-foo.php'; inp.setAttribute('aria-label', 'Destination path for ' + f.name);
      var rm = document.createElement('button'); rm.type = 'button'; rm.className = 'eap-btn-ghost'; rm.textContent = '\u2715'; rm.setAttribute('aria-label', 'Remove ' + f.name);
      rm.addEventListener('click', function () { window.updmRemove(idx); });
      row.appendChild(nm); row.appendChild(inp); row.appendChild(rm); wrap.appendChild(row);
    });
    $('updm-apply-btn').disabled = _updmFiles.length === 0;
  }
  window.updmRemove = function (idx) { _updmFiles.splice(idx, 1); updmRenderList(); };
  window.updmClear = function () { _updmFiles = []; $('updm-file-input').value = ''; $('updm-result').hidden = true; updmRenderList(); };
  window.updmApply = function () {
    var inputs = document.querySelectorAll('.updm-path-input'), paths = [], ok = true;
    inputs.forEach(function (inp) { var v = inp.value.trim(); if (!v) ok = false; paths.push(v); });
    var res = $('updm-result');
    if (!ok || !_updmFiles.length) { show(res, 'err', 'Every file needs a destination path before deploying.'); return; }
    var btn = $('updm-apply-btn'); busy(btn, true, 'Deploying...');
    var fd = new FormData();
    fd.append('action', 'etelid_portal_patch_multi');
    fd.append('nonce', _updNonce);
    _updmFiles.forEach(function (f) { fd.append('patch_files[]', f, f.name); });
    paths.forEach(function (p) { fd.append('paths[]', p); });
    fetch(_updAjax, { method: 'POST', body: fd })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j.success) {
          show(res, 'ok', j.data.message || 'Deployed.');
          _updmFiles = []; $('updm-file-input').value = ''; updmRenderList();
        } else show(res, 'err', (j.data && j.data.message) || 'Deploy failed.');
        busy(btn, false, 'Deploy files');
      })
      .catch(function (err) { show(res, 'err', 'Network error: ' + err.message); busy(btn, false, 'Deploy files'); });
  };

  /* ---- open and close ---- */
  window.openUpdaterModal = function (e) { if (e) e.preventDefault(); box.style.display = 'flex'; document.body.style.overflow = 'hidden'; };
  window.closeUpdaterModal = function () { box.style.display = 'none'; document.body.style.overflow = ''; };
  box.addEventListener('click', function (e) { if (e.target === box) window.closeUpdaterModal(); });

  /* ---- ZIP ---- */
  window.updHandleDrop = function (e) {
    e.preventDefault(); $('upd-drop').classList.remove('drag');
    if (e.dataTransfer.files[0]) { _updFile = e.dataTransfer.files[0]; updShowFile(); }
  };
  window.updFileSelected = function (inp) { if (inp.files[0]) { _updFile = inp.files[0]; updShowFile(); } };
  function updShowFile() {
    if (!_updFile) return;
    var fn = $('upd-fname'); fn.textContent = _updFile.name + ' (' + ((_updFile.size) / 1024).toFixed(1) + ' KB)'; fn.hidden = false;
    $('upd-apply-btn').disabled = false;
    $('upd-result').hidden = true; $('upd-files').hidden = true;
    $('upd-preview-list').textContent = _updFile.name + ' - the file list is shown after deploy';
    $('upd-preview').hidden = false;
  }
  window.updClear = function () {
    _updFile = null; $('upd-file-input').value = '';
    $('upd-fname').hidden = true; $('upd-apply-btn').disabled = true;
    $('upd-preview').hidden = true; $('upd-result').hidden = true; $('upd-files').hidden = true; $('upd-progress').hidden = true;
  };
  window.updApply = function () {
    if (!_updFile) return;
    var btn = $('upd-apply-btn'), prog = $('upd-progress'), bar = $('upd-prog-bar'), pct = $('upd-prog-pct'), lbl = $('upd-prog-lbl');
    var res = $('upd-result'), files = $('upd-files'), list = $('upd-files-list');
    busy(btn, true, 'Deploying...'); prog.hidden = false; res.hidden = true; files.hidden = true;
    lbl.textContent = 'Deploying...';
    var p = 0;
    var ticker = setInterval(function () { p = Math.min(p + Math.random() * 18, 88); bar.style.width = p + '%'; pct.textContent = Math.round(p) + '%'; }, 180);
    var fd = new FormData();
    fd.append('action', 'etelid_portal_patch');
    fd.append('nonce', _updNonce);
    fd.append('patch_zip', _updFile);
    var _eidCookie = document.cookie.split(';').map(function (c) { return c.trim(); })
      .find(function (c) { return c.startsWith('etelid_session='); });
    if (_eidCookie) fd.append('eid_token', decodeURIComponent(_eidCookie.split('=').slice(1).join('=')));
    fetch(_updAjax, { method: 'POST', body: fd })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        clearInterval(ticker);
        bar.style.width = '100%'; pct.textContent = '100%'; lbl.textContent = 'Done!';
        setTimeout(function () {
          prog.hidden = true;
          var ok = data.success && (!data.data.failed || !data.data.failed.length);
          var msg = data.data && data.data.message ? data.data.message : (data.success ? 'Deployed!' : 'Error');
          var extra = (data.data && data.data.version) ? 'Version: ' + data.data.version : '';
          if (ok) extra += (extra ? '. ' : '') + 'Reloading in 3s...';
          show(res, ok ? 'ok' : (data.success ? 'warn' : 'err'), msg, extra);
          list.textContent = ''; var any = false;
          function addRow(f, good) {
            var r = document.createElement('div'); r.className = 'eap-filerow ' + (good ? 'ok' : 'err');
            var mk = document.createElement('span'); mk.textContent = good ? '\u2713' : '\u2717';
            var nm = document.createElement('span'); nm.className = 'eap-mono'; nm.textContent = f;
            r.appendChild(mk); r.appendChild(nm); list.appendChild(r); any = true;
          }
          if (data.data && data.data.applied && data.data.applied.length) data.data.applied.forEach(function (f) { addRow(f, true); });
          if (data.data && data.data.failed && data.data.failed.length) data.data.failed.forEach(function (f) { addRow(f, false); });
          if (any) files.hidden = false;
          if (ok) setTimeout(function () { location.reload(); }, 3000);
          busy(btn, false, 'Deploy ZIP');
        }, 300);
      })
      .catch(function (err) {
        clearInterval(ticker); prog.hidden = true;
        show(res, 'err', 'Network error: ' + err.message);
        busy(btn, false, 'Deploy ZIP');
      });
  };
})();
