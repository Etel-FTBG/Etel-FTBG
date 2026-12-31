/* ETEL Admin - "ETEL app" > Native Driver. Second switch: "App GPS for the web Driver". The owner chooses who may open the new native ETEL Driver inside the phone app: nobody (Off), the chosen
   drivers, or all drivers, and the smallest APK number that may open it. Everybody else keeps the web Driver.
   Data: admin_native_driver_get / admin_native_driver_save (api/controllers/HubAppsController.php, api/lib/native_driver.php). Owner admins only.
   Every change is written to the staff log. Also "Drivers and their phones" (api/lib/driver_app_state.php). Needs js/admin-etel-app.js. */
(function () {
'use strict';
var K = window.AdminKit;
if (!K || window.ETELHubDriver) return;
var esc = K.esc;
var S = { data: null, err: '' };
var MODES = [['off', 'Off'], ['chosen', 'Chosen drivers'], ['all', 'All drivers']];
/* One switch with three choices. attr: the button's data name; title: read aloud for the group. */
function seg(attr, now, title) {
  return '<div class="ak-seg" role="radiogroup" aria-label="' + title + '">' + MODES.map(function (m) {
    return '<button type="button" role="radio" aria-checked="' + (now === m[0]) + '" class="' + (now === m[0] ? 'on' : '') + '" ' + attr + '="' + m[0] + '">' + esc(m[1]) + '</button>'; }).join('') + '</div>';
}
function run(a, b) { return K.api(a, b || {}); }
function repaint() { if (window.ETELHubApps) window.ETELHubApps.repaint(); }
function css() {
  if (document.getElementById('hd-css')) return;
  var s = document.createElement('style'); s.id = 'hd-css';
  s.textContent = [
    '.hd-card{background:var(--card);border:1.5px solid var(--line);border-radius:18px;padding:14px;margin-bottom:12px;display:flex;flex-direction:column;gap:10px}',
    '.hd-card h3{margin:0;font-size:16px}.hd-note{font-size:13px;color:var(--mute);margin:0}',
    '.hd-card .ak-seg{align-self:flex-start;flex-wrap:wrap}.hd-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.hd-row .ak-in{flex:1;min-width:180px;width:auto}',
    '.hp-drv{border-top:1px solid var(--line);padding-top:10px;display:flex;flex-direction:column;gap:4px}.hp-drv b{font-size:15px;overflow-wrap:anywhere}',
    '.hp-tags{display:flex;flex-wrap:wrap;gap:6px}.hp-tags span{background:var(--soft);border-radius:8px;padding:2px 8px;font-size:13px}.hp-tags span.hp-bad{font-weight:700;border:1px solid var(--line)}',
    '.hd-drv{display:flex;gap:10px;align-items:center;justify-content:space-between;border-top:1px solid var(--line);padding-top:8px}'
  ].join('');
  document.head.appendChild(s);
}
function ago(s) {
  if (s === null || s === undefined) return '';
  return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : Math.floor(s / 86400) + ' days ago';
}
/* What the ETEL app last said about each phone. Nothing is guessed: a part the app did not say is left out. */
function phones(list) {
  var tag = function (text, bad) { return '<span' + (bad ? ' class="hp-bad"' : '') + '>' + esc(text) + '</span>'; };
  return '<div class="hd-card"><h3>Drivers and their phones</h3><p class="hd-note">The chosen drivers, and every driver whose ETEL app sent a note in the last 14 days. ' +
    'The app sends it while the driver is online or has the Driver open. "Points waiting" = GPS points still on the phone, not sent yet.</p>' +
    (list.length ? '' : '<p class="hd-note">No driver yet.</p>') + list.map(function (x) {
      var head = '<div class="hp-drv"><b>' + esc(x.name) + '</b>';
      if (!x.seen_at) return head + '<div class="hd-note">No report yet. Ask this driver to open the ETEL app.</div></div>';
      var tags = (x.screen ? tag((x.screen === 'native' ? 'Native Driver' : 'Web Driver') + ', ' + ago(x.screen_ago_s)) : '') +
        (x.apk ? tag('APK ' + x.apk) : '') + (x.code_date ? tag('App code of ' + x.code_date) : '') +
        tag(x.pos_ago_s === null ? 'No position yet' : 'Position ' + ago(x.pos_ago_s)) +
        (x.alerts === null ? '' : tag('Alerts ' + (x.alerts ? 'yes' : 'no'), !x.alerts)) +
        (x.waiting === null ? '' : tag(x.waiting + ' points waiting', x.waiting > 20));
      return head + '<div class="hp-tags">' + tags + '</div><div class="hd-note">Last note ' + ago(x.seen_ago_s) + '</div></div>';
    }).join('') + '<button type="button" class="ak-btn" data-hp-again>Refresh</button></div>';
}
function view() {
  css();
  if (S.err) return K.empty('!', S.err, '');
  if (!S.data) return K.skeleton(3);
  var d = S.data, code = d.min_version_code || 0;
  var h = '<div class="hd-card"><h3>Who may open the native Driver</h3>' +
    '<p class="hd-note">Everybody else keeps the web Driver, as today. It also needs the new APK: a phone with an older app keeps the web Driver.</p>' +
    seg('data-hd-mode', d.mode, 'Who may open the native Driver') + '</div>';
  h += '<div class="hd-card"><h3>App GPS for the web Driver</h3>' +
    '<p class="hd-note">The ETEL app counts the kilometres while the web Driver is open in it, also with the screen off or no internet. Drivers who use Chrome see no change.</p>' +
    seg('data-hd-gps', d.app_gps_mode || 'off', 'App GPS for the web Driver') + '</div>';
  h += '<div class="hd-card"><h3>Smallest APK number</h3><p class="hd-note">The Android build number of the new APK. ' + (code ? '' : '<b>Not set yet: both switches above stay off on every phone.</b>') + '</p>' +
    '<div class="hd-row"><input class="ak-in" data-hd-code inputmode="numeric" maxlength="7" value="' + (code || '') + '" aria-label="Smallest APK number"><button type="button" class="ak-btn" data-hd-save-code>Save number</button></div></div>';
  h += '<div class="hd-card"><h3>Chosen drivers (' + d.drivers.length + ')</h3><p class="hd-note">Used by both switches when "Chosen drivers" is selected.</p>' +
    '<div class="hd-row"><input class="ak-in" data-hd-phone inputmode="tel" maxlength="20" placeholder="Phone number of the driver" aria-label="Phone number of the driver"><button type="button" class="ak-btn gold" data-hd-add>Add driver</button></div>' +
    d.drivers.map(function (x) {
      return '<div class="hd-drv"><div><b>' + esc(x.name) + '</b><div class="hd-note">' + esc(x.phone) + '</div></div><button type="button" class="ak-btn" data-hd-remove="' + Number(x.user_id) + '">Remove</button></div>';
    }).join('') + '</div>';
  h += phones(d.phones || []);
  return h + (window.ETELDriverWeek ? window.ETELDriverWeek.view() : '');
}
function load() {
  return run('admin_native_driver_get').then(function (r) {
    if (!K.okRes(r)) { S.err = K.failText(r, 'Could not load.'); S.data = null; }
    else { S.err = ''; S.data = K.data(r); }
    repaint();
  });
}
function save(body, done) {
  return run('admin_native_driver_save', body).then(function (r) {
    if (!K.okRes(r)) { K.toast(K.failText(r, 'Could not save.'), true); return; }
    S.data = K.data(r); K.toast(done); repaint();
    if (window.ETELDriverWeek && (body.add_phone || body.remove_id)) window.ETELDriverWeek.load();   // the "test driver" marks come from the same list
  });
}
function onClick(e) {
  if (window.ETELDriverWeek && window.ETELDriverWeek.click(e)) return;
  var m = e.target.closest('[data-hd-mode]');
  if (m) {
    var mode = m.getAttribute('data-hd-mode');
    if (mode === S.data.mode) return;
    if (mode === 'all') K.confirm({ title: 'Open the native Driver for all drivers?', text: 'Every driver with the new APK gets the native Driver.', label: 'Open for all' }).then(function (ok) { if (ok) save({ mode: mode }, 'Saved'); });
    else save({ mode: mode }, 'Saved');
    return;
  }
  var g = e.target.closest('[data-hd-gps]');
  if (g) {
    var gm = g.getAttribute('data-hd-gps');
    if (gm === (S.data.app_gps_mode || 'off')) return;
    if (gm === 'all') K.confirm({ title: 'Use App GPS for all drivers?', text: 'Every driver with the new APK counts kilometres with the app.', label: 'Use for all' }).then(function (ok) { if (ok) save({ app_gps_mode: gm }, 'Saved'); });
    else save({ app_gps_mode: gm }, 'Saved');
    return;
  }
  var card = e.target.closest('.hd-card'); if (!card) return;
  if (e.target.closest('[data-hp-again]')) return load();
  if (e.target.closest('[data-hd-save-code]')) return save({ min_version_code: card.querySelector('[data-hd-code]').value.trim() || '0' }, 'Saved');
  if (e.target.closest('[data-hd-add]')) return save({ add_phone: card.querySelector('[data-hd-phone]').value.trim() }, 'Driver list saved');
  var rm = e.target.closest('[data-hd-remove]');
  if (rm) save({ remove_id: Number(rm.getAttribute('data-hd-remove')) }, 'Driver removed');
}
function open() {
  var el = document.getElementById('panel-etelapp'); if (!el) return;
  if (!el._hd) { el._hd = true; el.addEventListener('click', onClick); }
  if (window.ETELDriverWeek) window.ETELDriverWeek.load();
  return load();
}
window.ETELHubDriver = { view: view, open: open };
})();
