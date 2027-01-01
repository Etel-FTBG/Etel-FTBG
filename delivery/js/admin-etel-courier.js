/* Admin > ETEL app > Native Courier. Every other Courier task stays on the web app. */
(function () {
'use strict';
var K = window.AdminKit;
if (!K || window.ETELHubCourier) return;
var esc = K.esc;
var S = { data: null, err: '' };
var MODES = [['off', 'Off'], ['chosen', 'Chosen couriers'], ['all', 'All couriers']];

function seg(mode) {
  return '<div class="ak-seg" role="radiogroup" aria-label="Who may open the native Courier">' + MODES.map(function (m) {
    return '<button type="button" role="radio" aria-checked="' + (mode === m[0]) + '" class="' + (mode === m[0] ? 'on' : '') + '" data-hc-mode="' + m[0] + '">' + esc(m[1]) + '</button>';
  }).join('') + '</div>';
}
function run(action, body) { return K.api(action, body || {}); }
function repaint() { if (window.ETELHubApps) window.ETELHubApps.repaint(); }
function css() {
  if (document.getElementById('hc-css')) return;
  var s = document.createElement('style'); s.id = 'hc-css';
  s.textContent = [
    '.hc-card{background:var(--card);border:1.5px solid var(--line);border-radius:18px;padding:14px;margin-bottom:12px;display:flex;flex-direction:column;gap:10px}',
    '.hc-card h3{margin:0;font-size:16px}.hc-note{font-size:13px;color:var(--mute);margin:0}',
    '.hc-card .ak-seg{align-self:flex-start;flex-wrap:wrap}.hc-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.hc-row .ak-in{flex:1;min-width:180px;width:auto}',
    '.hc-person{display:flex;gap:10px;align-items:center;justify-content:space-between;border-top:1px solid var(--line);padding-top:8px}.hc-person div{min-width:0}.hc-person b{overflow-wrap:anywhere}'
  ].join('');
  document.head.appendChild(s);
}
function view() {
  css();
  if (S.err) return '<div class="ak">' + K.empty('!', S.err, '') + '<button type="button" class="ak-btn" data-hc-refresh>Try again</button></div>';
  if (!S.data) return K.skeleton(3);
  var d = S.data, code = Number(d.min_version_code) || 0, list = d.couriers || [];
  var h = '<div class="hc-card"><h3>Who may open the native Courier</h3>' +
    '<p class="hc-note">Only approved Courier accounts with the required APK can use this Home and Jobs screen. Active deliveries, packages, payments and all other Courier tools stay on the web page.</p>' +
    seg(d.mode) + '</div>';
  h += '<div class="hc-card"><h3>Smallest APK number</h3><p class="hc-note">' +
    (code ? 'APK 22 or newer is required for the map.' : 'Not set: native Courier stays off on every phone.') + '</p>' +
    '<div class="hc-row"><input class="ak-in" data-hc-code inputmode="numeric" maxlength="7" value="' + (code || '') + '" aria-label="Smallest APK number"><button type="button" class="ak-btn" data-hc-save-code>Save number</button></div></div>';
  h += '<div class="hc-card"><h3>Chosen couriers (' + list.length + ')</h3><p class="hc-note">Used only when Chosen couriers is selected.</p>' +
    '<div class="hc-row"><input type="text" class="ak-in" data-hc-phone inputmode="tel" maxlength="20" placeholder="Phone number of the courier" aria-label="Phone number of the courier"><button type="button" class="ak-btn gold" data-hc-add>Add courier</button></div>' +
    list.map(function (x) {
      return '<div class="hc-person"><div><b>' + esc(x.name) + '</b>' + (x.phone ? '<div class="hc-note">' + esc(x.phone) + '</div>' : '') +
        '</div><button type="button" class="ak-btn" data-hc-remove="' + Number(x.user_id) + '">Remove</button></div>';
    }).join('') + (list.length ? '' : '<p class="hc-note">No chosen couriers.</p>') + '</div>';
  return h;
}
function load() {
  S.err = '';
  S.data = null;
  repaint();
  return run('admin_native_courier_get').then(function (r) {
    if (!K.okRes(r)) { S.err = K.failText(r, 'Could not load.'); S.data = null; }
    else { S.err = ''; S.data = K.data(r); }
    repaint();
  }).catch(function () {
    S.err = 'Could not load. Check your connection and try again.';
    S.data = null;
    repaint();
  });
}
function save(body, message) {
  return run('admin_native_courier_save', body).then(function (r) {
    if (!K.okRes(r)) { K.toast(K.failText(r, 'Could not save.'), true); return; }
    S.data = K.data(r); S.err = ''; K.toast(message); repaint();
  }).catch(function () { K.toast('Could not save. Check your connection and try again.', true); });
}
function onClick(e) {
  var mode = e.target.closest('[data-hc-mode]');
  if (mode && S.data) {
    var next = mode.getAttribute('data-hc-mode');
    if (next === S.data.mode) return;
    if (next === 'all') {
      K.confirm({ title: 'Open the native Courier for all couriers?', text: 'Every Courier account with APK 22 or newer may use the native Home and Jobs screen.', label: 'Open for all' })
        .then(function (yes) { if (yes) save({ mode: next }, 'Saved'); });
    } else save({ mode: next }, 'Saved');
    return;
  }
  var card = e.target.closest('.hc-card');
  if (!card) {
    if (e.target.closest('[data-hc-refresh]')) load();
    return;
  }
  if (e.target.closest('[data-hc-save-code]')) return save({ min_version_code: card.querySelector('[data-hc-code]').value.trim() || '0' }, 'Saved');
  if (e.target.closest('[data-hc-add]')) return save({ add_phone: card.querySelector('[data-hc-phone]').value.trim() }, 'Chosen courier list saved');
  var remove = e.target.closest('[data-hc-remove]');
  if (remove) save({ remove_id: Number(remove.getAttribute('data-hc-remove')) }, 'Courier removed');
}
function open() {
  var el = document.getElementById('panel-etelapp');
  if (!el) return;
  if (!el._hc) { el._hc = true; el.addEventListener('click', onClick); }
  return load();
}
window.ETELHubCourier = { view: view, open: open };
})();
