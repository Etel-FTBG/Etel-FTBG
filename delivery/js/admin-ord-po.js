/* ============================================================
   ETEL Admin - Orders "New phone order" (Phase 2). Loaded after js/admin-ord.js, which owns the list and the gold button.
   A customer phones in; staff book a package for them. Server: admin_phone_order_options / _customer / _create (api/lib/admin_phone_order.php).
   The price is the customer app's own quote (customer_package_quote), the booking is the app's own booking, so the rules are the same.
   Every server value goes through esc() before it is put into HTML.
   ============================================================ */
(function () {
'use strict';
var P = window.AdminOrdP; if (!P) return;
var esc = P.esc, ic = P.ic, fmt = P.fmt, K = P.K, api = P.api;
var S = { opts: null, cust: null, quote: null, qmsg: '', vehicle: '', busy: false, from: null };
var tLook = 0, tQuote = 0, seqL = 0, seqQ = 0;

function root() { return document.getElementById('ordp-po'); }
function val(id) { var e = document.getElementById(id); return e ? String(e.value || '').trim() : ''; }
function toast(m, bad) { var k = K(); if (k && k.toast) k.toast(m, bad); }

function sel(id, label, opts, cur, ph) {
  return '<label class="ordp-sel po-sel"><select id="' + id + '" aria-label="' + esc(label) + '">' + (ph ? '<option value="">' + esc(ph) + '</option>' : '') + opts.map(function (o) {
    return '<option value="' + esc(o[0]) + '"' + (String(cur) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
  }).join('') + '</select>' + ic('down', 'ordp-caret') + '</label>';
}
function fld(id, label, inner, hint) {
  return '<div class="po-f"><label for="' + id + '">' + esc(label) + '</label>' + inner + (hint ? '<small id="' + id + '-h">' + esc(hint) + '</small>' : '') + '</div>';
}
function inp(id, type, ph, extra) { return '<input id="' + id + '" class="po-in" type="' + type + '" placeholder="' + esc(ph || '') + '" autocomplete="off"' + (extra || '') + '>'; }

function form() {
  var o = S.opts, zones = o.zones.map(function (z) { return [z, z]; });
  var sizes = o.sizes.map(function (s) { return [s.size, s.label]; });
  var pays = o.pay_methods.map(function (m) { return [m, ({ cash: 'Cash', telebirr: 'Telebirr', abysinia: 'Abyssinia', cbe: 'CBE' })[m] || m]; });
  return '<div class="po-b">' +
    '<fieldset class="po-s"><legend>Caller</legend>' +
      '<div class="po-g">' + fld('po-phone', 'Caller phone', inp('po-phone', 'tel', '0911 234 567', ' inputmode="tel" aria-describedby="po-cust"')) +
      fld('po-name', 'Caller name', inp('po-name', 'text', '', ' maxlength="120"'), 'Needed only for a new customer') + '</div>' +
      '<p id="po-cust" class="po-note" role="status"></p></fieldset>' +
    '<fieldset class="po-s"><legend>Pickup and drop-off</legend><div class="po-g">' +
      fld('po-pz', 'Pickup area', sel('po-pz', 'Pickup area', zones, '', 'Choose area')) + fld('po-pa', 'Pickup address', inp('po-pa', 'text', '', ' maxlength="255"')) +
      fld('po-dz', 'Drop-off area', sel('po-dz', 'Drop-off area', zones, '', 'Choose area')) + fld('po-da', 'Drop-off address', inp('po-da', 'text', '', ' maxlength="255"')) + '</div></fieldset>' +
    '<fieldset class="po-s"><legend>Package</legend><div class="po-g">' +
      fld('po-size', 'Size', sel('po-size', 'Size', sizes, '', 'Choose size')) + fld('po-kg', 'Weight (kg)', inp('po-kg', 'text', '1', ' inputmode="decimal"')) +
      '<div class="po-wide">' + fld('po-desc', 'What is inside', inp('po-desc', 'text', '', ' maxlength="255"')) + '</div></div>' +
      '<div id="po-q" class="po-q" aria-live="polite"></div></fieldset>' +
    '<fieldset class="po-s"><legend>Recipient</legend><div class="po-g">' +
      fld('po-rn', 'Recipient name', inp('po-rn', 'text', '', ' maxlength="120"')) + fld('po-rp', 'Recipient phone', inp('po-rp', 'tel', '0911 234 567', ' inputmode="tel"')) +
      fld('po-pay', 'Payment', sel('po-pay', 'Payment', pays, 'cash')) + fld('po-notes', 'Notes for the courier', inp('po-notes', 'text', '', ' maxlength="400"')) + '</div></fieldset>' +
    '<label class="ordp-chk po-ack"><input type="checkbox" id="po-ack"><span>There are no prohibited items in the package</span></label>' +
    '<div id="po-err" class="ordp-msg bad" role="alert" hidden></div></div>' +
    '<div class="po-f2"><button type="button" class="ordp-btn" data-po-close>Cancel</button><button type="button" class="ordp-btn main" id="po-book" data-po-book>Book order</button></div>';
}

function open(from) {
  S.from = from || document.activeElement; S.cust = null; S.quote = null; S.qmsg = ''; S.vehicle = ''; S.busy = false;
  var r = root();
  if (!r) { r = document.createElement('div'); r.id = 'ordp-po'; r.className = 'ordp-po'; document.body.appendChild(r); }
  r.hidden = false; document.body.classList.add('ordp-po-open');
  r.innerHTML = '<div class="po-box" role="dialog" aria-modal="true" aria-labelledby="po-title"><div class="po-h"><h2 id="po-title">New phone order</h2>' +
    '<button type="button" class="ordp-btn icon" data-po-close aria-label="Close">' + ic('x') + '</button></div><div class="po-body" aria-busy="true"><div class="ordp-skel"></div><div class="ordp-skel"></div><div class="ordp-skel"></div></div></div>';
  var ok = function () {
    var body = r.querySelector('.po-body'); if (!body) return;
    body.removeAttribute('aria-busy'); body.innerHTML = form(); quoteNote(); custNote();
    if (P.trSel) P.trSel(body, 'ordp-po-probe');
    var f = document.getElementById('po-phone'); if (f) f.focus();
  };
  if (S.opts) { ok(); return; }
  api('admin_phone_order_options', {}).then(function (a) {
    if (!a.ok || !a.data) { var b = r.querySelector('.po-body'); if (b) b.innerHTML = '<div class="ordp-msg bad" role="alert">' + ic('alert') + '<span>' + esc(a.msg || 'Could not load the form.') + '</span><button type="button" class="ordp-btn" data-po-close>Close</button></div>'; return; }
    S.opts = a.data; ok();
  });
}
function close() {
  var r = root(); if (!r || r.hidden) return;
  r.hidden = true; r.innerHTML = ''; document.body.classList.remove('ordp-po-open');
  clearTimeout(tLook); clearTimeout(tQuote); seqL++; seqQ++;
  var b = S.from; S.from = null; if (b && b.focus && document.contains(b)) b.focus();
}

/* ---------- who is calling ---------- */
function custNote() {
  var n = document.getElementById('po-cust'); if (!n) return;
  var c = S.cust;
  if (!c) { n.className = 'po-note'; n.textContent = ''; return; }
  if (c.err) { n.className = 'po-note bad'; n.textContent = c.err; return; }
  if (c.found) { n.className = 'po-note ok'; n.innerHTML = ic('check') + '<span>Existing customer: <b>' + esc(c.name || c.phone) + '</b></span>'; return; }
  n.className = 'po-note info'; n.innerHTML = ic('plus') + '<span>New customer: an account will be opened from this number.</span>';
}
function lookup() {
  clearTimeout(tLook);
  var v = val('po-phone');
  if (v.replace(/\D/g, '').length < 9) { S.cust = null; custNote(); return; }
  tLook = setTimeout(function () {
    var my = ++seqL;
    api('admin_phone_order_customer', { phone: v }).then(function (a) {
      if (my !== seqL || !root() || root().hidden) return;
      S.cust = a.ok && a.data ? a.data : { err: a.msg || 'Could not check this number.' };
      custNote();
    });
  }, 350);
}

/* ---------- the price (the customer app's own quote) ---------- */
function point(z, a) { return { zone: val(z), address: val(a) || val(z) }; }
function quoteNote() {
  var q = document.getElementById('po-q'); if (!q) return;
  if (S.qmsg) { q.innerHTML = '<p class="po-note ' + (S.quote === false ? 'bad' : '') + '">' + esc(S.qmsg) + '</p>'; return; }
  if (!S.quote) { q.innerHTML = '<p class="po-note">Choose the areas, the size and the weight to see the prices.</p>'; return; }
  var d = S.quote;
  q.innerHTML = '<p class="po-note"><span class="num">' + esc(d.distance_km) + ' km, about ' + esc(d.eta_min) + ' min</span></p><div class="po-veh" role="radiogroup" aria-label="Vehicle">' + d.options.map(function (o) {
    var on = S.vehicle === o.vehicle_class;
    return '<button type="button" role="radio" class="po-v' + (on ? ' on' : '') + '" data-veh="' + esc(o.vehicle_class) + '" aria-checked="' + on + '"><b>' + esc(o.label) + '</b><span class="num">ETB ' + fmt(o.price) + '</span></button>';
  }).join('') + '</div>';
}
function quote() {
  clearTimeout(tQuote);
  var kg = parseFloat(val('po-kg').replace(',', '.'));
  if (!val('po-pz') || !val('po-dz') || !val('po-size') || !(kg > 0)) { S.quote = null; S.qmsg = ''; S.vehicle = ''; quoteNote(); return; }
  tQuote = setTimeout(function () {
    var my = ++seqQ; S.qmsg = 'Looking up prices...'; quoteNote();
    api('customer_package_quote', { pickup: point('po-pz', 'po-pa'), drop: point('po-dz', 'po-da'), size: val('po-size'), weight_kg: kg }).then(function (a) {
      if (my !== seqQ || !root() || root().hidden) return;
      if (!a.ok || !a.data || !(a.data.options || []).length) { S.quote = false; S.qmsg = a.msg || 'No vehicle can carry this package.'; S.vehicle = ''; quoteNote(); return; }
      S.quote = a.data; S.qmsg = '';
      var still = a.data.options.some(function (o) { return o.vehicle_class === S.vehicle; });
      if (!still) S.vehicle = a.data.options[0].vehicle_class;
      quoteNote();
    });
  }, 350);
}

/* ---------- booking ---------- */
function fail(m) { var e = document.getElementById('po-err'); if (!e) return; e.hidden = !m; e.innerHTML = m ? ic('alert') + '<span>' + esc(m) + '</span>' : ''; if (m) e.scrollIntoView({ block: 'nearest' }); }
function book() {
  if (S.busy) return;
  var kg = parseFloat(val('po-kg').replace(',', '.'));
  var miss = !val('po-phone') ? 'Enter the caller phone.' : (!val('po-pz') || !val('po-pa')) ? 'Enter the pickup area and address.' : (!val('po-dz') || !val('po-da')) ? 'Enter the drop-off area and address.' :
    (!val('po-size') || !(kg > 0)) ? 'Choose the package size and weight.' : !val('po-desc') ? 'Say what is inside.' : !S.vehicle ? 'Choose a vehicle.' :
    (!val('po-rn') || !val('po-rp')) ? 'Enter the recipient name and phone.' : !document.getElementById('po-ack').checked ? 'Tick the box: there are no prohibited items.' : '';
  if (miss) { fail(miss); return; }
  fail(''); S.busy = true;
  var b = document.getElementById('po-book'); b.disabled = true; b.textContent = 'Booking...';
  api('admin_phone_order_create', {
    phone: val('po-phone'), name: val('po-name'), pickup: point('po-pz', 'po-pa'), drop: point('po-dz', 'po-da'), size: val('po-size'), weight_kg: kg,
    vehicle_class: S.vehicle, description: val('po-desc'), recipient_name: val('po-rn'), recipient_phone: val('po-rp'), payment_method: val('po-pay'),
    notes: val('po-notes'), ack_prohibited: true
  }).then(function (a) {
    S.busy = false;
    if (!a.ok || !a.data) { fail(a.msg || 'Could not book the order.'); var x = document.getElementById('po-book'); if (x) { x.disabled = false; x.textContent = 'Book order'; } return; }
    var d = a.data;
    S.from = null; close();
    toast('Order ' + d.order_code + ' booked');
    if (P.load) P.load(true);
    if (P.dr && P.dr.open) P.dr.open(d.order_id, true);
  });
}

/* ---------- events ---------- */
document.addEventListener('click', function (e) {
  var t = e.target;
  var b = t.closest ? t.closest('[data-phone-order]') : null;
  if (b) { open(b); return; }
  var r = root(); if (!r || r.hidden || !r.contains(t)) return;
  if (t.closest('[data-po-close]')) { close(); return; }
  if (t.closest('[data-po-book]')) { book(); return; }
  var v = t.closest('[data-veh]'); if (v) { S.vehicle = v.getAttribute('data-veh'); quoteNote(); var nb = r.querySelector('[data-veh="' + S.vehicle + '"]'); if (nb) nb.focus(); }
});
document.addEventListener('input', function (e) {
  var r = root(); if (!r || r.hidden || !r.contains(e.target)) return;
  if (e.target.id === 'po-phone') lookup();
  else if (e.target.id === 'po-kg') quote();
});
document.addEventListener('change', function (e) {
  var r = root(); if (!r || r.hidden || !r.contains(e.target)) return;
  if (/^po-(pz|dz|size)$/.test(e.target.id)) quote();
});
document.addEventListener('keydown', function (e) {
  var r = root(); if (!r || r.hidden) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
  if (e.key === 'Tab') {   // keep Tab inside the dialog
    var f = Array.prototype.filter.call(r.querySelectorAll('button, input, select, [href]'), function (x) { return !x.disabled && x.offsetParent !== null; });
    if (!f.length) return;
    var a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  }
}, true);
P.po = { open: open, close: close };
})();
