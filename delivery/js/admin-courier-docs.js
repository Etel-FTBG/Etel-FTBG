/* ETEL Admin - Courier documents check. Added to the courier drawer (admin-courier-drawer.js calls AdminCourierDocs.mount).
   Shows what a courier still has not sent, the open "please fix" request, and an "Ask for changes" panel (tick what is wrong, write a note;
   the courier gets a push and a banner). Approve warns when documents are missing. API: admin_courier_docs_status, admin_courier_ask_changes (CourierDocsController.php). */
(function () {
'use strict';
var K = window.AdminKit;
if (!K) return;
var esc = K.esc;

function pillFor(fix) {
  if (!fix) return '';
  return fix.status === 'resubmitted' ? K.pill('Resubmitted: check again', 'green') : K.pill('Waiting for the courier to fix', 'amber');
}
function section(st) {
  var L = st.labels || {}, miss = st.missing || [], fix = st.fix;
  var h = '<h4>Documents check</h4>';
  h += miss.length ? '<p class="ak-fh" style="margin:0 0 6px"><b>Still missing:</b> ' + esc(miss.map(function (k) { return L[k] || k; }).join(', ')) + '.</p>' : '<p class="ak-fh" style="margin:0 0 6px">All documents are on file. Look at them above, then approve.</p>';
  if (fix) h += '<p style="margin:0 0 6px">' + pillFor(fix) + (fix.note ? ' <span class="ak-fh">Note: ' + esc(fix.note) + '</span>' : '') + '</p>';
  h += '<div class="ak-acts"><button type="button" class="ak-btn" data-cdocs-ask>Ask for changes…</button></div><div data-cdocs-box></div>';
  return h;
}
function mount(dr, d) {
  var c = d && d.courier; if (!c || !c.user_id || !dr) return;
  var body = dr.querySelector('.ak-dr-body'); if (!body) return;
  var host = document.createElement('div'); host.className = 'ak-sec'; host.setAttribute('data-cdocs', '1');
  var secs = body.querySelectorAll('.ak-sec'), anchor = null, i;
  for (i = 0; i < secs.length; i++) { var hh = secs[i].querySelector('h4'); if (hh && /Identity and contact/.test(hh.textContent)) { anchor = secs[i]; break; } }
  if (anchor && anchor.nextSibling) body.insertBefore(host, anchor.nextSibling); else body.appendChild(host);
  var ST = null;
  function draw() { host.innerHTML = ST ? section(ST) : '<h4>Documents check</h4><p class="ak-fh">Loading…</p>'; }
  draw();
  K.api('admin_courier_docs_status', { user_id: c.user_id }).then(function (res) {
    if (!K.okRes(res)) { host.innerHTML = '<h4>Documents check</h4><p class="ak-fh">Could not read the documents status.</p>'; return; }
    ST = K.data(res); draw();
  });
  if (dr._cdh) dr.removeEventListener('click', dr._cdh, true);
  dr._cdh = function (e) {
    var t = e.target && e.target.closest ? e.target : null; if (!t || !ST) return;
    var b = t.closest('[data-approve]');
    if (b && b.getAttribute('data-approve') === 'approved' && (ST.missing || []).length && !b._cdOk) {
      e.stopPropagation(); e.preventDefault();
      K.confirm({ title: 'Documents are missing', text: 'This courier has not sent: ' + (ST.missing || []).map(function (k) { return (ST.labels || {})[k] || k; }).join(', ') + '. Approve anyway?', label: 'Approve anyway' }).then(function (r) { if (r) { b._cdOk = true; b.click(); } });
      return;
    }
    if (t.closest('[data-cdocs-ask]')) {
      var box = host.querySelector('[data-cdocs-box]'); if (!box) return;
      if (box.innerHTML) { box.innerHTML = ''; return; }
      var L = ST.labels || {}, on = (ST.fix && ST.fix.items) || (ST.missing || []);
      box.innerHTML = '<div style="border:1px solid rgba(212,175,55,.5);border-radius:12px;padding:12px;margin-top:10px"><b>What must the courier fix?</b>' +
        Object.keys(L).map(function (k) { return '<label style="display:flex;gap:8px;align-items:center;margin:5px 0"><input type="checkbox" data-cditem="' + esc(k) + '"' + (on.indexOf(k) >= 0 ? ' checked' : '') + '> ' + esc(L[k]) + '</label>'; }).join('') +
        '<textarea class="ak-in" data-cdnote maxlength="300" rows="2" placeholder="A short note for the courier (optional)" style="width:100%;margin-top:8px"></textarea>' +
        '<div class="ak-acts" style="margin-top:8px"><button type="button" class="ak-btn gold" data-cdsend>Send to courier</button></div></div>';
      return;
    }
    var s = t.closest('[data-cdsend]');
    if (s) {
      var bx = host.querySelector('[data-cdocs-box]'), items = [];
      Array.prototype.forEach.call(bx.querySelectorAll('[data-cditem]'), function (x) { if (x.checked) items.push(x.getAttribute('data-cditem')); });
      if (!items.length) { K.toast('Tick at least one thing.', true); return; }
      s.disabled = true;
      K.api('admin_courier_ask_changes', { user_id: c.user_id, items: items, note: (bx.querySelector('[data-cdnote]') || {}).value || '' }).then(function (res) {
        if (!K.okRes(res)) { s.disabled = false; K.toast(K.failText(res, 'Could not send.'), true); return; }
        ST.fix = { status: 'open', items: items, note: (bx.querySelector('[data-cdnote]') || {}).value || '' }; draw(); K.toast('Sent to the courier');
      });
    }
  };
  dr.addEventListener('click', dr._cdh, true);
}
window.AdminCourierDocs = { mount: mount };
})();
