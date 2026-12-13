/* ETEL Admin - Branding > Colours (Phase 2, colours C2).
   The admin picks the system colours: main button + money, Ride colour, good news, menus and headers, each for light and dark screens.
   Nothing changes for riders until "Save colours". Every change is checked by the server (admin_brand_colors_check): unreadable colours
   are refused with a plain sentence, and the live preview is drawn from the variables the server sends back (the same ones the apps get).
   "Reset to ETEL colours" puts the originals back. SOS red, error red, text and page colours are fixed on purpose.
   Data: get_brand_colors, admin_brand_colors_check, admin_brand_colors_save, admin_brand_colors_reset (api/controllers/BrandColorsController.php).
   Standalone file: it adds its own block above #brand-pro. Every server value goes through AdminKit.esc. ASCII only. */
(function () {
'use strict';
var K = window.AdminKit;
if (!K) return;
var esc = K.esc;
var ORDER = ['primary', 'accent', 'good', 'nav'];
var HINT = {
  primary: 'The one main button on each screen, and money. The words on it turn dark or white by themselves.',
  accent: 'The Ride colour: links, the selected choice, the active tab. It must stand out from the screen.',
  good: 'Good news: paid, done, online. Shown as green text on a soft background.',
  nav: 'Menus and headers. White words must stay easy to read on it.'
};
var ST = { state: 'idle', slots: null, cur: null, saved: null, vars: null, errors: [], busy: false, msg: '', seq: 0 };
var timer = 0;

function root() { return document.getElementById('brand-colours'); }
function hexOk(v) { return /^#[0-9A-Fa-f]{6}$/.test(String(v || '')); }
function norm(v) { v = String(v || '').trim(); if (/^[0-9A-Fa-f]{6}$/.test(v)) v = '#' + v; return v.toUpperCase(); }
function snapshot(slots) { var o = {}; ORDER.forEach(function (k) { o[k] = { l: slots[k].light, d: slots[k].dark }; }); return o; }
function same(a, b) { return ORDER.every(function (k) { return a[k].l === b[k].l && a[k].d === b[k].d; }); }
function isDefault() { return ORDER.every(function (k) { var s = ST.slots[k]; return ST.cur[k].l === s.default_light && ST.cur[k].d === s.default_dark; }); }

function load() {
  ST.state = 'loading'; paint();
  K.api('get_brand_colors').then(function (res) {
    if (!K.okRes(res)) { ST.state = 'error'; ST.msg = K.failText(res, 'Could not load the colours.'); paint(); return; }
    var d = K.data(res);
    ST.slots = d.slots; ST.cur = snapshot(d.slots); ST.saved = snapshot(d.slots); ST.vars = d.vars || { light: {}, dark: {} };
    ST.errors = []; ST.state = 'ready'; paint(); if (!same(ST.cur, ST.saved)) check();
  });
}

function check() {
  var my = ++ST.seq;
  var body = {}; ORDER.forEach(function (k) { body[k] = { l: ST.cur[k].l, d: ST.cur[k].d }; });
  K.api('admin_brand_colors_check', { colors: body }).then(function (res) {
    if (my !== ST.seq) return;
    if (!K.okRes(res)) { ST.errors = [K.failText(res, 'Could not check the colours.')]; ST.vars = null; paintPreview(); paintErrors(); return; }
    var d = K.data(res);
    ST.errors = d.errors || []; ST.vars = d.vars || null;
    paintPreview(); paintErrors();
  });
}
function later() { clearTimeout(timer); timer = setTimeout(check, 300); }

function setv(el, vars) { Object.keys(vars || {}).forEach(function (k) { el.style.setProperty(k, vars[k]); }); }
function previewBox(dark) {
  var cls = 'bc-pv' + (dark ? ' dark' : '');
  return '<div class="' + cls + '" data-pv="' + (dark ? 'dark' : 'light') + '"><div class="bc-pv-nav">ETEL Ride</div><div class="bc-pv-body">' +
    '<div class="bc-pv-row"><span class="bc-pv-tab on">Book</span><span class="bc-pv-tab">History</span></div>' +
    '<div class="bc-pv-card"><b>Bajaj to Tabor</b><span class="bc-pv-money">150 Birr</span></div>' +
    '<div class="bc-pv-row"><span class="bc-pv-link">Change pickup</span><span class="bc-pv-ok">Paid</span></div>' +
    '<button type="button" class="bc-pv-btn" tabindex="-1">Choose vehicle</button></div></div>';
}
function paintPreview() {
  var el = root(); if (!el) return;
  ['light', 'dark'].forEach(function (m) {
    var b = el.querySelector('[data-pv="' + m + '"]'); if (!b) return;
    b.removeAttribute('style');
    if (ST.vars && ST.vars[m]) setv(b, ST.vars[m]);
  });
}
function paintErrors() {
  var el = root(); if (!el) return;
  var box = el.querySelector('[data-errs]'); if (!box) return;
  box.innerHTML = ST.errors.length ? '<ul class="bc-errs" role="alert">' + ST.errors.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>' : '';
  var sv = el.querySelector('[data-save]'), changed = !same(ST.cur, ST.saved);
  if (sv) sv.disabled = ST.busy || !changed || ST.errors.length > 0;
  var rs = el.querySelector('[data-reset]'); if (rs) rs.disabled = ST.busy || (isDefault() && same(ST.cur, ST.saved));
}
function css() {
  if (document.getElementById('bc-css')) return;
  var s = document.createElement('style'); s.id = 'bc-css';
  s.textContent = [
    '#brand-colours{margin-bottom:22px}',
    '.bc-wrap{background:var(--card,#fff);border:1.5px solid var(--line,#ece5d2);border-radius:16px;padding:18px}',
    '.bc-wrap h4{margin:0 0 4px;font-size:16px}.bc-note{font-size:13px;color:var(--mute,#5f5f78);margin:0 0 14px;line-height:1.5}',
    '.bc-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px}@media(max-width:900px){.bc-grid{grid-template-columns:1fr}}',
    '.bc-slot{border-top:1px solid var(--line,#ece5d2);padding:12px 0}.bc-slot:first-child{border-top:0}',
    '.bc-slot b{font-size:14px}.bc-slot small{display:block;font-size:13px;color:var(--mute,#5f5f78);margin:2px 0 8px;line-height:1.4}',
    '.bc-pair{display:flex;gap:14px;flex-wrap:wrap}.bc-one{display:flex;align-items:center;gap:8px}',
    '.bc-one label{font-size:13px;min-width:38px;color:var(--mute,#5f5f78)}',
    '.bc-one input[type=color]{width:44px;height:44px;padding:2px;border:1.5px solid var(--line,#ece5d2);border-radius:10px;background:#fff;cursor:pointer}',
    '#brand-colours .bc-one input[type=text]{box-sizing:border-box;width:104px;height:44px;min-height:44px !important;font:inherit;font-size:14px;text-transform:uppercase;border:1.5px solid var(--line,#ece5d2);border-radius:10px;padding:0 10px;background:var(--card,#fff);color:var(--ink,#1A1A2E)}',
    '.bc-one input.bad{border-color:#b3203a}',
    '.bc-errs{margin:12px 0 0;padding:10px 12px 10px 28px;background:#fdecef;color:#8a1c2e;border-radius:10px;font-size:13px;line-height:1.5}',
    '.bc-acts{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}.bc-acts button{min-height:44px}',
    '.bc-pvs{display:grid;gap:12px;align-content:start}.bc-pvt{font-size:13px;color:var(--mute,#5f5f78);margin:0 0 4px}',
    '.bc-pv{--brand-primary:#F6C22B;--brand-on-primary:#061230;--brand-accent:#1F7BFF;--brand-accent-text:#0B4FB3;--brand-accent-soft:#E7F0FF;--brand-good-text:#0F7552;--brand-good-soft:#E6F6EF;--brand-nav:#061230;--pv-s:#fff;--pv-t:#061230;--pv-b:#E3E8F2;',
    'border-radius:14px;overflow:hidden;border:1.5px solid var(--pv-b);background:var(--pv-s);color:var(--pv-t);font-size:14px}',
    '.bc-pv.dark{--brand-primary:#F6C22B;--brand-on-primary:#061230;--brand-accent:#4D94FF;--brand-accent-text:#8DB8FF;--brand-accent-soft:#16233D;--brand-good-text:#4CC796;--brand-good-soft:#12301F;--brand-nav:#0A0F1C;--pv-s:#151922;--pv-t:#F2F5FA;--pv-b:#2A3040}',
    '.bc-pv-nav{background:var(--brand-nav);color:#fff;padding:10px 14px;font-weight:700}.bc-pv-body{padding:12px 14px;display:grid;gap:10px}',
    '.bc-pv-row{display:flex;gap:10px;align-items:center;justify-content:space-between}',
    '.bc-pv-tab{padding:6px 12px;border-radius:10px;color:var(--pv-t)}.bc-pv-tab.on{background:var(--brand-accent-soft);color:var(--brand-accent-text);border-bottom:3px solid var(--brand-accent)}',
    '.bc-pv-card{display:flex;justify-content:space-between;border:1.5px solid var(--pv-b);border-radius:12px;padding:10px 12px}.bc-pv-money{font-weight:700;color:var(--pv-t)}',
    '.bc-pv-link{color:var(--brand-accent-text);font-weight:600}.bc-pv-ok{background:var(--brand-good-soft);color:var(--brand-good-text);border-radius:999px;padding:2px 10px;font-weight:600}',
    '.bc-pv-btn{min-height:44px;border:0;border-radius:12px;background:var(--brand-primary);color:var(--brand-on-primary);font:inherit;font-weight:700}',
    '#brand-colours .bc-pv-body,#brand-colours .bc-pv-card{background:var(--pv-s) !important}',
    '#brand-colours .bc-pv-card,#brand-colours .bc-pv-card b,#brand-colours .bc-pv-money,#brand-colours .bc-pv-tab{color:var(--pv-t) !important}',
    '#brand-colours .bc-pv-tab.on,#brand-colours .bc-pv-link{color:var(--brand-accent-text) !important}#brand-colours .bc-pv-ok{color:var(--brand-good-text) !important}',
    '.bc-load,.bc-fail{padding:18px;font-size:14px}.bc-fail{color:#8a1c2e}'
  ].join('');
  document.head.appendChild(s);
}
function slotRow(k) {
  var s = ST.slots[k]; var c = ST.cur[k];
  function one(m, lab, v) {
    var id = 'bc-' + k + '-' + m;
    return '<div class="bc-one"><label for="' + id + '-t">' + lab + '</label><input type="color" aria-label="' + esc(s.label + ', ' + lab + ' screen, colour picker') + '" data-pick="' + k + ':' + m + '" value="' + esc(hexOk(v) ? v.toLowerCase() : '#000000') + '">' +
      '<input type="text" id="' + id + '-t" maxlength="7" inputmode="text" autocomplete="off" spellcheck="false" aria-label="' + esc(s.label + ', ' + lab + ' screen, colour code') + '" data-hex="' + k + ':' + m + '" value="' + esc(v) + '"></div>';
  }
  return '<div class="bc-slot"><b>' + esc(s.label) + '</b><small>' + esc(HINT[k] || '') + '</small><div class="bc-pair">' + one('l', 'Light', c.l) + one('d', 'Dark', c.d) + '</div></div>';
}
function paint() {
  var el = root(); if (!el) return;
  css();
  var h = '<div class="bc-wrap"><h4>Colours</h4><p class="bc-note">Change the main colours of the apps. Riders see them after you save. SOS red, error red, text and page colours stay fixed so the apps stay safe and easy to read.</p>';
  if (ST.state === 'loading' || ST.state === 'idle') h += '<div class="bc-load" role="status">Loading colours...</div>';
  else if (ST.state === 'error') h += '<div class="bc-fail" role="alert">' + esc(ST.msg) + ' <button type="button" class="ak-btn" data-retry>Try again</button></div>';
  else {
    h += '<div class="bc-grid"><div>' + ORDER.map(slotRow).join('') + '<div data-errs></div><div class="bc-acts"><button type="button" class="ak-btn gold" data-save disabled>Save colours</button>' +
      '<button type="button" class="ak-btn" data-reset>Reset to ETEL colours</button></div></div>' +
      '<div class="bc-pvs"><div><p class="bc-pvt">Preview, light screen</p>' + previewBox(false) + '</div><div><p class="bc-pvt">Preview, dark screen</p>' + previewBox(true) + '</div></div></div>';
  }
  el.innerHTML = h + '</div>';
  if (ST.state === 'ready') { paintPreview(); paintErrors(); }
}
function setColour(key, val, fromText) {
  var p = key.split(':'), k = p[0], m = p[1];
  ST.cur[k][m] = fromText ? norm(val) : String(val).toUpperCase();
  var el = root(); if (!el) return;
  var t = el.querySelector('[data-hex="' + key + '"]'), c = el.querySelector('[data-pick="' + key + '"]');
  var good = hexOk(ST.cur[k][m]);
  if (t) { if (!fromText) t.value = ST.cur[k][m]; t.classList.toggle('bad', !good); }
  if (c && good) c.value = ST.cur[k][m].toLowerCase();
  if (!good) { ST.errors = [s_label(k) + ': use the form #RRGGBB, for example #1F7BFF.']; paintErrors(); return; }
  paintErrors(); later();
}
function s_label(k) { return ST.slots[k].label; }
function save() {
  if (ST.busy) return; ST.busy = true; paintErrors();
  var body = {}; ORDER.forEach(function (k) { body[k] = { l: ST.cur[k].l, d: ST.cur[k].d }; });
  K.api('admin_brand_colors_save', { colors: body }).then(function (res) {
    ST.busy = false;
    if (!K.okRes(res)) { ST.errors = [K.failText(res, 'Could not save the colours. Try again.')]; paintErrors(); K.toast(ST.errors[0], true); return; }
    var d = K.data(res); ST.slots = d.slots; ST.saved = snapshot(d.slots); ST.cur = snapshot(d.slots); ST.vars = d.vars || ST.vars; ST.errors = [];
    paint(); K.toast('Colours saved. Apps use them the next time they open.');
  });
}
function reset() {
  K.confirm({ title: 'Reset to ETEL colours?', text: 'All four colours go back to the original ETEL gold, blue, green and navy for every app.', label: 'Reset' }).then(function (r) {
    if (!r || !r.ok) return;
    ST.busy = true; paintErrors();
    K.api('admin_brand_colors_reset', {}).then(function (res) {
      ST.busy = false;
      if (!K.okRes(res)) { ST.errors = [K.failText(res, 'Could not reset the colours. Try again.')]; paintErrors(); K.toast(ST.errors[0], true); return; }
      var d = K.data(res); ST.slots = d.slots; ST.saved = snapshot(d.slots); ST.cur = snapshot(d.slots); ST.vars = d.vars; ST.errors = [];
      paint(); check(); K.toast('ETEL colours are back.');
    });
  });
}
function wire(el) {
  if (el._bcWired) return; el._bcWired = true;
  el.addEventListener('input', function (e) {
    var t = e.target, k;
    if ((k = t.getAttribute && t.getAttribute('data-pick'))) setColour(k, t.value, false);
    else if ((k = t.getAttribute && t.getAttribute('data-hex'))) setColour(k, t.value, true);
  });
  el.addEventListener('click', function (e) {
    if (e.target.closest('[data-retry]')) { load(); return; }
    if (e.target.closest('[data-save]')) { save(); return; }
    if (e.target.closest('[data-reset]')) reset();
  });
}
function install() {
  var pro = document.getElementById('brand-pro'); if (!pro || document.getElementById('brand-colours')) return;
  var host = document.createElement('div'); host.id = 'brand-colours'; pro.parentNode.insertBefore(host, pro);
  wire(host);
  var prev = window.loadBrandingPanel;
  window.loadBrandingPanel = function () { if (typeof prev === 'function') prev.apply(this, arguments); if (!host._bcBuilt) { host._bcBuilt = true; load(); } };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
