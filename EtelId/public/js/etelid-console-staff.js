/* Etel-ID Admin Console - staff roles and the demo team.
   Loaded BEFORE etelid-console.js; the console calls window.EtelConsoleExt once its views exist.
   - Everyone: the menu shows only what the person's role allows; a demo account gets a gold DEMO bar.
   - Super Admin only: the "Staff & demo team" page (staff list, roles, one-tap demo team, Test period). */
(function () {
'use strict';
window.EtelConsoleExt = function (K) {
  var C = K.C, VIEWS = K.VIEWS, esc = K.esc, api = K.api, toast = K.toast, err = K.err, VIEW = K.view();
  var caps = C.caps || [], all = caps.indexOf('*') >= 0 || C.super;
  function has(c) { return all || caps.indexOf(c) >= 0; }

  /* menu by role: hide what the role cannot open, and a heading with nothing under it */
  var nav = document.getElementById('ec-nav');
  if (nav) {
    var kids = nav.children, group = null, shown = 0;
    var endGroup = function () { if (group && !shown) group.style.display = 'none'; };
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      if (el.className === 'ec-nav-h') { endGroup(); group = el; shown = 0; continue; }
      var cap = el.getAttribute('data-cap');
      if (cap && !has(cap)) { el.style.display = 'none'; continue; }
      shown++;
    }
    endGroup();
  }
  /* a person without "see members" cannot use the Dashboard numbers: show a short welcome instead */
  if (!has('members.view')) { VIEWS.overview = function () { VIEW.innerHTML = '<div class="ec-empty">Welcome. Open a page from the menu.</div>'; }; }

  /* bars: DEMO for a demo account, red Test period for the Super Admin while it is ON */
  var main = document.getElementById('ec-view');
  function bar(id, cls, text) { var b = document.getElementById(id); if (!b) { b = document.createElement('div'); b.id = id; main.parentNode.insertBefore(b, main); } b.className = cls; b.textContent = text; b.style.cssText = 'padding:8px 16px;font:700 13px system-ui,sans-serif;text-align:center;' + (cls === 'bad' ? 'background:#d6364a;color:#fff' : 'background:#d4af37;color:#1b1408'); }
  if (C.demo) bar('ec-demo-bar', 'gold', 'DEMO account (' + (C.staff_role || '') + ') - for testing only. It works only while the Test period is ON.');
  function testBar() { var b = document.getElementById('ec-test-bar'); if (C.super && C.test_on) bar('ec-test-bar', 'bad', 'TEST PERIOD IS ON - demo accounts can sign in. Switch it OFF before launch day (Staff & demo team).'); else if (b) b.parentNode.removeChild(b); }
  testBar();

  if (!C.super) return;

  K.TITLES.staff = ['Staff & demo team', 'Company staff roles, the demo team and the Test period (Super Admin only)'];
  var D = null;
  function pw(list) {
    return '<div class="ec-card" style="border:2px solid #d4af37"><h2>Demo passwords - copy now</h2><div class="desc">Shown only once. They are not saved anywhere and are not in any log.</div><div class="ec-tablewrap"><table class="ec-table"><thead><tr><th>Account</th><th>Sign in with phone</th><th>Password</th><th></th></tr></thead><tbody>' +
      list.map(function (m) { return '<tr><td><b>' + esc(m.name) + '</b></td><td class="mono">' + esc(m.phone) + '</td><td class="mono">' + esc(m.password) + '</td><td><button class="btn btn-outline btn-sm" data-st-copy="' + esc(m.password) + '">Copy</button></td></tr>'; }).join('') + '</tbody></table></div></div>';
  }
  function capBoxes(r) {
    return Object.keys(D.caps).map(function (k) { return '<label style="display:flex;gap:8px;align-items:center;margin:4px 0;font-size:13px"><input type="checkbox" data-cap="' + esc(k) + '"' + (r.caps.indexOf(k) >= 0 ? ' checked' : '') + '> ' + esc(D.caps[k]) + (D.demo_locked.indexOf(k) >= 0 ? ' <small style="color:var(--mute)">(demo accounts never get this)</small>' : '') + '</label>'; }).join('');
  }
  function paint(extra) {
    var real = D.staff.filter(function (s) { return !s.demo; }), demo = D.staff.filter(function (s) { return s.demo; });
    var opts = D.roles.map(function (r) { return '<option value="' + esc(r.name) + '">' + esc(r.name) + '</option>'; }).join('');
    var h = (extra || '');
    h += '<div class="ec-card"><h2>Test period</h2><div class="desc">Demo accounts can sign in only while this is ON. Keep it OFF except while you test. It must be OFF on launch day.</div>' +
      '<p style="margin:10px 0"><span class="ec-pill ' + (D.test_on ? 'revoked' : 'active') + '">' + (D.test_on ? 'ON - demo accounts can sign in' : 'OFF') + '</span> <button class="btn btn-primary btn-sm" data-st-test="' + (D.test_on ? '0' : '1') + '">' + (D.test_on ? 'Switch OFF (signs demo accounts out)' : 'Switch ON') + '</button></p>' +
      '<div class="ec-form"><div class="ec-field"><label>Launch day: type END TEST to switch off and delete all demo accounts</label><input class="ec-in" id="st-end" placeholder="END TEST"></div><div class="ec-field"><button class="btn btn-danger" data-st-end>End test</button></div></div></div>';
    h += '<div class="ec-card"><h2>Demo team</h2><div class="desc">One demo account for each ready-made role. Demo accounts never reach other Etel apps, and can never reset a password, review Fayda photos or edit a member.</div>' +
      '<p style="margin:10px 0"><button class="btn btn-primary" data-st-demo>Create demo team (one tap)</button></p>' +
      (demo.length ? '<div class="ec-tablewrap"><table class="ec-table"><thead><tr><th>Account</th><th>Phone</th><th>Role</th><th></th></tr></thead><tbody>' + demo.map(function (s) { return '<tr><td><b>' + esc(s.name) + '</b></td><td class="mono">' + esc(s.phone) + '</td><td>' + esc(s.role) + '</td><td><button class="btn btn-outline btn-sm" data-st-newpw="' + s.member_id + '">New password</button></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="ec-empty">No demo accounts yet.</div>') + '</div>';
    h += '<div class="ec-card"><h2>Staff</h2><div class="desc">Add a person who already has an Etel-ID. Real staff must switch on two-step sign-in before they can enter the console.</div><div class="ec-form">' +
      '<div class="ec-field"><label>Etel-ID, phone or Etel Code</label><input class="ec-in" id="st-id" placeholder="EG-2026-00001"></div><div class="ec-field"><label>Role</label><select class="ec-in" id="st-role">' + opts + '</select></div><div class="ec-field"><button class="btn btn-primary" data-st-add>Add staff</button></div></div>' +
      (real.length ? '<div class="ec-tablewrap" style="margin-top:12px"><table class="ec-table"><thead><tr><th>Person</th><th>Etel-ID</th><th>Role</th><th>Two-step</th><th></th></tr></thead><tbody>' + real.map(function (s) { return '<tr><td><b>' + esc(s.name) + '</b></td><td><code>' + esc(s.etel_id) + '</code></td><td><select class="ec-in" data-st-role="' + s.member_id + '">' + D.roles.map(function (r) { return '<option' + (r.name === s.role ? ' selected' : '') + ' value="' + esc(r.name) + '">' + esc(r.name) + '</option>'; }).join('') + '</select></td><td>' + (s.two_step ? '<span class="ec-pill active">on</span>' : '<span class="ec-pill revoked">off</span>') + '</td><td><button class="btn btn-danger btn-sm" data-st-rm="' + s.member_id + '">Remove</button></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="ec-empty">No staff yet.</div>') + '</div>';
    h += '<div class="ec-card"><h2>Roles</h2><div class="desc">What each role may do. Everything not listed (Settings, Updater, deleting members, company roles, website pages) stays Super Admin only.</div>' +
      D.roles.map(function (r) { return '<details style="margin:8px 0" data-st-roledet="' + esc(r.name) + '"><summary><b>' + esc(r.name) + '</b> - ' + esc(r.note) + '</summary><div style="padding:8px 0">' + capBoxes(r) + '<button class="btn btn-outline btn-sm" data-st-save="' + esc(r.name) + '">Save ' + esc(r.name) + '</button></div></details>'; }).join('') + '</div>';
    h += '<div class="ec-card"><h2>Staff audit</h2><div class="desc">Who changed staff, roles and the Test period.</div>' + (D.audit.length ? '<div class="ec-tablewrap"><table class="ec-table"><thead><tr><th>When</th><th>Who</th><th>What</th><th>Target</th><th>Detail</th></tr></thead><tbody>' + D.audit.map(function (a) { return '<tr><td>' + esc(a.time) + '</td><td><code>' + esc(a.actor) + '</code></td><td>' + esc(a.action) + '</td><td>' + esc(a.target) + '</td><td>' + esc(a.detail) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="ec-empty">Nothing yet.</div>') + '</div>';
    VIEW.innerHTML = h;
  }
  function load(extra) { return api('etelid_staff_overview', {}).then(function (r) { if (!r.success) { VIEW.innerHTML = '<div class="ec-empty">' + esc(err(r)) + '</div>'; return; } D = r.data; C.test_on = !!D.test_on; testBar(); paint(extra); }); }
  VIEWS.staff = function () { load(''); };
  function done(x, extra) { if (x.success) { toast(x.data.message || 'Saved'); return load(extra); } toast(err(x), true); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-st-copy],[data-st-test],[data-st-end],[data-st-demo],[data-st-newpw],[data-st-add],[data-st-rm],[data-st-save]') : null; if (!b) return;
    if (b.hasAttribute('data-st-copy')) { var v = b.getAttribute('data-st-copy'); try { navigator.clipboard.writeText(v).then(function () { toast('Copied'); }, function () { toast('Could not copy', true); }); } catch (x) { toast('Could not copy', true); } return; }
    if (b.hasAttribute('data-st-test')) { api('etelid_staff_test', { on: b.getAttribute('data-st-test') }).then(function (x) { done(x); }); return; }
    if (b.hasAttribute('data-st-end')) { api('etelid_staff_demo_end', { confirm: document.getElementById('st-end').value }).then(function (x) { done(x); }); return; }
    if (b.hasAttribute('data-st-demo')) { api('etelid_staff_demo_create', {}).then(function (x) { done(x, x.success && x.data.made.length ? pw(x.data.made) : ''); }); return; }
    if (b.hasAttribute('data-st-newpw')) { api('etelid_staff_demo_password', { member_id: b.getAttribute('data-st-newpw') }).then(function (x) { done(x, x.success ? pw([{ name: 'New password', phone: '', password: x.data.password }]) : ''); }); return; }
    if (b.hasAttribute('data-st-add')) { api('etelid_staff_add', { identifier: document.getElementById('st-id').value.trim(), role: document.getElementById('st-role').value }).then(function (x) { done(x); }); return; }
    if (b.hasAttribute('data-st-rm')) { if (!confirm('Remove this person from staff? Their Etel-ID account stays.')) return; api('etelid_staff_remove', { member_id: b.getAttribute('data-st-rm') }).then(function (x) { done(x); }); return; }
    if (b.hasAttribute('data-st-save')) { var det = b.closest('details'), list = []; det.querySelectorAll('input[data-cap]').forEach(function (i) { if (i.checked) list.push(i.getAttribute('data-cap')); }); api('etelid_staff_role_save', { role: b.getAttribute('data-st-save'), caps: list.join(',') }).then(function (x) { if (x.success) toast('Saved'); else toast(err(x), true); }); }
  });
  document.addEventListener('change', function (e) { var s = e.target; if (s && s.getAttribute && s.getAttribute('data-st-role')) api('etelid_staff_set_role', { member_id: s.getAttribute('data-st-role'), role: s.value }).then(function (x) { done(x); }); });
};
})();
