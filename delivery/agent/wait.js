/* ETEL Agent portal - A8 "Application being checked". Loaded on demand by app.js (only while the application is waiting or not approved).
   A timeline instead of one sentence: Application sent > EtelID and age checked > ETEL is checking > Your agent code, then "Check again" and
   "Ask ETEL on Telegram". The steps come from what the server already says (status, age_verified, program_enabled): nothing is guessed, no time promised. */
(function () {
'use strict';
var P = window.ETELAP; if (!P || window.ETELWait) return;
var t = P.t, esc = P.esc, ic = P.ic, S = P.S, plain = P.plain;

function step(state, icon, title, sub) {
  var lab = { done: 'tl.done', now: 'tl.now', next: 'tl.next', bad: 'tl.no' }[state];
  return '<li class="tl-s ' + state + '"><span class="tl-dot" aria-hidden="true">' + (icon ? ic(icon) : '') + '</span><div class="tl-t"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></div><span class="tl-l">' + esc(t(lab)) + '</span></li>';
}
function view() {
  var a = S.me.agent, rej = a.status === 'rejected', ver = !!a.age_verified, off = !rej && S.me.program_enabled === false;
  var h1 = rej ? t('st.rejected.t') : (off ? t('st.off.t') : t('st.pending.t')), sub = rej ? t('st.rejected.x') : (off ? t('st.off.x') : t('st.pending.x'));
  var s = step('done', 'check', t('tl.sent'), t('tl.sent_x'));
  s += ver ? step('done', 'check', t('tl.id'), t('tl.id_x')) : step(rej ? 'bad' : 'now', rej ? 'x' : 'refresh', t('tl.id'), t(rej ? 'tl.id_bad' : 'tl.id_now'));
  if (rej) s += step(ver ? 'bad' : 'next', ver ? 'x' : '', t('tl.decision'), t('tl.no_x'));
  else s += step(ver ? 'now' : 'next', ver ? 'refresh' : '', t('tl.check'), off ? t('st.off.x') : t('tl.check_x'));
  if (!rej) s += step('next', '', t('tl.code'), t('tl.code_x'));
  var tg = '<a class="btn' + (rej ? ' primary' : '') + '" href="https://t.me/etelsupport" rel="noopener">' + ic('chat') + esc(t('tl.ask')) + '</a>';
  var again = '<button class="btn' + (rej ? '' : ' primary') + '" data-act="retry">' + ic('refresh') + esc(t('tl.again')) + '</button>';
  return plain('<div class="tlv"><h1>' + esc(h1) + '</h1><p class="sub">' + esc(sub) + '</p><ol class="tl-list" aria-label="' + esc(h1) + '">' + s + '</ol>' +
    '<div class="stack tl-acts">' + (rej ? tg + again : again + tg) + '<button class="btn ghost" data-act="signout">' + esc(t('me.signout')) + '</button></div></div>');
}
window.ETELWait = { view: view };
})();
