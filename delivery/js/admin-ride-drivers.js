/* ETEL Admin - Ride: Drivers.
   One page for the ride drivers: who is online on a live map, who waits for approval, ID mismatches, suspended drivers, and Add driver (the same steps as the Driver desk).
   Data: admin_get_drivers + admin_get_suspended_drivers (read), admin_get_live_drivers (map, every 20 s while the page is open), admin_suspend_driver / admin_unsuspend_driver.
   Standalone: adds its own menu item and page. Look and pieces come from js/admin-kit.js. No inline handlers; server text goes through esc. */
(function () {
'use strict';
var K = window.AdminKit;
if (!K) return;
var esc = K.esc;
var FIX_ITEMS = [['selfie', 'Selfie'], ['licence_photo', 'Licence photo'], ['licence_details', 'Licence name, number or date of birth'], ['plate', 'Plate number'], ['vehicle', 'Vehicle type and details'], ['vehicle_photos', 'Vehicle photos'], ['other', 'Something else (write it in the note)']];
var S = { fix: {}, drivers: [], live: [], loaded: false, filter: 'all', q: '', timer: 0, map: null, markers: [], mapState: '' };

/* the new Drivers page (js/admin-drv.js) keeps this old page, folded, inside #rdv-old; without it the old page uses the whole panel */
function panel() { return document.getElementById('rdv-old') || document.getElementById('panel-ridedrivers'); }
function ago(s) {
  if (!s) return 'never';
  var t = Date.parse(String(s).replace(' ', 'T')); if (!t) return String(s);
  var m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; if (m < 1440) return Math.round(m / 60) + ' h ago'; return Math.round(m / 1440) + ' d ago';
}
function stateOf(d) {
  if (d.suspended_at) return 'suspended';
  if (d.identity_match === 'mismatch') return 'mismatch';
  if (Number(d.onboarded) !== 1) return 'pending';
  return Number(d.online) === 1 ? 'online' : 'offline';
}
function counts() {
  var c = { all: S.drivers.length, online: 0, pending: 0, mismatch: 0, suspended: 0 };
  S.drivers.forEach(function (d) {
    if (Number(d.online) === 1 && !d.suspended_at) c.online++;
    if (Number(d.onboarded) !== 1 && !d.suspended_at) c.pending++;
    if (d.identity_match === 'mismatch') c.mismatch++;
    if (d.suspended_at) c.suspended++;
  });
  return c;
}
function visible() {
  var q = S.q.toLowerCase().replace(/\s+/g, ''), qd = q.replace(/[^0-9]/g, '');
  return S.drivers.filter(function (d) {
    if (S.filter === 'online' && !(Number(d.online) === 1 && !d.suspended_at)) return false;
    if (S.filter === 'pending' && !(Number(d.onboarded) !== 1 && !d.suspended_at)) return false;
    if (S.filter === 'mismatch' && d.identity_match !== 'mismatch') return false;
    if (S.filter === 'suspended' && !d.suspended_at) return false;
    if (!q) return true;
    var nm = String(d.name || '').toLowerCase().replace(/\s+/g, ''), ph = String(d.phone || '').replace(/[^0-9]/g, ''), pl = String(d.vehicle_plate || '').toLowerCase().replace(/\s+/g, '');
    return nm.indexOf(q) >= 0 || pl.indexOf(q) >= 0 || (qd.length > 2 && ph.indexOf(qd) >= 0);
  });
}
function fixPill(d) {
  var f = S.fix && S.fix[String(d.id)]; if (!f) return '';
  return f.status === 'resubmitted' ? K.pill('Resubmitted: check again', 'green') : K.pill('Asked for changes', 'amber');
}
function pillFor(d) {
  var s = stateOf(d);
  if (s === 'suspended') return K.pill('Suspended', 'red');
  if (s === 'mismatch') return K.pill('ID does not match', 'red');
  if (s === 'pending') return K.pill('Waiting for approval', 'amber');
  return s === 'online' ? K.pill('Online', 'green') : K.pill('Offline', 'grey');
}
function card(d) {
  var s = stateOf(d), ini = String(d.name || '?').trim().charAt(0).toUpperCase() || '?';
  var veh = [d.vehicle_type, d.vehicle_make, d.vehicle_color].filter(Boolean).join(' · ') || 'No vehicle yet';
  var h = '<div class="ak-card rdv-card" data-uid="' + esc(d.id) + '" style="cursor:default;margin-bottom:10px"><div class="ak-top"><div class="ak-av" style="--a:' + (s === 'online' ? '#2fa56a' : s === 'suspended' || s === 'mismatch' ? '#d6364a' : '#8a7f66') + ';--b:#7a5a00">' + esc(ini) + '</div>' +
    '<div class="ak-nm"><b>' + esc(d.name || 'No name') + '</b><small>' + esc(d.phone || '') + ' · ' + esc(veh) + (d.vehicle_plate ? ' · ' + esc(d.vehicle_plate) : '') + '</small></div>' + pillFor(d) + fixPill(d) + '</div>' +
    '<div class="ak-fh" style="margin:8px 0 0">' + esc(Number(d.total_rides || 0)) + ' rides · rating ' + esc(Number(d.rating || 0) || '-') + ' · seen ' + esc(ago(d.last_seen)) +
    (d.suspended_at ? ' · suspended ' + esc(ago(d.suspended_at)) + (d.suspended_reason ? ': “' + esc(d.suspended_reason) + '”' : '') : '') + '</div>' +
    '<div class="ak-acts" style="margin-top:10px">' + (d.phone ? '<a class="ak-btn" href="tel:' + esc(d.phone) + '">📞 Call</a>' : '') +
    (s === 'pending' || s === 'mismatch' ? '<button type="button" class="ak-btn gold" data-review="' + esc(d.id) + '">Review and approve</button>' : '<button type="button" class="ak-btn" data-review="' + esc(d.id) + '">📄 Details</button>') +
    (d.suspended_at ? '<button type="button" class="ak-btn gold" data-unsus="' + esc(d.id) + '">Let drive again</button>' : '<button type="button" class="ak-btn danger" data-sus="' + esc(d.id) + '">Suspend</button>') + '</div></div>';
  return h;
}
function mapCard() {
  return '<div class="ak-card" style="cursor:default;margin-bottom:14px"><div style="display:flex;align-items:center;gap:10px"><div style="font-weight:800;font-size:16px;flex:1">🗺️ Drivers online now <span data-live-n style="font-weight:600;color:var(--muted,#8a7f66)">(' + S.live.length + ')</span></div>' +
    '<button type="button" class="ak-btn" data-live-refresh>↻ Refresh</button></div>' +
    '<div data-map style="height:300px;border-radius:12px;margin-top:10px;background:rgba(127,127,127,.12);overflow:hidden"></div><div data-map-note class="ak-fh" style="margin-top:6px"></div></div>';
}
function render() {
  var el = panel(); if (!el) return;
  K.css();
  var c = counts(), list = visible();
  var h = '<div class="ak">' + K.hero('Drivers', 'See who is driving, approve new drivers, and stop a driver who should not drive.',
    [['Drivers', K.num(c.all)], ['Online now', K.num(c.online)], ['Waiting for approval', K.num(c.pending)], ['Suspended', K.num(c.suspended)]]);
  h += '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:10px 0"><input type="search" class="ak-in" data-q placeholder="Find by name, phone or plate" aria-label="Find a driver" value="' + esc(S.q) + '" style="flex:1;min-width:200px">' +
    '<button type="button" class="ak-btn gold" data-add>＋ Add driver</button></div>';
  h += K.kpis([{ key: 'all', icon: '👥', label: 'All', value: c.all }, { key: 'online', icon: '🟢', label: 'Online', value: c.online }, { key: 'pending', icon: '🕓', label: 'Waiting', value: c.pending, warn: true },
    { key: 'mismatch', icon: '⚠️', label: 'ID mismatch', value: c.mismatch, warn: true }, { key: 'suspended', icon: '⛔', label: 'Suspended', value: c.suspended }], S.filter);
  h += '<div data-map-host>' + mapCard() + '</div>';
  h += '<div data-list>' + (list.length ? list.map(card).join('') : K.empty('🚕', S.drivers.length ? 'No driver matches' : 'No ride driver yet', S.drivers.length ? 'Try another word or choose All.' : 'Press Add driver to register the first one.')) + '</div>';
  el.innerHTML = h + '</div>';
  S.map = null; S.markers = []; drawMap();
}
function renderList() {
  var el = panel(), l = el && el.querySelector('[data-list]'); if (!l) return;
  var list = visible();
  l.innerHTML = list.length ? list.map(card).join('') : K.empty('🚕', S.drivers.length ? 'No driver matches' : 'No ride driver yet', S.drivers.length ? 'Try another word or choose All.' : 'Press Add driver to register the first one.');
}
function setNote(t) { var el = panel(), n = el && el.querySelector('[data-map-note]'); if (n) n.textContent = t || ''; }
function plain() {
  var el = panel(), m = el && el.querySelector('[data-map]'); if (!m) return;
  m.style.height = 'auto'; m.style.padding = '10px';
  m.innerHTML = S.live.length ? S.live.map(function (d) {
    return '<div class="ak-fh" style="margin:0 0 6px"><b>' + esc(d.name || 'Driver') + '</b> · ' + esc(d.vehicle_type || '') + ' · <a target="_blank" rel="noopener" href="https://www.google.com/maps?q=' + esc(d.lat) + ',' + esc(d.lng) + '">open on map</a></div>';
  }).join('') : '<div class="ak-fh" style="margin:0">No driver is online with a position right now.</div>';
  setNote('The map could not load, so here is the list.');
}
function drawMarkers() {
  if (!S.map || !window.google || !google.maps) return;
  S.markers.forEach(function (m) { m.setMap(null); }); S.markers = [];
  var b = new google.maps.LatLngBounds();
  S.live.forEach(function (d) {
    var p = { lat: Number(d.lat), lng: Number(d.lng) };
    S.markers.push(new google.maps.Marker({ position: p, map: S.map, title: (d.name || 'Driver') + (d.vehicle_plate ? ' · ' + d.vehicle_plate : ''),
      icon: { path: google.maps.SymbolPath.CIRCLE, fillColor: '#2fa56a', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2, scale: 9 } }));
    b.extend(p);
  });
  if (S.live.length > 1) S.map.fitBounds(b, 40); else if (S.live.length === 1) { S.map.setCenter({ lat: Number(S.live[0].lat), lng: Number(S.live[0].lng) }); S.map.setZoom(14); }
  setNote(S.live.length ? '' : 'No driver is online with a position right now.');
}
function drawMap() {
  var el = panel(), m = el && el.querySelector('[data-map]'); if (!m) return;
  if (S.mapState === 'failed' || typeof window.loadGoogleMaps !== 'function') { plain(); return; }
  if (window.google && google.maps && google.maps.Map) { S.map = new google.maps.Map(m, { center: { lat: 7.0621, lng: 38.4761 }, zoom: 13, disableDefaultUI: true, zoomControl: true }); drawMarkers(); return; }
  setNote('Loading the map…');
  var done = false, give = setTimeout(function () { if (!done) { S.mapState = 'failed'; plain(); } }, 9000);
  window.rdvMapCallback = function () {
    done = true; clearTimeout(give);
    if (!(window.google && google.maps && google.maps.Map)) { S.mapState = 'failed'; plain(); return; }   // core.js calls back even when Google did not load
    if (!panel() || !panel().querySelector('[data-map]')) return;
    S.map = new google.maps.Map(panel().querySelector('[data-map]'), { center: { lat: 7.0621, lng: 38.4761 }, zoom: 13, disableDefaultUI: true, zoomControl: true }); drawMarkers();
  };
  try { window.loadGoogleMaps('marker', 'rdvMapCallback'); } catch (e) { S.mapState = 'failed'; plain(); }
  document.addEventListener('etel:maps-failed', function () { if (!done) { done = true; clearTimeout(give); S.mapState = 'failed'; plain(); } }, { once: true });
}
function loadLive() {
  return K.api('admin_get_live_drivers', {}).then(function (res) {
    if (!K.okRes(res)) { setNote('Could not read the live drivers.'); return; }
    S.live = K.data(res).drivers || [];
    var n = panel() && panel().querySelector('[data-live-n]'); if (n) n.textContent = '(' + S.live.length + ')';
    if (S.map) drawMarkers(); else if (S.mapState === 'failed') plain();
  });
}
function load(quiet) {
  var el = panel(); if (!el) return;
  K.css();
  if (!S.loaded && !quiet) el.innerHTML = '<div class="ak">' + K.skeleton(4) + '</div>';
  Promise.all([K.api('admin_get_drivers', {}), K.api('admin_get_suspended_drivers', {}), K.api('admin_get_live_drivers', {}), K.api('admin_driver_fix_status', {})]).then(function (r) {
    S.fix = (K.okRes(r[3]) && K.data(r[3]).requests) || {};
    if (!K.okRes(r[0])) { el.innerHTML = '<div class="ak">' + K.empty('⚠️', 'Could not load the drivers', K.failText(r[0])) + '</div>'; return; }
    var sus = {}; (K.okRes(r[1]) ? (K.data(r[1]).suspended || []) : []).forEach(function (x) { sus[String(x.user_id)] = x; });
    S.drivers = (K.data(r[0]).drivers || []).map(function (d) { var x = sus[String(d.id)]; if (x) { d.suspended_at = x.suspended_at; d.suspended_reason = x.suspended_reason; } return d; });
    S.live = K.okRes(r[2]) ? (K.data(r[2]).drivers || []) : [];
    S.loaded = true; render(); startTimer();
  });
}
function startTimer() {
  if (S.timer) return;
  S.timer = setInterval(function () { var p = panel(); if (!p || !p.classList.contains('active') || document.hidden) return; loadLive(); }, 20000);
}
function find(id) { return S.drivers.filter(function (d) { return Number(d.id) === Number(id); })[0]; }

/* ---- one driver in full: photos, licence, vehicle, and the decision (Approve / Decline / Suspend) ---- */
function pic(u) { u = String(u || ''); return (/^(https?:)?\/\//i.test(u) || u.charAt(0) === '/') ? u : ''; }
function thumb(u, label) {
  var h = pic(u);
  if (!h) return '<div class="ak-fh" style="flex:1;min-width:96px;padding:18px 6px;text-align:center;border:1px dashed rgba(127,127,127,.4);border-radius:10px">' + esc(label) + '<br>not added</div>';
  return '<a href="' + esc(h) + '" target="_blank" rel="noopener" style="flex:1;min-width:96px;text-align:center;text-decoration:none"><img src="' + esc(h) + '" alt="' + esc(label) + '" loading="lazy" style="width:100%;height:96px;object-fit:cover;border-radius:10px;border:1px solid rgba(127,127,127,.3)"><div class="ak-fh" style="margin-top:3px">' + esc(label) + '</div></a>';
}
function missing(d) {
  var m = [];
  if (!d.vehicle_type) m.push('vehicle type'); if (!d.vehicle_plate) m.push('plate number');
  if (!pic(d.selfie_url)) m.push('selfie'); if (!pic(d.license_photo_url)) m.push('licence photo');
  return m;
}
function openDriver(d) {
  var s = stateOf(d), miss = missing(d), canApprove = (s === 'pending' || s === 'mismatch') && !miss.length;
  var head = '<div class="ak-nm"><b>' + esc(d.name || 'No name') + '</b><small>' + esc(d.phone || '') + '</small></div>' + pillFor(d);
  var body = '';
  if (s === 'pending' || s === 'mismatch') {
    body += '<div class="ak-fh" style="margin:0 0 10px">' + (s === 'mismatch' ? 'The licence name or date of birth did not match the EtelID record. Look at the photos, then decide.' : 'This driver registered by themselves and waits for you. Check the photos and the licence, then approve or decline.') + '</div>';
    if (miss.length) body += '<div class="ak-fh" style="margin:0 0 10px;color:#d6364a"><b>Cannot approve yet.</b> The driver has not added: ' + esc(miss.join(', ')) + '. Ask them to finish in the driver app.</div>';
  }
  body += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 12px">' + thumb(d.selfie_url, 'Selfie') + thumb(d.license_photo_url, 'Licence') + '</div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:0 0 12px">' + thumb(d.vehicle_photo_front, 'Vehicle front') + thumb(d.vehicle_photo_side, 'Vehicle side') + thumb(d.vehicle_photo_back, 'Vehicle back') + '</div>';
  body += K.kv([['Name', d.name || ''], ['Phone', d.phone || ''], ['Registered', d.created_at ? K.ago(d.created_at) : ''],
    ['Vehicle', [d.vehicle_type, d.vehicle_make, d.vehicle_color].filter(Boolean).join(' · ')], ['Plate', d.vehicle_plate || ''],
    ['Licence name', d.license_name || ''], ['Licence number', d.license_number || ''], ['Date of birth', d.license_dob || ''],
    ['ID check', d.identity_match === 'mismatch' ? 'Does not match EtelID' : (d.identity_match === 'matched' ? 'Matches EtelID' : (d.identity_match || ''))],
    ['Rides', String(Number(d.total_rides || 0))], ['Rating', Number(d.rating || 0) ? String(d.rating) : ''], ['Last seen', ago(d.last_seen)],
    ['Suspended', d.suspended_at ? ago(d.suspended_at) + (d.suspended_reason ? ': ' + d.suspended_reason : '') : '']]);
  var foot = '';
  if (d.phone) foot += '<a class="ak-btn" href="tel:' + esc(d.phone) + '">📞 Call</a>';
  if (canApprove) foot += '<button type="button" class="ak-btn good" data-ap="' + esc(d.id) + '">✓ Approve</button>';
  if ((s === 'pending' || s === 'mismatch') && !d.suspended_at) foot += '<button type="button" class="ak-btn" data-ask="' + esc(d.id) + '">Ask for changes…</button>';
  if ((s === 'pending' || s === 'mismatch') && !d.suspended_at) foot += '<button type="button" class="ak-btn danger" data-dc="' + esc(d.id) + '">Decline…</button>';
  else if (d.suspended_at) foot += '<button type="button" class="ak-btn gold" data-dun="' + esc(d.id) + '">Let drive again</button>';
  else foot += '<button type="button" class="ak-btn danger" data-dsus="' + esc(d.id) + '">Suspend…</button>';
  var dr = K.openDrawer(head, body, foot);
  dr.addEventListener('click', function (e) {
    var t = e.target, b; if (!t.closest) return;
    if ((b = t.closest('[data-ap]'))) {
      b.disabled = true;
      K.api('admin_approve_driver_identity', { user_id: d.id }).then(function (res) {
        if (!K.okRes(res)) { b.disabled = false; K.toast(K.failText(res, 'Could not approve.'), true); return; }
        var full = !!K.data(res).fully_onboarded;
        if (full) { d.onboarded = 1; d.identity_match = 'matched'; }
        if (full && S.fix[String(d.id)]) { delete S.fix[String(d.id)]; K.api('driver_fix_close', { user_id: d.id }); }
        K.closeDrawer(); render(); K.toast(full ? 'Driver approved. They can go online now.' : 'ID approved, but the driver still has to finish their profile.', !full);
      });
    } else if ((b = t.closest('[data-dc],[data-dsus]'))) {
      var decline = b.hasAttribute('data-dc');
      K.confirm({ title: (decline ? 'Decline ' : 'Suspend ') + (d.name || 'this driver') + '?', text: decline ? 'The driver is suspended and cannot go online. You can let them drive again later.' : 'They go offline now and cannot drive until you let them again.', label: decline ? 'Decline' : 'Suspend', danger: true, reason: 'Why? (the driver does not see this)', required: decline }).then(function (r) {
        if (!r) return;
        var why = r.reason || '';
        K.api(decline ? 'admin_reject_driver_identity' : 'admin_suspend_driver', { user_id: d.id, reason: why }).then(function (res) {
          if (K.okRes(res)) { d.suspended_at = new Date().toISOString().slice(0, 19).replace('T', ' '); d.suspended_reason = why; d.online = 0; K.closeDrawer(); render(); K.toast(decline ? 'Driver declined' : 'Driver suspended'); }
          else K.toast(K.failText(res, 'Could not do it.'), true);
        });
      });
    } else if ((b = t.closest('[data-ask]'))) {
      var host = dr.querySelector('.ak-dr-body'); if (!host) return;
      var old = host.querySelector('[data-askbox]'); if (old) { old.parentNode.removeChild(old); return; }
      var f = S.fix && S.fix[String(d.id)];
      var box = document.createElement('div'); box.setAttribute('data-askbox', '1'); box.style.cssText = 'border:1px solid rgba(212,175,55,.5);border-radius:12px;padding:12px;margin:0 0 12px';
      box.innerHTML = '<div style="font-weight:800;margin-bottom:6px">What must ' + esc(d.name || 'the driver') + ' fix?</div>' +
        (f ? '<div class="ak-fh" style="margin-bottom:6px">Already asked ' + esc(ago(f.created_at)) + (f.status === 'resubmitted' ? ' and the driver sent new details.' : '. A new request replaces it.') + '</div>' : '') +
        FIX_ITEMS.map(function (it) { return '<label style="display:flex;gap:8px;align-items:center;margin:5px 0"><input type="checkbox" data-fixitem="' + esc(it[0]) + '"' + (f && f.items && f.items.indexOf(it[0]) >= 0 ? ' checked' : '') + '> ' + esc(it[1]) + '</label>'; }).join('') +
        '<textarea class="ak-in" data-fixnote rows="3" maxlength="300" placeholder="Short note for the driver (optional). Example: the licence photo is blurry, take it again in daylight." style="width:100%;margin-top:8px"></textarea>' +
        '<div class="ak-acts" style="margin-top:8px"><button type="button" class="ak-btn gold" data-fixsend="' + esc(d.id) + '">Send to driver</button></div>';
      host.insertBefore(box, host.firstChild); host.scrollTop = 0;
    } else if ((b = t.closest('[data-fixsend]'))) {
      var bx = dr.querySelector('[data-askbox]'); if (!bx) return;
      var items = Array.prototype.map.call(bx.querySelectorAll('[data-fixitem]:checked'), function (c) { return c.getAttribute('data-fixitem'); });
      if (!items.length) { K.toast('Tick at least one thing.', true); return; }
      b.disabled = true;
      K.api('admin_driver_ask_changes', { user_id: d.id, items: items, note: (bx.querySelector('[data-fixnote]') || {}).value || '' }).then(function (res) {
        if (!K.okRes(res)) { b.disabled = false; K.toast(K.failText(res, 'Could not send.'), true); return; }
        S.fix[String(d.id)] = { status: 'open', items: items, created_at: new Date().toISOString().slice(0, 19).replace('T', ' ') };
        K.closeDrawer(); render(); K.toast('Sent. The driver gets a message and a note in the app.');
      });
    } else if ((b = t.closest('[data-dun]'))) {
      K.api('admin_unsuspend_driver', { user_id: d.id }).then(function (res) {
        if (K.okRes(res)) { d.suspended_at = null; d.suspended_reason = null; K.closeDrawer(); render(); K.toast('Driver can drive again'); } else K.toast(K.failText(res, 'Could not do it.'), true);
      });
    }
  });
}
function onClick(e) {
  var t = e.target, b; if (!t.closest) return;
  if ((b = t.closest('[data-kpi]'))) { S.filter = b.getAttribute('data-kpi'); render(); return; }
  if (t.closest('[data-add]')) { if (window.EtelDriverRegister && EtelDriverRegister.open) EtelDriverRegister.open(); else K.toast('The driver form is not loaded. Refresh the page.', true); return; }
  if (t.closest('[data-live-refresh]')) { loadLive().then(function () { K.toast('Updated'); }); return; }
  if ((b = t.closest('[data-review]'))) { var rd = find(b.getAttribute('data-review')); if (rd) openDriver(rd); return; }
  if ((b = t.closest('[data-sus]'))) {
    var d = find(b.getAttribute('data-sus')); if (!d) return;
    K.confirm({ title: 'Suspend ' + (d.name || 'this driver') + '?', text: 'They go offline now and cannot drive until you let them again.', label: 'Suspend', danger: true, reason: 'Why? (the driver does not see this)' }).then(function (r) {
      if (!r) return;
      var why = r.reason || '';
      K.api('admin_suspend_driver', { user_id: d.id, reason: why }).then(function (res) {
        if (K.okRes(res)) { d.suspended_at = new Date().toISOString().slice(0, 19).replace('T', ' '); d.suspended_reason = why; d.online = 0; render(); K.toast('Driver suspended'); } else K.toast(K.failText(res, 'Could not suspend.'), true);
      });
    });
    return;
  }
  if ((b = t.closest('[data-unsus]'))) {
    var u = find(b.getAttribute('data-unsus')); if (!u) return;
    K.confirm({ title: 'Let ' + (u.name || 'this driver') + ' drive again?', text: 'They can go online again.', label: 'Let drive' }).then(function (r) {
      if (!r) return;
      K.api('admin_unsuspend_driver', { user_id: u.id }).then(function (res) {
        if (K.okRes(res)) { u.suspended_at = null; u.suspended_reason = null; render(); K.toast('Driver can drive again'); } else K.toast(K.failText(res, 'Could not do it.'), true);
      });
    });
  }
}
function onInput(e) {
  var t = e.target; if (!t || !t.hasAttribute || !t.hasAttribute('data-q')) return;
  S.q = t.value; renderList();
}
function install() {
  K.ensurePanel('ridedrivers', 'ridedrivers', '🚕', 'Drivers', 'liveops');
  var el = panel(); if (el && !el._rd) { el._rd = true; el.addEventListener('click', onClick); el.addEventListener('input', onInput); }
  var orig = window.switchPage;
  if (typeof orig === 'function' && !orig._rd) {
    window.switchPage = function (page) {
      var r = orig.apply(this, arguments);
      if (page === 'ridedrivers') { var t = document.getElementById('page-title'); if (t) t.textContent = 'Drivers'; var ab = document.getElementById('action-buttons'); if (ab) ab.innerHTML = ''; load(S.loaded); }
      return r;
    };
    window.switchPage._rd = true;
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
