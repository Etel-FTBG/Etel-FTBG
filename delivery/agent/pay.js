/* ETEL Agent portal - A6 "Pay". Loaded on demand by app.js (only when the agent opens #/pay).
   A navy "Ready to take" card (what is ready, what waits, what was paid), the Telebirr number with a Change link, the next bonus that becomes ready
   (from the real dates the server already sends), the rules in one line, and the payout history with Soon / Sent.
   Read-only: nothing here moves money and there is no button to take money out yet (that is decided later). No percent is shown. */
(function () {
'use strict';
var P = window.ETELAP; if (!P || window.ETELPay) return;
var t = P.t, esc = P.esc, ic = P.ic, fmt = P.fmt, when = P.when, S = P.S, shell = P.shell;

function nextReady() {                                  // the earliest waiting bonus: from fa_agent_referrals (payable_at), nothing is guessed
  var L = S.data.refs, best = null, sum = 0;
  if (!L || !L.length) return null;
  L.forEach(function (r) { (r.earnings || []).forEach(function (e) { if (e.status === 'pending' && e.payable_at) { var d = String(e.payable_at).slice(0, 10); if (best === null || d < best) { best = d; sum = 0; } if (d === best) sum += Number(e.amount) || 0; } }); });
  return best ? { date: best, amount: sum } : null;
}
function day(s) {
  var d = new Date(s + 'T00:00:00'); if (isNaN(d.getTime())) return s;
  try { return d.toLocaleDateString(S.lang === 'am' ? 'am-ET' : 'en-GB', { day: 'numeric', month: 'short' }); } catch (e) { return s; }
}
function card() {
  var a = S.me.agent, b = S.me.balances, r = S.me.rules, av = Number(b.available) || 0, min = Number(r.min_payout) || 0, line;
  if (av < 0) line = '<p class="hm-owed" role="status">' + esc(t('home.owed', { x: fmt(-av) })) + '</p>';
  else if (av >= min && av > 0) line = '<p class="hm-wn">' + esc(t('pay.state_ok', { phone: a.payout_phone })) + '</p>';
  else if (av > 0) line = '<p class="hm-wn">' + esc(t('pay.state_more', { x: fmt(min - av), min: fmt(min) })) + '</p>';
  else line = '<p class="hm-wn">' + esc(t('pay.state_zero')) + '</p>';
  return '<section class="hm-wallet pv-card" aria-label="' + esc(t('home.available')) + '"><div class="hm-wk">' + esc(t('home.available')) + '</div>' + P.count(Math.max(0, av)) + line +
    '<div class="hm-w3 pv-w2"><div><span><i class="d1"></i>' + esc(t('home.pending')) + '</span><b class="num">' + esc(fmt(b.pending)) + '</b></div>' +
    '<div><span><i class="d3"></i>' + esc(t('home.paid')) + '</span><b class="num">' + esc(fmt(b.paid)) + '</b></div></div></section>';
}
function rows() {
  var a = S.me.agent, n = nextReady(), h = '<div class="pv-row"><i>' + ic('wallet') + '</i><span><small>' + esc(t('me.telebirr')) + '</small><b class="ltr num">' + esc(a.payout_phone || '') + '</b></span><a class="pv-link" href="#/me">' + esc(t('pay.change')) + '</a></div>';
  if (n) h += '<div class="pv-row"><i>' + ic('refresh') + '</i><span><small>' + esc(t('pay.next')) + '</small><b>' + esc(day(n.date)) + ' \u00b7 ' + esc(t('c.etb')) + ' <span class="num">' + esc(fmt(n.amount)) + '</span></b></span></div>';
  return '<div class="pv-rows">' + h + '</div>';
}
function history() {
  var L = S.data.pays, h = '<h2 class="pv-h">' + esc(t('pay.history')) + '</h2>';
  if (L === undefined) return h + '<div class="stack"><div class="skel" style="height:64px"></div><div class="skel" style="height:64px"></div></div>';
  if (L === null) return h + '<div class="err" role="alert">' + esc(t('c.error')) + '</div><div style="margin-top:12px"><button class="btn primary" data-act="retry">' + esc(t('c.retry')) + '</button></div>';
  if (!L.length) return h + '<div class="empty">' + ic('wallet') + '<p>' + esc(t('pay.empty')) + '</p></div>';
  return h + '<ul class="pv-list">' + L.map(function (p) {
    var sent = p.status === 'paid';
    return '<li class="pv-it"><i aria-hidden="true">' + ic(sent ? 'check' : 'refresh') + '</i><span><b class="num">' + esc(t('c.etb')) + ' ' + esc(fmt(p.amount)) + '</b><small>' + esc(when(p.paid_at || p.created_at)) + (p.tx_ref ? ' \u00b7 ' + esc(t('pay.ref')) + ' ' + esc(p.tx_ref) : '') + '</small></span><span class="chip ' + (sent ? 'ok' : '') + '">' + esc(t(sent ? 'pay.sent' : 'pay.soon')) + '</span></li>';
  }).join('') + '</ul>';
}
function view() {
  var r = S.me.rules, v = { h: r.hold_days, min: fmt(r.min_payout) };
  return shell('<h1>' + esc(t('pay.title')) + '</h1>' + card() + rows() + '<p class="pv-note">' + esc(t('rules.a2', v)) + '</p>' + history());
}
window.ETELPay = { view: view };
})();
