/* Service Giver app - Settings and Staff & Roles (STEP 6). Loaded after servicegiver-money.js.
   Redraws the Roles list, the Staff list and the permission tick boxes with plain classes (no inline colours), and gives both lists
   their states: loading, empty, error with "Try again". The server calls (sg_list_roles, sg_get_staff) and every action name are the old ones.
   Text from the server is always escaped. No emoji, no gold button here: the main action of each page is drawn by the page itself. */
(function () {
'use strict';
if (!document.getElementById('sg-roles-list') || typeof window.renderRolesList !== 'function') return;
function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function T(k, fb) { try { var v = window.sgT && window.sgT(k); return v && v !== k ? v : fb; } catch (e) { return fb; } }
function ic(n) { return '<svg class="e-ic" aria-hidden="true" width="20" height="20"><use href="img/etel-icons.svg#i-' + n + '"/></svg>'; }
var catalog = {};
function human(key) { return catalog[key] || String(key).replace(/[._]/g, ' '); }
function state(el, kind, text, act) {
  el.innerHTML = '<div class="sgt-state sgt-' + kind + '" role="' + (kind === 'load' ? 'status' : 'alert') + '">' + (kind === 'load' ? '<span class="sgt-spin" aria-hidden="true"></span>' : ic(kind === 'off' ? 'signal' : (kind === 'empty' ? 'file' : 'alert'))) +
    '<p>' + esc(text) + '</p>' + (act ? '<button type="button" class="sgt-retry" data-sgt-retry="' + act + '">' + esc(T('sg_retry', 'Try again')) + '</button>' : '') + '</div>';
}
function fail(el, key, fb, act) { state(el, navigator.onLine === false ? 'off' : 'fail', navigator.onLine === false ? 'You are offline. This loads when you are back online.' : T(key, fb), act); }

window.renderCapabilityCheckboxes = function (cat) {
  catalog = cat || {};
  var box = document.getElementById('role-cap-checkboxes'); if (!box) return;
  box.innerHTML = Object.keys(catalog).map(function (key) {
    return '<label class="sgt-cap"><input type="checkbox" value="' + esc(key) + '" class="role-cap-checkbox"><span>' + esc(catalog[key]) + '</span></label>';
  }).join('');
};

window.renderRolesList = function (roles) {
  var el = document.getElementById('sg-roles-list'); if (!el) return;
  if (!roles || !roles.length) { state(el, 'empty', T('sg_d_no_roles', 'No custom roles yet. Define one below, then assign it to staff.'), ''); return; }
  el.innerHTML = '<ul class="sgt-rows">' + roles.map(function (r) {
    var caps = (r.capabilities || []).map(human).join(', ');
    return '<li class="sgt-row"><div class="sgt-main"><b>' + esc(r.role_name) + '</b> <span class="sgt-n">' + esc(T('sg_d_staff_count', '({n} staff)').replace('{n}', r.staff_count || 0)) + '</span><p>' + esc(caps) + '</p></div>' +
      '<div class="sgt-acts"><button type="button" class="sgt-q" ' + _ea('editRoleUI', [r.id]) + '>' + esc(T('sg_d_edit', 'Edit')) + '</button>' +
      '<button type="button" class="sgt-q sgt-del" ' + _ea('deleteRoleUI', [r.id]) + '>' + esc(T('sg_d_delete', 'Delete')) + '</button></div></li>';
  }).join('') + '</ul>';
};

window.renderStaffList = function (staff) {
  var el = document.getElementById('sg-staff-list'); if (!el) return;
  if (!staff || !staff.length) { state(el, 'empty', T('sg_d_no_staff', 'No staff accounts yet.'), ''); return; }
  var opts = function (sel) { return '<option value="">' + esc(T('sg_d_no_role', 'No role')) + '</option>' + rolesCache.map(function (r) { return '<option value="' + r.id + '"' + (String(r.id) === String(sel) ? ' selected' : '') + '>' + esc(r.role_name) + '</option>'; }).join(''); };
  el.innerHTML = '<ul class="sgt-rows">' + staff.map(function (s) {
    var on = !!parseInt(s.active, 10);
    return '<li class="sgt-row"><div class="sgt-main"><b>' + esc(s.name || '') + '</b><p>' + esc(s.phone || '') + ' &middot; ' + esc(s.role_name || T('sg_d_cashier', 'Cashier')) + '</p>' +
      '<span class="sgt-pill ' + (on ? 'on' : 'off') + '">' + esc(T(on ? 'sg_d_active' : 'sg_d_deactivated', on ? 'Active' : 'Deactivated')) + '</span></div>' +
      '<div class="sgt-acts"><select class="field-input sgt-sel" aria-label="Role" ' + _ea('reassignStaffRoleUI', [s.id, EtelActions.VALUE], { event: 'change' }) + '>' + opts(s.role_id) + '</select>' +
      '<button type="button" class="sgt-q' + (on ? ' sgt-del' : '') + '" ' + _ea('toggleStaffUI', [s.id, on ? 0 : 1]) + '>' + esc(T(on ? 'sg_d_deactivate' : 'sg_d_reactivate', on ? 'Deactivate' : 'Reactivate')) + '</button></div></li>';
  }).join('') + '</ul>';
};

window.loadRoles = async function () {
  var el = document.getElementById('sg-roles-list'); if (!el) return;
  state(el, 'load', T('sg_loading_dots', 'Loading...'), '');
  var data = navigator.onLine === false ? null : await apiCall('sg_list_roles');
  if (!data) { fail(el, 'sg_d_roles_fail', 'Could not load roles.', 'loadRoles'); return; }
  rolesCache = data.roles || [];
  window.renderCapabilityCheckboxes(data.capability_catalog || {});
  window.renderRolesList(rolesCache);
  populateStaffRoleSelect(rolesCache);
};

window.loadStaff = async function () {
  var el = document.getElementById('sg-staff-list'); if (!el) return;
  state(el, 'load', T('sg_loading_dots', 'Loading...'), '');
  var data = navigator.onLine === false ? null : await apiCall('sg_get_staff');
  if (!data) { fail(el, 'sg_d_staff_fail', 'Could not load staff list.', 'loadStaff'); return; }
  window.renderStaffList(data.staff || []);
};
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-sgt-retry]'); if (!b) return;
  var f = window[b.getAttribute('data-sgt-retry')]; if (typeof f === 'function') f();
});
})();
