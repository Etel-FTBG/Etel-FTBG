/* ETEL Pay on a computer: draws the side menu and, on a wide screen, puts each page in two columns.
   Existing elements are moved, never copied, so their buttons keep working. No money logic and no server call. */
(function () {
  'use strict';
  var am = false;
  try { am = localStorage.getItem('ep_lang') === 'am'; } catch (e) { /* English */ }
  var page = (location.pathname.split('/').pop() || '').replace('.html', '') || 'wallet';
  var root = document.documentElement;
  root.classList.add('ed'); root.setAttribute('data-page', page);

  var LINKS = [['wallet', 'home', 'Home', 'መነሻ'], ['send', 'up-right', 'Send', 'ላክ'], ['qr', 'down-right', 'Receive', 'ተቀበል'], ['qr#scan', 'columns', 'Scan and pay', 'ስካን አድርገው ይክፈሉ'],
    ['topup', 'plus', 'Top up', 'ሒሳብ ሙላ'], ['history', 'history', 'History', 'ታሪክ'], ['pay-links', 'receipt', 'Payment links', 'የክፍያ ሊንኮች'], ['safety.html', 'shield', 'Limits and safety', 'ገደብና ደህንነት'], ['profile', 'user', 'Me', 'እኔ']];
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function icon(n) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', 'img/etel-icons.svg#i-' + n); s.appendChild(u); return s;
  }
  function here(href) {
    var bits = href.split('#'), name = bits[0].replace('.html', '');
    if (name !== (page === 'kyc' || page === 'analytics' ? 'profile' : page)) return false;
    return page !== 'qr' || (bits[1] === 'scan') === (location.hash === '#scan');
  }
  function menu() {
    var side = el('aside', 'ed-side'), brand = el('div', 'ed-brand', 'ETEL '), nav = el('nav'), foot = el('div', 'ed-foot');
    brand.setAttribute('data-no-i18n', '1'); brand.appendChild(el('span', '', 'Pay'));
    nav.setAttribute('aria-label', 'Main');
    LINKS.forEach(function (l) {
      var a = el('a'); a.href = l[0]; a.appendChild(icon(l[1])); a.appendChild(document.createTextNode(am ? l[3] : l[2]));
      a.setAttribute('data-to', l[0]); nav.appendChild(a);
    });
    var help = el('a', 'ed-help'); help.href = '/delivery/help/?app=pay'; help.appendChild(icon('help')); help.appendChild(document.createTextNode(am ? 'እገዛ' : 'Help'));
    foot.appendChild(help);
    if (window.matchMedia('(min-width: 1024px)').matches) foot.appendChild(el('div', 'ep-theme-slot'));   // else the page's own place keeps the button
    side.appendChild(brand); side.appendChild(nav); side.appendChild(foot);
    document.body.insertBefore(side, document.body.firstChild);
    mark();
  }
  function mark() {
    var links = document.querySelectorAll('.ed-side nav a');
    for (var i = 0; i < links.length; i++) {
      var on = here(links[i].getAttribute('data-to'));
      links[i].className = on ? 'on' : '';
      if (on) links[i].setAttribute('aria-current', 'page'); else links[i].removeAttribute('aria-current');
    }
  }

  /* two columns: everything in `parent` from the first match on; `isRight` says which side each part goes */
  function split(parent, skip, isRight, cls) {
    if (!parent) return;
    var nodes = Array.prototype.filter.call(parent.children, function (n) { return !skip || !n.matches(skip); });
    var box = el('div', 'ed-cols' + (cls ? ' ' + cls : '')), left = el('div'), right = el('div');
    nodes.forEach(function (n) { (isRight(n) ? right : left).appendChild(n); });
    box.appendChild(left); box.appendChild(right); parent.appendChild(box);
  }
  function layout() {
    if (!window.matchMedia('(min-width: 1024px)').matches) return;   // a phone keeps its own order
    var main = document.querySelector('.send'), TOP = 'header, #off';
    var right = function (sel) { return function (n) { return n.matches(sel); }; };
    if (page === 'send') split(main.querySelector('section.step'), '', right('.amt, .quick, #amt-err, #fee, .keys, #go'));
    if (page === 'topup') split(document.getElementById('step-choose'), '', function (n) { return !n.matches('.amt, .quick'); });
    if (page === 'qr') split(document.getElementById('tab-get'), '', function (n) { return !n.matches('.qr-card'); });
    if (page === 'history') split(main, TOP, right('#list, #list-err, #more'), 'narrow');
    if (page === 'profile') split(main, TOP, function (n) { return !n.matches('.me-card, .stats, #load-err'); }, 'narrow');
    if (page === 'analytics') split(main, TOP + ', .chips, #load-err', right('#an-days'));
    if (page === 'pay-links') split(main, TOP, right('#links-list, #list-err'));
    if (page === 'safety') split(main, TOP, function (n) { return n.id === 'pin-form' || !!n.querySelector('#pin-row'); });
  }

  menu(); layout();
  window.addEventListener('hashchange', mark);
})();
