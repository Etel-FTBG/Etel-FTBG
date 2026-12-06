/* ETEL Admin - "Staff & demo team" (System group, Company workspace). ONLY the Super Admin sees it; the server refuses everybody else
   on every action (owner.only + unrestricted account + not a demo account). Hiding the menu item is NOT the lock.
   Data: admin_staff_overview, admin_staff_demo_create, admin_staff_demo_reset_password, admin_staff_test_period_set, admin_staff_demo_end,
         admin_staff_lookup, admin_staff_add, admin_staff_set_role, admin_staff_set_status, admin_staff_remove (api/controllers/StaffController.php).
   Demo passwords are shown ONLY here, only right after they were made or reset, with a copy button. They are kept in this page's memory
   and dropped when you leave the page. They are never put in the address, in storage or in a log.
   Also puts a gold DEMO tag in the top bar when the signed-in account is a demo account (window.ETEL_DEMO, set by admin-roles.js).
   Built on AdminKit. English only (Amharic not translated yet). */
(function () {
'use strict';
var K = window.AdminKit;
if (!K || window.ETELStaff) return;
var esc = K.esc;
var D = { d: null, pw: null, found: null, err: '', busy: false };

function root() { return document.getElementById('panel-staff'); }
function run(a, b) { return K.api(a, b || {}); }
function ok(r) { return K.okRes(r); }
function dat(r) { return K.data(r); }

function css() {
  K.css();
  if (document.getElementById('st-css')) return;
  var s = document.createElement('style'); s.id = 'st-css';
  s.textContent = [
    '.st-hero{display:flex;gap:14px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:18px;border-radius:18px;margin:0 0 14px;background:linear-gradient(135deg,#0b1b4d,#1a2f6e 60%,#3a2a05)}',
    '.st-hero h2{margin:0 0 4px;font-size:19px;color:#f6e7b0!important;-webkit-text-fill-color:#f6e7b0!important;background:none!important}',
    '.st-hero p{margin:0;font-size:13px;color:#c9d3e8!important;-webkit-text-fill-color:#c9d3e8!important}',
    '.st-card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px;margin:0 0 14px}',
    '.st-card h3{margin:0 0 4px;font-size:16px}.st-sub{font-size:12.5px;color:var(--mute);margin:0 0 10px}',
    '.st-row{display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:9px 0;border-top:1px solid var(--line)}',
    '.st-row:first-of-type{border-top:0}.st-name{font-weight:700}.st-meta{font-size:12px;color:var(--mute)}',
    '.st-acts{display:flex;gap:6px;flex-wrap:wrap;align-items:center}',
    '.st-demo{display:inline-block;font-size:10.5px;font-weight:800;letter-spacing:.06em;padding:2px 8px;border-radius:99px;background:#D4AF37;color:#0b1b4d}',
    '.st-on{background:#fde8ec;border:1px solid #b3203a;color:#7d0f24;border-radius:12px;padding:10px 12px;font-weight:700}',
    '.st-off{background:#e9f7ef;border:1px solid #0b6b3a;color:#0b4d2a;border-radius:12px;padding:10px 12px;font-weight:700}',
    'body.dark-theme .st-on{background:#3a1019;color:#ffb3c0}body.dark-theme .st-off{background:#0f2a1c;color:#8fe0b4}',
    '.st-pw{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 0;border-top:1px solid var(--line)}',
    '.st-pw code{font-size:14px;letter-spacing:.04em;background:var(--soft);padding:3px 8px;border-radius:8px;user-select:all}',
    '.st-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}.st-chip{font-size:11px;padding:2px 7px;border-radius:99px;background:var(--soft);border:1px solid var(--line)}',
    '.st-in{padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--card);color:var(--ink);font-size:14px;min-width:200px}',
    '.st-tbl{width:100%;border-collapse:collapse;font-size:13px}.st-tbl td,.st-tbl th{padding:8px 6px;border-top:1px solid var(--line);text-align:left;vertical-align:top}',
    '.st-warn{font-size:12.5px;color:var(--amber);margin:6px 0 0}'
  ].join('');
  document.head.appendChild(s);
}

function pillFor(st) { return st === 'suspended' ? K.pill('Suspended', 'red') : K.pill('Active', 'green'); }
function capLabel(c) { return c === '*' ? 'Everything' : String(c).replace('.', ': ').replace(/_/g, ' '); }
function who(n, demo) { return esc(n || 'Someone') + (demo ? ' <span class="st-demo">DEMO</span>' : ''); }
var ACT = { demo_created: 'made a demo account', demo_password_reset: 'made a new demo password', test_period_on: 'switched the Test period ON', test_period_off: 'switched the Test period OFF',
  test_ended: 'ended the test (removed demo accounts)', staff_added: 'added a staff member', role_changed: 'changed a role', staff_suspended: 'suspended a staff member',
  staff_reactivated: 'reactivated a staff member', staff_removed: 'removed a staff member', demo_refused: 'was refused (not allowed for demo)', demo_action: 'did' };

function heroHtml() {
  return '<div class="st-hero"><div><h2>Staff &amp; demo team</h2><p>Give company roles to real people, and make a test team of demo accounts. Only the Super Admin sees this page.</p></div></div>';
}
function periodHtml() {
  var on = D.d.test_period, n = D.d.staff.filter(function (s) { return s.kind === 'demo'; }).length;
  return '<div class="st-card"><h3>Test period</h3><p class="st-sub">The main switch for every demo account. Switch it OFF before launch day.</p>' +
    '<div class="' + (on ? 'st-on' : 'st-off') + '" role="status">' + (on ? 'ON: demo accounts can sign in now.' : 'OFF: no demo account can sign in.') + '</div>' +
    '<div class="st-acts" style="margin-top:10px"><button type="button" class="ak-btn ' + (on ? 'gold' : 'danger solid') + '" data-st="period" data-on="' + (on ? 0 : 1) + '">' + (on ? 'Switch OFF (ends demo sessions)' : 'Switch ON') + '</button>' +
    '<button type="button" class="ak-btn danger" data-st="end"' + (n ? '' : ' disabled') + '>End test: remove all demo accounts</button></div></div>';
}
function pwHtml() {
  if (!D.pw || !D.pw.length) return '';
  var h = '<div class="st-card" id="st-pwbox"><h3>Passwords (shown only now)</h3><p class="st-sub">Copy each password and give it to the right person in private. After you leave this page it cannot be shown again; a reset makes a new one.</p>';
  D.pw.forEach(function (p, i) {
    h += '<div class="st-pw"><span class="st-name">' + esc(p.name) + '</span><span class="st-meta">Phone ' + esc(p.phone) + '</span><code>' + esc(p.password) + '</code>' +
      '<button type="button" class="ak-btn" data-st="copy" data-i="' + i + '">Copy password</button></div>';
  });
  return h + '<div class="st-acts" style="margin-top:10px"><button type="button" class="ak-btn gold" data-st="copyall">Copy all</button><button type="button" class="ak-btn" data-st="hidepw">Hide passwords</button></div></div>';
}
function demoHtml() {
  var demo = D.d.staff.filter(function (s) { return s.kind === 'demo'; });
  var h = '<div class="st-card"><h3>Demo team</h3><p class="st-sub">One test account for each company role. Each has its own strong random password. Demo accounts can never open Roles, Staff, Danger zone, Updater, the 2FA rule or payouts.</p>' +
    '<div class="st-acts"><button type="button" class="ak-btn gold" data-st="demo">Create demo team</button></div>';
  if (!demo.length) return h + '<p class="st-sub" style="margin-top:10px">No demo accounts yet.</p></div>';
  demo.forEach(function (s) {
    h += '<div class="st-row"><div><div class="st-name">' + esc(s.name) + ' <span class="st-demo">DEMO</span></div><div class="st-meta">Phone ' + esc(s.phone) + ' &middot; ' + esc(s.role_name) + '</div></div>' +
      '<div class="st-acts">' + pillFor(s.status) + '<button type="button" class="ak-btn" data-st="resetpw" data-id="' + esc(s.user_id) + '">New password</button></div></div>';
  });
  return h + '</div>';
}
function roleOptions(sel) {
  return D.d.roles.filter(function (r) { return !r.locked && r.capabilities.indexOf('*') < 0; }).map(function (r) {
    return '<option value="' + esc(r.name) + '"' + (r.name === sel ? ' selected' : '') + '>' + esc(r.name) + '</option>';
  }).join('');
}
function addHtml() {
  var f = D.found;
  var h = '<div class="st-card"><h3>Add employee</h3><p class="st-sub">Pick an existing EtelID member by phone number or Etel Code. You see the name before anything is saved.</p>' +
    '<div class="st-acts"><input id="st-ident" class="st-in" type="text" inputmode="text" autocomplete="off" placeholder="Phone or Etel Code (e.g. E1616)" aria-label="Phone or Etel Code" value="' + esc(D.ident || '') + '">' +
    '<button type="button" class="ak-btn" data-st="find">Find</button></div>';
  if (D.err) h += '<p class="st-warn" role="alert">' + esc(D.err) + '</p>';
  if (f) {
    h += '<div class="st-row"><div><div class="st-name" id="st-found">' + esc(f.name) + '</div><div class="st-meta">' + esc(f.etel_id) + ' &middot; phone ' + esc(f.phone) + (f.phone_verified ? '' : ' &middot; NOT verified') + '</div></div>' +
      '<div class="st-acts"><select id="st-role" class="st-in" aria-label="Role">' + roleOptions('') + '</select><button type="button" class="ak-btn gold" data-st="add">Add as staff</button></div></div>';
  }
  if (!D.d.two_step_rule) h += '<p class="st-warn">The two-step rule (require_admin_2fa) is OFF. Real staff should set up two-step sign-in: switch the rule ON in the 2FA page.</p>';
  else h += '<p class="st-sub" style="margin-top:8px">Real staff must set up two-step sign-in before the admin pages open for them.</p>';
  return h + '</div>';
}
function staffHtml() {
  var real = D.d.staff.filter(function (s) { return s.kind === 'real'; });
  var h = '<div class="st-card"><h3>Staff</h3><p class="st-sub">Real people with a company role. Every change goes to the audit log.</p>';
  if (!real.length) h += '<p class="st-sub">No staff added here yet.</p>';
  real.forEach(function (s) {
    h += '<div class="st-row"><div><div class="st-name">' + esc(s.name) + '</div><div class="st-meta">Phone ' + esc(s.phone) + ' &middot; ' + (s.two_step === true ? 'two-step on' : (s.two_step === false ? 'two-step NOT set up' : 'two-step unknown')) + '</div></div>' +
      '<div class="st-acts">' + pillFor(s.status) + '<select class="st-in" data-st="rolesel" data-id="' + esc(s.user_id) + '" aria-label="Role of ' + esc(s.name) + '">' + roleOptions(s.role_name) + '</select>' +
      '<button type="button" class="ak-btn" data-st="status" data-id="' + esc(s.user_id) + '" data-to="' + (s.status === 'suspended' ? 'active' : 'suspended') + '">' + (s.status === 'suspended' ? 'Reactivate' : 'Suspend') + '</button>' +
      '<button type="button" class="ak-btn danger" data-st="remove" data-id="' + esc(s.user_id) + '">Remove</button></div></div>';
  });
  if (D.d.others.length) {
    h += '<p class="st-sub" style="margin-top:12px"><b>Other admin accounts</b> (managed outside this page; a Super Admin cannot be changed or removed):</p>';
    D.d.others.forEach(function (o) { h += '<div class="st-row"><span class="st-name">' + esc(o.name) + '</span><span class="st-meta">' + esc(o.role_name) + (o.super ? ' &middot; Super Admin' : '') + '</span></div>'; });
  }
  return h + '</div>';
}
function rolesHtml() {
  var h = '<div class="st-card"><h3>Roles and what they may do</h3><p class="st-sub">Ready-made roles. Edit any of them later in Roles. Super Admin always means everything.</p><table class="st-tbl"><tr><th>Role</th><th>May</th><th>Demo</th></tr>';
  D.d.roles.forEach(function (r) {
    h += '<tr><td><b>' + esc(r.name) + '</b><div class="st-meta">' + esc(r.note) + '</div></td><td><div class="st-chips">' +
      r.capabilities.map(function (c) { return '<span class="st-chip">' + esc(capLabel(c)) + '</span>'; }).join('') + '</div></td><td>' + (r.has_demo ? 'yes' : '-') + '</td></tr>';
  });
  return h + '</table></div>';
}
function auditHtml() {
  var h = '<div class="st-card"><h3>Audit log</h3><p class="st-sub">The last changes. Demo accounts carry a DEMO tag.</p>';
  if (!D.d.audit.length) return h + '<p class="st-sub">Nothing yet.</p></div>';
  D.d.audit.forEach(function (a) {
    h += '<div class="st-row"><div><span class="st-name">' + who(a.actor_name, a.actor_demo === 1 || a.actor_demo === '1') + '</span> ' + esc(ACT[a.action] || a.action) + (a.detail ? ' <span class="st-meta">' + esc(a.detail) + '</span>' : '') + '</div><span class="st-meta">' + esc(K.ago(a.created_at)) + '</span></div>';
  });
  return h + '</div>';
}
function paint() {
  var el = root(); if (!el || !D.d) return;
  el.innerHTML = '<div class="ak">' + heroHtml() + periodHtml() + pwHtml() + demoHtml() + addHtml() + staffHtml() + rolesHtml() + auditHtml() + '</div>';
}
function load() {
  return run('admin_staff_overview').then(function (r) {
    var el = root(); if (!el) return;
    if (!ok(r)) { el.innerHTML = '<div class="ak">' + K.empty('🔒', 'Only the Super Admin can open this page', K.failText(r, '')) + '</div>'; return; }
    D.d = dat(r); paint();
  });
}
function copy(text) {
  var done = function () { K.toast('Copied'); };
  if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, function () { K.toast('Could not copy. Select the password and copy it by hand.', true); }); return; }
  var t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;left:-999px'; document.body.appendChild(t); t.select();
  try { document.execCommand('copy'); done(); } catch (e) { K.toast('Could not copy.', true); }
  document.body.removeChild(t);
}
function after(r, okText) {
  if (!ok(r)) { K.toast(K.failText(r, 'Could not do that.'), true); return Promise.resolve(false); }
  if (okText) K.toast(okText);
  return load().then(function () { return true; });
}
function onClick(e) {
  var b = e.target.closest('[data-st]'); if (!b || b.tagName === 'SELECT' || b.disabled) return;
  var a = b.getAttribute('data-st'), id = parseInt(b.getAttribute('data-id'), 10) || 0;
  if (a === 'period') {
    var on = b.getAttribute('data-on') === '1';
    var go = function () { run('admin_staff_test_period_set', { on: on }).then(function (r) { after(r, on ? 'Test period is ON' : 'Test period is OFF. Demo sessions ended.'); }); };
    if (on) K.confirm({ title: 'Switch the Test period ON?', text: 'Demo accounts will be able to sign in. Switch it OFF again before launch day.', label: 'Switch ON' }).then(function (y) { if (y) go(); }); else go();
  } else if (a === 'end') {
    K.confirm({ title: 'End the test?', text: 'This removes EVERY demo account and switches the Test period OFF. It cannot be undone.', label: 'Remove all demo accounts', danger: true }).then(function (y) {
      if (y) run('admin_staff_demo_end', { confirm: 'END TEST' }).then(function (r) { D.pw = null; after(r, 'Demo accounts removed'); });
    });
  } else if (a === 'demo') {
    b.disabled = true;
    run('admin_staff_demo_create').then(function (r) {
      if (ok(r)) { var d = dat(r); D.pw = (d.made || []).slice(); K.toast(D.pw.length ? D.pw.length + ' demo account(s) made. Copy the passwords now.' : 'All demo accounts already exist.'); }
      after(r, '').then(function () { b.disabled = false; var box = document.getElementById('st-pwbox'); if (box && box.scrollIntoView) box.scrollIntoView({ block: 'start' }); });
    });
  } else if (a === 'resetpw') {
    run('admin_staff_demo_reset_password', { user_id: id }).then(function (r) {
      if (ok(r)) { var d = dat(r), row = D.d.staff.filter(function (s) { return s.user_id === id; })[0] || {}; D.pw = [{ name: row.name || 'Demo account', phone: row.phone || '', password: d.password }]; }
      after(r, 'New password made. Copy it now.');
    });
  } else if (a === 'copy') { if (D.pw && D.pw[+b.getAttribute('data-i')]) copy(D.pw[+b.getAttribute('data-i')].password); }
  else if (a === 'copyall') { copy((D.pw || []).map(function (p) { return p.name + ' | ' + p.phone + ' | ' + p.password; }).join('\n')); }
  else if (a === 'hidepw') { D.pw = null; paint(); }
  else if (a === 'find') {
    var inp = document.getElementById('st-ident'); D.ident = inp ? inp.value.trim() : ''; D.err = ''; D.found = null;
    if (!D.ident) { D.err = 'Type a phone number or an Etel Code.'; paint(); return; }
    run('admin_staff_lookup', { identifier: D.ident }).then(function (r) { if (ok(r)) D.found = dat(r); else D.err = K.failText(r, 'Not found.'); paint(); var f = document.getElementById('st-ident'); if (f) f.focus(); });
  } else if (a === 'add') {
    var sel = document.getElementById('st-role'); if (!D.found || !sel) return;
    K.confirm({ title: 'Add ' + D.found.name + ' as ' + sel.value + '?', text: 'They sign in with their EtelID and must set up two-step sign-in.', label: 'Add as staff' }).then(function (y) {
      if (!y) return;
      run('admin_staff_add', { identifier: D.ident, role_name: sel.value }).then(function (r) { if (ok(r)) { D.found = null; D.ident = ''; D.err = ''; } after(r, 'Staff member added'); });
    });
  } else if (a === 'status') {
    var to = b.getAttribute('data-to');
    run('admin_staff_set_status', { user_id: id, status: to }).then(function (r) { after(r, to === 'suspended' ? 'Suspended. Their sign-in ended.' : 'Reactivated'); });
  } else if (a === 'remove') {
    K.confirm({ title: 'Remove this staff member?', text: 'Their admin access ends at once. Their account stays as a normal customer account.', label: 'Remove', danger: true }).then(function (y) {
      if (y) run('admin_staff_remove', { user_id: id, confirm: true }).then(function (r) { after(r, 'Removed'); });
    });
  }
}
function onChange(e) {
  var s = e.target.closest('select[data-st="rolesel"]'); if (!s) return;
  run('admin_staff_set_role', { user_id: parseInt(s.getAttribute('data-id'), 10), role_name: s.value }).then(function (r) { after(r, 'Role changed'); });
}
function open() {
  var el = root(); if (!el) return; css();
  if (!el._st) { el._st = true; el.addEventListener('click', onClick); el.addEventListener('change', onChange); }
  el.innerHTML = '<div class="ak">' + K.skeleton(3) + '</div>';
  load();
}
function hook() {
  if (window.__stHooked || typeof window.switchPage !== 'function') return;
  window.__stHooked = true;
  var orig = window.switchPage;
  window.switchPage = function (page) {
    var r = orig.apply(this, arguments);
    if (page === 'staff') {
      var ttl = document.getElementById('page-title'); if (ttl) ttl.textContent = 'Staff & demo team';
      var ab = document.getElementById('action-buttons'); if (ab) ab.innerHTML = '';
      open();
    } else if (D.pw) { D.pw = null; }   // passwords are dropped as soon as you leave the page
    return r;
  };
}
/* The gold DEMO tag in the top bar of a demo account. */
function demoTag() {
  var p = window.ETEL_CAPS_PROMISE || Promise.resolve([]);
  p.then(function () {
    if (!window.ETEL_DEMO || document.getElementById('etel-demo-tag')) return;
    var host = document.querySelector('.header-right'); if (!host) return;
    var t = document.createElement('span'); t.id = 'etel-demo-tag'; t.className = 'st-demo'; t.textContent = 'DEMO'; t.setAttribute('title', 'This is a demo account');
    t.style.cssText = 'margin-right:8px;align-self:center;display:inline-block;font-size:11px;font-weight:800;letter-spacing:.08em;padding:3px 10px;border-radius:99px;background:#D4AF37;color:#0b1b4d';
    host.insertBefore(t, host.firstChild);
  });
}
function install() {
  K.ensurePanel('staff', 'staff', '👥', 'Staff & demo team', 'roles');
  hook(); demoTag();
  window.ETELStaff = { refresh: load, repaint: paint };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
