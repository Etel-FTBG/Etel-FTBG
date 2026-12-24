/* ETEL Agent portal - A5 "My riders". Loaded on demand by app.js (only when the agent opens #/refs).
   Search by the visible digits, filters All / Bonus close / Paid, and for each rider a progress bar ("2 of 3 trips"), the days left and the bonus.
   Data: fa_agent_referrals (read-only; each rider still inside the window carries progress {trips, need, days_left}). No money moves here and no percent is shown. */
(function () {
'use strict';
var P = window.ETELAP; if (!P || window.ETELRiders) return;
var t = P.t, esc = P.esc, ic = P.ic, fmt = P.fmt, when = P.when, S = P.S, shell = P.shell;
var R = { q: '', f: 'all' };

function rules() { return (S.me && S.me.rules) || {}; }
function paid(r) { return (r.earnings || []).some(function (e) { return e.status === 'paid'; }); }
function close(r) { var p = r.progress; return !!p && p.trips >= Math.max(1, p.need - 1); }          // one more trip (or all trips done and waiting)
function digits(s) { return String(s || '').replace(/\D/g, ''); }
function shown(list) {
  var q = digits(R.q);
  return list.filter(function (r) { return (R.f === 'all' || (R.f === 'close' && close(r)) || (R.f === 'paid' && paid(r))) && (!q || digits(r.rider).indexOf(q) !== -1); });
}
function earn(e) {
  var cls = { pending: 'warn', available: 'ok', paid: 'ok', rejected: 'bad', reversed: 'bad' }[e.status] || '';
  return '<div class="rd-e"><span>' + esc(t(e.kind === 'repeat3' ? 'rs.repeat' : 'rs.first')) + ' <b class="num">' + esc(fmt(e.amount)) + '</b></span><span class="chip ' + cls + '">' + esc(t('rs.' + e.status)) + '</span></div>' +
    (e.reason ? '<small class="rd-w">' + esc(t('why.' + e.reason) === 'why.' + e.reason ? t('why.default') : t('why.' + e.reason)) + '</small>' : '');
}
function prog(p) {
  var pct = Math.max(0, Math.min(100, Math.round(100 * p.trips / Math.max(1, p.need)))), label = t('rd.trips', { n: p.trips, m: p.need });
  var days = p.days_left <= 0 ? t('rd.lastday') : t('rd.days', { n: p.days_left }), b = rules().bonus_repeat;
  return '<div class="rd-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + p.need + '" aria-valuenow="' + p.trips + '" aria-label="' + esc(label) + '"><i style="width:' + pct + '%"></i></div>' +
    '<div class="rd-pl"><b>' + esc(label) + '</b><span>' + esc(days) + '</span></div>' + (b ? '<div class="rd-bonus">' + esc(t('rd.bonus', { n: fmt(b) })) + '</div>' : '');
}
function row(r) {
  var cls = { waiting: '', expired: '', rejected: 'bad', active: 'ok' }[r.status] || '';
  var body = (r.progress ? prog(r.progress) : '') + (r.earnings || []).map(earn).join('');
  if (!body) body = '<span class="chip ' + cls + '">' + esc(t('rs.' + (r.status === 'active' ? 'pending' : r.status))) + '</span>' + (r.reason ? '<small class="rd-w">' + esc(t('why.' + r.reason) === 'why.' + r.reason ? t('why.default') : t('why.' + r.reason)) + '</small>' : '');
  return '<li class="rd-row"><div class="rd-av" aria-hidden="true">' + esc(digits(r.rider).slice(0, 2) || '09') + '</div><div class="rd-m"><b class="ltr num">' + esc(r.rider) + '</b><small>' + esc(when(r.claimed_at)) + '</small>' + body + '</div></li>';
}
function chips(list) {
  var n = { all: list.length, close: list.filter(close).length, paid: list.filter(paid).length };
  return ['all', 'close', 'paid'].map(function (k) {
    return '<button type="button" class="rd-chip" data-act="rd-f-' + k + '" aria-pressed="' + (R.f === k) + '">' + esc(t('rd.f_' + k)) + ' <b class="num">' + n[k] + '</b></button>';
  }).join('');
}
function listHtml(list) {
  var s = shown(list);
  return s.length ? '<ul class="rd-list">' + s.map(row).join('') + '</ul>' : '<div class="empty rd-none" role="status">' + ic('users') + '<p>' + esc(t('rd.none')) + '</p></div>';
}
function view() {
  var L = S.data.refs, h = '<h1>' + esc(t('refs.title')) + '</h1>';
  if (L === undefined) return shell(h + '<div class="stack" style="margin-top:16px"><div class="skel" style="height:52px"></div><div class="skel" style="height:96px"></div><div class="skel" style="height:96px"></div></div>');
  if (L === null) return shell(h + '<div class="err" role="alert">' + esc(t('c.error')) + '</div><div style="margin-top:12px"><button class="btn primary" data-act="retry">' + esc(t('c.retry')) + '</button></div>');
  if (!L.length) return shell(h + '<div class="empty">' + ic('users') + '<p>' + esc(t('refs.empty')) + '</p></div>');
  return shell(h + '<p class="sub" id="rd-count">' + esc(L.length === 1 ? t('rd.count1') : t('rd.count', { n: L.length })) + '</p>' +
    '<div class="rdv"><label class="rd-s"><span class="sr">' + esc(t('rd.search')) + '</span><input type="search" name="rq" id="rd-q" inputmode="numeric" autocomplete="off" placeholder="' + esc(t('rd.search')) + '" value="' + esc(R.q) + '"></label>' +
    '<div class="rd-chips" id="rd-chips" role="group" aria-label="' + esc(t('rd.filter')) + '">' + chips(L) + '</div><div id="rd-body">' + listHtml(L) + '</div></div>');
}
function paint() {
  var L = S.data.refs; if (!L || S.view !== 'refs') return;
  var c = document.getElementById('rd-chips'), b = document.getElementById('rd-body'); if (c) c.innerHTML = chips(L); if (b) b.innerHTML = listHtml(L);
}
function act(a) { var m = /^rd-f-(all|close|paid)$/.exec(a); if (m) { R.f = m[1]; paint(); } }
document.addEventListener('input', function (e) { if (e.target && e.target.name === 'rq') { R.q = e.target.value; paint(); } });
window.ETELRiders = { view: view, act: act };
})();
