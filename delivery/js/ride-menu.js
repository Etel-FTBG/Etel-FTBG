/* ETEL Ride R9 (Phase 2, approved picture 14): Menu and account. Additive layer (after ride-hail.js). It redraws the profile sheet (#my-profile-modal, opened by the
   menu button) as ONE flat screen: avatar with initials, name, masked phone, an ETEL Pay line with "Open wallet", and the six main rows of the picture
   (Saved places, Safety, Promo codes, Invite friends, Settings, Help and support). EVERY other old row stays, under a "More" row that opens a flat list (History,
   Favorite routes, Messages, Two-step sign-in, Payment security, Receipt printer, Display size, Become a driver, ETEL apps, Refresh, Dark or light screen, Fix app
   not updating, Download the app) and Logout. The old rows stay in the page (hidden by css/ride-menu.css while html[data-r9] is set) and every new row presses the OLD
   row, so no other script and no old function changes. The sheet becomes a full screen above the tab bar; a back button and Escape close it.
   No balance number: the Etel Pay balance lives in Etel Pay (it needs the wallet PIN), so this screen links to the wallet instead of showing a figure. Amharic is a draft. */
(function () {
'use strict';
if (window.__etelRideMenu) return;
window.__etelRideMenu = true;
var T = {
  en: { title: 'Menu and account', back: 'Back', rider: 'Rider', pay: 'ETEL Pay', paySub: 'Pay trips from your wallet', wallet: 'Open wallet',
        places: 'Saved places', placesS: 'Home, Work', safety: 'Safety', safetyS: 'Trusted contacts, trip sharing', promo: 'Promo codes', promoS: 'Make a code for riders',
        invite: 'Invite friends', inviteS: 'Earn ETB with friends', settings: 'Settings', settingsS: 'Language, dark mode, notifications', help: 'Help and support', helpS: 'Lost item, report a problem', lost: 'Lost item', lostS: 'Tell your driver you left something', prob: 'Report a problem', probS: 'About a trip or the app', sup: 'Contact support', supS: 'Write to the Etel team',
        more: 'More', moreS: 'History, messages, security, apps', less: 'Show less', logout: 'Log out', trips: 'Trips', spent: 'Spent', rating: 'Rating', off: 'No connection. Some rows need the internet.', loadName: 'Loading your name' },
  am: { title: 'ምናሌና መለያ', back: 'ተመለስ', rider: 'መንገደኛ', pay: 'ኢቴል ክፍያ', paySub: 'ጉዞዎችን ከቦርሳዎ ይክፈሉ', wallet: 'ቦርሳውን ክፈት',
        places: 'የተቀመጡ ቦታዎች', placesS: 'ቤት፣ ሥራ', safety: 'ደህንነት', safetyS: 'የታመኑ ሰዎች፣ ጉዞ ማጋራት', promo: 'የቅናሽ ኮዶች', promoS: 'ለመንገደኞች ኮድ ያዘጋጁ',
        invite: 'ጓደኞችን ጋብዝ', inviteS: 'ከጓደኞች ጋር ብር ያግኙ', settings: 'ቅንብሮች', settingsS: 'ቋንቋ፣ ጨለማ ገጽታ፣ ማሳወቂያዎች', help: 'እገዛና ድጋፍ', helpS: 'የጠፋ ነገር፣ ችግር ያሳውቁ', lost: 'የጠፋ ነገር', lostS: 'የረሱትን ነገር ለሹፌርዎ ይንገሩ', prob: 'ችግር ያሳውቁ', probS: 'ስለ ጉዞ ወይም መተግበሪያው', sup: 'ድጋፍን ያነጋግሩ', supS: 'ለኢቴል ቡድን ይጻፉ',
        more: 'ተጨማሪ', moreS: 'ታሪክ፣ መልዕክቶች፣ ደህንነት፣ መተግበሪያዎች', less: 'ያነሰ አሳይ', logout: 'ውጣ', trips: 'ጉዞዎች', spent: 'ወጪ', rating: 'ደረጃ', off: 'ግንኙነት የለም። አንዳንድ ረድፎች ኢንተርኔት ይፈልጋሉ።', loadName: 'ስምዎን በመጫን ላይ' }
};
/* main rows: icon, text keys, and the OLD row each one presses */
var MAIN = [
  { id: 'places', ic: 'pin', t: 'places', s: 'placesS', sel: '[onclick*="openRideAddresses"]' },
  { id: 'safety', ic: 'shield', t: 'safety', s: 'safetyS', sel: '[data-etel-safety-open]' },
  { id: 'promo', ic: 'tag', t: 'promo', s: 'promoS', sel: '#rp-profile-row' },
  { id: 'invite', ic: 'gift', t: 'invite', s: 'inviteS', sel: '[onclick*="openRideReferral"]' },
  { id: 'settings', ic: 'sliders', t: 'settings', s: 'settingsS', sel: '[onclick*="openRideSettings"]' },
  { id: 'help', ic: 'help', t: 'help', s: 'helpS', sel: '#r0-help' }
];
var moreOpen = false, helpOpen = false, lastFocus = null;
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k) { var v = (T[lang()] || T.en)[k]; return v == null ? T.en[k] : v; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
function $(id) { return document.getElementById(id); }
function user() { try { return JSON.parse(localStorage.getItem('etel_user') || '{}') || {}; } catch (e) { return {}; } }
function txt(el) { return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
function inits(n) { var p = String(n || '').trim().split(/\s+/).filter(Boolean); return p.length ? (p[0].charAt(0) + (p[1] ? p[1].charAt(0) : '')).toUpperCase() : '?'; }
function maskPhone(p) {
  var d = String(p || '').replace(/[^0-9]/g, ''); if (d.indexOf('251') === 0 && d.length >= 12) d = '0' + d.slice(3);
  return d.length >= 9 ? d.slice(0, 4) + ' ··· ' + d.slice(-3) : d;
}
function walletUrl() { return /(^|\.)etel\.et$/i.test(location.hostname) ? 'https://pay.etel.et/' : '/Etel.Pay/wallet/login.html'; }
function oldRows() { return [].slice.call(document.querySelectorAll('#my-profile-modal .mp-row')); }
function find(sel) { try { return document.querySelector('#my-profile-modal ' + sel); } catch (e) { return null; } }
/* the icon of a "More" row comes from what the OLD row does (its words may be in Amharic) */
function iconFor(r) {
  var oc = String(r.getAttribute('onclick') || ''), id = r.id || '';
  if (/switchRideTab\('history'\)/.test(oc)) return 'history'; if (/openRideFavorites/.test(oc)) return 'star'; if (/openRideMessages/.test(oc)) return 'message';
  if (r.hasAttribute('data-etel-2fa-open')) return 'shield'; if (r.hasAttribute('data-etel-paysec-open')) return 'lock'; if (r.hasAttribute('data-etel-printer-open')) return 'receipt';
  if (r.hasAttribute('data-etelai-open')) return 'message';
  if (r.hasAttribute('data-etel-display-open')) return 'eye'; if (/etelBecomeDriver/.test(oc)) return 'car'; if (id === 'r0-apps') return 'grid'; if (id === 'r0-refresh') return 'refresh';
  if (id === 'r0-theme') return 'moon'; if (/etelForceClear/.test(oc)) return 'refresh'; if (r.hasAttribute('data-etel-apk')) return 'download';
  return 'more';
}
function moreList() {
  var used = []; MAIN.forEach(function (m) { var e = find(m.sel); if (e) used.push(e); });
  var out = [];
  oldRows().forEach(function (r, i) {
    if (used.indexOf(r) >= 0 || r.classList.contains('mp-row-soon') || r.getAttribute('aria-disabled') === 'true') return;
    if (r.style.display === 'none' && !r.hasAttribute('data-etel-apk')) return;
    if (r.hasAttribute('data-etel-apk') && r.style.display === 'none') return;
    if (r.hidden) return;
    var l = txt(r.querySelector('.mp-row-label')); if (!l) return;
    r.setAttribute('data-r9-i', String(i)); out.push({ i: i, ic: iconFor(r), l: l, s: txt(r.querySelector('.mp-row-sub')) });
  });
  return out;
}
function row(id, icn, label, sub, extra) {
  return '<button type="button" class="r9-row" data-r9="' + esc(id) + '"' + (extra || '') + '><span class="r9-ri">' + ic(icn) + '</span><span class="r9-rt"><span class="r9-rl">' + esc(label) + '</span><span class="r9-rs">' + esc(sub) + '</span></span><span class="r9-rc">' + ic('right') + '</span></button>';
}
function card() {
  var u = user(), name = txt($('mp-name')); if (!name || /^loading/i.test(name) || /^በመጫን/.test(name)) name = u.name || '';
  var phone = maskPhone(txt($('mp-phone')) || u.phone);
  var stats = [[tx('trips'), txt($('mp-stat-rides'))], [tx('spent'), txt($('mp-stat-spent'))], [tx('rating'), txt($('mp-stat-rating')).replace(/[^\w.ሀ-፿\s]/g, '').trim()]].filter(function (x) { return /[1-9]/.test(x[1]); });
  var off = false; try { off = navigator.onLine === false; } catch (e) { /* online */ }
  var h = '<div class="r9-top"><button type="button" class="r9-back" data-a="close" aria-label="' + esc(tx('back')) + '">' + ic('left') + '</button><h2 class="r9-h">' + esc(tx('title')) + '</h2></div>' +
    (off ? '<p class="r9-off" role="status">' + esc(tx('off')) + '</p>' : '') +
    '<div class="r9-me"><div class="r9-av" aria-hidden="true">' + esc(inits(name)) + '</div><div class="r9-mt"><p class="r9-nm">' + esc(name || tx('rider')) + '</p><p class="r9-ph">' + esc(phone) + '</p>' +
    (stats.length ? '<p class="r9-st">' + stats.map(function (x) { return esc(x[0]) + ' ' + esc(x[1]); }).join(' · ') + '</p>' : '') + '</div></div>' +
    '<div class="r9-pay"><div class="r9-pt"><p class="r9-pl">' + esc(tx('pay')) + '</p><p class="r9-ps">' + esc(tx('paySub')) + '</p></div><a class="r9-wb" href="' + esc(walletUrl()) + '" target="_blank" rel="noopener">' + esc(tx('wallet')) + '</a></div><div class="r9-list">';
  MAIN.forEach(function (m) {
    if (!find(m.sel)) return;
    if (m.id === 'help') {
      h += row('help', m.ic, tx(m.t), tx(m.s), ' aria-expanded="' + helpOpen + '"');
      if (helpOpen) h += '<div class="r9-sub">' + row('h-lost', 'search', tx('lost'), tx('lostS')) + row('h-prob', 'alert', tx('prob'), tx('probS')) + row('h-sup', 'message', tx('sup'), tx('supS')) + '</div>';
    } else h += row(m.id, m.ic, tx(m.t), tx(m.s));
  });
  var more = moreList();
  h += row('more', moreOpen ? 'up' : 'down', moreOpen ? tx('less') : tx('more'), moreOpen ? '' : tx('moreS'), ' aria-expanded="' + moreOpen + '"').replace('r9-rc">' + ic(moreOpen ? 'up' : 'down'), 'r9-rc">' + ic(moreOpen ? 'up' : 'down'));
  h += '</div>';
  if (moreOpen) { h += '<div class="r9-list r9-more">'; more.forEach(function (m) { h += row('o' + m.i, m.ic, m.l, m.s); }); h += '</div>'; }
  h += '<button type="button" class="r9-out" data-a="logout">' + ic('logout') + '<span>' + esc(tx('logout')) + '</span></button>';
  return { html: h, key: [lang(), name, phone, stats.join('|'), moreOpen, helpOpen, off, MAIN.map(function (m) { return find(m.sel) ? 1 : 0; }).join(''), more.map(function (m) { return m.i + m.l + m.s; }).join('|')].join('~') };
}
function host() {
  var h = $('r9'); if (h) return h;
  var m = $('my-profile-modal'); if (!m) return null;
  h = document.createElement('div'); h.id = 'r9'; h.className = 'r9'; h.setAttribute('data-no-i18n', ''); m.insertBefore(h, m.firstChild);
  h.addEventListener('click', onClick);
  return h;
}
function onClick(e) {
  var b = e.target.closest ? e.target.closest('button,a') : null; if (!b) return;
  if (b.tagName === 'A') return;
  var a = b.getAttribute('data-a'), id = b.getAttribute('data-r9');
  if (a === 'close') { closeIt(); return; }
  if (a === 'logout') { var lo = find('.mp-logout') || document.querySelector('#my-profile-modal .mp-logout'); if (lo) lo.click(); return; }
  if (id === 'more') { moreOpen = !moreOpen; repaint(); return; }
  if (id === 'help') { helpOpen = !helpOpen; repaint(); return; }
  if (id === 'h-lost') { closeIt(); window.setTimeout(function () { if (typeof window.etelOpenLostItem === 'function') window.etelOpenLostItem(); }, 60); return; }
  if (id === 'h-prob') { closeIt(); window.setTimeout(function () { if (typeof window.showRideIssues === 'function') window.showRideIssues(); }, 60); return; }
  if (id === 'h-sup') { var hp = find('#r0-help'); if (hp) hp.click(); return; }
  var old = null;
  if (id && id.charAt(0) === 'o') { old = oldRows()[parseInt(id.slice(1), 10)]; }
  else { for (var i = 0; i < MAIN.length; i++) { if (MAIN[i].id === id) old = find(MAIN[i].sel); } }
  if (old) old.click();
}
function closeIt() { try { if (typeof window.closeMyProfile === 'function') window.closeMyProfile(); } catch (e) { /* closed by the class below */ } }
function repaint() { var h = $('r9'); if (h) h.removeAttribute('data-k'); paint(); }
function paint() {
  var bg = $('my-profile-modal-bg'), open = !!bg && bg.classList.contains('open'), cur = document.documentElement.getAttribute('data-r9');
  if (!open) { if (cur) { document.documentElement.removeAttribute('data-r9'); moreOpen = false; helpOpen = false; if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* gone */ } } lastFocus = null; } return; }
  var h = host(); if (!h) return;
  var c = card();
  if (h.getAttribute('data-k') !== c.key) { var had = !!h.querySelector('[data-r9="more"]:focus'); h.innerHTML = c.html; h.setAttribute('data-k', c.key); if (had) { var m = h.querySelector('[data-r9="more"]'); if (m) m.focus(); } }
  if (cur !== '1') {
    lastFocus = document.activeElement; document.documentElement.setAttribute('data-r9', '1');
    var tab = document.querySelector('.ride-tabs'); var th = tab ? Math.round(tab.getBoundingClientRect().height) : 64; document.documentElement.style.setProperty('--r9-tab', th + 'px');
    var bk = h.querySelector('.r9-back'); if (bk) bk.focus();
  }
}
function start() {
  paint();
  var bg = $('my-profile-modal-bg'); if (bg) new MutationObserver(function () { window.setTimeout(paint, 0); }).observe(bg, { attributes: true, attributeFilter: ['class'] });
  window.setInterval(paint, 700);
  window.addEventListener('etel:lang', function () { window.setTimeout(repaint, 80); });
  window.addEventListener('online', paint); window.addEventListener('offline', paint);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.documentElement.getAttribute('data-r9')) closeIt(); });
  document.addEventListener('click', function (e) { var t = e.target && e.target.closest ? e.target.closest('.ride-tab') : null; if (t && document.documentElement.getAttribute('data-r9')) closeIt(); }, true);
}
function boot() { var n = 0, iv = window.setInterval(function () { if ($('my-profile-modal-bg') || ++n > 60) { window.clearInterval(iv); start(); } }, 250); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
