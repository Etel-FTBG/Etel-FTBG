/* Etel Gebeya - Staff roles + demo team (Super Admin page, Test bar, Demo bar) */
(function () {
  function e(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function call(action, params) { return api(action, params || {}, action === 'staff_overview' ? 'GET' : 'POST'); }

  function bar(kind, text) {
    var b = document.getElementById('eg-staff-bar');
    document.documentElement.classList.toggle('eg-has-bar', !!kind);
    if (!kind) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'eg-staff-bar'; document.body.insertBefore(b, document.body.firstChild); }
    b.setAttribute('data-kind', kind);
    b.style.cssText = 'position:fixed;top:0;left:0;right:0;height:32px;z-index:9999;padding:0 .6rem;font:600 .75rem/32px system-ui,sans-serif;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:' +
      (kind === 'test' ? '#fff;background:#c0392b' : '#1a1a1a;background:#d4af37');
    b.textContent = text;
  }
  async function refreshBar() {
    try {
      var r = await api('admin_get_my_capabilities', {}, 'GET');
      if (!r.ok) return;
      var d = r.data || {};
      if (d.demo) bar('demo', 'DEMO account (' + (d.role || '') + '). Test data only. Some actions are locked.' + (d.test_period ? '' : ' Test period is OFF.'));
      else if (d.test_period) bar('test', 'TEST PERIOD IS ON. Turn it OFF before launch day.');
      else bar(null);
    } catch (x) { /* quiet */ }
  }
  window.egRefreshStaffBar = refreshBar;

  var shown = null;   // passwords shown once, kept only in memory
  function render(d) {
    var root = document.getElementById('staff-root');
    if (!root) return;
    var h = '<div class="section-title">Test period</div>';
    h += '<p style="margin:.4rem 0 .8rem">Test period is <b style="color:' + (d.test_period ? '#c0392b' : '#27ae60') + '">' + (d.test_period ? 'ON' : 'OFF') + '</b>. Demo accounts can sign in only while it is ON.</p>';
    h += '<button class="btn ' + (d.test_period ? 'btn-secondary' : 'btn-primary') + '" id="staff-toggle">' + (d.test_period ? 'Turn Test period OFF' : 'Turn Test period ON') + '</button> ';
    h += '<button class="btn btn-primary" id="staff-create">Create demo team</button>';
    if (shown && shown.length) {
      h += '<div class="section-title" style="margin-top:1.2rem">New passwords (shown once, copy now)</div><table class="data-table"><tr><th>Role</th><th>Phone</th><th>Password</th><th></th></tr>';
      shown.forEach(function (m, i) { h += '<tr><td>' + e(m.role) + '</td><td>' + e(m.phone) + '</td><td><code>' + e(m.password) + '</code></td><td><button class="btn btn-secondary" data-copy="' + i + '">Copy</button></td></tr>'; });
      h += '</table>';
    }
    h += '<div class="section-title" style="margin-top:1.2rem">Demo accounts</div>';
    if (!d.demo.length) h += '<p style="color:var(--text-dim)">No demo accounts yet.</p>';
    else {
      h += '<table class="data-table"><tr><th>Role</th><th>Phone</th><th></th></tr>';
      d.demo.forEach(function (m) { h += '<tr><td>' + e(m.role) + '</td><td>' + e(m.phone) + '</td><td><button class="btn btn-secondary" data-pw="' + m.id + '">New password</button></td></tr>'; });
      h += '</table>';
    }
    h += '<div class="section-title" style="margin-top:1.2rem">Ready-made roles</div><table class="data-table"><tr><th>Role</th><th>Can do</th></tr>';
    d.roles.forEach(function (r) { h += '<tr><td>' + e(r.role) + '</td><td style="font-size:.8rem">' + e((r.caps || []).join(', ')) + '</td></tr>'; });
    h += '</table><p style="color:var(--text-dim);font-size:.8rem;margin-top:.5rem">Locked for demo accounts: ' + e((d.locked || []).join(', ')) + '</p>';
    h += '<div class="section-title" style="margin-top:1.2rem">Before launch</div><p style="font-size:.85rem">Type <b>END TEST</b> to delete all demo accounts and turn the Test period OFF.</p>';
    h += '<input id="staff-confirm" placeholder="END TEST" style="padding:.4rem"> <button class="btn btn-primary" id="staff-end" style="background:#c0392b">End test</button>';
    h += '<div class="section-title" style="margin-top:1.2rem">Log</div>';
    h += (d.audit || []).map(function (a) { return '<div style="font-size:.78rem;color:var(--text-dim)">' + e(a.created_at) + ' - ' + e(a.action) + ' ' + e(a.detail) + '</div>'; }).join('') || '<p style="color:var(--text-dim)">Empty.</p>';
    root.innerHTML = h;
    var q = function (s) { return root.querySelector(s); };
    q('#staff-toggle').onclick = async function () { var r = await call('staff_test_period', { on: d.test_period ? '0' : '1' }); if (!r.ok) return alert(r.error || 'Failed'); load(); refreshBar(); };
    q('#staff-create').onclick = async function () { var r = await call('staff_demo_create'); if (!r.ok) return alert(r.error || 'Failed'); shown = r.data.made; load(); };
    q('#staff-end').onclick = async function () {
      var r = await call('staff_end_test', { confirm: q('#staff-confirm').value });
      if (!r.ok) return alert(r.error || 'Failed'); shown = null; load(); refreshBar();
    };
    root.querySelectorAll('[data-pw]').forEach(function (b) { b.onclick = async function () {
      var r = await call('staff_demo_password', { id: b.getAttribute('data-pw') });
      if (!r.ok) return alert(r.error || 'Failed'); shown = [r.data]; load();
    }; });
    root.querySelectorAll('[data-copy]').forEach(function (b) { b.onclick = function () {
      var m = shown[+b.getAttribute('data-copy')];
      if (navigator.clipboard) navigator.clipboard.writeText(m.phone + ' / ' + m.password);
      b.textContent = 'Copied';
    }; });
  }
  async function load() {
    var r = await call('staff_overview');
    var root = document.getElementById('staff-root');
    if (!r.ok) { if (root) root.innerHTML = '<p style="color:#c0392b">' + e(r.error || 'Could not load') + '</p>'; return; }
    render(r.data);
  }
  window.loadStaffPanel = load;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refreshBar); else setTimeout(refreshBar, 800);
})();
