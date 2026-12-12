/* Service giver app - "Finish setting up" card on the dashboard, and the one-time "You're live" welcome.
   A business waiting for ETEL's verification can sign in (setup mode): this card shows the same go-live checklist admin sees
   (sg_golive) with a button on each missing point that jumps to the right screen. Once ETEL switches the business on, the card is
   replaced by a welcome message the owner dismisses once (remembered on this device).
   Additive: no inline handlers; every server value is escaped. */
(function () {
'use strict';
var card = null;
function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function seenKey(id) { return 'etel_live_seen_' + id; }
function seen(id) { try { return localStorage.getItem(seenKey(id)) === '1'; } catch (e) { return false; } }
function markSeen(id) { try { localStorage.setItem(seenKey(id), '1'); } catch (e) { /* private mode: it shows again next time */ } }

/* Which screen fixes each point */
var GO = { logo: 'settings', cover: 'settings', hours: 'settings', location: 'settings', payout: 'settings', documents: 'settings', menu: 'services' };
var WHERE = { settings: 'Open Settings', services: 'Open Menu items' };

function ic(n) { return '<svg class="e-ic" aria-hidden="true" width="18" height="18"><use href="img/etel-icons.svg#i-' + n + '"/></svg>'; }
function ensureCard() {
  if (card) return card;
  var dash = document.getElementById('page-dashboard');
  if (!dash) return null;
  card = document.createElement('div');
  card.id = 'sg-golive-card';
  card.className = 'sgh-setup';
  card.hidden = true;
  var sub = dash.querySelector('.page-subtitle');
  if (sub && sub.nextSibling) dash.insertBefore(card, sub.nextSibling); else dash.appendChild(card);
  return card;
}

function paint(d) {
  var el = ensureCard(); if (!el) return;
  var rd = d.readiness || { items: [], done: 0, total: 0 };
  if (d.status === 'verified') {
    /* the checklist is finished: only the one-time welcome (quiet button, no gold) is left */
    if (seen(d.sg_id)) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false; el.className = 'sgh-setup sgh-welcome';
    el.innerHTML = '<div class="sgh-ti">' + ic('check') + '<b>Welcome to ETEL, you are live</b></div>' +
      '<p><b>' + esc(d.business_name) + '</b> is now visible to customers and can take orders.</p>' +
      '<ul><li>Keep your shop switched to <b>Open</b> while you can take orders.</li><li>Accept new orders quickly: customers and couriers are waiting.</li><li>Mark an item hidden when it runs out.</li></ul>' +
      '<button type="button" class="btn btn-secondary" data-golive-dismiss="' + esc(d.sg_id) + '">Got it</button>';
    return;
  }
  /* nothing to show: no points, or every point is done. Never "0 of 0". */
  if (!rd.total || rd.total <= 0 || rd.done >= rd.total) { el.hidden = true; el.innerHTML = ''; return; }
  var pct = Math.round(rd.done / rd.total * 100);
  el.hidden = false; el.className = 'sgh-setup';
  el.innerHTML = '<div class="sgh-ti"><b>Finish setting up</b><span class="sgh-n">' + rd.done + ' of ' + rd.total + ' done</span></div>' +
    '<p>Your business is not visible to customers yet. When every point below is done, ETEL checks it and switches it on.</p>' +
    '<div class="sgh-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%"></i></div>' +
    rd.items.map(function (it) {
      var to = !it.ok && GO[it.key];
      return '<div class="sgh-pt' + (it.ok ? ' ok' : '') + '"><span class="sgh-pi">' + (it.ok ? ic('check') : ic('dot')) + '</span>' +
        '<div class="sgh-pb"><b>' + esc(it.label) + '</b>' + (it.ok ? '' : '<small>' + esc(it.hint) + '</small>') + '</div>' +
        (to ? '<button type="button" class="btn btn-secondary btn-small" data-golive-go="' + to + '">' + WHERE[to] + '</button>' : '') + '</div>';
    }).join('');
}

function load() {
  if (typeof apiCall !== 'function' || !ensureCard()) return;
  apiCall('sg_golive').then(function (d) { if (d) paint(d); });
}

function init() {
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var go = t.closest('[data-golive-go]'), dis = t.closest('[data-golive-dismiss]');
    if (go) {
      var m = document.querySelector('.menu-item[data-page="' + go.getAttribute('data-golive-go') + '"]');
      if (m) m.click();
    } else if (dis) {
      markSeen(dis.getAttribute('data-golive-dismiss'));
      if (card) { card.hidden = true; }
    } else if (t.closest('.menu-item[data-page="dashboard"]')) setTimeout(load, 50);
  });
  setTimeout(load, 1500);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
